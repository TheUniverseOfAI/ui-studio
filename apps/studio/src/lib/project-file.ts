/**
 * Projects as JSON files: one project (Save as JSON in the workspace) or all of
 * them (a backup from Projects). Importing checks the file carefully, gives the
 * project a new id so nothing already here is replaced, and reads each page
 * back from its code, so the Canvas, graph and code agree from the start.
 */
import { SECTIONS } from './blocks/registry';
import { pageFilePath, parsePageFile, reconcile, type BlockInstance, type PageModel } from './page-model';
import { newId, type Project } from './project';
import { upgradeBlockCss } from './templates';

export const PROJECT_FORMAT = 'ui-studio-project';
export const BACKUP_FORMAT = 'ui-studio-backup';
export const FILE_VERSION = 1;
const MAX_BYTES = 25 * 1024 * 1024;

export interface ProjectFile {
  format: typeof PROJECT_FORMAT;
  version: number;
  exportedAt: string;
  project: Project;
}
export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  exportedAt: string;
  projects: Project[];
}

/** Undo history, layout positions and the like stay; only fields that make no sense elsewhere are dropped. */
const clean = (p: Project): Project => {
  const { pageSyncError: _e, pageSyncFile: _f, ...rest } = p;
  return { ...rest, pageSyncError: null } as Project;
};

export function projectToJson(p: Project, now = new Date()): string {
  const file: ProjectFile = { format: PROJECT_FORMAT, version: FILE_VERSION, exportedAt: now.toISOString(), project: clean(p) };
  return JSON.stringify(file, null, 2) + '\n';
}

export function backupToJson(ps: Project[], now = new Date()): string {
  const file: BackupFile = { format: BACKUP_FORMAT, version: FILE_VERSION, exportedAt: now.toISOString(), projects: ps.map(clean) };
  return JSON.stringify(file, null, 2) + '\n';
}

/** A file name for a project: acme-storefront.uistudio.json */
export const projectFileName = (name: string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project'}.uistudio.json`;

export type ImportResult = { ok: true; projects: Project[]; notes: string[] } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const SAFE_PATH = /^(?!\/)(?!.*(?:^|\/)\.\.(?:\/|$))[\w@.\-/ ]+$/;

function checkBlocks(v: unknown, where: string, seen: Set<string>): string | null {
  if (!Array.isArray(v)) return `${where} is not a list of blocks.`;
  for (const b of v) {
    if (!isObj(b) || typeof b.id !== 'string' || typeof b.component !== 'string' || !/^[A-Z][A-Za-z0-9_]*$/.test(b.component)) return `${where} has a block without a valid id and component name.`;
    if (seen.has(b.id)) return `${where} uses the block id ${b.id} twice.`;
    seen.add(b.id);
    if (!isObj(b.props) || Object.values(b.props).some((x) => typeof x !== 'string')) return `The ${b.component} block in ${where} has props that are not text.`;
    if (b.children !== undefined) {
      const inner = checkBlocks(b.children, `${b.component} in ${where}`, seen);
      if (inner) return inner;
    }
  }
  return null;
}

function checkProject(v: unknown): string | null {
  if (!isObj(v)) return 'The file has no project in it.';
  if (typeof v.name !== 'string' || !v.name.trim()) return 'The project has no name.';
  const s = v.stack;
  if (!isObj(s) || (s.type !== 'react' && s.type !== 'js')) return 'The project does not say whether it is React or pure JavaScript.';
  if (s.type === 'react' && !['19', '18', '17'].includes(String(s.react))) return 'The project uses a React version UI Studio does not support (19, 18 or 17).';
  if (!isObj(v.files)) return 'The project has no files.';
  for (const [path, text] of Object.entries(v.files)) {
    if (typeof text !== 'string') return `The file ${path} is not text.`;
    if (!SAFE_PATH.test(path)) return `The file path ${path} is not allowed: paths must stay inside the project.`;
  }
  if (!isObj(v.page) || typeof v.page.name !== 'string') return 'The project has no Home page.';
  const seen = new Set<string>();
  const pages = [v.page, ...(Array.isArray(v.pages) ? v.pages : [])];
  if (v.pages !== undefined && !Array.isArray(v.pages)) return 'The project pages are not a list.';
  for (const pg of pages) {
    if (!isObj(pg) || typeof pg.name !== 'string' || !/^[A-Z][A-Za-z0-9]*$/.test(pg.name)) return 'A page has no valid name.';
    const bad = checkBlocks(pg.blocks, `the ${pg.name} page`, seen);
    if (bad) return bad;
  }
  return null;
}

const containerize = (bs: BlockInstance[]): BlockInstance[] => bs.map((b) => ({ ...b, ...(b.children ? { children: containerize(b.children) } : SECTIONS[b.component]?.container ? { children: [] } : {}) }));

/** Brings one imported project in line: new id, unique name, current styles, pages read from their code. */
function adopt(raw: Project, taken: Set<string>, notes: string[]): Project {
  let name = raw.name.trim();
  if (taken.has(name)) {
    let n = 1;
    const base = `${name} (imported)`;
    name = base;
    while (taken.has(name)) name = `${base} ${++n}`;
  }
  taken.add(name);
  const now = Date.now();
  let p: Project = {
    ...raw,
    id: newId('p'),
    name,
    view: raw.view === 'graph' || raw.view === 'split' ? raw.view : 'canvas',
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : now,
    updatedAt: now,
    pageSyncError: null,
    pageSyncFile: undefined,
    files: upgradeBlockCss(raw.files),
  };
  // The code is the source of truth: each page's block list is read from its file.
  const readPage = (pg: PageModel): PageModel => {
    const path = pageFilePath(p.stack, pg.name);
    const src = p.files[path];
    if (src === undefined) return { ...pg, blocks: containerize(pg.blocks) };
    const parsed = parsePageFile(p.stack, src);
    if (!parsed.ok) {
      p = { ...p, pageSyncError: parsed.reason, pageSyncFile: path };
      notes.push(`${name}: the Canvas cannot read ${path} yet, so its code is kept as it is. ${parsed.reason}`);
      return { ...pg, blocks: containerize(pg.blocks) };
    }
    return { ...pg, blocks: containerize(reconcile(pg.blocks, parsed.blocks, () => newId())) };
  };
  const page = readPage(p.page);
  const pages = p.pages?.map(readPage);
  return { ...p, page, pages };
}

/** Reads a project file or a backup. `existing` are the names already in this browser. */
export function importProjects(text: string, existing: string[] = []): ImportResult {
  if (text.length > MAX_BYTES) return { ok: false, error: 'The file is larger than 25 MB, which is more than a UI Studio project should be.' };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON. Pick a file saved with Save as JSON or Export all.' };
  }
  let raw: unknown[];
  if (isObj(data) && data.format === PROJECT_FORMAT) raw = [data.project];
  else if (isObj(data) && data.format === BACKUP_FORMAT && Array.isArray(data.projects)) raw = data.projects;
  else if (isObj(data) && isObj(data.files) && isObj(data.page)) raw = [data];
  else return { ok: false, error: 'This JSON is not a UI Studio project. Pick a file saved with Save as JSON or Export all.' };
  if (isObj(data) && typeof data.version === 'number' && data.version > FILE_VERSION) return { ok: false, error: 'The file was saved by a newer UI Studio. Update this one to open it.' };
  if (!raw.length) return { ok: false, error: 'The backup has no projects in it.' };
  for (const r of raw) {
    const bad = checkProject(r);
    if (bad) return { ok: false, error: bad };
  }
  const taken = new Set(existing);
  const notes: string[] = [];
  return { ok: true, projects: (raw as Project[]).map((r) => adopt(r, taken, notes)), notes };
}
