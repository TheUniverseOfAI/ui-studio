/**
 * Reads the project graph out of the source files. Every node and wire comes
 * from code: stores from src/store, API calls from src/api, routes from
 * src/routes, components from src/blocks and the page, and wires from imports
 * and the calls each component makes. Wires the graph wrote come from the
 * graph:start region and can be removed in the graph; the rest point to your code.
 */
import { CATEGORIES } from '../connectors/catalog';
import { flatBlocks, pageFilePath } from '../page-model';
import { allPages, type Project } from '../project';
import { parseRouteLines, routerFileTs } from '../setup/router';
import { connectorsOf, modExt, srcPath, type Stack } from '../stack';
import { apiMode, isRead, parseRegionLines, type RegionContext, type RegionWire } from './region';
import { findRegion, lineOf, ownCode, readImports, resolveImport, usesName } from './source';
import type { ApiInfo, ClientInfo, ConnectorInfo, GraphEdge, GraphNode, GraphProblem, ProjectGraph, RouteInfo, StoreInfo } from './types';

export const routesFile = (s: Pick<Stack, 'type' | 'lang'>) => `src/routes.${modExt(s)}`;
export const hooksFile = (s: Pick<Stack, 'type' | 'lang'>) => `src/lib/graph-hooks.${modExt(s)}`;

const COMPONENT_FILE = /^src\/blocks\/([A-Z]\w*)\.(tsx|jsx|js)$/;

export function componentFiles(files: Record<string, string>): { name: string; file: string }[] {
  return Object.keys(files)
    .map((f) => ({ f, m: f.match(COMPONENT_FILE) }))
    .filter((x) => x.m && new RegExp(`export (default )?function ${x.m[1]}\\b`).test(files[x.f]))
    .map((x) => ({ name: x.m![1], file: x.f }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Keys of an object literal or type body, one per line, e.g. "  session: null," -> session. */
function keysBetween(lines: string[], from: number, isEnd: (l: string) => boolean): string[] {
  const out: string[] = [];
  for (let i = from + 1; i < lines.length && !isEnd(lines[i]); i++) {
    const m = lines[i].match(/^\s{2,4}(\w+)\??\s*:/);
    if (m) out.push(m[1]);
  }
  return out;
}

export function readStores(files: Record<string, string>): StoreInfo[] {
  const out: StoreInfo[] = [];
  for (const file of Object.keys(files).sort()) {
    const m = file.match(/^src\/store\/(\w+)\.(tsx?|jsx?)$/);
    if (!m) continue;
    const src = files[file];
    const lines = src.split('\n');
    const base = m[1].replace(/Context$/, '');
    const name = base[0].toLowerCase() + base.slice(1);
    let mm: RegExpMatchArray | null;
    if ((mm = src.match(/export const (use\w+) = create</)) || (mm = src.match(/export const (use\w+) = create\(/))) {
      const at = lines.findIndex((l) => l.includes(`export const ${mm![1]} = create`));
      const fields = keysBetween(lines, at, (l) => /^\}\)\)/.test(l));
      out.push({ id: `store:${name}`, name, file, flavor: 'zustand', hook: mm[1], fields, setters: fields.filter((f) => /^set[A-Z]/.test(f)), line: at + 1 });
      continue;
    }
    if (/createSlice\(/.test(src) && (mm = src.match(/export function (use\w+)\(/))) {
      const typeAt = lines.findIndex((l) => /^type \w+State = \{/.test(l));
      const state = typeAt >= 0 ? keysBetween(lines, typeAt, (l) => /^\};?/.test(l)) : [];
      const redAt = lines.findIndex((l) => /^\s+reducers: \{/.test(l));
      const reducers = redAt >= 0 ? [...lines.slice(redAt + 1).join('\n').split(/\n {2}\},?\n/)[0].matchAll(/^ {4}(\w+): /gm)].map((x) => x[1]) : [];
      out.push({ id: `store:${name}`, name, file, flavor: 'redux', hook: mm[1], fields: [...state, ...reducers], setters: reducers.filter((f) => /^set[A-Z]/.test(f)), line: lineOf(src, `export function ${mm[1]}`) ?? 1 });
      continue;
    }
    if (/createContext/.test(src) && (mm = src.match(/export function (use\w+)\(/))) {
      const provider = src.match(/export function (\w+Provider)\(/)?.[1];
      const typeAt = lines.findIndex((l) => /^type \w+Value = \{/.test(l));
      const fields = typeAt >= 0 ? keysBetween(lines, typeAt, (l) => /^\};?/.test(l)) : [];
      out.push({ id: `store:${name}`, name, file, flavor: 'context', hook: mm[1], provider, fields, setters: fields.filter((f) => /^set[A-Z]/.test(f)), line: lineOf(src, `export function ${mm[1]}`) ?? 1 });
      continue;
    }
    if ((mm = src.match(/export const (\w+Store) = (createStore\(|\{ get:)/))) {
      const vanilla = /from 'zustand\/vanilla'/.test(src);
      const exported = [...src.matchAll(/export (?:const|function) (\w+)/g)].map((x) => x[1]).filter((n) => n !== mm![1]);
      const stateKeys = vanilla
        ? keysBetween(lines, lines.findIndex((l) => /createStore\(\(set\)/.test(l)), (l) => /^\}\)\)/.test(l)).filter((k) => !exported.includes(k) && !/^set[A-Z]/.test(k) && k !== 'signOut')
        : [...(src.match(/createStore\(\{([^}]*)\}/)?.[1] ?? '').matchAll(/(\w+)\s*:/g)].map((x) => x[1]);
      out.push({ id: `store:${name}`, name, file, flavor: vanilla ? 'zustand-vanilla' : 'store', storeVar: mm[1], fields: [...stateKeys, ...exported], setters: exported.filter((f) => /^set[A-Z]/.test(f)), line: lineOf(src, `export const ${mm[1]}`) ?? 1 });
    }
  }
  return out;
}

export function readApis(files: Record<string, string>): ApiInfo[] {
  const out: ApiInfo[] = [];
  for (const file of Object.keys(files).sort()) {
    const m = file.match(/^src\/api\/(\w+)\.(ts|js)$/);
    if (!m || m[1] === 'client' || m[1] === 'mock') continue;
    const lines = files[file].split('\n');
    lines.forEach((l, i) => {
      const fm = l.match(/^export async function (\w+)\(([^)]*)\)/);
      if (!fm) return;
      let body = '';
      for (let j = i + 1; j < lines.length && !/^\}/.test(lines[j]); j++) body += lines[j] + '\n';
      const method = (body.match(/method:\s*'(GET|POST|PUT|PATCH|DELETE)'/)?.[1] ?? 'GET') as ApiInfo['method'];
      const path = body.match(/request(?:<[^>]*>)?\('([^']*)'/)?.[1] ?? '';
      out.push({ id: `api:${fm[1]}`, name: fm[1], file, method, path, takesInput: fm[2].trim().length > 0, line: i + 1 });
    });
  }
  return out;
}

export function readRoutes(files: Record<string, string>, s: Pick<Stack, 'type' | 'lang'>): RouteInfo[] {
  const src = files[routesFile(s)];
  if (!src) return [];
  const lines = src.split('\n');
  const at = lines.findIndex((l) => /export const routes = \{/.test(l));
  if (at < 0) return [];
  const out: RouteInfo[] = [];
  for (let i = at + 1; i < lines.length && !/^\}/.test(lines[i]); i++) {
    const m = lines[i].match(/^\s+(\w+):\s*'([^']*)'/);
    if (m) out.push({ id: `route:${m[1]}`, name: m[1], path: m[2], line: i + 1 });
  }
  return out;
}

export function readClient(files: Record<string, string>): ClientInfo | null {
  const file = ['src/api/client.ts', 'src/api/client.js'].find((f) => f in files);
  if (!file) return null;
  const src = files[file];
  return { id: 'client', file, transport: /from 'axios'/.test(src) ? 'axios' : 'fetch', baseUrl: src.match(/BASE_URL = '([^']*)'/)?.[1] ?? '' };
}

/** The connectors the project has: one file per category in src/connectors, and the toast helper. */
export function readConnectors(files: Record<string, string>, s: Stack): ConnectorInfo[] {
  const out: ConnectorInfo[] = [];
  const chosen = connectorsOf(s);
  for (const cat of CATEGORIES) {
    const file = `src/connectors/${cat.id}.${modExt(s)}`;
    const src = files[file];
    if (!src) continue;
    const fn = s.type === 'js' ? cat.getter : cat.hook;
    if (!new RegExp(`export function ${fn}\\(`).test(src)) continue;
    const provider = cat.providers.find((x) => x.id === chosen[cat.id])?.label ?? cat.title;
    out.push({ id: `conn:${cat.id}`, category: cat.id, label: cat.title, provider, file, hook: cat.hook, getter: cat.getter, varName: cat.varName, arg: cat.arg, line: lineOf(src, `export function ${fn}(`) ?? 1 });
  }
  const toast = `src/lib/toast.${modExt(s)}`;
  const fn = s.type === 'js' ? 'getToast' : 'useToast';
  if (files[toast] && files[toast].includes(`export function ${fn}(`))
    out.push({ id: 'conn:toast', category: 'toast', label: 'Toasts', provider: 'Toasts', file: toast, hook: 'useToast', getter: 'getToast', varName: 'toast', arg: 'none', line: lineOf(files[toast], `export function ${fn}(`) ?? 1 });
  return out;
}

export function regionContext(p: Pick<Project, 'stack' | 'files'>, file: string): RegionContext {
  const component = file.match(/([A-Z]\w*)\.\w+$/)?.[1] ?? 'Component';
  return { stack: p.stack, file, component, stores: readStores(p.files), apis: readApis(p.files), routes: readRoutes(p.files, p.stack), connectors: readConnectors(p.files, p.stack), routesFile: routesFile(p.stack), hooksFile: hooksFile(p.stack) };
}

/** The buttons and links in a component's own markup, in order, with their text, for attaching events. */
export function clickTargets(source: string, js: boolean): { index: number; tag: string; text: string; handler: string | null }[] {
  const own = ownCode(source);
  const out: { index: number; tag: string; text: string; handler: string | null }[] = [];
  const re = js ? /h\('(a|button)', \{([^}]*)\}(?:,\s*([^)]*))?/g : /<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(own))) {
    const handler = (js ? m[2].match(/onclick: (\w+)/) : m[2].match(/onClick=\{(\w+)\}/))?.[1] ?? null;
    const text = (m[3] ?? '').replace(/<[^>]*>/g, '').replace(/[{}]/g, '').trim().slice(0, 40) || m[1];
    out.push({ index: out.length, tag: m[1], text, handler });
  }
  return out;
}

export interface ComponentWiring {
  name: string;
  file: string;
  region: RegionWire[];
  regionOk: boolean;
}

/** The wires the graph wrote into each component, read from its region. */
export function readRegions(p: Pick<Project, 'stack' | 'files'>): { list: ComponentWiring[]; problems: GraphProblem[] } {
  const problems: GraphProblem[] = [];
  const list = componentFiles(p.files).map(({ name, file }) => {
    const region = findRegion(p.files[file]);
    if (!region) return { name, file, region: [], regionOk: true };
    const parsed = parseRegionLines(regionContext(p, file), region.body);
    if (!parsed.ok) problems.push({ file, message: parsed.reason });
    return { name, file, region: parsed.wires, regionOk: parsed.ok };
  });
  return { list, problems };
}

const methodLine = (a: ApiInfo) => `${a.method} ${a.path || '(no path)'}`;

function storeBadge(s: StoreInfo): string {
  return s.flavor === 'zustand' ? 'Zustand' : s.flavor === 'context' ? 'Context' : s.flavor === 'zustand-vanilla' ? 'Zustand vanilla' : s.flavor === 'redux' ? 'Redux' : 'Store';
}

const stepLabel = (st: { type: string; setter?: string; event?: string; text?: string }) =>
  st.type === 'store' ? `then ${st.setter}` : st.type === 'route' ? 'then navigate' : st.type === 'track' ? `track ${st.event}` : st.type === 'toast' ? 'toast' : 'calls';

export function analyzeProject(p: Pick<Project, 'stack' | 'files' | 'page'> & Partial<Pick<Project, 'pages'>>): ProjectGraph {
  const { stack, files } = p;
  const nodes: GraphNode[] = [];
  const edges = new Map<string, GraphEdge>();
  const stores = readStores(files);
  const apis = readApis(files);
  const routes = readRoutes(files, stack);
  const client = readClient(files);
  const comps = componentFiles(files);
  const connectors = readConnectors(files, stack);
  const { list: regions, problems } = readRegions(p);
  const js = stack.type === 'js';

  const addEdge = (e: Omit<GraphEdge, 'id' | 'via'> & { via?: string }) => {
    const id = `${e.kind}:${e.source}->${e.target}`;
    const prev = edges.get(id);
    if (prev) {
      if (e.via && !prev.via.includes(e.via)) prev.via.push(e.via);
      if (e.origin === 'region' && prev.origin === 'code') Object.assign(prev, { origin: 'region', file: e.file, line: e.line });
      return;
    }
    edges.set(id, { ...e, id, via: e.via ? [e.via] : [] });
  };

  // Pages.
  const pages = allPages({ page: p.page, pages: p.pages });
  for (const pg of pages) {
    const file = pageFilePath(stack, pg.name);
    nodes.push({ id: `page:${pg.name}`, kind: 'page', label: pg.name, badge: 'page', detail: [`${flatBlocks(pg.blocks).length} block${flatBlocks(pg.blocks).length === 1 ? '' : 's'}`], file, line: lineOf(files[file] ?? '', 'canvas:start') });
  }
  // Connectors.
  for (const c of connectors) nodes.push({ id: c.id, kind: 'connector', label: c.label, badge: c.provider, detail: [`${js ? c.getter : c.hook}() · ${c.file.replace('src/', '')}`], file: c.file, line: c.line });

  // Stores, API calls, client, routes.
  for (const s of stores) nodes.push({ id: s.id, kind: 'store', label: s.hook ?? s.storeVar ?? s.name, badge: storeBadge(s), detail: [s.fields.slice(0, 4).join(', ') + (s.fields.length > 4 ? ', …' : '')], file: s.file, line: s.line });
  const usedApis = new Map<string, Set<'query' | 'mutation' | 'load' | 'action'>>();
  for (const a of apis) nodes.push({ id: a.id, kind: 'api', label: a.name, badge: '', detail: [methodLine(a)], file: a.file, line: a.line });
  if (client) nodes.push({ id: client.id, kind: 'client', label: client.transport === 'axios' ? 'Axios client' : 'fetch client', badge: client.transport === 'axios' ? 'Axios' : 'fetch', detail: [`${client.baseUrl || '/'} · ${client.file.replace('src/', '')}`], file: client.file, line: lineOf(files[client.file], /export (async )?function request|export const client/) });
  for (const r of routes) nodes.push({ id: r.id, kind: 'route', label: r.name, badge: 'route', detail: [r.path], file: routesFile(stack), line: r.line });

  // Routes open pages, from the router file.
  const routerFile = srcPath(stack, routerFileTs(stack));
  for (const line of parseRouteLines(files[routerFile] ?? '')) {
    if (!routes.some((r) => r.name === line.route) || !pages.some((pg) => pg.name === line.page)) continue;
    addEdge({ kind: 'opens', source: `route:${line.route}`, target: `page:${line.page}`, label: 'opens', origin: 'code', file: routerFile, line: line.line });
  }

  // API calls go through the client.
  if (client)
    for (const a of apis) {
      const src = files[a.file];
      if (readImports(src).some((imp) => resolveImport(files, a.file, imp.spec) === client.file)) addEdge({ kind: 'via', source: a.id, target: client.id, label: client.transport === 'axios' ? 'Axios' : 'fetch', origin: 'code', file: a.file, line: lineOf(src, /from '\.\/client/) });
    }

  // Components.
  const pageComponents = [...new Set(allPages({ page: p.page, pages: p.pages }).flatMap((pg) => flatBlocks(pg.blocks).map((b) => b.component)))];
  for (const { name, file } of comps) {
    const src = files[file];
    const own = ownCode(src);
    const region = regions.find((r) => r.name === name)!;
    const formFields = [...src.matchAll(/register\('(\w+)'\)|field\(id, '(\w+)'/g)].map((m) => m[1] ?? m[2]);
    const hasSubmit = /<form[^>]*onSubmit=|onSubmit\s*\}|onSubmit,|onSubmit\s*\)/.test(own) && /form/.test(own);
    nodes.push({ id: `comp:${name}`, kind: 'component', component: name, label: name, badge: hasSubmit ? 'form' : pageComponents.includes(name) ? 'block' : 'not on page', detail: [], file, line: lineOf(src, new RegExp(`export (default )?function ${name}\\b`)) });
    const eventId = `event:${name}:submit`;
    if (hasSubmit) {
      nodes.push({ id: eventId, kind: 'event', label: 'onSubmit', badge: 'event', detail: [formFields.length ? [...new Set(formFields)].join(', ') : 'form'], file, line: lineOf(src, /onSubmit/) });
      addEdge({ kind: 'submit', source: `comp:${name}`, target: eventId, label: 'submit', origin: 'code', file, line: lineOf(src, /onSubmit/), via: name });
    }

    // Wires found in your own code.
    const imports = readImports(src).filter((imp) => !imp.graph);
    const setterOf = new Map<string, StoreInfo>();
    for (const imp of imports) {
      const target = resolveImport(files, file, imp.spec);
      if (!target) continue;
      const store = stores.find((s) => s.file === target);
      if (store && imp.bindings.some((b) => !b.typeOnly && usesName(own.replace(/^import .*$/gm, ''), b.local))) {
        addEdge({ kind: 'uses', source: `comp:${name}`, target: store.id, label: 'uses', origin: 'code', file, line: lineOf(src, imp.spec) ? imp.start + 1 : undefined, via: name });
        for (const b of imp.bindings) if (store.setters.includes(b.imported)) setterOf.set(b.local, store);
        for (const st of store.setters) setterOf.set(st, store);
      }
    }
    for (const imp of imports) {
      const target = resolveImport(files, file, imp.spec);
      const conn = target ? connectors.find((c) => c.file === target) : undefined;
      if (conn && imp.bindings.some((b) => !b.typeOnly && usesName(own.replace(/^import .*$/gm, ''), b.local)))
        addEdge({ kind: 'uses', source: `comp:${name}`, target: conn.id, label: 'uses', origin: 'code', file, line: imp.start + 1, via: name });
    }
    for (const imp of imports) {
      const target = resolveImport(files, file, imp.spec);
      if (!target) continue;
      for (const b of imp.bindings) {
        const api = apis.find((a) => a.file === target && a.name === b.imported);
        if (!api || b.typeOnly || !usesName(own.replace(/^import .*$/gm, ''), b.local)) continue;
        const swrRead = new RegExp(`useSWR\\([^)]*\\b${b.local}\\b`).test(own);
        const swrWrite = new RegExp(`useSWRMutation\\([\\s\\S]*?\\b${b.local}\\(`).test(own);
        const mode = (/useQuery\(/.test(own) || swrRead) && isRead(api) ? 'query' : new RegExp(`mutationFn:\\s*${b.local}\\b`).test(own) || swrWrite ? 'mutation' : isRead(api) ? 'load' : 'action';
        (usedApis.get(api.id) ?? usedApis.set(api.id, new Set()).get(api.id)!).add(mode);
        const line = lineOf(src, new RegExp(`(queryFn|mutationFn):\\s*${b.local}\\b|${b.local}\\(`));
        if (!isRead(api) && hasSubmit) addEdge({ kind: 'calls', source: eventId, target: api.id, label: 'calls', origin: 'code', file, line, via: name });
        else addEdge({ kind: isRead(api) ? 'loads' : 'calls', source: `comp:${name}`, target: api.id, label: isRead(api) ? 'loads' : 'calls', origin: 'code', file, line, via: name });
        // After it succeeds: onSuccess: setSession, or setSession(await signIn(values)).
        const success = own.match(new RegExp(`mutationFn:\\s*${b.local}\\s*,\\s*onSuccess:\\s*(\\w+)`))?.[1] ?? own.match(new RegExp(`(\\w+)\\(await ${b.local}\\(`))?.[1] ?? own.match(new RegExp(`${b.local}\\(arg\\), \\{ onSuccess: (\\w+)`))?.[1];
        const store = success ? setterOf.get(success) : undefined;
        if (store) addEdge({ kind: 'onSuccess', source: api.id, target: store.id, label: `then ${success}`, origin: 'code', file, line: lineOf(src, new RegExp(`onSuccess:\\s*${success}|${success}\\(await`)), via: name });
      }
    }

    // Wires the graph wrote.
    const regionAt = findRegion(src);
    const targets = clickTargets(src, js);
    const stepEdges = (source: string, steps: import('./region').SuccessStep[], line: number | undefined) => {
      for (const st of steps) {
        let target: string | undefined;
        if (st.type === 'store') target = stores.find((s) => s.name === st.store)?.id;
        else if (st.type === 'route') {
          target = routes.find((r) => r.name === st.route)?.id;
          if (!target) problems.push({ file, message: `${name} navigates to routes.${st.route}, which is not in ${routesFile(stack)}.` });
        } else if (st.type === 'track') target = connectors.find((c) => c.category === 'analytics')?.id;
        else if (st.type === 'toast') target = connectors.find((c) => c.category === 'toast')?.id;
        else target = apis.find((a) => a.name === st.api)?.id;
        if (target) addEdge({ kind: st.type === 'call' ? 'calls' : 'onSuccess', source, target, label: stepLabel(st), origin: 'region', file, line, via: name });
      }
    };
    region.region.forEach((w, i) => {
      const line = regionAt ? regionAt.start + 2 + i : undefined;
      if (w.kind === 'store') {
        const store = stores.find((s) => s.name === w.store);
        if (store) addEdge({ kind: 'uses', source: `comp:${name}`, target: store.id, label: 'uses', origin: 'region', file, line, via: name });
        return;
      }
      if (w.kind === 'connector') {
        const conn = connectors.find((c) => c.category === w.category);
        if (conn) addEdge({ kind: 'uses', source: `comp:${name}`, target: conn.id, label: 'uses', origin: 'region', file, line, via: name });
        else problems.push({ file, message: `${name} uses the ${w.category} connector, which this project does not have.` });
        return;
      }
      if (w.kind === 'event') {
        const id = `event:${name}:${w.name}`;
        const el = targets.find((t) => t.handler === w.name);
        nodes.push({ id, kind: 'event', label: w.name, badge: 'click', detail: [el ? `${el.tag === 'a' ? 'link' : 'button'}: ${el.text}` : 'not attached to a button yet'], file, line });
        addEdge({ kind: 'click', source: `comp:${name}`, target: id, label: 'click', origin: 'region', file, line, via: name });
        stepEdges(id, w.steps, line);
        return;
      }
      const api = apis.find((a) => a.name === w.api);
      if (!api) {
        problems.push({ file, message: `${name} is wired to ${w.api}, which no longer exists in src/api.` });
        return;
      }
      const mode = apiMode(stack, api);
      (usedApis.get(api.id) ?? usedApis.set(api.id, new Set()).get(api.id)!).add(mode);
      addEdge({ kind: isRead(api) ? 'loads' : 'calls', source: `comp:${name}`, target: api.id, label: isRead(api) ? 'loads' : 'calls', origin: 'region', file, line, via: name });
      stepEdges(api.id, w.onSuccess, line);
    });
  }

  // Pages render their blocks.
  for (const pg of pages) {
    const pageFile = pageFilePath(stack, pg.name);
    for (const c of new Set(flatBlocks(pg.blocks).map((b) => b.component))) {
      if (!comps.some((x) => x.name === c)) continue;
      addEdge({ kind: 'renders', source: `page:${pg.name}`, target: `comp:${c}`, label: 'renders', origin: 'page', file: pageFile, line: lineOf(files[pageFile] ?? '', new RegExp(`<${c}\\b|${c}\\(\\{`)) });
    }
  }

  // Badges for API calls: how they are used in this stack.
  for (const n of nodes) {
    if (n.kind !== 'api') continue;
    const api = apis.find((a) => a.id === n.id)!;
    const modes = usedApis.get(n.id);
    const mode = modes?.has('query') ? 'query' : modes?.has('mutation') ? 'mutation' : apiMode(stack, api);
    n.badge = mode === 'load' ? 'GET call' : mode === 'action' ? 'call' : mode;
    if (client) n.detail = [`${methodLine(api)} · ${client.transport === 'axios' ? 'Axios' : 'fetch'}`];
  }

  return { nodes, edges: [...edges.values()], problems };
}
