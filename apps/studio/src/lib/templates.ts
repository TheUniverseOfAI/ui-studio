/**
 * Starter files for a new project, written for its stack. Everything here is
 * plain source the user owns; nothing is hidden behind UI Studio.
 */
import tokensCss from '@ui-studio/tokens/tokens.css?raw';
import starterCss from '@ui-studio/tokens/starter.css?raw';
import { gen, lines, type GenContext } from './codegen';
import { packageJson } from './pinning';
import type { Stack } from './stack';
import { emptyPage, renderPageFile, pageFilePath } from './page-model';

export type Files = Record<string, string>;

export function entryFile(s: Stack): string {
  return s.type === 'react' ? 'src/main.tsx' : 'src/main.js';
}

export function createProjectFiles(name: string, s: Stack): Files {
  const g = gen(s);
  const files: Files = {};
  files['package.json'] = packageJson(name, s);
  files['index.html'] = indexHtml(name, g);
  files['README.md'] = readme(name, g);
  files['src/styles.css'] = `${tokensCss.trim()}\n\n${starterCss.trim()}\n`;
  if (g.react) {
    files['vite.config.ts'] = lines("import { defineConfig } from 'vite';", "import react from '@vitejs/plugin-react';", '', 'export default defineConfig({ plugins: [react()] });', '');
    files['tsconfig.json'] = JSON.stringify({ compilerOptions: { target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true, isolatedModules: true }, include: ['src'] }, null, 2) + '\n';
    files['src/main.tsx'] = reactMain(g);
    files['src/App.tsx'] = reactApp(g);
    if (g.tq) files['src/lib/queryClient.ts'] = queryClient();
    if (s.state === 'zustand') files['src/store/session.ts'] = zustandSession();
    if (s.state === 'context') files['src/store/SessionContext.tsx'] = contextSession();
  } else {
    files['src/main.js'] = jsMain();
    files['src/lib/dom.js'] = domHelper();
    if (s.state === 'store') {
      files['src/lib/store.js'] = tinyStore();
      files['src/store/session.js'] = jsSession('store');
    }
    if (s.state === 'zustand-vanilla') files['src/store/session.js'] = jsSession('zustand-vanilla');
  }
  files[`src/api/client.${g.mod}`] = apiClient(g);
  files[`src/api/mock.${g.mod}`] = apiMock(g);
  files[pageFilePath(s)] = renderPageFile(s, emptyPage());
  return files;
}

function indexHtml(name: string, g: GenContext): string {
  return lines(
    '<!doctype html>',
    '<html lang="en" data-theme="light">',
    '  <head>',
    '    <meta charset="UTF-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `    <title>${name.replace(/[<>&]/g, '')}</title>`,
    '    <link rel="preconnect" href="https://fonts.googleapis.com" />',
    '    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" />',
    '  </head>',
    '  <body>',
    '    <div id="root"></div>',
    `    <script type="module" src="/src/main.${g.react ? 'tsx' : 'js'}"></script>`,
    '  </body>',
    '</html>',
    '',
  );
}

function readme(name: string, g: GenContext): string {
  return lines(
    `# ${name}`,
    '',
    'Made with UI Studio. The code is plain and yours: run it anywhere.',
    '',
    '```sh',
    'npm install',
    'npm run dev',
    '```',
    '',
    '- `src/pages/` holds pages. The list of blocks between `canvas:start` and `canvas:end` is kept in sync with the Canvas.',
    '- `src/blocks/` holds the blocks you inserted. Change them freely.',
    `- \`src/api/\` talks to your backend. \`mock.${g.mod}\` answers in the preview until you set \`USE_MOCKS\` to false in \`client.${g.mod}\`.`,
    '',
  );
}

function reactMain(g: GenContext): string {
  if (g.s.react === '17')
    return lines(
      "import { StrictMode } from 'react';",
      "import ReactDOM from 'react-dom';",
      "import { App } from './App';",
      "import './styles.css';",
      '',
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
    "import './styles.css';",
    '',
    "createRoot(document.getElementById('root')!).render(",
    '  <StrictMode>',
    '    <App />',
    '  </StrictMode>,',
    ');',
    '',
  );
}

function reactApp(g: GenContext): string {
  const ctx = g.s.state === 'context';
  let tree = '<Home />';
  if (ctx) tree = `<SessionProvider>\n        ${tree}\n      </SessionProvider>`;
  if (g.tq) tree = `<QueryClientProvider client={queryClient}>\n      ${tree.replace(/\n/g, '\n  ')}\n    </QueryClientProvider>`;
  return lines(
    g.tq && "import { QueryClientProvider } from '@tanstack/react-query';",
    g.tq && "import { queryClient } from './lib/queryClient';",
    ctx && "import { SessionProvider } from './store/SessionContext';",
    "import { Home } from './pages/Home';",
    '',
    'export function App() {',
    `  return (\n    ${tree}\n  );`,
    '}',
    '',
  );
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

function jsMain(): string {
  return lines(
    "import './styles.css';",
    "import { Home } from './pages/Home.js';",
    '',
    "document.getElementById('root').append(...Home());",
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
  const useAxios = g.s.fetching === 'axios' || (g.s.fetching === 'tanstack-query' && g.s.http === 'axios');
  const sig = ts ? 'export async function request<T>(path: string, { method = \'GET\', body }: RequestOptions = {}): Promise<T>' : "export async function request(path, { method = 'GET', body } = {})";
  return lines(
    useAxios && "import axios from 'axios';",
    useAxios && '',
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
    useAxios && `  const response = await client.request${ts ? '<T>' : ''}({ url: path, method, data: body });`,
    useAxios && '  return response.data;',
    !useAxios && '  const response = await fetch(BASE_URL + path, {',
    !useAxios && '    method,',
    !useAxios && "    headers: { 'Content-Type': 'application/json' },",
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

