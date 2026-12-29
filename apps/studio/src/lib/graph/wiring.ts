/**
 * Graph to code. Each wire you draw or remove in the graph becomes a code
 * change: a line in the component's graph region plus its imports, a block on
 * the page, or a new store, API call or route file. All functions are pure:
 * they take a project and return a new one, like the Canvas operations.
 */
import { SECTIONS } from '../blocks/registry';
import { lines as joinLines } from '../codegen';
import { insertSections, removeBlock, type Project } from '../project';
import { analyzeProject, hooksFile, readApis, readRegions, readRoutes, readStores, regionContext, routesFile } from './analyze';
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
  if (needsHooks && !(hooksFile(p.stack) in files)) files[hooksFile(p.stack)] = graphHooks(p.stack.react === '17');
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
      return null;
    case 'event>api':
      return 'Events come from your form code. Wire the component to the call instead, and call it from the submit handler.';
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
    const { project } = insertSections(p, [t.component!]);
    return { project, note: `Added ${t.label} to the end of the page.`, reveal: { path: s.file! } };
  }

  const { list } = readRegions(p);
  if (s.kind === 'component') {
    const comp = list.find((c) => c.name === s.component)!;
    if (!comp.regionOk) return fail(p, `Fix the lines between graph:start and graph:end in ${short(comp.file)} first.`, { path: comp.file });
    const wire: RegionWire = t.kind === 'store' ? { kind: 'store', store: readStores(p.files).find((x) => x.id === t.id)!.name } : { kind: 'api', api: t.label, onSuccess: [] };
    const project = setComponentWires(p, comp.name, [...comp.region, wire]);
    return { project, note: `Wired ${s.label} to ${t.label} in ${short(comp.file)}.`, reveal: { path: comp.file, line: lineInRegion(project, comp.file, t.label) } };
  }

  // api -> store or route: a success step on every graph-written use of the call.
  const api = readApis(p.files).find((a) => a.id === s.id)!;
  const users = list.filter((c) => c.region.some((w) => w.kind === 'api' && w.api === api.name));
  if (!users.length) {
    const inCode = graph.edges.find((e) => e.target === api.id && e.origin === 'code' && (e.kind === 'calls' || e.kind === 'loads'));
    if (inCode) return fail(p, `${api.name} is called from your own code in ${short(inCode.file ?? '')}. Add the success step there, or wire a component to ${api.name} in the graph first.`, inCode.file ? { path: inCode.file, line: inCode.line } : undefined);
    return fail(p, `Wire a component to ${api.name} first. The success step runs after that component calls it.`);
  }
  let step: SuccessStep;
  if (t.kind === 'store') {
    const store = readStores(p.files).find((x) => x.id === t.id)!;
    const setter = store.setters[0];
    if (!setter) return fail(p, `${t.label} has no setter (a function named set…), so there is nothing to call after ${api.name}.`, { path: store.file, line: store.line });
    step = { type: 'store', store: store.name, setter };
  } else {
    step = { type: 'route', route: readRoutes(p.files, p.stack).find((r) => r.id === t.id)!.name };
  }
  let project = p;
  for (const c of users) {
    const wires = c.region.map((w) => (w.kind === 'api' && w.api === api.name ? { ...w, onSuccess: [...w.onSuccess, step] } : w));
    project = setComponentWires(project, c.name, wires);
  }
  return { project, note: `After ${api.name} succeeds, ${step.type === 'store' ? `${step.setter} runs` : `the app goes to ${t.detail[0]}`}. Written in ${users.map((u) => short(u.file)).join(', ')}.`, reveal: { path: users[0].file, line: lineInRegion(project, users[0].file, api.name) } };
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
    let project = p;
    for (const b of p.page.blocks.filter((x) => x.component === component)) project = removeBlock(project, b.id);
    return { project, note: `Took ${component} off the page. Its file stays in src/blocks.`, reveal: edge.file ? { path: edge.file } : undefined };
  }
  const { list } = readRegions(p);
  let project = p;
  const targetName = edge.target.replace(/^\w+:/, '');
  for (const name of edge.via) {
    const comp = list.find((c) => c.name === name);
    if (!comp) continue;
    let wires = comp.region;
    if (edge.kind === 'uses') {
      const stillNeeded = p.stack.type === 'react' && wires.some((w) => w.kind === 'api' && w.onSuccess.some((st) => st.type === 'store' && st.store === targetName));
      if (stillNeeded) return fail(p, `${name} still writes ${targetName} after a call succeeds. Remove that success wire first.`, { path: comp.file });
      wires = wires.filter((w) => !(w.kind === 'store' && w.store === targetName));
    } else if (edge.kind === 'loads' || edge.kind === 'calls') {
      wires = wires.filter((w) => !(w.kind === 'api' && w.api === targetName));
    } else if (edge.kind === 'onSuccess') {
      const apiName = edge.source.replace(/^api:/, '');
      const isRoute = edge.target.startsWith('route:');
      wires = wires.map((w) => (w.kind === 'api' && w.api === apiName ? { ...w, onSuccess: w.onSuccess.filter((st) => (isRoute ? !(st.type === 'route' && st.route === targetName) : !(st.type === 'store' && st.store === targetName))) } : w));
    }
    project = setComponentWires(project, name, wires);
  }
  return { project, note: `Removed the wire. ${edge.via.map((v) => short(list.find((c) => c.name === v)?.file ?? v)).join(', ')} updated.`, reveal: edge.file ? { path: edge.file, line: edge.line } : undefined };
}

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
  if (s.type === 'react' && s.state === 'zustand') {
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
    const app = files['src/App.tsx'] ?? '';
    const m = app.match(/^(\s*)<Home \/>$/m);
    if (!m) return fail(p, `App.tsx no longer renders <Home /> on its own line, so the graph cannot wrap it in ${Cap}Provider. Add the provider by hand.`, { path: 'src/App.tsx' });
    const ind = m[1];
    files['src/App.tsx'] = app
      .replace(m[0], `${ind}<${Cap}Provider>\n${ind}  <Home />\n${ind}</${Cap}Provider>`)
      .replace(/(import \{ Home \} from '\.\/pages\/Home';)/, `import { ${Cap}Provider } from './store/${Cap}Context';\n$1`);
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
  const ts = p.stack.type === 'react';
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
  const ts = p.stack.type === 'react';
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
