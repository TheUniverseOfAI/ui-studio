/** The choices a project is made with. They drive templates, blocks and version pinning. */
export type ProjectType = 'react' | 'js';
export type ReactVersion = '19' | '18' | '17';

/** React: Zustand, Redux Toolkit or React state and Context. Pure JS: a small built-in store, Zustand (vanilla) or none. */
export type StateLib = 'zustand' | 'redux' | 'context' | 'store' | 'zustand-vanilla' | 'none';
/** React: TanStack Query, SWR, plain fetch or Axios. Pure JS: fetch or Axios. */
export type Fetching = 'tanstack-query' | 'swr' | 'fetch' | 'axios';
/** The HTTP client underneath TanStack Query or SWR. */
export type HttpClient = 'fetch' | 'axios';
/** React: React Router (hash URLs, so the preview and a static host both work) or none. Pure JS: a small hash router or none. */
export type Routing = 'react-router' | 'hash' | 'none';

/** App-wide features written into the project at setup. */
export interface Features {
  /** An error boundary around the app with a friendly error screen, reporting to monitoring when it is set up. */
  errorBoundary: boolean;
  /** Toast messages: a small notify service and a toaster that blocks and the graph can call. */
  toasts: boolean;
  /** Light, dark or system theme, saved in the browser, with a switch block. */
  theme: boolean;
  /** Pages that need a signed-in user send visitors to sign in first. Needs a router and a store. */
  authGuard: boolean;
  /** Vitest with Testing Library (DOM tests for pure JS), with a first test. */
  tests: boolean;
}

/** Outside services a real app wires in. Each is a provider id from the connectors catalog, or absent for none. */
export type ConnectorCategory = 'auth' | 'data' | 'payments' | 'email' | 'analytics' | 'monitoring' | 'flags' | 'uploads' | 'realtime';
export type Connectors = Partial<Record<ConnectorCategory, string>>;
/** React: React Hook Form with Zod, or controlled inputs. Pure JS: native form validation or Zod. */
export type Forms = 'rhf-zod' | 'controlled' | 'native' | 'zod';
export type WorkspaceView = 'canvas' | 'graph' | 'split';
/** React projects are written in TypeScript (TSX) or JavaScript (JSX). Pure JS projects are always JavaScript. */
export type Language = 'ts' | 'js';
/** The look of the generated app: one of three styles, each with light and dark. */
export type AppStyle = 'clean' | 'console' | 'editorial';
/** The package manager the project and its pipeline use. */
export type PackageManager = 'npm' | 'pnpm' | 'yarn';

export interface Stack {
  type: ProjectType;
  react: ReactVersion | null;
  state: StateLib;
  fetching: Fetching;
  http: HttpClient;
  forms: Forms;
  /** React only. Missing means TypeScript. Read with langOf(). */
  lang?: Language;
  /** Missing means the clean style. Read with styleOf(). */
  style?: AppStyle;
  /** Missing on projects made before routing was a choice: read with routingOf(). */
  routing?: Routing;
  features?: Partial<Features>;
  connectors?: Connectors;
  /** Missing means npm. Read with pmOf(). */
  pm?: PackageManager;
}

export const langOf = (s: Pick<Stack, 'type' | 'lang'>): Language => (s.type === 'react' ? (s.lang ?? 'ts') : 'js');
export const isTs = (s: Pick<Stack, 'type' | 'lang'>) => langOf(s) === 'ts';
/** File extension of components and pages: tsx, jsx or js. */
export const compExt = (s: Pick<Stack, 'type' | 'lang'>) => (s.type === 'react' ? (isTs(s) ? 'tsx' : 'jsx') : 'js');
/** File extension of plain modules: ts or js. */
export const modExt = (s: Pick<Stack, 'type' | 'lang'>) => (isTs(s) ? 'ts' : 'js');
/** Maps a path written for TypeScript to this project's language: .tsx -> .jsx and .ts -> .js in a JavaScript React project. */
export const srcPath = (s: Pick<Stack, 'type' | 'lang'>, path: string) => (s.type === 'react' && !isTs(s) ? path.replace(/\.tsx$/, '.jsx').replace(/\.ts$/, '.js') : path);
export const styleOf = (s: Pick<Stack, 'style'>): AppStyle => s.style ?? 'clean';
export const pmOf = (s: Pick<Stack, 'pm'>): PackageManager => s.pm ?? 'npm';

export const packageManagerOptions: Option<PackageManager>[] = [
  { value: 'npm', label: 'npm', hint: 'Comes with Node. package-lock.json, npm ci in the pipeline.' },
  { value: 'pnpm', label: 'pnpm', hint: 'Fast and strict about undeclared packages. pnpm-lock.yaml.' },
  { value: 'yarn', label: 'Yarn', hint: 'Yarn 4 through Corepack, with a node_modules folder. yarn.lock.' },
];

export const languageOptions: Option<Language>[] = [
  { value: 'ts', label: 'TypeScript', hint: 'TSX with strict type checking, and a tsconfig.json tuned to the React version.' },
  { value: 'js', label: 'JavaScript', hint: 'JSX with no build-time types. A jsconfig.json still gives the editor its hints.' },
];

export const styleOptions: Option<AppStyle>[] = [
  { value: 'clean', label: 'Clean SaaS', hint: 'Light first, blue, 8 px corners, Inter.' },
  { value: 'console', label: 'Dark Console', hint: 'Dark first, violet and teal, 12 px corners, mono details.' },
  { value: 'editorial', label: 'Warm Editorial', hint: 'Off-white, orange, square corners, serif headings.' },
];

export const NO_FEATURES: Features = { errorBoundary: false, toasts: false, theme: false, authGuard: false, tests: false };

export const routingOf = (s: Pick<Stack, 'routing'>): Routing => s.routing ?? 'none';
export const featuresOf = (s: Pick<Stack, 'features'>): Features => ({ ...NO_FEATURES, ...(s.features ?? {}) });
export const connectorsOf = (s: Pick<Stack, 'connectors'>): Connectors => Object.fromEntries(Object.entries(s.connectors ?? {}).filter(([, v]) => v && v !== 'none')) as Connectors;
export const hasRouter = (s: Pick<Stack, 'routing'>) => routingOf(s) !== 'none';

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
        { value: 'redux', label: 'Redux Toolkit', hint: 'Slices, a typed store and React Redux hooks. Common in larger teams.' },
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
        { value: 'swr', label: 'SWR', hint: 'Stale-while-revalidate hooks: useSWR and useSWRMutation.' },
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

export function routingOptions(type: ProjectType): Option<Routing>[] {
  return type === 'react'
    ? [
        { value: 'react-router', label: 'React Router', hint: 'Pages with a hash router, so links work in the preview and on any static host. The version follows React.' },
        { value: 'none', label: 'None', hint: 'One page. You can add a router later.' },
      ]
    : [
        { value: 'hash', label: 'Small hash router', hint: 'A 30-line router in your code: #/path shows a page.' },
        { value: 'none', label: 'None', hint: 'One page.' },
      ];
}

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

/** The base stack, without routing, features or connectors. Tests and older projects use this shape. */
export function defaultStack(type: ProjectType = 'react', react: ReactVersion = '19'): Stack {
  return type === 'react'
    ? { type, react, state: 'zustand', fetching: 'tanstack-query', http: 'fetch', forms: 'rhf-zod' }
    : { type, react: null, state: 'store', fetching: 'fetch', http: 'fetch', forms: 'native' };
}

/** What the New project screen starts with: the base stack plus a router and the everyday app features. */
export function defaultSetup(type: ProjectType = 'react', react: ReactVersion = '19'): Stack {
  return { ...defaultStack(type, react), ...(type === 'react' ? { lang: 'ts' as const } : {}), style: 'clean', routing: type === 'react' ? 'react-router' : 'hash', features: { errorBoundary: true, toasts: true, theme: true, authGuard: false, tests: true }, connectors: {}, pm: 'npm' };
}

/** Why a feature cannot be on with this stack, or null. */
export function featureProblem(s: Stack, f: keyof Features): string | null {
  if (f === 'authGuard') {
    if (!hasRouter(s)) return 'Needs a router, so there are pages to guard.';
    if (s.state === 'none') return 'Needs a store to hold the session.';
  }
  return null;
}

/** Keeps a stack valid after the type changes. */
export function normalizeStack(s: Stack): Stack {
  const d = defaultStack(s.type, s.react ?? '19');
  const pick = <T extends string>(v: T, opts: Option<T>[], fallback: T) => (opts.some((o) => o.value === v) ? v : fallback);
  const out: Stack = {
    type: s.type,
    react: s.type === 'react' ? s.react ?? '19' : null,
    state: pick(s.state, stateOptions(s.type), d.state),
    fetching: pick(s.fetching, fetchingOptions(s.type), d.fetching),
    http: s.fetching === 'tanstack-query' || s.fetching === 'swr' ? s.http : s.fetching === 'axios' ? 'axios' : 'fetch',
    forms: pick(s.forms, formsOptions(s.type), d.forms),
  };
  if (s.type === 'react' && s.lang !== undefined) out.lang = s.lang === 'js' ? 'js' : 'ts';
  if (s.style !== undefined) out.style = styleOptions.some((o) => o.value === s.style) ? s.style : 'clean';
  if (s.routing !== undefined) out.routing = pick(s.routing, routingOptions(s.type), s.type === 'react' ? 'react-router' : 'hash');
  if (s.features !== undefined) {
    const f = { ...featuresOf(s) };
    for (const k of Object.keys(f) as (keyof Features)[]) if (f[k] && featureProblem(out, k)) f[k] = false;
    out.features = f;
  }
  if (s.connectors !== undefined) out.connectors = { ...s.connectors };
  if (s.pm !== undefined) out.pm = packageManagerOptions.some((o) => o.value === s.pm) ? s.pm : 'npm';
  return out;
}

/** Every valid stack, used by the tests to prove each block works in each variant. */
export function allStacks(): Stack[] {
  const out: Stack[] = [];
  for (const type of ['react', 'js'] as const) {
    const versions: (ReactVersion | null)[] = type === 'react' ? ['19', '18', '17'] : [null];
    for (const react of versions)
      for (const state of stateOptions(type))
        for (const fetching of fetchingOptions(type))
          for (const http of fetching.value === 'tanstack-query' || fetching.value === 'swr' ? httpOptions : [{ value: fetching.value === 'axios' ? 'axios' : 'fetch' } as Option<HttpClient>])
            for (const forms of formsOptions(type))
              out.push({ type, react, state: state.value, fetching: fetching.value, http: http.value, forms: forms.value });
  }
  return out;
}

export function describeStack(s: Stack): string {
  const label = <T extends string>(opts: Option<T>[], v: T) => opts.find((o) => o.value === v)?.label ?? v;
  const parts: string[] = [s.type === 'react' ? `React ${s.react}${s.lang === 'js' ? ' (JavaScript)' : ''}` : 'Pure JavaScript'];
  if (s.state !== 'none') parts.push(label(stateOptions(s.type), s.state).replace('React state and Context', 'Context'));
  parts.push(s.fetching === 'tanstack-query' || s.fetching === 'swr' ? `${s.fetching === 'swr' ? 'SWR' : 'TanStack Query'} on ${s.http === 'axios' ? 'Axios' : 'fetch'}` : label(fetchingOptions(s.type), s.fetching));
  if (routingOf(s) !== 'none') parts.push(routingOf(s) === 'react-router' ? 'React Router' : 'hash router');
  return parts.join(' · ');
}
