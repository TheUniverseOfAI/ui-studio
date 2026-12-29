/**
 * The wires the graph writes into a component, as data. They live between the
 * graph:start and graph:end comments at the top of the component, one line per
 * wire, in the project's own stack. The graph renders them from this model and
 * reads them back when you edit the code, like the Canvas does with the page.
 */
import { rel } from '../codegen';
import { isTs, type Stack } from '../stack';
import type { ApiInfo, ConnectorInfo, RouteInfo, StoreInfo } from './types';

/**
 * What runs after a call succeeds, or when an event fires: set a store, go to a
 * route, track an analytics event, show a toast, or (events only) run a call.
 */
export type SuccessStep =
  | { type: 'store'; store: string; setter: string }
  | { type: 'route'; route: string }
  | { type: 'track'; event: string }
  | { type: 'toast'; text: string }
  | { type: 'call'; api: string };

export type RegionWire =
  | { kind: 'store'; store: string }
  | { kind: 'connector'; category: string }
  | { kind: 'api'; api: string; onSuccess: SuccessStep[] }
  | { kind: 'event'; name: string; steps: SuccessStep[] };

export interface RegionContext {
  stack: Stack;
  file: string;
  stores: StoreInfo[];
  apis: ApiInfo[];
  routes: RouteInfo[];
  connectors: ConnectorInfo[];
  /** The component the region is in, for useAnalytics('Hero'). */
  component: string;
  routesFile: string;
  hooksFile: string;
}

const tq = (s: Stack) => s.type === 'react' && s.fetching === 'tanstack-query';
export const isRead = (api: ApiInfo) => api.method === 'GET';

/** How a call is wired in this stack: a TanStack query or mutation, a small hook, or a plain call. */
export function apiMode(s: Stack, api: ApiInfo): 'query' | 'mutation' | 'load' | 'action' {
  if (tq(s)) return isRead(api) ? 'query' : 'mutation';
  return isRead(api) ? 'load' : 'action';
}

const stateVar = (store: string) => `${store}State`;

const quote = (t: string) => t.replace(/['\\\n]/g, ' ');

function stepCode(ctx: RegionContext, st: SuccessStep, js: boolean): string {
  if (st.type === 'route') return `navigate(routes.${st.route});`;
  if (st.type === 'track') return `analytics.track('${quote(st.event)}');`;
  if (st.type === 'toast') return `toast.show('${quote(st.text)}');`;
  if (st.type === 'call') {
    if (js) return `void ${st.api}Action();`;
    return tq(ctx.stack) ? `${st.api}Mutation.mutate();` : `void ${st.api}Action.run(undefined);`;
  }
  return js ? `${st.setter}(data);` : `${stateVar(st.store)}.${st.setter}(data);`;
}

function successBody(ctx: RegionContext, steps: SuccessStep[], js: boolean): string {
  return steps.map((st) => stepCode(ctx, st, js)).join(' ');
}

/** The hook or getter line for a connector, e.g. const analytics = useAnalytics('Hero'). */
function connectorLine(ctx: RegionContext, category: string, js: boolean): string {
  const c = ctx.connectors.find((x) => x.category === category);
  const fn = c ? (js ? c.getter : c.hook) : js ? `get${cap(category)}` : `use${cap(category)}`;
  const arg = c?.arg === 'component' ? `'${ctx.component}'` : c?.arg === 'channel' ? `'${ctx.component[0].toLowerCase()}${ctx.component.slice(1)}'` : c?.arg === 'collection' ? "'items'" : '';
  return `const ${c?.varName ?? category} = ${fn}(${arg});`;
}

/** One line of code per wire. */
export function renderRegionLines(ctx: RegionContext, wires: RegionWire[]): string[] {
  const js = ctx.stack.type === 'js';
  return wires.map((w) => {
    if (w.kind === 'store') {
      const store = ctx.stores.find((s) => s.name === w.store);
      return js ? `const ${stateVar(w.store)} = ${store?.storeVar ?? `${w.store}Store`}.get();` : `const ${stateVar(w.store)} = ${store?.hook ?? `use${cap(w.store)}`}();`;
    }
    if (w.kind === 'connector') return connectorLine(ctx, w.category, js);
    if (w.kind === 'event') {
      // A step that navigates replaces the link's own href, so the click stops it.
      const goes = w.steps.some((st) => st.type === 'route');
      const body = (goes ? 'event.preventDefault(); ' : '') + successBody(ctx, w.steps, js);
      const param = goes ? (isTs(ctx.stack) ? 'event: { preventDefault: () => void }' : 'event') : '';
      return `const ${w.name} = (${param}) => {${body.trim() ? ` ${body.trim()} ` : ''}};`;
    }
    const api = ctx.apis.find((a) => a.name === w.api);
    const read = api ? isRead(api) : false;
    const body = successBody(ctx, w.onSuccess, js);
    if (js) {
      if (read) return `const ${w.api}Data = ${w.api}();`;
      const call = api && !api.takesInput ? `${w.api}()` : `${w.api}(input)`;
      return body ? `const ${w.api}Action = (input) => ${call}.then((data) => { ${body} return data; });` : `const ${w.api}Action = (input) => ${call};`;
    }
    if (tq(ctx.stack)) {
      if (read) return `const ${w.api}Query = useQuery({ queryKey: ['${w.api}'], queryFn: ${w.api} });`;
      return `const ${w.api}Mutation = useMutation({ mutationFn: ${w.api}${body ? `, onSuccess: (data) => { ${body} }` : ''} });`;
    }
    if (read) return `const ${w.api}Data = useLoad(${w.api});`;
    return `const ${w.api}Action = useAction(${w.api}${body ? `, { onSuccess: (data) => { ${body} } }` : ''});`;
  });
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function parseSteps(body: string | undefined, js: boolean): SuccessStep[] | null {
  if (!body) return [];
  const steps: SuccessStep[] = [];
  for (const raw of body.split(';')) {
    const st = raw.trim();
    if (!st || st === 'return data' || st === 'event.preventDefault()') continue;
    let m = st.match(/^navigate\(routes\.(\w+)\)$/);
    if (m) {
      steps.push({ type: 'route', route: m[1] });
      continue;
    }
    if ((m = st.match(/^analytics\.track\('([^']*)'\)$/))) {
      steps.push({ type: 'track', event: m[1] });
      continue;
    }
    if ((m = st.match(/^toast\.show\('([^']*)'\)$/))) {
      steps.push({ type: 'toast', text: m[1] });
      continue;
    }
    if ((m = st.match(/^(\w+)Mutation\.mutate\(\)$/) ?? st.match(/^void (\w+)Action\.run\(undefined\)$/) ?? st.match(/^void (\w+)Action\(\)$/))) {
      steps.push({ type: 'call', api: m[1] });
      continue;
    }
    m = js ? st.match(/^()(\w+)\(data\)$/) : st.match(/^(\w+)State\.(\w+)\(data\)$/);
    if (m) {
      steps.push({ type: 'store', store: m[1], setter: m[2] });
      continue;
    }
    return null;
  }
  return steps;
}

function fillStores(ctx: RegionContext, steps: SuccessStep[], js: boolean) {
  if (js) for (const st of steps) if (st.type === 'store') st.store = ctx.stores.find((s) => s.setters.includes(st.setter))?.name ?? '';
}

export type ParsedRegion = { ok: true; wires: RegionWire[] } | { ok: false; reason: string; wires: RegionWire[] };

/** Reads the wires back from the region's lines. Store names for JS setters are filled in from the stores. */
export function parseRegionLines(ctx: RegionContext, body: string[]): ParsedRegion {
  const js = ctx.stack.type === 'js';
  const wires: RegionWire[] = [];
  const bad: string[] = [];
  for (const line of body) {
    if (line.startsWith('//')) continue;
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^const (on\w+) = \((?:event(?:: \{ preventDefault: \(\) => void \})?)?\) => \{(?: (.*) )?\};$/))) {
      const steps = parseSteps(m[2], js);
      if (steps) {
        fillStores(ctx, steps, js);
        wires.push({ kind: 'event', name: m[1], steps });
        continue;
      }
    }
    if ((m = line.match(/^const (\w+) = ((?:use|get)\w+)\((?:'[^']*')?\);$/)) && !m[1].endsWith('State')) {
      const c = ctx.connectors.find((x) => x.varName === m![1] && (js ? x.getter : x.hook) === m![2]);
      if (c) {
        wires.push({ kind: 'connector', category: c.category });
        continue;
      }
    }
    if ((m = js ? line.match(/^const (\w+)State = (\w+)\.get\(\);$/) : line.match(/^const (\w+)State = (use\w+)\(\);$/))) {
      wires.push({ kind: 'store', store: m[1] });
      continue;
    }
    if ((m = line.match(/^const (\w+)Query = useQuery\(\{ queryKey: \['\w+'\], queryFn: (\w+) \}\);$/)) || (m = line.match(/^const (\w+)Data = (?:useLoad\((\w+)\)|(\w+)\(\));$/))) {
      wires.push({ kind: 'api', api: m[2] ?? m[3] ?? m[1], onSuccess: [] });
      continue;
    }
    m =
      line.match(/^const (\w+)Mutation = useMutation\(\{ mutationFn: (\w+)(?:, onSuccess: \(data\) => \{ (.*) \})? \}\);$/) ??
      line.match(/^const (\w+)Action = useAction\((\w+)(?:, \{ onSuccess: \(data\) => \{ (.*) \} \})?\);$/) ??
      line.match(/^const (\w+)Action = \(input\) => (\w+)\((?:input)?\)(?:\.then\(\(data\) => \{ (.*) \}\))?;$/);
    if (m) {
      const steps = parseSteps(m[3], js);
      if (steps) {
        fillStores(ctx, steps, js);
        wires.push({ kind: 'api', api: m[2], onSuccess: steps });
        continue;
      }
    }
    bad.push(line);
  }
  if (bad.length) return { ok: false, reason: `The graph could not read this line between graph:start and graph:end: ${bad[0].slice(0, 90)}`, wires };
  return { ok: true, wires };
}

/** The imports the region's lines need, by specifier. */
export function regionImports(ctx: RegionContext, wires: RegionWire[]): Map<string, Set<string>> {
  const js = ctx.stack.type === 'js';
  const out = new Map<string, Set<string>>();
  const add = (spec: string, name: string) => (out.get(spec) ?? out.set(spec, new Set()).get(spec)!).add(name);
  const relTo = (target: string) => rel(ctx.file, target, js);
  const stepImports = (steps: SuccessStep[]) => {
    for (const st of steps) {
      if (st.type === 'route') {
        add(relTo(ctx.routesFile), 'navigate');
        add(relTo(ctx.routesFile), 'routes');
      } else if (st.type === 'store' && js) {
        const store = ctx.stores.find((s) => s.name === st.store);
        if (store) add(relTo(store.file), st.setter);
      }
    }
  };
  for (const w of wires) {
    if (w.kind === 'store') {
      const store = ctx.stores.find((s) => s.name === w.store);
      if (store) add(relTo(store.file), (js ? store.storeVar : store.hook) ?? '');
      continue;
    }
    if (w.kind === 'connector') {
      const c = ctx.connectors.find((x) => x.category === w.category);
      if (c) add(relTo(c.file), js ? c.getter : c.hook);
      continue;
    }
    if (w.kind === 'event') {
      stepImports(w.steps);
      continue;
    }
    const api = ctx.apis.find((a) => a.name === w.api);
    if (!api) continue;
    add(relTo(api.file), api.name);
    const mode = apiMode(ctx.stack, api);
    if (mode === 'query') add('@tanstack/react-query', 'useQuery');
    if (mode === 'mutation') add('@tanstack/react-query', 'useMutation');
    if (mode === 'load' && !js) add(relTo(ctx.hooksFile), 'useLoad');
    if (mode === 'action' && !js) add(relTo(ctx.hooksFile), 'useAction');
    stepImports(w.onSuccess);
  }
  for (const [k, v] of out) {
    v.delete('');
    if (!v.size) out.delete(k);
  }
  return out;
}

const uniqSteps = (steps: SuccessStep[]) => {
  const seen = new Set<string>();
  return steps.filter((st) => (seen.has(JSON.stringify(st)) ? false : (seen.add(JSON.stringify(st)), true)));
};

/**
 * Puts the lines in an order that runs: store reads and connectors first, then
 * calls, then events, which use the variables above them. A React store a step
 * writes, a connector a step uses, and a call an event runs are added if missing.
 */
export function normalizeWires(wires: RegionWire[], js: boolean): RegionWire[] {
  const out: RegionWire[] = [];
  const seenStore = new Set<string>();
  const seenConn = new Set<string>();
  const seenApi = new Set<string>();
  const seenEvent = new Set<string>();
  const neededStores = new Set<string>();
  const neededConn = new Set<string>();
  const neededApis = new Set<string>();
  const allSteps = wires.flatMap((w) => (w.kind === 'api' ? w.onSuccess : w.kind === 'event' ? w.steps : []));
  for (const st of allSteps) {
    if (st.type === 'store' && !js) neededStores.add(st.store);
    if (st.type === 'track') neededConn.add('analytics');
    if (st.type === 'toast') neededConn.add('toast');
    if (st.type === 'call') neededApis.add(st.api);
  }
  for (const w of wires) if (w.kind === 'store' && !seenStore.has(w.store)) (seenStore.add(w.store), out.push(w));
  for (const s of neededStores) if (!seenStore.has(s)) (seenStore.add(s), out.push({ kind: 'store', store: s }));
  for (const w of wires) if (w.kind === 'connector' && !seenConn.has(w.category)) (seenConn.add(w.category), out.push(w));
  for (const c of neededConn) if (!seenConn.has(c)) (seenConn.add(c), out.push({ kind: 'connector', category: c }));
  for (const w of wires) {
    if (w.kind !== 'api' || seenApi.has(w.api)) continue;
    seenApi.add(w.api);
    out.push({ ...w, onSuccess: uniqSteps(w.onSuccess) });
  }
  for (const a of neededApis) if (!seenApi.has(a)) (seenApi.add(a), out.push({ kind: 'api', api: a, onSuccess: [] }));
  for (const w of wires) {
    if (w.kind !== 'event' || seenEvent.has(w.name)) continue;
    seenEvent.add(w.name);
    out.push({ ...w, steps: uniqSteps(w.steps) });
  }
  return out;
}
