/** Projects live in this browser (IndexedDB), encrypted when the passcode lock is on. Accounts and sync come with a backend. */
import { create } from 'zustand';
import * as P from '../lib/project';
import type { Project } from '../lib/project';
import type { WorkspaceView } from '../lib/stack';
import * as W from '../lib/graph/wiring';
import type { GraphEdge } from '../lib/graph/types';
import { applyPipeline } from '../lib/pipeline/files';
import { pipelineFor, type PipelineResult } from '../lib/pipeline/model';
import type { Pipeline } from '../lib/pipeline/types';
import { upgradeBlockCss } from '../lib/templates';
import { memoryStorage, openStorage, sealedStorage, type Backend, type ProjectStorage } from './storage';

export interface UpdateOptions {
  /** Changes that are not edits (layout, view) skip the undo history. */
  history?: boolean;
  /** Edits with the same key within a moment merge into one undo step, like typing a word. */
  coalesce?: string;
}

interface ProjectsState {
  projects: Project[];
  /** False until the saved projects have been read from this browser's storage. */
  hydrated: boolean;
  add: (p: Project) => void;
  update: (id: string, fn: (p: Project) => Project, options?: UpdateOptions) => void;
  remove: (id: string) => void;
  clear: () => void;
}

/** Undo and redo, per project, for this visit. Every edit from the Canvas, the Graph, the inspector and the code drawer goes through update(). */
interface History {
  past: Project[];
  future: Project[];
  lastKey?: string;
  lastAt: number;
}
const LIMIT = 100;
const COALESCE_MS = 800;
const histories = new Map<string, History>();
const historyOf = (id: string) => histories.get(id) ?? histories.set(id, { past: [], future: [], lastAt: 0 }).get(id)!;
type HistoryListener = () => void;
const historyListeners = new Set<HistoryListener>();
const notifyHistory = () => historyListeners.forEach((l) => l());

function record(prev: Project, options: UpdateOptions | undefined) {
  if (options?.history === false) return;
  const h = historyOf(prev.id);
  const now = Date.now();
  const merge = options?.coalesce && h.lastKey === options.coalesce && now - h.lastAt < COALESCE_MS && h.past.length > 0;
  if (!merge) {
    h.past.push(prev);
    if (h.past.length > LIMIT) h.past.shift();
  }
  h.future = [];
  h.lastKey = options?.coalesce;
  h.lastAt = now;
}

export const useProjects = create<ProjectsState>()((set) => ({
  projects: [],
  hydrated: false,
  add: (p) => set((s) => ({ projects: [p, ...s.projects] })),
  update: (id, fn, options) => {
    let changed = false;
    set((s) => ({
      projects: s.projects.map((p) => {
        if (p.id !== id) return p;
        const next = fn(p);
        if (next !== p) {
          record(p, options);
          changed = true;
        }
        return next;
      }),
    }));
    if (changed && options?.history !== false) notifyHistory();
  },
  remove: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
  clear: () => set({ projects: [] }),
}));

// ------------------------------------------------------------------ saving

export type SaveState = 'loading' | 'saved' | 'saving' | 'error';
interface SaveStatus {
  state: SaveState;
  backend: Backend | null;
  message: string | null;
  /** When the last save finished. */
  at: number | null;
}
/** Whether what you see is saved in this browser, for the "Saved" badge. */
export const useSaveStatus = create<SaveStatus>()(() => ({ state: 'loading', backend: null, message: null, at: null }));

let storage: ProjectStorage | null = null;
/** The storage without the lock's encryption, so the lock can be turned on and off. */
let base: ProjectStorage | null = null;
/** The last version of each project written to storage (or read from it), so only changed projects are saved. */
const written = new Map<string, Project>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
let inFlight = 0;
const SAVE_DELAY = 300;
const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ui-studio:projects') : null;

function describeError(err: unknown): string {
  const name = (err as { name?: string })?.name;
  if (name === 'QuotaExceededError') return 'This browser has no room left for UI Studio. Export your projects to files, then delete ones you do not need.';
  return `Saving failed: ${err instanceof Error ? err.message : String(err)}. Export the project to a file to keep a copy.`;
}

function settle() {
  if (inFlight === 0 && timers.size === 0 && useSaveStatus.getState().state !== 'error') useSaveStatus.setState({ state: 'saved', at: Date.now(), message: null });
}

const pending = new Set<Promise<void>>();

async function write(p: Project) {
  if (!storage) return;
  const job = writeNow(p);
  pending.add(job);
  await job.finally(() => pending.delete(job));
}

async function writeNow(p: Project) {
  if (!storage) return;
  inFlight++;
  useSaveStatus.setState({ state: 'saving' });
  try {
    await storage.put(p);
    written.set(p.id, p);
    channel?.postMessage({ type: 'put', id: p.id });
    inFlight--;
    useSaveStatus.setState({ state: 'saving', message: null });
    settle();
  } catch (err) {
    inFlight--;
    useSaveStatus.setState({ state: 'error', message: describeError(err) });
  }
}

function schedule(p: Project) {
  clearTimeout(timers.get(p.id));
  useSaveStatus.setState((s) => (s.state === 'error' ? s : { state: 'saving' }));
  timers.set(
    p.id,
    setTimeout(() => {
      timers.delete(p.id);
      // An earlier error clears once a save works again.
      if (useSaveStatus.getState().state === 'error') useSaveStatus.setState({ state: 'saving', message: null });
      void write(useProjects.getState().projects.find((x) => x.id === p.id) ?? p);
    }, SAVE_DELAY),
  );
}

/** Writes every change waiting for its short delay now (the tab is closing or hiding), and resolves once all writes are done. */
export function flushSaves(): Promise<void> {
  for (const [id, t] of timers) {
    clearTimeout(t);
    timers.delete(id);
    const p = useProjects.getState().projects.find((x) => x.id === id);
    if (p) void write(p);
  }
  return Promise.all([...pending]).then(() => undefined);
}

/**
 * Turns the lock's encryption on (a key) or off (null): from now on every
 * save uses it, and every project is saved again so none stays the old way.
 */
export async function rekey(key: CryptoKey | null): Promise<void> {
  if (!base) throw new Error('Projects are not open yet.');
  await flushSaves();
  storage = key ? sealedStorage(base, key) : base;
  for (const p of useProjects.getState().projects) {
    await storage.put(p);
    written.set(p.id, p);
  }
}

function track(state: ProjectsState, prev: ProjectsState) {
  if (!storage || state.projects === prev.projects) return;
  const ids = new Set<string>();
  for (const p of state.projects) {
    ids.add(p.id);
    if (written.get(p.id) !== p) schedule(p);
  }
  for (const id of [...written.keys()])
    if (!ids.has(id)) {
      written.delete(id);
      clearTimeout(timers.get(id));
      timers.delete(id);
      const st = storage;
      void st.remove(id).then(
        () => channel?.postMessage({ type: 'remove', id }),
        (err) => useSaveStatus.setState({ state: 'error', message: describeError(err) }),
      );
    }
}

const byNewest = (a: Project, b: Project) => (b.createdAt ?? 0) - (a.createdAt ?? 0);

/** Older projects get what newer versions need: block styles, and children lists on layout blocks. */
const upgrade = (p: Project): Project => {
  const files = upgradeBlockCss(p.files);
  return files === p.files ? p : { ...p, files };
};

/**
 * Reads saved projects and starts saving changes. Projects added before it
 * finishes (tests do this) are kept. Runs once, on first import in a browser.
 */
export async function hydrate(open: () => Promise<{ storage: ProjectStorage; projects: Project[] }> = openStorage, key: CryptoKey | null = null): Promise<void> {
  try {
    const r = await open();
    base = r.storage;
    storage = key ? sealedStorage(r.storage, key) : r.storage;
    const projects = key ? await storage.loadAll() : r.projects;
    const loaded = projects.filter((p) => p && typeof p.id === 'string' && p.files && p.page);
    for (const p of loaded) written.set(p.id, p);
    const current = useProjects.getState().projects;
    const have = new Set(current.map((p) => p.id));
    const merged = [...current, ...loaded.filter((p) => !have.has(p.id)).map(upgrade)].sort(byNewest);
    useProjects.setState({ projects: merged, hydrated: true });
    useSaveStatus.setState({ state: 'saved', backend: r.storage.backend, at: Date.now(), message: r.storage.backend === 'memory' ? 'This browser does not let UI Studio save here, so projects last until you close the tab. Export them to keep them.' : null });
    useProjects.subscribe(track);
    // Anything already in memory (and anything upgraded) is saved now.
    track(useProjects.getState(), { ...useProjects.getState(), projects: [] });
  } catch (err) {
    storage = memoryStorage();
    base = storage;
    useProjects.setState({ hydrated: true });
    useSaveStatus.setState({ state: 'error', backend: 'memory', message: describeError(err) });
    useProjects.subscribe(track);
  }
}

// Another tab saved or deleted a project: show its version here too.
channel?.addEventListener('message', (e: MessageEvent<{ type: string; id: string }>) => {
  const { type, id } = e.data ?? {};
  if (!storage || typeof id !== 'string') return;
  if (type === 'remove') {
    written.delete(id);
    useProjects.setState((s) => ({ projects: s.projects.filter((p) => p.id !== id) }));
    return;
  }
  if (type === 'put')
    void storage.get(id).then((p) => {
      if (!p) return;
      written.set(id, p);
      useProjects.setState((s) => ({ projects: s.projects.some((x) => x.id === id) ? s.projects.map((x) => (x.id === id ? p : x)) : [p, ...s.projects] }));
    });
});

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSaves);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSaves();
  });
}

/** What the view and layout look like now: undo restores edits, not where you were looking. */
const keepView = (restored: Project, current: Project): Project => ({ ...restored, view: current.view, graphPositions: current.graphPositions, updatedAt: Date.now() });

export const history = {
  canUndo: (id: string) => (histories.get(id)?.past.length ?? 0) > 0,
  canRedo: (id: string) => (histories.get(id)?.future.length ?? 0) > 0,
  undo(id: string): boolean {
    const h = histories.get(id);
    const current = useProjects.getState().projects.find((p) => p.id === id);
    if (!h || !current || !h.past.length) return false;
    const prev = h.past.pop()!;
    h.future.push(current);
    h.lastKey = undefined;
    useProjects.setState((s) => ({ projects: s.projects.map((p) => (p.id === id ? keepView(prev, current) : p)) }));
    notifyHistory();
    return true;
  },
  redo(id: string): boolean {
    const h = histories.get(id);
    const current = useProjects.getState().projects.find((p) => p.id === id);
    if (!h || !current || !h.future.length) return false;
    const next = h.future.pop()!;
    h.past.push(current);
    h.lastKey = undefined;
    useProjects.setState((s) => ({ projects: s.projects.map((p) => (p.id === id ? keepView(next, current) : p)) }));
    notifyHistory();
    return true;
  },
  subscribe(listener: HistoryListener) {
    historyListeners.add(listener);
    return () => {
      historyListeners.delete(listener);
    };
  },
  reset: (id: string) => histories.delete(id),
};

/**
 * Canvas edits rewrite the page's canvas region. While that region holds code
 * the Canvas cannot read, they wait, so what you typed is never written over.
 */
function canvasEdit(id: string, fn: (p: Project) => Project, options?: UpdateOptions) {
  useProjects.getState().update(id, (p) => (p.pageSyncError ? p : fn(p)), options);
}

export const projectActions = {
  insert(id: string, components: string[], index?: number, page = 'Home', parent: string | null = null): string[] {
    let ids: string[] = [];
    useProjects.getState().update(id, (p) => {
      if (p.pageSyncError) return p;
      const r = P.insertSections(p, components, index, page, parent);
      ids = r.ids;
      return r.project;
    });
    return ids;
  },
  remove: (id: string, blockId: string) => canvasEdit(id, (p) => P.removeBlock(p, blockId)),
  duplicate(id: string, blockId: string): string | null {
    let copy: string | null = null;
    useProjects.getState().update(id, (p) => {
      if (p.pageSyncError) return p;
      const r = P.duplicateBlock(p, blockId);
      copy = r.id;
      return r.project;
    });
    return copy;
  },
  /** Moves a block; parent undefined keeps it in its layout block, null puts it at the top of the page. */
  move: (id: string, blockId: string, to: number, parent?: string | null) => canvasEdit(id, (p) => P.moveBlock(p, blockId, to, parent)),
  setProp: (id: string, blockId: string, name: string, value: string) => canvasEdit(id, (p) => P.setBlockProp(p, blockId, name, value), { coalesce: `prop:${blockId}:${name}` }),
  /** Puts the Canvas version of a page's region back, after a code edit it could not read. */
  restorePage: (id: string, page: string) => useProjects.getState().update(id, (p) => P.restorePageRegion(p, page)),
  editFile: (id: string, path: string, content: string) => useProjects.getState().update(id, (p) => P.editFile(p, path, content), { coalesce: `file:${path}` }),
  rename: (id: string, name: string) => useProjects.getState().update(id, (p) => P.renameProject(p, name)),
  setView: (id: string, view: WorkspaceView) => useProjects.getState().update(id, (p) => (p.view === view ? p : { ...p, view }), { history: false }),
  setGraphPositions: (id: string, positions: Record<string, { x: number; y: number }>) =>
    useProjects.getState().update(id, (p) => ({ ...p, graphPositions: { ...p.graphPositions, ...positions } }), { history: false }),
  resetGraphLayout: (id: string) => useProjects.getState().update(id, (p) => ({ ...p, graphPositions: {} }), { history: false }),
  /** Runs a page operation; the project only changes when it succeeds. */
  page(id: string, op: (p: Project) => P.PageResult): P.PageResult | { error: string } {
    let out: P.PageResult | { error: string } = { error: 'This project is not open.' };
    useProjects.getState().update(id, (p) => {
      try {
        const r = op(p);
        out = r;
        return r.error ? p : r.project;
      } catch (err) {
        out = { error: err instanceof Error ? err.message : String(err) };
        return p;
      }
    });
    return out;
  },
  /** Runs a graph operation; the project only changes when it succeeds. */
  graph(id: string, op: (p: Project) => W.WireResult): Omit<W.WireResult, 'project'> {
    let out: Omit<W.WireResult, 'project'> = { error: 'This project is not open.' };
    useProjects.getState().update(id, (p) => {
      try {
        const r = op(p);
        if (!r.error && p.pageSyncError && p.pageSyncFile && r.project.files[p.pageSyncFile] !== p.files[p.pageSyncFile]) {
          out = { error: `${p.pageSyncFile} has code the Canvas cannot read. Fix it in code first, so this change does not write over it.` };
          return p;
        }
        out = { error: r.error, note: r.note, reveal: r.reveal };
        return r.error ? p : r.project;
      } catch (err) {
        out = { error: err instanceof Error ? err.message : String(err) };
        return p;
      }
    });
    return out;
  },
  connect: (id: string, source: string, target: string) => projectActions.graph(id, (p) => W.connect(p, source, target)),
  disconnect: (id: string, edge: GraphEdge) => projectActions.graph(id, (p) => W.disconnect(p, edge)),
  /** The project as it would be with this pipeline applied, without saving it. */
  preview(id: string, pl: Pipeline): Project | null {
    const p = useProjects.getState().projects.find((x) => x.id === id);
    return p ? applyPipeline(p, pl).project : null;
  },
  /**
   * Runs a pipeline operation and writes the pipeline's files into the project.
   * The project only changes when the operation succeeds.
   */
  pipeline(id: string, op: (pl: Pipeline) => PipelineResult | Pipeline, replace: string[] = []): { error?: string; select?: string; note?: string } {
    let out: { error?: string; select?: string; note?: string } = { error: 'This project is not open.' };
    useProjects.getState().update(id, (p) => {
      try {
        const r = op(pipelineFor(p));
        const res: PipelineResult = 'pipeline' in r ? r : { pipeline: r };
        if (res.error) {
          out = { error: res.error };
          return p;
        }
        const applied = applyPipeline(p, res.pipeline, replace);
        out = { select: res.select, note: applied.error };
        return applied.project;
      } catch (err) {
        out = { error: err instanceof Error ? err.message : String(err) };
        return p;
      }
    });
    return out;
  },
};
