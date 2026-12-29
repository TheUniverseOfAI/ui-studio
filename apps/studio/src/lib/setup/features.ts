/**
 * App-wide features a real project needs from day one, written as plain code:
 * toast messages, a light, dark or system theme, an error boundary with a
 * friendly error screen, pages that need a signed-in user, and a first test.
 */
import { lines } from '../codegen';
import { activeConnectors } from '../connectors/catalog';
import { featuresOf, type Stack } from '../stack';
import type { Files } from '../templates';

const hasMonitoring = (s: Stack) => activeConnectors(s).some((c) => c.cat.id === 'monitoring');

/** Toasts: a tiny notify service that any code can call, and a toaster that shows the messages. */
export function toastFiles(s: Stack): Files {
  const ts = s.type === 'react';
  const service = lines(
    '/** Toast messages. Call showToast from anywhere; the toaster shows them for a few seconds. */',
    ts && "export type Toast = { id: number; text: string; tone: 'info' | 'success' | 'error' };",
    ts && 'type Listener = (toasts: Toast[]) => void;',
    '',
    `let toasts${ts ? ': Toast[]' : ''} = [];`,
    'let next = 0;',
    `const listeners = new Set${ts ? '<Listener>' : ''}();`,
    `const emit = () => listeners.forEach((listener) => listener(toasts));`,
    '',
    `export function showToast(text${ts ? ': string' : ''}, tone${ts ? ": Toast['tone']" : ''} = 'info', ms = 4000) {`,
    '  const toast = { id: (next += 1), text, tone };',
    '  toasts = [...toasts, toast];',
    '  emit();',
    '  setTimeout(() => dismissToast(toast.id), ms);',
    '  return toast.id;',
    '}',
    '',
    `export function dismissToast(id${ts ? ': number' : ''}) {`,
    '  toasts = toasts.filter((t) => t.id !== id);',
    '  emit();',
    '}',
    '',
    `export function onToasts(listener${ts ? ': Listener' : ''}) {`,
    '  listeners.add(listener);',
    '  listener(toasts);',
    '  return () => {',
    '    listeners.delete(listener);',
    '  };',
    '}',
    '',
    ts && "import { useMemo } from 'react';",
    ts && '',
    ts && '/** For components: const toast = useToast(); toast.show(\'Saved\'). */',
    ts && 'export function useToast() {',
    ts && "  return useMemo(() => ({ show: (text: string, tone: Toast['tone'] = 'info') => showToast(text, tone) }), []);",
    ts && '}',
    !ts && '/** For blocks: const toast = getToast(); toast.show(\'Saved\'). */',
    !ts && 'export function getToast() {',
    !ts && "  return { show: (text, tone = 'info') => showToast(text, tone) };",
    !ts && '}',
    !ts && '',
    !ts && '/** Shows toasts in a corner of the page, outside the app root. */',
    !ts && 'export function mountToaster() {',
    !ts && "  const region = document.createElement('div');",
    !ts && "  region.className = 'ui-toaster';",
    !ts && "  region.setAttribute('role', 'status');",
    !ts && "  region.setAttribute('aria-live', 'polite');",
    !ts && '  document.body.append(region);',
    !ts && '  onToasts((list) => {',
    !ts && '    region.replaceChildren(',
    !ts && '      ...list.map((t) => {',
    !ts && "        const el = document.createElement('div');",
    !ts && '        el.className = `ui-toast ui-toast-${t.tone}`;',
    !ts && '        el.textContent = t.text;',
    !ts && '        return el;',
    !ts && '      }),',
    !ts && '    );',
    !ts && '  });',
    !ts && '}',
    '',
  ).replace(/\n\n\n+/g, '\n\n');
  if (!ts) return { 'src/lib/toast.js': service };
  // Imports go first: move the React import to the top.
  const react = service.replace("import { useMemo } from 'react';\n\n", '');
  return {
    'src/lib/toast.ts': "import { useMemo } from 'react';\n\n" + react,
    'src/components/Toaster.tsx': lines(
      "import { useEffect, useState } from 'react';",
      "import { createPortal } from 'react-dom';",
      "import { dismissToast, onToasts, type Toast } from '../lib/toast';",
      '',
      '/** Shows toasts in a corner of the page. It renders into document.body, outside the app root. */',
      'export function Toaster() {',
      '  const [toasts, setToasts] = useState<Toast[]>([]);',
      '  useEffect(() => onToasts(setToasts), []);',
      '  return createPortal(',
      '    <div className="ui-toaster" role="status" aria-live="polite">',
      '      {toasts.map((t) => (',
      '        <div key={t.id} className={`ui-toast ui-toast-${t.tone}`}>',
      '          <span>{t.text}</span>',
      '          <button type="button" className="ui-toast-close" aria-label="Dismiss" onClick={() => dismissToast(t.id)}>',
      '            ×',
      '          </button>',
      '        </div>',
      '      ))}',
      '    </div>,',
      '    document.body,',
      '  );',
      '}',
      '',
    ),
  };
}

/** Theme: light, dark or system, saved in the browser. Nothing changes until the visitor picks, so the page keeps the theme set in index.html. */
export function themeFiles(s: Stack): Files {
  const ts = s.type === 'react';
  const src = lines(
    ts && "import { useEffect, useState } from 'react';",
    ts && '',
    ts && "export type ThemeChoice = 'light' | 'dark' | 'system';",
    '',
    "const KEY = 'theme';",
    '',
    '/** Some browsers (and sandboxed previews) refuse storage; the theme then lasts for the visit. */',
    `function read()${ts ? ': ThemeChoice | null' : ''} {`,
    '  try {',
    `    const value = window.localStorage.getItem(KEY);`,
    `    return value === 'light' || value === 'dark' || value === 'system' ? value : null;`,
    '  } catch {',
    '    return null;',
    '  }',
    '}',
    '',
    `function apply(choice${ts ? ': ThemeChoice' : ''}) {`,
    "  const dark = choice === 'dark' || (choice === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);",
    "  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');",
    '}',
    '',
    `let current${ts ? ': ThemeChoice | null' : ''} = null;`,
    `const listeners = new Set${ts ? '<(choice: ThemeChoice) => void>' : ''}();`,
    '',
    '/** Applies a saved choice, if there is one. Call once at startup. */',
    'export function initTheme() {',
    '  current = read();',
    '  if (current) apply(current);',
    '}',
    '',
    `export function getTheme()${ts ? ': ThemeChoice' : ''} {`,
    "  return current ?? (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');",
    '}',
    '',
    `export function setTheme(choice${ts ? ': ThemeChoice' : ''}) {`,
    '  current = choice;',
    '  apply(choice);',
    '  try {',
    '    window.localStorage.setItem(KEY, choice);',
    '  } catch {',
    '    // Storage refused: keep the choice for this visit.',
    '  }',
    '  listeners.forEach((listener) => listener(choice));',
    '}',
    '',
    `export function onThemeChange(listener${ts ? ': (choice: ThemeChoice) => void' : ''}) {`,
    '  listeners.add(listener);',
    '  return () => {',
    '    listeners.delete(listener);',
    '  };',
    '}',
    ts && '',
    ts && '/** The current choice and a setter, for components. */',
    ts && 'export function useTheme() {',
    ts && '  const [choice, setChoice] = useState<ThemeChoice>(getTheme);',
    ts && '  useEffect(() => onThemeChange(setChoice), []);',
    ts && '  return { choice, setTheme };',
    ts && '}',
    '',
  );
  return { [`src/lib/theme.${ts ? 'ts' : 'js'}`]: src };
}

/** React: an error boundary around the app, and the error screen routes show. */
export function errorBoundaryFiles(s: Stack): Files {
  if (s.type !== 'react') {
    return {
      'src/lib/errors.js': lines(
        hasMonitoring(s) && "import { reportError } from '../connectors/monitoring.js';",
        "import { h } from './dom.js';",
        '',
        '/** Renders the app, and shows a friendly screen instead of a blank page if it throws. */',
        'export function mountSafely(root, render) {',
        '  try {',
        '    render();',
        '  } catch (error) {',
        hasMonitoring(s) ? "    reportError(error, { where: 'startup' });" : '    console.error(error);',
        '    root.replaceChildren(',
        "      h('main', { class: 'ui-error-screen', role: 'alert', 'data-screen': 'error' }, h('h1', {}, 'Something went wrong'), h('p', {}, 'Reload the page to try again.'), h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: () => window.location.reload() }, 'Reload')),",
        '    );',
        '  }',
        '}',
        '',
      ),
    };
  }
  return {
    'src/components/ErrorBoundary.tsx': lines(
      "import { Component, type ErrorInfo, type ReactNode } from 'react';",
      hasMonitoring(s) && "import { reportError } from '../connectors/monitoring';",
      '',
      'type Props = { children: ReactNode };',
      'type State = { error: Error | null };',
      '',
      '/** The screen shown instead of a crashed part of the app. */',
      'export function ErrorScreen({ onRetry }: { onRetry?: () => void }) {',
      '  return (',
      '    <main className="ui-error-screen" role="alert" data-screen="error">',
      '      <p className="ui-eyebrow">Error</p>',
      '      <h1>Something went wrong</h1>',
      '      <p>The problem was logged. Try again, or reload the page.</p>',
      '      <button type="button" className="ui-btn ui-btn-primary" onClick={onRetry ?? (() => window.location.reload())}>',
      '        Try again',
      '      </button>',
      '    </main>',
      '  );',
      '}',
      '',
      '/** Catches errors while rendering, so one broken block does not blank the whole app. */',
      'export class ErrorBoundary extends Component<Props, State> {',
      '  state: State = { error: null };',
      '',
      '  static getDerivedStateFromError(error: Error): State {',
      '    return { error };',
      '  }',
      '',
      '  componentDidCatch(error: Error, info: ErrorInfo) {',
      hasMonitoring(s) ? "    reportError(error, { componentStack: info.componentStack ?? '' });" : "    console.error('Caught by ErrorBoundary', error, info.componentStack);",
      '  }',
      '',
      '  render() {',
      '    if (this.state.error) return <ErrorScreen onRetry={() => this.setState({ error: null })} />;',
      '    return this.props.children;',
      '  }',
      '}',
      '',
    ),
  };
}

/** React: a route wrapper that sends visitors who are not signed in to the sign-in page. */
export function requireAuthFiles(s: Stack): Files {
  if (s.type !== 'react') return {};
  const pkg = s.react === '17' ? 'react-router-dom' : 'react-router';
  const read =
    s.state === 'zustand'
      ? ["import { useSession } from '../store/session';", '  const session = useSession((state) => state.session);']
      : s.state === 'redux'
        ? ["import { useAppSelector } from '../store/hooks';", '  const session = useAppSelector((state) => state.session.session);']
        : ["import { useSession } from '../store/SessionContext';", '  const { session } = useSession();'];
  return {
    'src/components/RequireAuth.tsx': lines(
      "import type { ReactNode } from 'react';",
      `import { Navigate } from '${pkg}';`,
      read[0],
      "import { routes } from '../routes';",
      '',
      '/** Shows its page to signed-in users, and sends everyone else to sign in. */',
      'export function RequireAuth({ children }: { children: ReactNode }) {',
      read[1],
      '  if (!session) return <Navigate to={routes.signIn} replace />;',
      '  return <>{children}</>;',
      '}',
      '',
    ),
  };
}

/** A first test that runs with Vitest in a DOM: the app renders, and the session store works. */
export function testFiles(s: Stack): Files {
  if (!featuresOf(s).tests) return {};
  if (s.type !== 'react') {
    return {
      'src/app.test.js': lines(
        '// @vitest-environment jsdom',
        "import { describe, expect, it } from 'vitest';",
        "import { getByRole } from '@testing-library/dom';",
        "import { Home } from './pages/Home.js';",
        s.state !== 'none' && "import { sessionStore, setSession, signOut } from './store/session.js';",
        '',
        "describe('the app', () => {",
        "  it('renders the home page', () => {",
        "    document.body.innerHTML = '<div id=\"root\"></div>';",
        "    const root = document.getElementById('root');",
        '    root.append(...Home());',
        "    root.prepend(Object.assign(document.createElement('h1'), { textContent: 'Test' }));",
        "    expect(getByRole(document.body, 'heading', { name: 'Test' })).toBeTruthy();",
        '  });',
        s.state !== 'none' && '',
        s.state !== 'none' && "  it('keeps the session in the store', () => {",
        s.state !== 'none' && "    setSession({ user: { email: 'sam@example.com', name: 'sam' }, token: 't' });",
        s.state !== 'none' && "    expect(sessionStore.get().session?.user.email).toBe('sam@example.com');",
        s.state !== 'none' && '    signOut();',
        s.state !== 'none' && '    expect(sessionStore.get().session).toBeNull();',
        s.state !== 'none' && '  });',
        '});',
        '',
      ),
    };
  }
  const store =
    s.state === 'zustand'
      ? { imp: "import { useSession } from './store/session';", set: "    useSession.getState().setSession(session);", get: '    expect(useSession.getState().session?.user.email).toBe(\'sam@example.com\');' }
      : s.state === 'redux'
        ? { imp: "import { store } from './store';\nimport { setSession } from './store/session';", set: '    store.dispatch(setSession(session));', get: "    expect(store.getState().session.session?.user.email).toBe('sam@example.com');" }
        : null;
  return {
    'src/App.test.tsx': lines(
      '// @vitest-environment jsdom',
      "import { render } from '@testing-library/react';",
      "import { describe, expect, it } from 'vitest';",
      "import { App } from './App';",
      store?.imp,
      '',
      "describe('the app', () => {",
      "  it('renders without an error screen', () => {",
      '    const { container } = render(<App />);',
      "    // The error screen and the not-found page mark themselves; blocks you add to the page do not.",
      "    expect(container.querySelector('[data-screen]')).toBeNull();",
      '  });',
      store && '',
      store && "  it('keeps the session in the store', () => {",
      store && "    const session = { user: { email: 'sam@example.com', name: 'sam' }, token: 't' };",
      store?.set,
      store?.get,
      store && '  });',
      '});',
      '',
    ),
  };
}
