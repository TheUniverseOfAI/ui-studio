/**
 * The wires the graph writes into a component, as data. They live between the
 * graph:start and graph:end comments at the top of the component, one line per
 * wire, in the project's own stack. The graph renders them from this model and
 * reads them back when you edit the code, like the Canvas does with the page.
 */
import { rel } from '../codegen';
import type { Stack } from '../stack';
import type { ApiInfo, RouteInfo, StoreInfo } from './types';

export type SuccessStep = { type: 'store'; store: string; setter: string } | { type: 'route'; route: string };

export type RegionWire = { kind: 'store'; store: string } | { kind: 'api'; api: string; onSuccess: SuccessStep[] };

export interface RegionContext {
  stack: Stack;
  file: string;
  stores: StoreInfo[];
  apis: ApiInfo[];
  routes: RouteInfo[];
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

function successBody(steps: SuccessStep[], js: boolean): string {
  return steps
    .map((st) => {
      if (st.type === 'route') return `navigate(routes.${st.route});`;
      return js ? `${st.setter}(data);` : `${stateVar(st.store)}.${st.setter}(data);`;
    })
    .join(' ');
}

/** One line of code per wire. */
export function renderRegionLines(ctx: RegionContext, wires: RegionWire[]): string[] {
  const js = ctx.stack.type === 'js';
  return wires.map((w) => {
    if (w.kind === 'store') {
      const store = ctx.stores.find((s) => s.name === w.store);
      return js ? `const ${stateVar(w.store)} = ${store?.storeVar ?? `${w.store}Store`}.get();` : `const ${stateVar(w.store)} = ${store?.hook ?? `use${cap(w.store)}`}();`;
    }
    const api = ctx.apis.find((a) => a.name === w.api);
    const read = api ? isRead(api) : false;
    const body = successBody(w.onSuccess, js);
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
    if (!st || st === 'return data') continue;
    let m = st.match(/^navigate\(routes\.(\w+)\)$/);
    if (m) {
      steps.push({ type: 'route', route: m[1] });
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

export type ParsedRegion = { ok: true; wires: RegionWire[] } | { ok: false; reason: string; wires: RegionWire[] };

/** Reads the wires back from the region's lines. Store names for JS setters are filled in from the stores. */
export function parseRegionLines(ctx: RegionContext, body: string[]): ParsedRegion {
  const js = ctx.stack.type === 'js';
  const wires: RegionWire[] = [];
  const bad: string[] = [];
  for (const line of body) {
    if (line.startsWith('//')) continue;
    let m: RegExpMatchArray | null;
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
        if (js)
          for (const st of steps) if (st.type === 'store') st.store = ctx.stores.find((s) => s.setters.includes(st.setter))?.name ?? '';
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
  for (const w of wires) {
    if (w.kind === 'store') {
      const store = ctx.stores.find((s) => s.name === w.store);
      if (store) add(relTo(store.file), (js ? store.storeVar : store.hook) ?? '');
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
    for (const st of w.onSuccess) {
      if (st.type === 'route') {
        add(relTo(ctx.routesFile), 'navigate');
        add(relTo(ctx.routesFile), 'routes');
      } else if (js) {
        const store = ctx.stores.find((s) => s.name === st.store);
        if (store) add(relTo(store.file), st.setter);
      }
    }
  }
  for (const [k, v] of out) {
    v.delete('');
    if (!v.size) out.delete(k);
  }
  return out;
}

/** A React store read must sit before any mutation that writes it, so the variable exists. */
export function normalizeWires(wires: RegionWire[], js: boolean): RegionWire[] {
  const out: RegionWire[] = [];
  const seenStore = new Set<string>();
  const seenApi = new Set<string>();
  const needed = new Set<string>();
  if (!js) for (const w of wires) if (w.kind === 'api') for (const st of w.onSuccess) if (st.type === 'store') needed.add(st.store);
  for (const w of wires) if (w.kind === 'store' && !seenStore.has(w.store)) (seenStore.add(w.store), out.push(w));
  for (const s of needed) if (!seenStore.has(s)) (seenStore.add(s), out.push({ kind: 'store', store: s }));
  for (const w of wires) {
    if (w.kind !== 'api' || seenApi.has(w.api)) continue;
    seenApi.add(w.api);
    const seen = new Set<string>();
    out.push({ ...w, onSuccess: w.onSuccess.filter((st) => (seen.has(JSON.stringify(st)) ? false : (seen.add(JSON.stringify(st)), true))) });
  }
  return out;
}
