/**
 * Starter files for a new project, written for its stack. Everything here is
 * plain source the user owns; nothing is hidden behind UI Studio.
 */
import tokensCss from '@ui-studio/tokens/tokens.css?raw';
import starterCss from '@ui-studio/tokens/starter.css?raw';
import { gen, lines, type GenContext } from './codegen';
import { connectorFiles, envExample } from './connectors/generate';
import { activeConnectors } from './connectors/catalog';
import { emptyPage, renderPageFile } from './page-model';
import { packageJson, routerPackage } from './pinning';
import { errorBoundaryFiles, requireAuthFiles, testFiles, themeFiles, toastFiles } from './setup/features';
import { notFoundSource, routerFileTs, routerSource, routesFileTs, routesSource } from './setup/router';
import { STYLES, styleCss } from './setup/styles';
import { featuresOf, hasRouter, isTs, pmOf, styleOf, type Stack } from './stack';
import { adaptFiles } from './to-js';
import { securityFiles } from './setup/security';

export type Files = Record<string, string>;

export function entryFile(s: Pick<Stack, 'type' | 'lang'>): string {
  return s.type === 'react' ? (isTs(s) ? 'src/main.tsx' : 'src/main.jsx') : 'src/main.js';
}

export function createProjectFiles(name: string, s: Stack): Files {
  const g = gen(s);
  const f = featuresOf(s);
  const router = hasRouter(s);
  const files: Files = {};
  files['package.json'] = packageJson(name, s);
  if (pmOf(s) === 'yarn') files['.yarnrc.yml'] = '# Yarn 4 with a node_modules folder, which Vite and Playwright expect.\nnodeLinker: node-modules\n';
  files['index.html'] = indexHtml(name, g);
  files['README.md'] = readme(name, g);
  files['.gitignore'] = ['node_modules', 'dist', 'coverage', '.env.local', '.env.*.local', ''].join('\n');
  files['.env.example'] = envExample(s);
  files['src/styles.css'] = `${tokensCss.trim()}\n\n${styleCss(styleOf(s))}\n\n${starterCss.trim()}\n`;
  Object.assign(files, connectorFiles(s));
  Object.assign(files, securityFiles(s));
  if (g.react) {
    files[isTs(s) ? 'tsconfig.json' : 'jsconfig.json'] = isTs(s) ? tsconfig(s) : jsconfig(s);
    files['src/main.tsx'] = reactMain(g);
    files['src/App.tsx'] = reactApp(g);
    if (g.tq) files['src/lib/queryClient.ts'] = queryClient();
    if (s.state === 'zustand') files['src/store/session.ts'] = zustandSession();
    if (s.state === 'context') files['src/store/SessionContext.tsx'] = contextSession();
    if (s.state === 'redux') Object.assign(files, reduxFiles());
  } else {
    files['jsconfig.json'] = jsconfig(s);
    files['src/main.js'] = jsMain(s);
    files['src/lib/dom.js'] = domHelper();
    if (s.state === 'store') {
      files['src/lib/store.js'] = tinyStore();
      files['src/store/session.js'] = jsSession('store');
    }
    if (s.state === 'zustand-vanilla') files['src/store/session.js'] = jsSession('zustand-vanilla');
  }
  if (f.toasts) Object.assign(files, toastFiles(s));
  if (f.theme) Object.assign(files, themeFiles(s));
  if (f.errorBoundary) Object.assign(files, errorBoundaryFiles(s));
  if (f.authGuard) Object.assign(files, requireAuthFiles(s));
  Object.assign(files, testFiles(s));
  if (router) {
    const home = { page: 'Home', route: 'home', path: '/' };
    files[routesFileTs(s)] = routesSource(s, [home], []);
    files[routerFileTs(s)] = routerSource(s, [home]);
    files[`src/pages/NotFound.${g.react ? 'tsx' : 'js'}`] = notFoundSource(s);
  }
  files[`src/api/client.${g.mod}`] = apiClient(g);
  files[`src/api/mock.${g.mod}`] = apiMock(g);
  files[`src/pages/Home.${g.react ? 'tsx' : 'js'}`] = renderPageFile({ type: s.type }, emptyPage());
  return adaptFiles(s, files);
}

/** tsconfig.json for a TypeScript React project, tuned to its React version. */
export function tsconfig(s: Stack): string {
  const v = s.react ?? '19';
  const target = v === '17' ? 'ES2020' : v === '18' ? 'ES2022' : 'ES2023';
  const why: Record<string, string> = {
    '19': 'React 19: ES2023 output for evergreen browsers; ref is a normal prop and the JSX transform needs no React import.',
    '18': 'React 18: ES2022 output; createRoot and the automatic JSX runtime.',
    '17': 'React 17: ES2020 output for older browsers; ReactDOM.render needs the default import, so esModuleInterop is on.',
  };
  const opts: [string, unknown, string?][] = [
    ['target', target, 'Language level Vite hands to esbuild'],
    ['lib', [target, 'DOM', 'DOM.Iterable']],
    ['module', 'ESNext'],
    ['moduleResolution', 'bundler', 'Resolve imports the way Vite does'],
    ['jsx', 'react-jsx', 'The automatic runtime: no React import in every file'],
    ['strict', true],
    ['noEmit', true, 'Vite builds; tsc only checks'],
    ['isolatedModules', true, 'Each file must compile on its own, as esbuild does'],
    ['skipLibCheck', true],
    ['useDefineForClassFields', true],
    ['noFallthroughCasesInSwitch', true],
    ['forceConsistentCasingInFileNames', true],
    ['resolveJsonModule', true],
    ...(v === '17' ? ([['esModuleInterop', true], ['allowSyntheticDefaultImports', true]] as [string, unknown][]) : []),
  ];
  return [
    `// ${why[v]}`,
    '{',
    '  "compilerOptions": {',
    ...opts.map(([k, val, note], i) => `    ${JSON.stringify(k)}: ${JSON.stringify(val).replace(/,/g, ', ')}${i < opts.length - 1 ? ',' : ''}${note ? ` // ${note}` : ''}`),
    '  },',
    '  "include": ["src"]',
    '}',
    '',
  ].join('\n');
}

/** jsconfig.json: no build-time checks, but the editor still resolves imports and JSX. */
export function jsconfig(s: Stack): string {
  const react = s.type === 'react';
  return JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', ...(react ? { jsx: 'react-jsx' } : {}), checkJs: false }, include: ['src'] }, null, 2) + '\n';
}

function indexHtml(name: string, g: GenContext): string {
  const style = STYLES[styleOf(g.s)];
  return lines(
    '<!doctype html>',
    `<html lang="en" data-theme="${style.firstTheme}">`,
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${name.replace(/[<>&]/g, '')}</title>`,
    '    <link rel="preconnect" href="https://fonts.googleapis.com" />',
    `    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?${style.fonts}&display=swap" />`,
    '  </head>',
    '  <body>',
    '    <div id="root"></div>',
    `    <script type="module" src="/${entryFile(g.s)}"></script>`,
    '  </body>',
    '</html>',
    '',
  );
}

function readme(name: string, g: GenContext): string {
  const s = g.s;
  const conns = activeConnectors(s);
  const f = featuresOf(s);
  const pm = pmOf(s);
  return lines(
    `# ${name}`,
    '',
    'Made with UI Studio. The code is plain and yours: run it anywhere.',
    '',
    '```sh',
    pm === 'yarn' ? 'corepack enable   # once, so yarn is the pinned version' : pm === 'pnpm' ? 'corepack enable   # once, so pnpm is the pinned version' : false,
    `${pm} install`,
    'cp .env.example .env.local   # then fill in the keys you use',
    `${pm === 'npm' ? 'npm run' : pm} dev`,
    f.tests ? `${pm} test` : false,
    '```',
    '',
    '## Where things are',
    '',
    '- `src/pages/` holds pages. The list of blocks between `canvas:start` and `canvas:end` is kept in sync with the Canvas.',
    hasRouter(s) && `- \`src/routes\` lists where the app can go, and \`src/router\` which page each path shows${s.type === 'react' ? ` (${routerPackage(s.react)}, hash URLs)` : ' (a small hash router)'}.`,
    '- `src/blocks/` holds the blocks you inserted. Change them freely.',
    `- \`src/api/\` talks to your backend. \`mock.${g.mod}\` answers in the preview until you set \`USE_MOCKS\` to false in \`client.${g.mod}\`.`,
    conns.length > 0 && '- `src/connectors/` holds the outside services. Each one uses a stand-in until its keys are in `.env.local`.',
    '- `src/config/env` reads the `VITE_` settings. Only public client keys go there; secrets stay on your server.',
    '- `security.config` holds the Content Security Policy and security headers. `build` adds the policy to `index.html` and writes `dist/_headers` (Netlify and Cloudflare Pages send it as real headers; on other hosts set the same headers in their config).',
    '',
    conns.length > 0 && '## Connectors',
    conns.length > 0 && '',
    ...conns.map(({ cat, provider }) => `- **${cat.title}: ${provider.label}.** ${provider.hint}${provider.env.length ? ` Keys: ${provider.env.map((k) => `\`${k.name}\``).join(', ')}.` : ''} Docs: ${provider.docs}`),
    conns.length > 0 && '',
  );
}

function reactMain(g: GenContext): string {
  const f = featuresOf(g.s);
  const conns = activeConnectors(g.s).length > 0;
  const before = [conns && "import { initConnectors } from './connectors';", f.theme && "import { initTheme } from './lib/theme';"];
  const startup = [conns && 'initConnectors();', f.theme && 'initTheme();', (conns || f.theme) && ''];
  if (g.s.react === '17')
    return lines(
      "import { StrictMode } from 'react';",
      "import ReactDOM from 'react-dom';",
      "import { App } from './App';",
      ...before,
      "import './styles.css';",
      '',
      ...startup,
      '// React 17 mounts with ReactDOM.render.',
      'ReactDOM.render(',
      '  <StrictMode>',
      '    <App />',
      '  </StrictMode>,',
      "  document.getElementById('root'),",
      ');',
      '',
    );
  return lines(
    "import { StrictMode } from 'react';",
    "import { createRoot } from 'react-dom/client';",
    "import { App } from './App';",
    ...before,
    "import './styles.css';",
    '',
    ...startup,
    "createRoot(document.getElementById('root')!).render(",
    '  <StrictMode>',
    '    <App />',
    '  </StrictMode>,',
    ');',
    '',
  );
}

function reactApp(g: GenContext): string {
  const s = g.s;
  const f = featuresOf(s);
  const ctx = s.state === 'context';
  const router = hasRouter(s);
  const pkg = routerPackage(s.react);
  // Innermost first; each wrapper indents what it wraps.
  let tree = [router ? '<RouterProvider router={router} />' : '<Home />'];
  if (f.toasts) tree = ['<>', ...tree.map((l) => '  ' + l), '  <Toaster />', '</>'];
  const wrap = (open: string, close: string) => (tree = [open, ...tree.map((l) => '  ' + l), close]);
  if (ctx) wrap('<SessionProvider>', '</SessionProvider>');
  if (g.tq) wrap('<QueryClientProvider client={queryClient}>', '</QueryClientProvider>');
  if (s.state === 'redux') wrap('<Provider store={store}>', '</Provider>');
  if (f.errorBoundary) wrap('<ErrorBoundary>', '</ErrorBoundary>');
  return lines(
    s.state === 'redux' && "import { Provider } from 'react-redux';",
    g.tq && "import { QueryClientProvider } from '@tanstack/react-query';",
    router && `import { RouterProvider } from '${pkg}';`,
    f.errorBoundary && "import { ErrorBoundary } from './components/ErrorBoundary';",
    f.toasts && "import { Toaster } from './components/Toaster';",
    g.tq && "import { queryClient } from './lib/queryClient';",
    router ? "import { router } from './router';" : "import { Home } from './pages/Home';",
    s.state === 'redux' && "import { store } from './store';",
    ctx && "import { SessionProvider } from './store/SessionContext';",
    '',
    'export function App() {',
    '  return (',
    ...tree.map((l) => '    ' + l),
    '  );',
    '}',
    '',
  );
}

function reduxFiles(): Files {
  return {
    'src/store/index.ts': lines(
      "import { configureStore } from '@reduxjs/toolkit';",
      "import sessionReducer from './session';",
      '',
      '/** The Redux store. Each slice in src/store adds its reducer here. */',
      'export const store = configureStore({',
      '  reducer: {',
      '    session: sessionReducer,',
      '  },',
      '});',
      '',
      'export type RootState = ReturnType<typeof store.getState>;',
      'export type AppDispatch = typeof store.dispatch;',
      '',
    ),
    'src/store/hooks.ts': lines(
      "import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';",
      "import type { AppDispatch, RootState } from './index';",
      '',
      '/** Typed hooks: use these instead of plain useDispatch and useSelector. */',
      'export const useAppDispatch: () => AppDispatch = useDispatch;',
      'export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;',
      '',
    ),
    'src/store/session.ts': lines(
      "import { createSlice, type PayloadAction } from '@reduxjs/toolkit';",
      "import { useAppDispatch, useAppSelector } from './hooks';",
      '',
      'export type User = { email: string; name: string };',
      'export type Session = { user: User; token: string };',
      '',
      'type SessionState = {',
      '  session: Session | null;',
      '};',
      '',
      'const initialState: SessionState = { session: null };',
      '',
      '/** The session slice: who is signed in. */',
      'export const sessionSlice = createSlice({',
      "  name: 'session',",
      '  initialState,',
      '  reducers: {',
      '    setSession: (state, action: PayloadAction<Session>) => {',
      '      state.session = action.payload;',
      '    },',
      '    signOut: (state) => {',
      '      state.session = null;',
      '    },',
      '  },',
      '});',
      '',
      'export const { setSession, signOut } = sessionSlice.actions;',
      'export default sessionSlice.reducer;',
      '',
      '/** For components and graph wires: the session state with its actions already dispatched. */',
      'export function useSession() {',
      '  const state = useAppSelector((root) => root.session);',
      '  const dispatch = useAppDispatch();',
      '  return {',
      '    ...state,',
      '    setSession: (session: Session) => dispatch(setSession(session)),',
      '    signOut: () => dispatch(signOut()),',
      '  };',
      '}',
      '',
    ),
  };
}

function queryClient(): string {
  return lines(
    "import { QueryClient } from '@tanstack/react-query';",
    '',
    'export const queryClient = new QueryClient({',
    '  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },',
    '});',
    '',
  );
}

function zustandSession(): string {
  return lines(
    "import { create } from 'zustand';",
    '',
    'export type User = { email: string; name: string };',
    'export type Session = { user: User; token: string };',
    '',
    'type SessionState = {',
    '  session: Session | null;',
    '  setSession: (session: Session) => void;',
    '  signOut: () => void;',
    '};',
    '',
    'export const useSession = create<SessionState>()((set) => ({',
    '  session: null,',
    '  setSession: (session) => set({ session }),',
    '  signOut: () => set({ session: null }),',
    '}));',
    '',
  );
}

function contextSession(): string {
  return lines(
    "import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';",
    '',
    'export type User = { email: string; name: string };',
    'export type Session = { user: User; token: string };',
    '',
    'type SessionValue = {',
    '  session: Session | null;',
    '  setSession: (session: Session) => void;',
    '  signOut: () => void;',
    '};',
    '',
    'const SessionContext = createContext<SessionValue | null>(null);',
    '',
    'export function SessionProvider({ children }: { children: ReactNode }) {',
    '  const [session, setSession] = useState<Session | null>(null);',
    '  const value = useMemo(() => ({ session, setSession, signOut: () => setSession(null) }), [session]);',
    `  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;`,
    '}',
    '',
    'export function useSession(): SessionValue {',
    '  const value = useContext(SessionContext);',
    "  if (!value) throw new Error('useSession must be used inside <SessionProvider>.');",
    '  return value;',
    '}',
    '',
  );
}

function jsMain(s: Stack): string {
  const f = featuresOf(s);
  const conns = activeConnectors(s).length > 0;
  const router = hasRouter(s);
  const render = router ? 'startRouter(root)' : 'root.append(...Home())';
  return lines(
    "import './styles.css';",
    conns && "import { initConnectors } from './connectors/index.js';",
    f.theme && "import { initTheme } from './lib/theme.js';",
    f.toasts && "import { mountToaster } from './lib/toast.js';",
    f.errorBoundary && "import { mountSafely } from './lib/errors.js';",
    router ? "import { startRouter } from './router.js';" : "import { Home } from './pages/Home.js';",
    '',
    conns && 'initConnectors();',
    f.theme && 'initTheme();',
    f.toasts && 'mountToaster();',
    "const root = document.getElementById('root');",
    f.errorBoundary ? `mountSafely(root, () => ${render});` : `${render};`,
    '',
  );
}

function domHelper(): string {
  return lines(
    '/**',
    ' * h(tag, attrs, ...children) builds DOM without innerHTML, so text is never parsed as markup.',
    ' * Attributes starting with "on" and holding a function become event listeners.',
    ' */',
    'export function h(tag, attrs = {}, ...children) {',
    '  const el = document.createElement(tag);',
    '  for (const [key, value] of Object.entries(attrs)) {',
    "    if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);",
    "    else if (value === true) el.setAttribute(key, '');",
    '    else if (value !== false && value != null) el.setAttribute(key, String(value));',
    '  }',
    '  el.append(...children.flat().filter((c) => c != null && c !== false));',
    '  return el;',
    '}',
    '',
    'let next = 0;',
    "export const uid = (prefix) => `${prefix}-${(next += 1)}`;",
    '',
  );
}

function tinyStore(): string {
  return lines(
    '/** A tiny store: get, set and subscribe. Swap it for Zustand or Redux later without touching blocks. */',
    'export function createStore(initial) {',
    '  let state = initial;',
    '  const listeners = new Set();',
    '  return {',
    '    get: () => state,',
    '    set(patch) {',
    '      state = { ...state, ...patch };',
    '      listeners.forEach((listener) => listener(state));',
    '    },',
    '    subscribe(listener) {',
    '      listeners.add(listener);',
    '      return () => listeners.delete(listener);',
    '    },',
    '  };',
    '}',
    '',
  );
}

function jsSession(kind: 'store' | 'zustand-vanilla'): string {
  if (kind === 'store')
    return lines(
      "import { createStore } from '../lib/store.js';",
      '',
      '/** @typedef {{ user: { email: string, name: string }, token: string }} Session */',
      '',
      'export const sessionStore = createStore({ session: /** @type {Session | null} */ (null) });',
      'export const setSession = (session) => sessionStore.set({ session });',
      'export const signOut = () => sessionStore.set({ session: null });',
      '',
    );
  return lines(
    "import { createStore } from 'zustand/vanilla';",
    '',
    '/** @typedef {{ user: { email: string, name: string }, token: string }} Session */',
    '',
    'const store = createStore((set) => ({',
    '  session: /** @type {Session | null} */ (null),',
    '  setSession: (session) => set({ session }),',
    '  signOut: () => set({ session: null }),',
    '}));',
    '',
    '// Same shape as the built-in store, so blocks work with either.',
    'export const sessionStore = { get: () => store.getState(), subscribe: (fn) => store.subscribe(fn) };',
    'export const setSession = (session) => store.getState().setSession(session);',
    'export const signOut = () => store.getState().signOut();',
    '',
  );
}

function apiClient(g: GenContext): string {
  const ts = g.react;
  const useAxios = g.s.fetching === 'axios' || ((g.s.fetching === 'tanstack-query' || g.s.fetching === 'swr') && g.s.http === 'axios');
  const auth = activeConnectors(g.s).some((c) => c.cat.id === 'auth');
  const sig = ts ? 'export async function request<T>(path: string, { method = \'GET\', body }: RequestOptions = {}): Promise<T>' : "export async function request(path, { method = 'GET', body } = {})";
  return lines(
    useAxios && "import axios from 'axios';",
    auth && `import { getAccessToken } from '../connectors/auth${ts ? '' : '.js'}';`,
    (useAxios || auth) && '',
    '/** The preview has no backend. While this is true, calls are answered by ./mock. */',
    'export const USE_MOCKS = true;',
    '',
    "export const BASE_URL = '/api';",
    '',
    ts && "export type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown };",
    ts && '',
    useAxios && "export const client = axios.create({ baseURL: BASE_URL, headers: { 'Content-Type': 'application/json' } });",
    useAxios && '',
    `${sig} {`,
    auth && '  const token = await getAccessToken();',
    auth && `  const authHeader${ts ? ': Record<string, string>' : ''} = token ? { Authorization: \`Bearer \${token}\` } : {};`,
    useAxios && `  const response = await client.request${ts ? '<T>' : ''}({ url: path, method, data: body${auth ? ', headers: authHeader' : ''} });`,
    useAxios && '  return response.data;',
    !useAxios && '  const response = await fetch(BASE_URL + path, {',
    !useAxios && '    method,',
    !useAxios && `    headers: { 'Content-Type': 'application/json'${auth ? ', ...authHeader' : ''} },`,
    !useAxios && '    body: body === undefined ? undefined : JSON.stringify(body),',
    !useAxios && '  });',
    !useAxios && '  if (!response.ok) throw new Error(`Request failed with ${response.status}`);',
    !useAxios && `  return ${ts ? '(await response.json()) as T' : 'response.json()'};`,
    '}',
    '',
  );
}

function apiMock(g: GenContext): string {
  const ts = g.react;
  return lines(
    '/** Stand-in answers so the preview works before your backend exists. */',
    ts ? 'export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));' : 'export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));',
    '',
  );
}

const BLOCK_CSS_MARK = '/* Page-type blocks';
const LAYOUT_CSS_MARK = '/* Layout blocks';
const KIT_CSS_MARK = '/* UI elements';
/** Rules that earlier versions wrote and a later one replaced, so they can be swapped in place. */
const REPLACED_RULES: [string, string][] = [
  [
    ".ui-faq-item { background: var(--gc-surface); border: 1px solid var(--gc-border); border-radius: var(--r-md); padding: var(--sp-3) var(--sp-4); }\n.ui-faq-item summary { cursor: pointer; font-weight: 600; }\n.ui-faq-item p { margin-top: var(--sp-2); color: var(--gc-muted); font-size: var(--text-sm); }",
    starterCss.slice(starterCss.indexOf('.ui-faq-item {'), starterCss.indexOf('.ui-quote blockquote')).trim(),
  ],
  // Before icons: stars were drawn as text in the border colour.
  [
    '.ui-star { font-size: 28px; line-height: 1; color: var(--gc-border-strong); cursor: pointer; padding: 2px; border-radius: var(--r-sm); }',
    starterRule('.ui-star'),
  ],
  // Before the chart axis moved out of the SVG.
  ['.ui-chart-svg { width: 100%; height: auto; max-height: 260px; }', starterRule('.ui-chart-svg')],
  // The first HTML axis pulled the labels up over the drawing.
  [
    '.ui-chart-axis { display: grid; list-style: none; margin: -4% 0 0; font-size: 12px; color: var(--gc-muted); text-align: center; }',
    starterRule('.ui-chart-axis'),
  ],
];

/** The starter's one-line rule for a selector, exactly as written. */
function starterRule(selector: string): string {
  const at = starterCss.indexOf(`\n${selector} {`) + 1;
  return starterCss.slice(at, starterCss.indexOf('\n', at)).trim();
}

/** Top-level rules of a style sheet, skipping comments and at-rules, keyed by their selector. */
function topLevelRules(css: string): { selector: string; text: string }[] {
  const out: { selector: string; text: string }[] = [];
  const src = css.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length));
  let depth = 0;
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const text = css.slice(start, i + 1).trim();
        const selector = src.slice(start, src.indexOf('{', start)).trim().replace(/\s+/g, ' ');
        if (selector && !selector.startsWith('@')) out.push({ selector, text });
        start = i + 1;
      }
    } else if (ch === ';' && depth === 0) start = i + 1;
  }
  return out;
}

/**
 * Brings the block styles in src/styles.css up to date. Projects made before a
 * block's styles existed get them added at the end, and rules an earlier
 * version wrote are swapped for the current ones. Other CSS is left as it is.
 */
export function upgradeBlockCss(files: Files): Files {
  const css = files['src/styles.css'];
  if (css === undefined) return files;
  const at = starterCss.indexOf(BLOCK_CSS_MARK);
  if (at < 0) return files;
  let next = css;
  // Each section of the starter styles from its mark to the next mark; missing ones are added at the end.
  const marks = [BLOCK_CSS_MARK, LAYOUT_CSS_MARK, KIT_CSS_MARK].map((m) => starterCss.indexOf(m)).filter((i) => i >= 0);
  marks.forEach((from, k) => {
    const part = starterCss.slice(from, marks[k + 1] ?? starterCss.length).trim();
    const mark = part.slice(0, part.indexOf('*/') + 2);
    if (!next.includes(mark.slice(0, 20))) next = `${next.trimEnd()}\n\n${part}\n`;
  });
  for (const [before, after] of REPLACED_RULES) if (next.includes(before)) next = next.replace(before, after);
  // Rules added to a section after a project got it (icons, the chart axis) go at the end.
  const have = new Set(topLevelRules(next).map((r) => r.selector));
  const missing = topLevelRules(starterCss.slice(at)).filter((r) => !have.has(r.selector));
  if (missing.length) next = `${next.trimEnd()}\n\n/* Block styles added in an update */\n${missing.map((r) => r.text).join('\n')}\n`;
  return next === css ? files : { ...files, 'src/styles.css': next };
}
