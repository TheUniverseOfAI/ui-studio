/** Project operations. All pure: they take a project and return a new one, so the store and the tests share them. */
import { SECTIONS, defaultProps, sectionFiles } from './blocks/registry';
import { pageFilePath, parsePageFile, reconcile, updatePageFile, type BlockInstance, type PageModel, emptyPage } from './page-model';
import type { Stack, WorkspaceView } from './stack';
import { createProjectFiles, type Files } from './templates';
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
  /** The build and deploy pipeline, once it was added to the project. */
  pipeline?: Pipeline;
  /** The last generated content of each workflow file, to tell your own edits apart. */
  pipelineWritten?: Record<string, string>;
}

let counter = 0;
export const newId = (prefix = 'b') => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

const knownComponents = () => Object.keys(SECTIONS);

export function createProject(name: string, stack: Stack, view: WorkspaceView = 'canvas'): Project {
  const now = Date.now();
  return { id: newId('p'), name: name.trim() || 'Untitled project', stack, files: createProjectFiles(name.trim() || 'Untitled project', stack), page: emptyPage(), view, createdAt: now, updatedAt: now, pageSyncError: null };
}

function withPage(p: Project, page: PageModel, extraFiles: Files = {}): Project {
  const path = pageFilePath(p.stack);
  const files = { ...extraFiles, ...p.files };
  // New files only fill gaps: a block you already edited keeps your version.
  for (const [k, v] of Object.entries(extraFiles)) if (!(k in p.files)) files[k] = v;
  files[path] = updatePageFile(p.stack, p.files[path] ?? '', page, knownComponents());
  return { ...p, files, page, updatedAt: Date.now(), pageSyncError: null };
}

/** Inserts sections at an index (end of page by default). Returns the project and the new instance ids. */
export function insertSections(p: Project, components: string[], index = p.page.blocks.length): { project: Project; ids: string[] } {
  const added: BlockInstance[] = components.map((c) => ({ id: newId(), component: c, props: defaultProps(c, p.stack) }));
  const blocks = [...p.page.blocks];
  blocks.splice(Math.max(0, Math.min(index, blocks.length)), 0, ...added);
  const files: Files = Object.assign({}, ...components.map((c) => sectionFiles(c, p.stack)));
  return { project: withPage(p, { ...p.page, blocks }, files), ids: added.map((b) => b.id) };
}

export function removeBlock(p: Project, id: string): Project {
  return withPage(p, { ...p.page, blocks: p.page.blocks.filter((b) => b.id !== id) });
}

export function moveBlock(p: Project, id: string, toIndex: number): Project {
  const blocks = [...p.page.blocks];
  const from = blocks.findIndex((b) => b.id === id);
  if (from < 0) return p;
  const [b] = blocks.splice(from, 1);
  const to = Math.max(0, Math.min(toIndex > from ? toIndex - 1 : toIndex, blocks.length));
  blocks.splice(to, 0, b);
  return withPage(p, { ...p.page, blocks });
}

export function setBlockProp(p: Project, id: string, name: string, value: string): Project {
  return withPage(p, { ...p.page, blocks: p.page.blocks.map((b) => (b.id === id ? { ...b, props: { ...b.props, [name]: value } } : b)) });
}

/** Saves a file edit. Edits to the page file are read back into the Canvas. */
export function editFile(p: Project, path: string, content: string): Project {
  const next: Project = { ...p, files: { ...p.files, [path]: content }, updatedAt: Date.now() };
  if (path !== pageFilePath(p.stack)) return next;
  const parsed = parsePageFile(p.stack, content);
  if (!parsed.ok) return { ...next, pageSyncError: parsed.reason };
  return { ...next, page: { ...p.page, blocks: reconcile(p.page.blocks, parsed.blocks, () => newId()) }, pageSyncError: null };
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
