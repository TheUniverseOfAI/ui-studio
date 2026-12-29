/**
 * Reads the project graph out of the source files. Every node and wire comes
 * from code: stores from src/store, API calls from src/api, routes from
 * src/routes, components from src/blocks and the page, and wires from imports
 * and the calls each component makes. Wires the graph wrote come from the
 * graph:start region and can be removed in the graph; the rest point to your code.
 */
import { pageFilePath } from '../page-model';
import type { Project } from '../project';
import type { Stack } from '../stack';
import { apiMode, isRead, parseRegionLines, type RegionContext, type RegionWire } from './region';
import { findRegion, lineOf, ownCode, readImports, resolveImport, usesName } from './source';
import type { ApiInfo, ClientInfo, GraphEdge, GraphNode, GraphProblem, ProjectGraph, RouteInfo, StoreInfo } from './types';

export const routesFile = (s: Pick<Stack, 'type'>) => (s.type === 'react' ? 'src/routes.ts' : 'src/routes.js');
export const hooksFile = (s: Pick<Stack, 'type'>) => (s.type === 'react' ? 'src/lib/graph-hooks.ts' : 'src/lib/graph-hooks.js');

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

export function readRoutes(files: Record<string, string>, s: Pick<Stack, 'type'>): RouteInfo[] {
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

export function regionContext(p: Pick<Project, 'stack' | 'files'>, file: string): RegionContext {
  return { stack: p.stack, file, stores: readStores(p.files), apis: readApis(p.files), routes: readRoutes(p.files, p.stack), routesFile: routesFile(p.stack), hooksFile: hooksFile(p.stack) };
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
  return s.flavor === 'zustand' ? 'Zustand' : s.flavor === 'context' ? 'Context' : s.flavor === 'zustand-vanilla' ? 'Zustand vanilla' : 'Store';
}

export function analyzeProject(p: Pick<Project, 'stack' | 'files' | 'page'>): ProjectGraph {
  const { stack, files } = p;
  const nodes: GraphNode[] = [];
  const edges = new Map<string, GraphEdge>();
  const stores = readStores(files);
  const apis = readApis(files);
  const routes = readRoutes(files, stack);
  const client = readClient(files);
  const comps = componentFiles(files);
  const { list: regions, problems } = readRegions(p);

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

  // Page.
  const pageFile = pageFilePath(stack);
  const pageId = `page:${p.page.name}`;
  nodes.push({ id: pageId, kind: 'page', label: p.page.name, badge: 'page', detail: [`${p.page.blocks.length} block${p.page.blocks.length === 1 ? '' : 's'}`], file: pageFile, line: lineOf(files[pageFile] ?? '', 'canvas:start') });

  // Stores, API calls, client, routes.
  for (const s of stores) nodes.push({ id: s.id, kind: 'store', label: s.hook ?? s.storeVar ?? s.name, badge: storeBadge(s), detail: [s.fields.slice(0, 4).join(', ') + (s.fields.length > 4 ? ', …' : '')], file: s.file, line: s.line });
  const usedApis = new Map<string, Set<'query' | 'mutation' | 'load' | 'action'>>();
  for (const a of apis) nodes.push({ id: a.id, kind: 'api', label: a.name, badge: '', detail: [methodLine(a)], file: a.file, line: a.line });
  if (client) nodes.push({ id: client.id, kind: 'client', label: client.transport === 'axios' ? 'Axios client' : 'fetch client', badge: client.transport === 'axios' ? 'Axios' : 'fetch', detail: [`${client.baseUrl || '/'} · ${client.file.replace('src/', '')}`], file: client.file, line: lineOf(files[client.file], /export (async )?function request|export const client/) });
  for (const r of routes) nodes.push({ id: r.id, kind: 'route', label: r.name, badge: 'route', detail: [r.path], file: routesFile(stack), line: r.line });

  // API calls go through the client.
  if (client)
    for (const a of apis) {
      const src = files[a.file];
      if (readImports(src).some((imp) => resolveImport(files, a.file, imp.spec) === client.file)) addEdge({ kind: 'via', source: a.id, target: client.id, label: client.transport === 'axios' ? 'Axios' : 'fetch', origin: 'code', file: a.file, line: lineOf(src, /from '\.\/client/) });
    }

  // Components.
  const pageComponents = [...new Set(p.page.blocks.map((b) => b.component))];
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
      if (!target) continue;
      for (const b of imp.bindings) {
        const api = apis.find((a) => a.file === target && a.name === b.imported);
        if (!api || b.typeOnly || !usesName(own.replace(/^import .*$/gm, ''), b.local)) continue;
        const mode = /useQuery\(/.test(own) && isRead(api) ? 'query' : new RegExp(`mutationFn:\\s*${b.local}\\b`).test(own) ? 'mutation' : isRead(api) ? 'load' : 'action';
        (usedApis.get(api.id) ?? usedApis.set(api.id, new Set()).get(api.id)!).add(mode);
        const line = lineOf(src, new RegExp(`(queryFn|mutationFn):\\s*${b.local}\\b|${b.local}\\(`));
        if (!isRead(api) && hasSubmit) addEdge({ kind: 'calls', source: eventId, target: api.id, label: 'calls', origin: 'code', file, line, via: name });
        else addEdge({ kind: isRead(api) ? 'loads' : 'calls', source: `comp:${name}`, target: api.id, label: isRead(api) ? 'loads' : 'calls', origin: 'code', file, line, via: name });
        // After it succeeds: onSuccess: setSession, or setSession(await signIn(values)).
        const success = own.match(new RegExp(`mutationFn:\\s*${b.local}\\s*,\\s*onSuccess:\\s*(\\w+)`))?.[1] ?? own.match(new RegExp(`(\\w+)\\(await ${b.local}\\(`))?.[1];
        const store = success ? setterOf.get(success) : undefined;
        if (store) addEdge({ kind: 'onSuccess', source: api.id, target: store.id, label: `then ${success}`, origin: 'code', file, line: lineOf(src, new RegExp(`onSuccess:\\s*${success}|${success}\\(await`)), via: name });
      }
    }

    // Wires the graph wrote.
    const regionAt = findRegion(src);
    region.region.forEach((w, i) => {
      const line = regionAt ? regionAt.start + 2 + i : undefined;
      if (w.kind === 'store') {
        const store = stores.find((s) => s.name === w.store);
        if (store) addEdge({ kind: 'uses', source: `comp:${name}`, target: store.id, label: 'uses', origin: 'region', file, line, via: name });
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
      for (const st of w.onSuccess) {
        if (st.type === 'store') {
          const store = stores.find((s) => s.name === st.store);
          if (store) addEdge({ kind: 'onSuccess', source: api.id, target: store.id, label: `then ${st.setter}`, origin: 'region', file, line, via: name });
        } else {
          const route = routes.find((r) => r.name === st.route);
          if (route) addEdge({ kind: 'onSuccess', source: api.id, target: route.id, label: 'then navigate', origin: 'region', file, line, via: name });
          else problems.push({ file, message: `${name} navigates to routes.${st.route}, which is not in ${routesFile(stack)}.` });
        }
      }
    });
  }

  // Page renders its blocks.
  for (const c of pageComponents) {
    if (!comps.some((x) => x.name === c)) continue;
    addEdge({ kind: 'renders', source: pageId, target: `comp:${c}`, label: 'renders', origin: 'page', file: pageFile, line: lineOf(files[pageFile] ?? '', new RegExp(`<${c}\\b|${c}\\(\\{`)) });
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
