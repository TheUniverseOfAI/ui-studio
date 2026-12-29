/** Project operations. All pure: they take a project and return a new one, so the store and the tests share them. */
import { SECTIONS, defaultProps, sectionFiles } from './blocks/registry';
import { pageFilePath, pageNameOf, parsePageFile, reconcile, updatePageFile, type BlockInstance, type PageModel, emptyPage } from './page-model';
import { featuresOf, hasRouter, modExt, srcPath, type Stack, type WorkspaceView } from './stack';
import { createProjectFiles, upgradeBlockCss, type Files } from './templates';
import { addRouteEntry, addRouteLine, routerFileTs, routesFileTs, setSignedIn } from './setup/router';
import { PAGE_PROPS, pageType, type PageType } from './setup/pages';
import type { Pipeline } from './pipeline/types';

export interface Project {
  id: string;
  name: string;
  stack: Stack;
  files: Files;
  page: PageModel;
  view: WorkspaceView;
  createdAt: number;
  updatedAt: number;
  /** Set when the page file was edited into a shape the Canvas cannot read. */
  pageSyncError: string | null;
  /** Where you placed nodes in the Graph view. Nodes you never moved are laid out automatically. */
  graphPositions?: Record<string, { x: number; y: number }>;
  /** Pages besides Home, each with its own file in src/pages and a route. */
  pages?: PageModel[];
  /** The build and deploy pipeline, once it was added to the project. */
  pipeline?: Pipeline;
  /** The last generated content of each workflow file, to tell your own edits apart. */
  pipelineWritten?: Record<string, string>;
}

let counter = 0;
export const newId = (prefix = 'b') => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const knownComponents = () => Object.keys(SECTIONS);

export function createProject(name: string, stack: Stack, view: WorkspaceView = 'canvas', pageTypes: string[] = []): Project {
  const now = Date.now();
  let p: Project = { id: newId('p'), name: name.trim() || 'Untitled project', stack, files: createProjectFiles(name.trim() || 'Untitled project', stack), page: emptyPage(), view, createdAt: now, updatedAt: now, pageSyncError: null };
  if (!hasRouter(stack)) return p;
  const wanted = [...pageTypes];
  // Guarded pages send visitors to sign in, so that page has to exist.
  if (featuresOf(stack).authGuard && !wanted.includes('sign-in')) wanted.push('sign-in');
  for (const id of wanted) {
    const r = addPage(p, id);
    if (!r.error) p = r.project;
  }
  return p;
}

export interface PageResult {
  project: Project;
  error?: string;
  page?: string;
  file?: string;
}

const PAGE_NAME = /^[A-Z][A-Za-z0-9]*$/;
const ROUTE_NAME = /^[a-z][A-Za-z0-9]*$/;

/** Adds a page: its file, its route and its line in the router. From a page type, or empty with a name and path. */
export function addPage(p: Project, typeOrName: string, custom?: { route: string; path: string }): PageResult {
  const fail = (error: string): PageResult => ({ project: p, error });
  if (!hasRouter(p.stack)) return fail('This project has no router, so it has one page. Start a project with a router to add pages.');
  const type: PageType | undefined = custom ? undefined : pageType(typeOrName);
  if (!custom && !type) return fail(`There is no page type ${typeOrName}.`);
  const name = type ? type.page : typeOrName.trim();
  const route = type ? type.route : custom!.route.trim();
  let path = type ? type.path : custom!.path.trim();
  if (!path.startsWith('/')) path = `/${path}`;
  if (!PAGE_NAME.test(name) || ['Home', 'NotFound', 'App'].includes(name)) return fail('Use a page name like About or OrderHistory: letters and digits, starting with a capital.');
  if (!ROUTE_NAME.test(route)) return fail('Use a route name like about or orderHistory.');
  if (!/^\/[\w\-/:]*$/.test(path)) return fail('Use a path like /about or /orders/:id.');
  if (allPages(p).some((x) => x.name === name)) return fail(`There is already a ${name} page.`);
  const routesPath = srcPath(p.stack, routesFileTs(p.stack));
  const routerPath = srcPath(p.stack, routerFileTs(p.stack));
  const routes = p.files[routesPath];
  const router = p.files[routerPath];
  if (!routes || !router) return fail(`${routesPath} or ${routerPath} is missing, so the page cannot be routed.`);
  if (new RegExp(`^\\s+${route}:`, 'm').test(routes)) return fail(`There is already a route named ${route}.`);
  let nextRoutes = addRouteEntry(routes, route, path);
  const js = p.stack.type === 'js';
  const nextRouter = addRouteLine(p.stack, router, { page: name, route, path }, `import { ${name} } from './pages/${name}${js ? '.js' : ''}';`);
  if (!nextRoutes || !nextRouter) return fail(`Could not find the routes object or the pages:start and pages:end list. Add ${name} by hand.`);
  if (type?.signedIn && featuresOf(p.stack).authGuard) nextRoutes = setSignedIn(nextRoutes, route, true) ?? nextRoutes;
  const page: PageModel = { name, blocks: [] };
  const file = pageFilePath(p.stack, name);
  let next: Project = { ...p, pages: [...(p.pages ?? []), page], files: { ...p.files, [routesPath]: nextRoutes, [routerPath]: nextRouter, [file]: '' }, updatedAt: Date.now() };
  // Blocks the project cannot use (a missing connector) are left out.
  const sections = (type?.sections ?? []).filter((c) => SECTIONS[c] && !SECTIONS[c].requires?.(p.stack));
  next = withPage(next, page);
  if (sections.length) {
    next = insertSections(next, sections, 0, name).project;
    const props = type ? PAGE_PROPS[type.id] : undefined;
    if (props) for (const b of getPage(next, name).blocks) for (const [k, v] of Object.entries(props[b.component] ?? {})) next = setBlockProp(next, b.id, k, v);
  }
  return { project: next, page: name, file };
}

/** Where a page lives: its route key and path, from src/routes and the router's list. */
export const routesModule = (s: Stack) => `src/routes.${modExt(s)}`;

/** Home first, then the other pages in the order they were added. */
export function allPages(p: Pick<Project, 'page' | 'pages'>): PageModel[] {
  return [p.page, ...(p.pages ?? [])];
}

export function getPage(p: Pick<Project, 'page' | 'pages'>, name = 'Home'): PageModel {
  return allPages(p).find((x) => x.name === name) ?? p.page;
}

/** The page a block instance is on. */
export function pageOfBlock(p: Pick<Project, 'page' | 'pages'>, id: string): PageModel {
  return allPages(p).find((x) => x.blocks.some((b) => b.id === id)) ?? p.page;
}

function putPage(p: Project, page: PageModel): Project {
  return page.name === p.page.name ? { ...p, page } : { ...p, pages: (p.pages ?? []).map((x) => (x.name === page.name ? page : x)) };
}

function withPage(p: Project, page: PageModel, extraFiles: Files = {}): Project {
  const path = pageFilePath(p.stack, page.name);
  const files = { ...extraFiles, ...p.files };
  // New files only fill gaps: a block you already edited keeps your version.
  for (const [k, v] of Object.entries(extraFiles)) if (!(k in p.files)) files[k] = v;
  files[path] = updatePageFile(p.stack, p.files[path] ?? '', page, knownComponents());
  return { ...putPage(p, page), files, updatedAt: Date.now(), pageSyncError: null };
}

/** Inserts sections at an index (end of page by default) on a page (Home by default). Returns the project and the new instance ids. */
export function insertSections(p: Project, components: string[], index?: number, pageName = 'Home'): { project: Project; ids: string[] } {
  const page = getPage(p, pageName);
  const added: BlockInstance[] = components.map((c) => ({ id: newId(), component: c, props: defaultProps(c, p.stack) }));
  const blocks = [...page.blocks];
  blocks.splice(Math.max(0, Math.min(index ?? blocks.length, blocks.length)), 0, ...added);
  const files: Files = Object.assign({}, ...components.map((c) => sectionFiles(c, p.stack)));
  // Blocks bring their styles: projects made before those styles existed get them now.
  const project = withPage({ ...p, files: upgradeBlockCss(p.files) }, { ...page, blocks }, files);
  return { project, ids: added.map((b) => b.id) };
}

export function removeBlock(p: Project, id: string): Project {
  const page = pageOfBlock(p, id);
  return withPage(p, { ...page, blocks: page.blocks.filter((b) => b.id !== id) });
}

export function moveBlock(p: Project, id: string, toIndex: number): Project {
  const page = pageOfBlock(p, id);
  const blocks = [...page.blocks];
  const from = blocks.findIndex((b) => b.id === id);
  if (from < 0) return p;
  const [b] = blocks.splice(from, 1);
  const to = Math.max(0, Math.min(toIndex > from ? toIndex - 1 : toIndex, blocks.length));
  blocks.splice(to, 0, b);
  return withPage(p, { ...page, blocks });
}

export function setBlockProp(p: Project, id: string, name: string, value: string): Project {
  const page = pageOfBlock(p, id);
  return withPage(p, { ...page, blocks: page.blocks.map((b) => (b.id === id ? { ...b, props: { ...b.props, [name]: value } } : b)) });
}

/** Saves a file edit. Edits to a page file are read back into the Canvas. */
export function editFile(p: Project, path: string, content: string): Project {
  const next: Project = { ...p, files: { ...p.files, [path]: content }, updatedAt: Date.now() };
  const name = pageNameOf(path);
  const page = name ? allPages(p).find((x) => x.name === name) : undefined;
  if (!page || path !== pageFilePath(p.stack, page.name)) return next;
  const parsed = parsePageFile(p.stack, content);
  if (!parsed.ok) return { ...next, pageSyncError: parsed.reason };
  return { ...putPage(next, { ...page, blocks: reconcile(page.blocks, parsed.blocks, () => newId()) }), pageSyncError: null };
}

export function renameProject(p: Project, name: string): Project {
  return { ...p, name: name.trim() || p.name, updatedAt: Date.now() };
}

export function duplicateProject(p: Project): Project {
  const now = Date.now();
  return { ...p, id: newId('p'), name: `${p.name} copy`, createdAt: now, updatedAt: now };
}

/** A sample to start from: the done-when project for milestone 1. */
export function sampleProject(): Project {
  const p = createProject('Acme storefront', { type: 'react', react: '18', state: 'zustand', fetching: 'tanstack-query', http: 'fetch', forms: 'rhf-zod' });
  return insertSections(p, ['TopBar', 'Hero', 'FeatureCards', 'SignIn', 'Footer']).project;
}

/** Copies a block right after itself, with the same props. */
export function duplicateBlock(p: Project, id: string): { project: Project; id: string | null } {
  const page = pageOfBlock(p, id);
  const i = page.blocks.findIndex((b) => b.id === id);
  if (i < 0) return { project: p, id: null };
  const copy = { ...page.blocks[i], id: newId(), props: { ...page.blocks[i].props } };
  const blocks = [...page.blocks];
  blocks.splice(i + 1, 0, copy);
  return { project: withPage(p, { ...page, blocks }), id: copy.id };
}

const routesPathOf = (p: Project) => srcPath(p.stack, routesFileTs(p.stack));
const routerPathOf = (p: Project) => srcPath(p.stack, routerFileTs(p.stack));

/** The route key and path a page is shown at, read from the router's list and src/routes. */
export function pageRoute(p: Project, name: string): { route: string; path: string } | null {
  const router = p.files[routerPathOf(p)] ?? '';
  const line = router.split('\n').find((l) => new RegExp(`(<${name} />|, ${name}\\])`).test(l) && /routes\.\w+/.test(l));
  const route = line?.match(/routes\.(\w+)/)?.[1];
  if (!route) return null;
  const path = (p.files[routesPathOf(p)] ?? '').match(new RegExp(`^\\s+${route}:\\s*'([^']*)'`, 'm'))?.[1];
  return path === undefined ? null : { route, path };
}

/** Takes a page out: its file, its line and import in the router, and its route. Home stays. */
export function deletePage(p: Project, name: string): PageResult {
  if (name === p.page.name) return { project: p, error: 'Home is the page at /, so it stays. Clear its blocks instead.' };
  if (!(p.pages ?? []).some((x) => x.name === name)) return { project: p, error: `There is no ${name} page.` };
  const files = { ...p.files };
  delete files[pageFilePath(p.stack, name)];
  const r = pageRoute(p, name);
  const routerPath = routerPathOf(p);
  if (files[routerPath])
    files[routerPath] = files[routerPath]
      .split('\n')
      .filter((l) => !(l.includes(`<${name} />`) || l.includes(`, ${name}],`)) && !new RegExp(`^import \\{ ${name} \\} from './pages/${name}(\\.js)?';$`).test(l))
      .join('\n');
  const routesPath = routesPathOf(p);
  if (r && files[routesPath]) {
    let src = files[routesPath].split('\n').filter((l) => !new RegExp(`^\\s+${r.route}:\\s*'`).test(l)).join('\n');
    src = setSignedIn(src, r.route, false) ?? src;
    files[routesPath] = src;
  }
  return { project: { ...p, files, pages: (p.pages ?? []).filter((x) => x.name !== name), updatedAt: Date.now() }, page: name };
}

/** Renames a page (its file, component and router line) and can move it to a new path. */
export function renamePage(p: Project, name: string, newName: string, newPath?: string): PageResult {
  const fail = (error: string): PageResult => ({ project: p, error });
  const page = (p.pages ?? []).find((x) => x.name === name);
  if (!page) return fail(name === p.page.name ? 'Home is the page at /, so it keeps its name.' : `There is no ${name} page.`);
  const to = newName.trim();
  if (to !== name) {
    if (!PAGE_NAME.test(to) || ['Home', 'NotFound', 'App'].includes(to)) return fail('Use a page name like About or OrderHistory: letters and digits, starting with a capital.');
    if (allPages(p).some((x) => x.name === to)) return fail(`There is already a ${to} page.`);
  }
  const files = { ...p.files };
  const oldFile = pageFilePath(p.stack, name);
  const newFile = pageFilePath(p.stack, to);
  const src = files[oldFile] ?? '';
  delete files[oldFile];
  files[newFile] = src.replace(new RegExp(`export function ${name}\\(`), `export function ${to}(`);
  const routerPath = routerPathOf(p);
  if (files[routerPath])
    files[routerPath] = files[routerPath]
      .replace(`<${name} />`, `<${to} />`)
      .replace(`, ${name}],`, `, ${to}],`)
      .replace(new RegExp(`^import \\{ ${name} \\} from './pages/${name}(\\.js)?';$`, 'm'), (_m, js) => `import { ${to} } from './pages/${to}${js ?? ''}';`);
  const r = pageRoute(p, name);
  if (newPath !== undefined && r) {
    let path = newPath.trim();
    if (!path.startsWith('/')) path = `/${path}`;
    if (!/^\/[\w\-/:]*$/.test(path)) return fail('Use a path like /about or /orders/:id.');
    files[routesPathOf(p)] = files[routesPathOf(p)].replace(new RegExp(`^(\\s+${r.route}:\\s*)'[^']*'`, 'm'), `$1'${path}'`);
  }
  return { project: { ...p, files, pages: (p.pages ?? []).map((x) => (x.name === name ? { ...x, name: to } : x)), updatedAt: Date.now() }, page: to, file: newFile };
}

/** Moves a page up or down in the pages list and in the router's list. */
export function movePage(p: Project, name: string, delta: -1 | 1): PageResult {
  const pages = [...(p.pages ?? [])];
  const i = pages.findIndex((x) => x.name === name);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= pages.length) return { project: p, error: 'That page is already at the end of the list.' };
  [pages[i], pages[j]] = [pages[j], pages[i]];
  const files = { ...p.files };
  const routerPath = routerPathOf(p);
  const lines = (files[routerPath] ?? '').split('\n');
  const at = (n: string) => lines.findIndex((l) => l.includes(`<${n} />`) || l.includes(`, ${n}],`));
  const a = at(name);
  const b = at(pages[i].name);
  if (a >= 0 && b >= 0) {
    [lines[a], lines[b]] = [lines[b], lines[a]];
    files[routerPath] = lines.join('\n');
  }
  return { project: { ...p, pages, files, updatedAt: Date.now() }, page: name };
}

/**
 * Adds a router to a project that was made without one, so it can have more
 * pages: React Router for React (the version follows React), the small hash
 * router for pure JS. The Home page stays at /.
 */
export function enableRouter(p: Project): PageResult {
  if (hasRouter(p.stack)) return { project: p, error: 'This project already has a router.' };
  const stack: Stack = { ...p.stack, routing: p.stack.type === 'react' ? 'react-router' : 'hash' };
  const fresh = createProjectFiles(p.name, { ...stack, connectors: stack.connectors ?? {} });
  const files = { ...p.files };
  for (const f of [routesPathOf({ ...p, stack }), routerPathOf({ ...p, stack }), pageFilePath(stack, 'NotFound')]) if (!(f in files)) files[f] = fresh[f];
  const react = p.stack.type === 'react';
  const appPath = srcPath(p.stack, react ? 'src/App.tsx' : 'src/main.js');
  const app = files[appPath] ?? '';
  let next: string;
  if (react) {
    if (!/<Home \/>/.test(app)) return { project: p, error: `${appPath} no longer renders <Home />, so the router cannot take its place. Render <RouterProvider router={router} /> there by hand.` };
    next = app
      .replace('<Home />', '<RouterProvider router={router} />')
      .replace(/^import \{ Home \} from '\.\/pages\/Home';$/m, `import { RouterProvider } from '${stack.react === '17' ? 'react-router-dom' : 'react-router'}';\nimport { router } from './router';`);
  } else {
    if (!/root\.append\(\.\.\.Home\(\)\)|\.append\(\.\.\.Home\(\)\)/.test(app)) return { project: p, error: 'src/main.js no longer appends Home(), so the router cannot take its place. Call startRouter(root) there by hand.' };
    next = app
      .replace(/document\.getElementById\('root'\)\.append\(\.\.\.Home\(\)\);/, "startRouter(document.getElementById('root'));")
      .replace('root.append(...Home())', 'startRouter(root)')
      .replace("import { Home } from './pages/Home.js';", "import { startRouter } from './router.js';");
  }
  files[appPath] = next;
  // The package.json gets the router package.
  if (react && files['package.json']) {
    try {
      const pkg = JSON.parse(files['package.json']);
      const fromFresh = JSON.parse(fresh['package.json']).dependencies;
      const name = stack.react === '17' ? 'react-router-dom' : 'react-router';
      pkg.dependencies = { ...pkg.dependencies, [name]: fromFresh[name] };
      files['package.json'] = JSON.stringify(pkg, null, 2) + '\n';
    } catch {
      // A package.json you broke by hand stays as it is.
    }
  }
  return { project: { ...p, stack, files, updatedAt: Date.now() } };
}
