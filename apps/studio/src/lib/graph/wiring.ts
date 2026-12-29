/**
 * Graph to code. Each wire you draw or remove in the graph becomes a code
 * change: a line in the component's graph region plus its imports, a block on
 * the page, or a new store, API call or route file. All functions are pure:
 * they take a project and return a new one, like the Canvas operations.
 */
import { flatBlocks } from '../page-model';
import { SECTIONS } from '../blocks/registry';
import { lines as joinLines } from '../codegen';
import { allPages, insertSections, removeBlock, type Project } from '../project';
import { isTs, srcPath } from '../stack';
import { adaptCode } from '../to-js';
import { analyzeProject, clickTargets, hooksFile, readApis, readRegions, readRoutes, readStores, regionContext, routesFile } from './analyze';
import { isRead, normalizeWires, regionImports, renderRegionLines, type RegionWire, type SuccessStep } from './region';
import { writeRegion } from './source';
import type { GraphEdge, GraphNode, ProjectGraph } from './types';

export interface WireResult {
  project: Project;
  /** Set when nothing changed, with a plain reason for the person. */
  error?: string;
  /** A short note on what was written, e.g. "Added useSession to SignIn.tsx". */
  note?: string;
  /** Where to look in the code. */
  reveal?: { path: string; line?: number };
}

const fail = (project: Project, error: string, reveal?: WireResult['reveal']): WireResult => ({ project, error, reveal });
const short = (f: string) => f.replace(/^src\//, '');

/** Rewrites one component's region from a wire list, adding the small hooks file if the stack needs it. */
export function setComponentWires(p: Project, component: string, wires: RegionWire[]): Project {
  const { list } = readRegions(p);
  const comp = list.find((c) => c.name === component);
  if (!comp) throw new Error(`There is no component file for ${component}.`);
  const js = p.stack.type === 'js';
  const next = normalizeWires(wires, js);
  const ctx = regionContext(p, comp.file);
  const files = { ...p.files };
  const needsHooks = !js && p.stack.fetching !== 'tanstack-query' && next.some((w) => w.kind === 'api');
  if (needsHooks && !(hooksFile(p.stack) in files)) files[hooksFile(p.stack)] = adaptCode(p.stack, graphHooks(p.stack.react === '17'), 'graph-hooks.ts');
  files[comp.file] = writeRegion(p.files[comp.file], component, renderRegionLines(ctx, next), regionImports(ctx, next));
  return { ...p, files, updatedAt: Date.now() };
}

/** Why a pair of nodes cannot be wired, or null when it can. Direction matters: from source to target. */
export function connectionProblem(graph: ProjectGraph, sourceId: string, targetId: string): string | null {
  const s = graph.nodes.find((n) => n.id === sourceId);
  const t = graph.nodes.find((n) => n.id === targetId);
  if (!s || !t) return 'One end of that wire is gone.';
  if (s.id === t.id) return 'A node cannot be wired to itself.';
  const pair = `${s.kind}>${t.kind}`;
  switch (pair) {
    case 'page>component':
      return t.component && SECTIONS[t.component] ? null : `${t.label} is not a library block yet, so the Canvas cannot place it. Add it to the page code by hand.`;
    case 'component>store':
    case 'component>api':
    case 'component>connector':
      return null;
    case 'event>api': {
      if (s.id.endsWith(':submit')) return 'This event comes from your form code. Wire the component to the call instead, and call it from the submit handler.';
      const api = graph.nodes.find((n) => n.id === t.id);
      if (api && (api.badge === 'query' || api.badge === 'GET call')) return `${t.label} only reads data and loads on its own when the component shows. A click can run calls that change data.`;
      return null;
    }
    case 'event>route':
      return s.id.endsWith(':submit') ? 'This event comes from your form code. Wire its call to the route instead, so the app goes there after it succeeds.' : null;
    case 'event>connector':
    case 'api>connector':
      if (s.id.endsWith(':submit')) return 'This event comes from your form code. Wire its call to the connector instead.';
      if (t.id !== 'conn:analytics' && t.id !== 'conn:toast') return `A step can track an analytics event or show a toast. Wire a component to ${t.label} to use it in that component.`;
      return s.kind === 'api' && (s.badge === 'query' || s.badge === 'GET call') ? `${s.label} only reads data, so it has no success step.` : null;
    case 'api>store':
    case 'api>route':
      return t.kind === 'store' || t.kind === 'route' ? (s.badge === 'query' || s.badge === 'GET call' ? `${s.label} only reads data, so it has no success step. Wire a component to the store to use its data.` : null) : null;
    default:
      return wireHint(s, t);
  }
}

function wireHint(s: GraphNode, t: GraphNode): string {
  if (t.kind === 'component' && (s.kind === 'store' || s.kind === 'api')) return `Draw it the other way: from ${t.label} to ${s.label}.`;
  if (t.kind === 'client' || s.kind === 'client') return 'Every API call goes through the client already. Change the client in src/api/client to change that.';
  if (s.kind === 'route') return 'Routes are where the app goes. Wire an API call to a route to navigate after it succeeds.';
  return `A ${s.kind} cannot be wired to a ${t.kind}.`;
}

/** Wires two nodes, writing the code for it. Pairs drawn backwards are turned around. */
export function connect(p: Project, sourceId: string, targetId: string): WireResult {
  const graph = analyzeProject(p);
  let problem = connectionProblem(graph, sourceId, targetId);
  if (problem && !connectionProblem(graph, targetId, sourceId)) {
    [sourceId, targetId] = [targetId, sourceId];
    problem = null;
  }
  if (problem) return fail(p, problem);
  const s = graph.nodes.find((n) => n.id === sourceId)!;
  const t = graph.nodes.find((n) => n.id === targetId)!;
  const existing = graph.edges.find((e) => e.source === s.id && e.target === t.id) ?? (s.kind === 'component' ? graph.edges.find((e) => e.source === `event:${s.component}:submit` && e.target === t.id) : undefined);
  if (existing) {
    return fail(p, existing.origin === 'code' ? `${s.label} is already wired to ${t.label} in your code.` : `${s.label} is already wired to ${t.label}.`, existing.file ? { path: existing.file, line: existing.line } : undefined);
  }

  if (s.kind === 'page') {
    const pageName = s.id.replace(/^page:/, '');
    const { project } = insertSections(p, [t.component!], undefined, pageName);
    return { project, note: `Added ${t.label} to the end of the ${pageName} page.`, reveal: { path: s.file! } };
  }

  const { list } = readRegions(p);
  if (s.kind === 'component') {
    const comp = list.find((c) => c.name === s.component)!;
    if (!comp.regionOk) return fail(p, `Fix the lines between graph:start and graph:end in ${short(comp.file)} first.`, { path: comp.file });
    const wire: RegionWire =
      t.kind === 'store'
        ? { kind: 'store', store: readStores(p.files).find((x) => x.id === t.id)!.name }
        : t.kind === 'connector'
          ? { kind: 'connector', category: t.id.replace(/^conn:/, '') }
          : { kind: 'api', api: t.label, onSuccess: [] };
    const project = setComponentWires(p, comp.name, [...comp.region, wire]);
    return { project, note: `Wired ${s.label} to ${t.label} in ${short(comp.file)}.`, reveal: { path: comp.file, line: lineInRegion(project, comp.file, t.label) } };
  }

  if (s.kind === 'event') {
    const [, compName, eventName] = s.id.split(':');
    const comp = list.find((c) => c.name === compName)!;
    if (!comp.regionOk) return fail(p, `Fix the lines between graph:start and graph:end in ${short(comp.file)} first.`, { path: comp.file });
    const step = stepFor(p, t, eventName);
    if ('error' in step) return fail(p, step.error);
    const wires = comp.region.map((w) => (w.kind === 'event' && w.name === eventName ? { ...w, steps: [...w.steps, step] } : w));
    const project = setComponentWires(p, comp.name, wires);
    return { project, note: `When ${eventName} fires, ${stepText(step, t)}. Written in ${short(comp.file)}.`, reveal: { path: comp.file, line: lineInRegion(project, comp.file, eventName) } };
  }

  // api -> store, route or connector: a success step on every graph-written use of the call.
  const api = readApis(p.files).find((a) => a.id === s.id)!;
  const users = list.filter((c) => c.region.some((w) => w.kind === 'api' && w.api === api.name));
  if (!users.length) {
    const inCode = graph.edges.find((e) => e.target === api.id && e.origin === 'code' && (e.kind === 'calls' || e.kind === 'loads'));
    if (inCode) return fail(p, `${api.name} is called from your own code in ${short(inCode.file ?? '')}. Add the success step there, or wire a component to ${api.name} in the graph first.`, inCode.file ? { path: inCode.file, line: inCode.line } : undefined);
    return fail(p, `Wire a component to ${api.name} first. The success step runs after that component calls it.`);
  }
  const made = stepFor(p, t, api.name);
  if ('error' in made) return fail(p, made.error, made.reveal);
  const step = made;
  let project = p;
  for (const c of users) {
    const wires = c.region.map((w) => (w.kind === 'api' && w.api === api.name ? { ...w, onSuccess: [...w.onSuccess, step] } : w));
    project = setComponentWires(project, c.name, wires);
  }
  return { project, note: `After ${api.name} succeeds, ${stepText(step, t)}. Written in ${users.map((u) => short(u.file)).join(', ')}.`, reveal: { path: users[0].file, line: lineInRegion(project, users[0].file, api.name) } };
}

type StepOrError = SuccessStep | { error: string; reveal?: WireResult['reveal'] };

/** The step a wire to this node adds: set a store, go to a route, track, toast, or run a call. */
function stepFor(p: Project, t: GraphNode, from: string): StepOrError {
  if (t.kind === 'store') {
    const store = readStores(p.files).find((x) => x.id === t.id)!;
    const setter = store.setters[0];
    if (!setter) return { error: `${t.label} has no setter (a function named set…), so there is nothing to call after ${from}.`, reveal: { path: store.file, line: store.line } };
    return { type: 'store', store: store.name, setter };
  }
  if (t.kind === 'route') return { type: 'route', route: readRoutes(p.files, p.stack).find((r) => r.id === t.id)!.name };
  if (t.id === 'conn:analytics') return { type: 'track', event: from };
  if (t.id === 'conn:toast') return { type: 'toast', text: 'Done' };
  if (t.kind === 'api') {
    const api = readApis(p.files).find((a) => a.id === t.id)!;
    if (api.takesInput) return { error: `${api.name} needs input, such as form values. Call it from a form's submit instead, or add a call that takes no input.` };
    return { type: 'call', api: api.name };
  }
  return { error: `A step cannot go to ${t.label}.` };
}

function stepText(st: SuccessStep, t: GraphNode): string {
  if (st.type === 'store') return `${st.setter} runs`;
  if (st.type === 'route') return `the app goes to ${t.detail[0]}`;
  if (st.type === 'track') return `analytics tracks "${st.event}"`;
  if (st.type === 'toast') return `a toast says "${st.text}"`;
  return `${st.api} runs`;
}

/** Which setter a success step calls, for stores with more than one. */
export function setStepSetter(p: Project, edge: GraphEdge, setter: string): WireResult {
  if (edge.origin !== 'region' || edge.kind !== 'onSuccess' || !edge.target.startsWith('store:')) return fail(p, 'Only a success step the graph wrote into a store can change its setter here.');
  const store = readStores(p.files).find((x) => x.id === edge.target);
  if (!store?.setters.includes(setter)) return fail(p, `${store?.hook ?? store?.storeVar ?? 'This store'} has no setter named ${setter}.`);
  const { list } = readRegions(p);
  const [kind, name] = edge.source.split(':');
  let project = p;
  for (const via of edge.via) {
    const comp = list.find((c) => c.name === via);
    if (!comp) continue;
    const swap = (steps: SuccessStep[]) => steps.map((st) => (st.type === 'store' && st.store === store.name ? { ...st, setter } : st));
    const wires = comp.region.map((w) => (kind === 'api' && w.kind === 'api' && w.api === name ? { ...w, onSuccess: swap(w.onSuccess) } : w));
    project = setComponentWires(project, comp.name, wires);
  }
  return { project, note: `${edge.source.replace(/^\w+:/, '')} now calls ${setter} after it succeeds.`, reveal: edge.file ? { path: edge.file, line: edge.line } : undefined };
}

/** Adds a click event to a button or link in a component: a handler line in its graph region, attached in its markup. */
export function addEvent(p: Project, component: string, targetIndex: number, rawName: string): WireResult {
  const { list } = readRegions(p);
  const comp = list.find((c) => c.name === component);
  if (!comp) return fail(p, `There is no component file for ${component}.`);
  if (!comp.regionOk) return fail(p, `Fix the lines between graph:start and graph:end in ${short(comp.file)} first.`, { path: comp.file });
  const js = p.stack.type === 'js';
  const targets = clickTargets(p.files[comp.file], js);
  const target = targets[targetIndex];
  if (!target) return fail(p, `${component} has no button or link to attach a click to.`, { path: comp.file });
  if (target.handler) return fail(p, `That ${target.tag === 'a' ? 'link' : 'button'} already runs ${target.handler} when clicked.`, { path: comp.file });
  const base = rawName.trim().replace(/[^A-Za-z0-9]/g, '');
  const name = base ? (/^on[A-Z]/.test(base) ? base : `on${base[0].toUpperCase()}${base.slice(1)}`) : '';
  if (!/^on[A-Z][A-Za-z0-9]*$/.test(name)) return fail(p, 'Use a name like startClick or openPricing.');
  if (comp.region.some((w) => w.kind === 'event' && w.name === name) || targets.some((t) => t.handler === name)) return fail(p, `${component} already has an event named ${name}.`);
  let project = setComponentWires(p, component, [...comp.region, { kind: 'event', name, steps: [] }]);
  const attached = attachHandler(project.files[comp.file], js, targetIndex, name);
  if (!attached) return fail(p, `The graph could not find that ${target.tag === 'a' ? 'link' : 'button'} in ${short(comp.file)}. Add ${js ? `onclick: ${name}` : `onClick={${name}}`} by hand.`, { path: comp.file });
  project = { ...project, files: { ...project.files, [comp.file]: attached } };
  return { project, note: `Added ${name} to "${target.text}" in ${short(comp.file)}. Wire it to a call, a route, analytics or a toast.`, reveal: { path: comp.file, line: lineInRegion(project, comp.file, name) } };
}

/** Puts onClick={name} (React) or onclick: name (pure JS) on the nth button or link. */
function attachHandler(source: string, js: boolean, index: number, name: string): string | null {
  const re = js ? /h\('(a|button)', \{ ?/g : /<(a|button)\b/g;
  const start = source.search(/export (default )?function [A-Z]/);
  let count = 0;
  let m: RegExpExecArray | null;
  re.lastIndex = Math.max(0, start);
  while ((m = re.exec(source))) {
    if (count++ !== index) continue;
    const at = m.index + m[0].length;
    return js ? `${source.slice(0, at)}${m[0].endsWith(' ') ? '' : ' '}onclick: ${name}, ${source.slice(at)}`.replace(/\{  onclick/, '{ onclick') : `${source.slice(0, at)} onClick={${name}}${source.slice(at)}`;
  }
  return null;
}

function detachHandler(source: string, js: boolean, name: string): string {
  return js ? source.replace(new RegExp(`onclick: ${name}, ?`), '') : source.replace(new RegExp(` onClick=\\{${name}\\}`), '');
}

function lineInRegion(p: Project, file: string, name: string): number | undefined {
  const lines = p.files[file].split('\n');
  const i = lines.findIndex((l) => l.includes(`${name}`) && /^\s*const /.test(l) && !l.trimStart().startsWith('import'));
  return i < 0 ? undefined : i + 1;
}

/** Removes a wire. Wires from your own code are not touched: the result points to them instead. */
export function disconnect(p: Project, edge: GraphEdge): WireResult {
  if (edge.origin === 'code') return fail(p, `This wire comes from your own code in ${short(edge.file ?? '')}${edge.line ? `, line ${edge.line}` : ''}. Change it there, and the graph follows.`, edge.file ? { path: edge.file, line: edge.line } : undefined);
  if (edge.origin === 'page') {
    const component = edge.target.replace(/^comp:/, '');
    const pageName = edge.source.replace(/^page:/, '');
    const page = allPages(p).find((x) => x.name === pageName) ?? p.page;
    let project = p;
    for (const b of flatBlocks(page.blocks).filter((x) => x.component === component)) project = removeBlock(project, b.id);
    return { project, note: `Took ${component} off the ${page.name} page. Its file stays in src/blocks.`, reveal: edge.file ? { path: edge.file } : undefined };
  }
  const { list } = readRegions(p);
  let project = p;
  const targetName = edge.target.replace(/^\w+:/, '');
  for (const name of edge.via) {
    const comp = list.find((c) => c.name === name);
    if (!comp) continue;
    let wires = comp.region;
    const stepsOf = (w: RegionWire) => (w.kind === 'api' ? w.onSuccess : w.kind === 'event' ? w.steps : []);
    if (edge.kind === 'click') {
      const eventName = edge.target.split(':')[2];
      wires = wires.filter((w) => !(w.kind === 'event' && w.name === eventName));
      project = setComponentWires(project, name, wires);
      project = { ...project, files: { ...project.files, [comp.file]: detachHandler(project.files[comp.file], p.stack.type === 'js', eventName) } };
      continue;
    } else if (edge.kind === 'uses' && edge.target.startsWith('conn:')) {
      const stepType = targetName === 'analytics' ? 'track' : targetName === 'toast' ? 'toast' : '';
      if (stepType && wires.some((w) => stepsOf(w).some((st) => st.type === stepType))) return fail(p, `${name} still uses ${targetName} in a step. Remove that step wire first.`, { path: comp.file });
      wires = wires.filter((w) => !(w.kind === 'connector' && w.category === targetName));
    } else if (edge.kind === 'calls' && edge.source.startsWith('event:')) {
      const eventName = edge.source.split(':')[2];
      wires = wires.map((w) => (w.kind === 'event' && w.name === eventName ? { ...w, steps: w.steps.filter((st) => !(st.type === 'call' && st.api === targetName)) } : w));
    } else if (edge.kind === 'onSuccess' && edge.source.startsWith('event:')) {
      const eventName = edge.source.split(':')[2];
      wires = wires.map((w) => (w.kind === 'event' && w.name === eventName ? { ...w, steps: w.steps.filter((st) => !matchesTarget(st, edge.target)) } : w));
    } else if (edge.kind === 'uses') {
      const stillNeeded = p.stack.type === 'react' && wires.some((w) => stepsOf(w).some((st) => st.type === 'store' && st.store === targetName));
      if (stillNeeded) return fail(p, `${name} still writes ${targetName} after a call succeeds. Remove that success wire first.`, { path: comp.file });
      wires = wires.filter((w) => !(w.kind === 'store' && w.store === targetName));
    } else if (edge.kind === 'loads' || edge.kind === 'calls') {
      if (wires.some((w) => w.kind === 'event' && w.steps.some((st) => st.type === 'call' && st.api === targetName))) return fail(p, `A click event in ${name} still runs ${targetName}. Remove that wire first.`, { path: comp.file });
      wires = wires.filter((w) => !(w.kind === 'api' && w.api === targetName));
    } else if (edge.kind === 'onSuccess') {
      const apiName = edge.source.replace(/^api:/, '');
      wires = wires.map((w) => (w.kind === 'api' && w.api === apiName ? { ...w, onSuccess: w.onSuccess.filter((st) => !matchesTarget(st, edge.target)) } : w));
    }
    project = setComponentWires(project, name, wires);
  }
  return { project, note: `Removed the wire. ${edge.via.map((v) => short(list.find((c) => c.name === v)?.file ?? v)).join(', ')} updated.`, reveal: edge.file ? { path: edge.file, line: edge.line } : undefined };
}

const matchesTarget = (st: SuccessStep, target: string) => {
  const name = target.replace(/^\w+:/, '');
  if (target.startsWith('route:')) return st.type === 'route' && st.route === name;
  if (target.startsWith('store:')) return st.type === 'store' && st.store === name;
  if (target === 'conn:analytics') return st.type === 'track';
  if (target === 'conn:toast') return st.type === 'toast';
  return false;
};

const IDENT = /^[a-z][A-Za-z0-9]*$/;

/** Adds a store file for the project's state library. */
export function addStore(p: Project, rawName: string): WireResult {
  const name = rawName.trim().replace(/[^A-Za-z0-9]/g, '');
  const lower = name ? name[0].toLowerCase() + name.slice(1) : '';
  if (!IDENT.test(lower)) return fail(p, 'Use a name made of letters and digits, starting with a letter, like cart.');
  if (readStores(p.files).some((s) => s.name === lower)) return fail(p, `There is already a ${lower} store.`);
  const Cap = lower[0].toUpperCase() + lower.slice(1);
  const files = { ...p.files };
  const s = p.stack;
  let file: string;
  if (s.type === 'react' && s.state === 'redux') {
    file = `src/store/${lower}.ts`;
    files[file] = joinLines(
      "import { createSlice, type PayloadAction } from '@reduxjs/toolkit';",
      "import { useAppDispatch, useAppSelector } from './hooks';",
      '',
      `type ${Cap}State = {`,
      '  data: unknown;',
      '};',
      '',
      `const initialState: ${Cap}State = { data: null };`,
      '',
      `/** The ${lower} slice, added in the graph. Replace unknown with your own type. */`,
      `export const ${lower}Slice = createSlice({`,
      `  name: '${lower}',`,
      '  initialState,',
      '  reducers: {',
      `    set${Cap}: (state, action: PayloadAction<unknown>) => {`,
      '      state.data = action.payload;',
      '    },',
      '    clear: (state) => {',
      '      state.data = null;',
      '    },',
      '  },',
      '});',
      '',
      `export const { set${Cap}, clear } = ${lower}Slice.actions;`,
      `export default ${lower}Slice.reducer;`,
      '',
      `/** For components and graph wires: the ${lower} state with its actions already dispatched. */`,
      `export function use${Cap}() {`,
      `  const state = useAppSelector((root) => root.${lower});`,
      '  const dispatch = useAppDispatch();',
      '  return {',
      '    ...state,',
      `    set${Cap}: (data: unknown) => dispatch(set${Cap}(data)),`,
      '    clear: () => dispatch(clear()),',
      '  };',
      '}',
      '',
    );
    const indexFile = srcPath(s, 'src/store/index.ts');
    const index = files[indexFile] ?? '';
    if (!/reducer: \{\n/.test(index)) return fail(p, `The graph could not find "reducer: {" in ${short(indexFile)}, so it cannot add the ${lower} slice. Add it by hand.`, { path: indexFile });
    const ext = isTs(s) ? '' : '.js';
    files[indexFile] = index.replace(/reducer: \{\n/, `reducer: {\n    ${lower}: ${lower}Reducer,\n`).replace(/(import sessionReducer from [^\n]*\n)/, `$1import ${lower}Reducer from './${lower}${ext}';\n`);
    if (!files[indexFile].includes(`import ${lower}Reducer`)) files[indexFile] = `import ${lower}Reducer from './${lower}${ext}';\n` + files[indexFile];
  } else if (s.type === 'react' && s.state === 'zustand') {
    file = `src/store/${lower}.ts`;
    files[file] = joinLines(
      "import { create } from 'zustand';",
      '',
      `type ${Cap}State = {`,
      '  data: unknown;',
      `  set${Cap}: (data: unknown) => void;`,
      '  clear: () => void;',
      '};',
      '',
      `/** The ${lower} store, added in the graph. Replace unknown with your own type. */`,
      `export const use${Cap} = create<${Cap}State>()((set) => ({`,
      '  data: null,',
      `  set${Cap}: (data) => set({ data }),`,
      '  clear: () => set({ data: null }),',
      '}));',
      '',
    );
  } else if (s.type === 'react' && s.state === 'context') {
    file = `src/store/${Cap}Context.tsx`;
    files[file] = joinLines(
      "import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';",
      '',
      `type ${Cap}Value = {`,
      '  data: unknown;',
      `  set${Cap}: (data: unknown) => void;`,
      '  clear: () => void;',
      '};',
      '',
      `const ${Cap}Context = createContext<${Cap}Value | null>(null);`,
      '',
      `/** The ${lower} store, added in the graph. Its provider wraps the app in App.tsx. */`,
      `export function ${Cap}Provider({ children }: { children: ReactNode }) {`,
      '  const [data, setData] = useState<unknown>(null);',
      `  const value = useMemo(() => ({ data, set${Cap}: setData, clear: () => setData(null) }), [data]);`,
      `  return <${Cap}Context.Provider value={value}>{children}</${Cap}Context.Provider>;`,
      '}',
      '',
      `export function use${Cap}(): ${Cap}Value {`,
      `  const value = useContext(${Cap}Context);`,
      `  if (!value) throw new Error('use${Cap} must be used inside <${Cap}Provider>.');`,
      '  return value;',
      '}',
      '',
    );
    const appFile = srcPath(s, 'src/App.tsx');
    const app = files[appFile] ?? '';
    const m = app.match(/^(\s*)(<Home \/>|<RouterProvider router=\{router\} \/>)$/m);
    if (!m) return fail(p, `${short(appFile)} no longer renders <Home /> or the router on its own line, so the graph cannot wrap it in ${Cap}Provider. Add the provider by hand.`, { path: appFile });
    const ind = m[1];
    files[appFile] = app.replace(m[0], `${ind}<${Cap}Provider>\n${ind}  ${m[2]}\n${ind}</${Cap}Provider>`).replace(/^(import [^\n]*\n)(?!import )/m, `$1import { ${Cap}Provider } from './store/${Cap}Context';\n`);
  } else if (s.type === 'js' && (s.state === 'store' || s.state === 'zustand-vanilla')) {
    file = `src/store/${lower}.js`;
    files[file] =
      s.state === 'store'
        ? joinLines("import { createStore } from '../lib/store.js';", '', `/** The ${lower} store, added in the graph. */`, `export const ${lower}Store = createStore({ data: null });`, `export const set${Cap} = (data) => ${lower}Store.set({ data });`, `export const clear${Cap} = () => ${lower}Store.set({ data: null });`, '')
        : joinLines(
            "import { createStore } from 'zustand/vanilla';",
            '',
            'const store = createStore((set) => ({',
            '  data: null,',
            `  set${Cap}: (data) => set({ data }),`,
            '  clear: () => set({ data: null }),',
            '}));',
            '',
            `/** The ${lower} store, added in the graph. Same shape as the other stores. */`,
            `export const ${lower}Store = { get: () => store.getState(), subscribe: (fn) => store.subscribe(fn) };`,
            `export const set${Cap} = (data) => store.getState().set${Cap}(data);`,
            `export const clear${Cap} = () => store.getState().clear();`,
            '',
          );
  } else {
    return fail(p, 'This project has no state library, so there is no store to add. Each block keeps its own state.');
  }
  if (s.type === 'react' && !isTs(s)) {
    const jsFile = srcPath(s, file);
    files[jsFile] = adaptCode(s, files[file], file);
    if (jsFile !== file) delete files[file];
    file = jsFile;
  }
  return { project: { ...p, files, updatedAt: Date.now() }, note: `Added ${short(file)}.`, reveal: { path: file } };
}

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

/** Adds an API call with a stand-in answer, in its own file under src/api. */
export function addApi(p: Project, rawName: string, method: string, rawPath: string): WireResult {
  const name = rawName.trim();
  if (!IDENT.test(name)) return fail(p, 'Use a function name like getOrders or createOrder.');
  if (readApis(p.files).some((a) => a.name === name)) return fail(p, `There is already an API call named ${name}.`);
  if (!METHODS.includes(method as (typeof METHODS)[number])) return fail(p, 'Pick GET, POST, PUT, PATCH or DELETE.');
  const path = rawPath.trim().startsWith('/') ? rawPath.trim() : `/${rawPath.trim()}`;
  if (!/^\/[\w\-/{}:.]*$/.test(path)) return fail(p, 'Use a path like /orders or /orders/:id.');
  const ts = isTs(p.stack);
  const base = name.replace(/^(get|load|fetch|list|create|update|delete|save|send|post|put)(?=[A-Z])/, '');
  const fileBase = base[0].toLowerCase() + base.slice(1);
  let file = `src/api/${fileBase}.${ts ? 'ts' : 'js'}`;
  if (file in p.files || fileBase === 'client' || fileBase === 'mock') file = `src/api/${name}.${ts ? 'ts' : 'js'}`;
  if (file in p.files) return fail(p, `${short(file)} already exists.`);
  const read = method === 'GET';
  const ext = ts ? '' : '.js';
  const files = { ...p.files };
  files[file] = joinLines(
    `import { request, USE_MOCKS } from './client${ext}';`,
    `import { wait } from './mock${ext}';`,
    '',
    `/** ${method} ${path}. Added in the graph; answered by a stand-in until USE_MOCKS is false. */`,
    read
      ? ts
        ? `export async function ${name}(): Promise<unknown> {`
        : `export async function ${name}() {`
      : ts
        ? `export async function ${name}(input: unknown): Promise<unknown> {`
        : `export async function ${name}(input) {`,
    '  if (USE_MOCKS) {',
    '    await wait(300);',
    read ? '    return [];' : '    return { ok: true, input };',
    '  }',
    read ? `  return request${ts ? '<unknown>' : ''}('${path}');` : `  return request${ts ? '<unknown>' : ''}('${path}', { method: '${method}', body: input });`,
    '}',
    '',
  );
  return { project: { ...p, files, updatedAt: Date.now() }, note: `Added ${name} in ${short(file)}.`, reveal: { path: file } };
}

/** Adds a route to src/routes, writing the file the first time. */
export function addRoute(p: Project, rawName: string, rawPath: string): WireResult {
  const name = rawName.trim();
  if (!IDENT.test(name)) return fail(p, 'Use a route name like dashboard or orderDetails.');
  const path = rawPath.trim().startsWith('/') ? rawPath.trim() : `/${rawPath.trim()}`;
  if (!/^\/[\w\-/:]*$/.test(path)) return fail(p, 'Use a path like /dashboard or /orders/:id.');
  if (readRoutes(p.files, p.stack).some((r) => r.name === name)) return fail(p, `There is already a route named ${name}.`);
  const file = routesFile(p.stack);
  const files = { ...p.files };
  const ts = isTs(p.stack);
  const src = files[file];
  if (!src) {
    files[file] = joinLines(
      '/**',
      ' * Where the app can go. navigate() changes the address hash, which works',
      ' * everywhere, including the preview. Swap it for your router later.',
      ' */',
      'export const routes = {',
      `  ${name}: '${path}',`,
      `}${ts ? ' as const' : ''};`,
      '',
      ts ? 'export function navigate(path: string) {' : 'export function navigate(path) {',
      "  window.location.hash = path;",
      '}',
      '',
    );
  } else {
    const lines = src.split('\n');
    const at = lines.findIndex((l) => /export const routes = \{/.test(l));
    const end = lines.findIndex((l, i) => i > at && /^\}/.test(l));
    if (at < 0 || end < 0) return fail(p, `The graph could not find "export const routes = {" in ${short(file)}.`, { path: file });
    lines.splice(end, 0, `  ${name}: '${path}',`);
    files[file] = lines.join('\n');
  }
  return { project: { ...p, files, updatedAt: Date.now() }, note: `Added the ${name} route (${path}).`, reveal: { path: file } };
}

/** Small React hooks for loading and calling without TanStack Query. Written once, the first time they are needed. */
function graphHooks(react17: boolean): string {
  void react17;
  return joinLines(
    "import { useCallback, useEffect, useState } from 'react';",
    '',
    '/** Loads data once when the component mounts. Added by the graph for stacks without TanStack Query. */',
    'export function useLoad<T>(load: () => Promise<T>) {',
    '  const [data, setData] = useState<T | undefined>();',
    '  const [error, setError] = useState<Error | null>(null);',
    '  const [isLoading, setLoading] = useState(true);',
    '  useEffect(() => {',
    '    let cancelled = false;',
    '    load()',
    '      .then((value) => !cancelled && setData(value))',
    '      .catch((err: Error) => !cancelled && setError(err))',
    '      .finally(() => !cancelled && setLoading(false));',
    '    return () => {',
    '      cancelled = true;',
    '    };',
    '  }, [load]);',
    '  return { data, error, isLoading };',
    '}',
    '',
    '/** Wraps a call that changes data: run(input), with pending and error state and an optional success step. */',
    'export function useAction<I, O>(call: (input: I) => Promise<O>, options: { onSuccess?: (data: O) => void } = {}) {',
    '  const [isPending, setPending] = useState(false);',
    '  const [error, setError] = useState<Error | null>(null);',
    '  const { onSuccess } = options;',
    '  const run = useCallback(',
    '    async (input: I) => {',
    '      setPending(true);',
    '      setError(null);',
    '      try {',
    '        const data = await call(input);',
    '        onSuccess?.(data);',
    '        return data;',
    '      } catch (err) {',
    '        setError(err as Error);',
    '        throw err;',
    '      } finally {',
    '        setPending(false);',
    '      }',
    '    },',
    '    [call, onSuccess],',
    '  );',
    '  return { run, isPending, error };',
    '}',
    '',
  );
}

export { isRead };
