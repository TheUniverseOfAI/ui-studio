/** The choices a project is made with. They drive templates, blocks and version pinning. */
export type ProjectType = 'react' | 'js';
export type ReactVersion = '19' | '18' | '17';

/** React: Zustand or React state and Context. Pure JS: a small built-in store, Zustand (vanilla) or none. */
export type StateLib = 'zustand' | 'context' | 'store' | 'zustand-vanilla' | 'none';
/** React: TanStack Query, plain fetch or Axios. Pure JS: fetch or Axios. */
export type Fetching = 'tanstack-query' | 'fetch' | 'axios';
/** The HTTP client underneath TanStack Query. */
export type HttpClient = 'fetch' | 'axios';
/** React: React Hook Form with Zod, or controlled inputs. Pure JS: native form validation or Zod. */
export type Forms = 'rhf-zod' | 'controlled' | 'native' | 'zod';
export type WorkspaceView = 'canvas' | 'graph' | 'split';

export interface Stack {
  type: ProjectType;
  react: ReactVersion | null;
  state: StateLib;
  fetching: Fetching;
  http: HttpClient;
  forms: Forms;
}

export interface Option<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

export const reactVersions: Option<ReactVersion>[] = [
  { value: '19', label: 'React 19', hint: 'Newest: Actions, use(), ref as a prop, no forwardRef needed.' },
  { value: '18', label: 'React 18', hint: 'Widely used: createRoot, concurrent rendering, automatic batching.' },
  { value: '17', label: 'React 17', hint: 'Older apps: ReactDOM.render. Some libraries pin to older majors.' },
];

export function stateOptions(type: ProjectType): Option<StateLib>[] {
  return type === 'react'
    ? [
        { value: 'zustand', label: 'Zustand', hint: 'Small global stores with hooks.' },
        { value: 'context', label: 'React state and Context', hint: 'No extra package.' },
      ]
    : [
        { value: 'store', label: 'Small built-in store', hint: 'A 20-line store with subscribe, in your code.' },
        { value: 'zustand-vanilla', label: 'Zustand (vanilla)', hint: 'Zustand without React.' },
        { value: 'none', label: 'None', hint: 'Each block keeps its own state.' },
      ];
}

export function fetchingOptions(type: ProjectType): Option<Fetching>[] {
  return type === 'react'
    ? [
        { value: 'tanstack-query', label: 'TanStack Query', hint: 'Caching, retries and loading states.' },
        { value: 'fetch', label: 'fetch', hint: 'The browser API, with a small request helper.' },
        { value: 'axios', label: 'Axios', hint: 'An HTTP client with interceptors.' },
      ]
    : [
        { value: 'fetch', label: 'fetch', hint: 'The browser API, with a small request helper.' },
        { value: 'axios', label: 'Axios', hint: 'An HTTP client with interceptors.' },
      ];
}

export const httpOptions: Option<HttpClient>[] = [
  { value: 'fetch', label: 'on fetch' },
  { value: 'axios', label: 'on Axios' },
];

export function formsOptions(type: ProjectType): Option<Forms>[] {
  return type === 'react'
    ? [
        { value: 'rhf-zod', label: 'React Hook Form with Zod' },
        { value: 'controlled', label: 'Controlled inputs' },
      ]
    : [
        { value: 'native', label: 'Native form validation' },
        { value: 'zod', label: 'Zod' },
      ];
}

export function defaultStack(type: ProjectType = 'react', react: ReactVersion = '19'): Stack {
  return type === 'react'
    ? { type, react, state: 'zustand', fetching: 'tanstack-query', http: 'fetch', forms: 'rhf-zod' }
    : { type, react: null, state: 'store', fetching: 'fetch', http: 'fetch', forms: 'native' };
}

/** Keeps a stack valid after the type changes. */
export function normalizeStack(s: Stack): Stack {
  const d = defaultStack(s.type, s.react ?? '19');
  const pick = <T extends string>(v: T, opts: Option<T>[], fallback: T) => (opts.some((o) => o.value === v) ? v : fallback);
  return {
    type: s.type,
    react: s.type === 'react' ? s.react ?? '19' : null,
    state: pick(s.state, stateOptions(s.type), d.state),
    fetching: pick(s.fetching, fetchingOptions(s.type), d.fetching),
    http: s.fetching === 'tanstack-query' ? s.http : s.fetching === 'axios' ? 'axios' : 'fetch',
    forms: pick(s.forms, formsOptions(s.type), d.forms),
  };
}

/** Every valid stack, used by the tests to prove each block works in each variant. */
export function allStacks(): Stack[] {
  const out: Stack[] = [];
  for (const type of ['react', 'js'] as const) {
    const versions: (ReactVersion | null)[] = type === 'react' ? ['19', '18', '17'] : [null];
    for (const react of versions)
      for (const state of stateOptions(type))
        for (const fetching of fetchingOptions(type))
          for (const http of fetching.value === 'tanstack-query' ? httpOptions : [{ value: fetching.value === 'axios' ? 'axios' : 'fetch' } as Option<HttpClient>])
            for (const forms of formsOptions(type))
              out.push({ type, react, state: state.value, fetching: fetching.value, http: http.value, forms: forms.value });
  }
  return out;
}

export function describeStack(s: Stack): string {
  const label = <T extends string>(opts: Option<T>[], v: T) => opts.find((o) => o.value === v)?.label ?? v;
  const parts: string[] = [s.type === 'react' ? `React ${s.react}` : 'Pure JavaScript'];
  if (s.state !== 'none') parts.push(label(stateOptions(s.type), s.state).replace('React state and Context', 'Context'));
  parts.push(s.fetching === 'tanstack-query' ? `TanStack Query on ${s.http === 'axios' ? 'Axios' : 'fetch'}` : label(fetchingOptions(s.type), s.fetching));
  return parts.join(' · ');
}
