/**
 * Routing. React projects get React Router with a hash router (#/path), so
 * links work in the sandboxed preview and on any static host without rewrite
 * rules. Pure JS projects get a small hash router in their own code. Both read
 * the same two places: the routes object in src/routes and the page list
 * between pages:start and pages:end in src/router, which the graph keeps in sync.
 */
import { lines } from '../codegen';
import { routerPackage } from '../pinning';
import { featuresOf, routingOf, type Stack } from '../stack';
import { activeConnectors } from '../connectors/catalog';

export const PAGES_START = 'pages:start';
export const PAGES_END = 'pages:end';
const NOTE = 'the Graph keeps this list in sync. Edit it here or there.';

export interface PageRoute {
  /** Page component, e.g. Pricing. Its file is src/pages/Pricing. */
  page: string;
  /** Key in the routes object, e.g. pricing. */
  route: string;
  path: string;
}

/** Internal TypeScript paths; to-js maps them in JavaScript React projects. */
export const routerFileTs = (s: Pick<Stack, 'type'>) => (s.type === 'react' ? 'src/router.tsx' : 'src/router.js');
export const routesFileTs = (s: Pick<Stack, 'type'>) => (s.type === 'react' ? 'src/routes.ts' : 'src/routes.js');

export function routeLine(s: Pick<Stack, 'type'>, r: PageRoute): string {
  return s.type === 'react' ? `  show(routes.${r.route}, <${r.page} />),` : `  [routes.${r.route}, ${r.page}],`;
}

/** Reads the page list back: which page each route shows. */
export function parseRouteLines(source: string): { route: string; page: string; line: number }[] {
  const all = source.split('\n');
  const start = all.findIndex((l) => l.includes(PAGES_START));
  const end = all.findIndex((l, i) => i > start && l.includes(PAGES_END));
  if (start < 0 || end < 0) return [];
  const out: { route: string; page: string; line: number }[] = [];
  for (let i = start + 1; i < end; i++) {
    const m = all[i].match(/^\s*show\(routes\.(\w+), <([A-Z]\w*) \/>\),$/) ?? all[i].match(/^\s*\[routes\.(\w+), ([A-Z]\w*)\],$/);
    if (m) out.push({ route: m[1], page: m[2], line: i + 1 });
  }
  return out;
}

/** Adds a page line to the router file, before pages:end, and its import at the top. */
export function addRouteLine(s: Pick<Stack, 'type'>, source: string, r: PageRoute, pageImport: string): string | null {
  const all = source.split('\n');
  const end = all.findIndex((l) => l.includes(PAGES_END));
  if (end < 0) return null;
  all.splice(end, 0, routeLine(s, r));
  let lastImport = -1;
  all.forEach((l, i) => {
    if (/^import\s/.test(l)) lastImport = i;
  });
  if (!all.includes(pageImport)) all.splice(lastImport + 1, 0, pageImport);
  return all.join('\n');
}

export function routesSource(s: Stack, pages: PageRoute[], signedIn: string[]): string {
  const ts = s.type === 'react';
  const guard = featuresOf(s).authGuard;
  return lines(
    '/**',
    ' * Where the app can go. The router in src/router shows a page for each path.',
    ' * Links use hash URLs (#/path), so they work in the preview and on any static host.',
    ' */',
    'export const routes = {',
    ...pages.map((p) => `  ${p.route}: '${p.path}',`),
    `}${ts ? ' as const' : ''};`,
    '',
    guard && '/** Paths that need a signed-in user. Visitors are sent to sign in first. */',
    guard && `export const signedInOnly${ts ? ': string[]' : ''} = [${signedIn.map((r) => `routes.${r}`).join(', ')}];`,
    guard && '',
    ts ? 'type Navigate = (path: string) => void;' : '',
    ts ? '' : '',
    `let go${ts ? ': Navigate' : ''} = (path${ts ? ': string' : ''}) => {`,
    '  window.location.hash = path;',
    '};',
    '',
    '/** The router registers itself here, so code outside components can navigate too. */',
    `export function setNavigate(fn${ts ? ': Navigate' : ''}) {`,
    '  go = fn;',
    '}',
    '',
    `export function navigate(path${ts ? ': string' : ''}) {`,
    '  go(path);',
    '}',
    '',
    '/** The href for a link to a route: #/path. */',
    `export const href = (path${ts ? ': string' : ''}) => \`#\${path}\`;`,
    '',
  ).replace(/\n\n\n+/g, '\n\n');
}

export function routerSource(s: Stack, pages: PageRoute[]): string {
  const f = featuresOf(s);
  const analytics = activeConnectors(s).some((c) => c.cat.id === 'analytics');
  if (s.type === 'react') {
    const pkg = routerPackage(s.react);
    const guard = f.authGuard;
    const errors = f.errorBoundary;
    return lines(
      "import type { ReactElement } from 'react';",
      `import { createHashRouter } from '${pkg}';`,
      guard && "import { RequireAuth } from './components/RequireAuth';",
      errors && "import { ErrorScreen } from './components/ErrorBoundary';",
      analytics && "import { page } from './connectors/analytics';",
      "import { NotFound } from './pages/NotFound';",
      ...[...new Set(pages.map((p) => p.page))].map((p) => `import { ${p} } from './pages/${p}';`),
      `import { routes, setNavigate${guard ? ', signedInOnly' : ''} } from './routes';`,
      '',
      guard
        ? '/** A route entry. Pages listed in signedInOnly need a signed-in user. */'
        : '/** A route entry for a page. */',
      'function show(path: string, element: ReactElement) {',
      guard ? `  return { path, element: signedInOnly.includes(path) ? <RequireAuth>{element}</RequireAuth> : element${errors ? ', errorElement: <ErrorScreen />' : ''} };` : `  return { path, element${errors ? ', errorElement: <ErrorScreen />' : ''} };`,
      '}',
      '',
      '/** Hash URLs (#/path) work in the preview and on any static host, with no rewrite rules. */',
      'export const router = createHashRouter([',
      `  // ${PAGES_START} · ${NOTE}`,
      ...pages.map((p) => routeLine(s, p)),
      `  // ${PAGES_END}`,
      "  { path: '*', element: <NotFound /> },",
      ']);',
      '',
      'setNavigate((path) => {',
      '  void router.navigate(path);',
      '});',
      analytics && '',
      analytics && '// One page view per screen the visitor sees.',
      analytics && 'page(router.state.location.pathname);',
      analytics && 'router.subscribe((state) => page(state.location.pathname));',
      '',
    );
  }
  const guard = f.authGuard;
  return lines(
    analytics && "import { page } from './connectors/analytics.js';",
    guard && "import { sessionStore } from './store/session.js';",
    "import { NotFound } from './pages/NotFound.js';",
    ...[...new Set(pages.map((p) => p.page))].map((p) => `import { ${p} } from './pages/${p}.js';`),
    `import { navigate, routes, setNavigate${guard ? ', signedInOnly' : ''} } from './routes.js';`,
    '',
    '/** Which page each path shows. */',
    'const pages = [',
    `  // ${PAGES_START} · ${NOTE}`,
    ...pages.map((p) => routeLine(s, p)),
    `  // ${PAGES_END}`,
    '];',
    '',
    '/** Shows the page for the address hash (#/path) and follows changes. */',
    'export function startRouter(root) {',
    '  const show = () => {',
    "    const path = window.location.hash.slice(1) || '/';",
    guard && '    if (signedInOnly.includes(path) && !sessionStore.get().session) {',
    guard && '      navigate(routes.signIn);',
    guard && '      return;',
    guard && '    }',
    '    const match = pages.find(([p]) => p === path);',
    '    root.replaceChildren(...(match ? match[1]() : NotFound()));',
    analytics && '    page(path);',
    '    window.scrollTo(0, 0);',
    '  };',
    '  setNavigate((path) => {',
    '    window.location.hash = path;',
    '  });',
    "  window.addEventListener('hashchange', show);",
    '  show();',
    '}',
    '',
  );
}

/** The page shown for a path with no page. It is plain code, not a Canvas page. */
export function notFoundSource(s: Stack): string {
  if (s.type === 'react')
    return lines(
      "import { href, routes } from '../routes';",
      '',
      '/** Shown when the address has no page. */',
      'export function NotFound() {',
      '  return (',
      '    <main className="ui-error-screen" data-screen="not-found">',
      '      <p className="ui-eyebrow">404</p>',
      '      <h1>Page not found</h1>',
      '      <p>The page you asked for is not here. It may have moved.</p>',
      '      <a className="ui-btn ui-btn-primary" href={href(routes.home)}>',
      '        Go to the home page',
      '      </a>',
      '    </main>',
      '  );',
      '}',
      '',
    );
  return lines(
    "import { h } from '../lib/dom.js';",
    "import { href, routes } from '../routes.js';",
    '',
    '/** Shown when the address has no page. */',
    'export function NotFound() {',
    '  return [',
    "    h('main', { class: 'ui-error-screen', 'data-screen': 'not-found' }, h('p', { class: 'ui-eyebrow' }, '404'), h('h1', {}, 'Page not found'), h('p', {}, 'The page you asked for is not here. It may have moved.'), h('a', { class: 'ui-btn ui-btn-primary', href: href(routes.home) }, 'Go to the home page')),",
    '  ];',
    '}',
    '',
  );
}

export const usesRouter = (s: Stack) => routingOf(s) !== 'none';

/** Adds "name: '/path'," to the routes object. Null when the object is not found. */
export function addRouteEntry(source: string, name: string, path: string): string | null {
  const all = source.split('\n');
  const at = all.findIndex((l) => /export const routes = \{/.test(l));
  const end = all.findIndex((l, i) => i > at && /^\}/.test(l));
  if (at < 0 || end < 0) return null;
  all.splice(end, 0, `  ${name}: '${path}',`);
  return all.join('\n');
}

/** Adds or removes routes.name in the signedInOnly list. */
export function setSignedIn(source: string, route: string, on: boolean): string | null {
  const m = source.match(/^(export const signedInOnly(?:: string\[\])? = \[)([^\]]*)(\];)$/m);
  if (!m) return null;
  const items = m[2].split(',').map((x) => x.trim()).filter(Boolean).filter((x) => x !== `routes.${route}`);
  if (on) items.push(`routes.${route}`);
  return source.replace(m[0], `${m[1]}${items.join(', ')}${m[3]}`);
}

export function readSignedIn(source: string): string[] {
  const m = source.match(/^export const signedInOnly(?:: string\[\])? = \[([^\]]*)\];$/m);
  return m ? m[1].split(',').map((x) => x.trim().replace(/^routes\./, '')).filter(Boolean) : [];
}
