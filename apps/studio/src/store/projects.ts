/** Projects live in this browser (localStorage). Accounts and sync come with the backend. */
import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import * as P from '../lib/project';
import type { Project } from '../lib/project';
import type { WorkspaceView } from '../lib/stack';
import * as W from '../lib/graph/wiring';
import type { GraphEdge } from '../lib/graph/types';
import { applyPipeline } from '../lib/pipeline/files';
import { pipelineFor, type PipelineResult } from '../lib/pipeline/model';
import type { Pipeline } from '../lib/pipeline/types';
import { upgradeBlockCss } from '../lib/templates';

/** localStorage can be missing or throw (private modes, sandboxed frames); fall back to memory. */
const memory = new Map<string, string>();
const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      memory.set(k, v);
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch {
      memory.delete(k);
    }
  },
};

export interface UpdateOptions {
  /** Changes that are not edits (layout, view) skip the undo history. */
  history?: boolean;
  /** Edits with the same key within a moment merge into one undo step, like typing a word. */
  coalesce?: string;
}

interface ProjectsState {
  projects: Project[];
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

export const useProjects = create<ProjectsState>()(
  persist(
    (set) => ({
      projects: [],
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
    }),
    {
      name: 'ui-studio:projects:v1',
      storage: createJSONStorage(() => safeStorage),
      version: 2,
      // Version 2: projects made before the page-type block styles get them in src/styles.css.
      migrate: (persisted, version) => {
        const state = persisted as { projects?: Project[] };
        if (version < 2 && Array.isArray(state?.projects)) state.projects = state.projects.map((p) => ({ ...p, files: upgradeBlockCss(p.files) }));
        return state as ProjectsState;
      },
    },
  ),
);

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

export const projectActions = {
  insert(id: string, components: string[], index?: number, page = 'Home'): string[] {
    let ids: string[] = [];
    useProjects.getState().update(id, (p) => {
      const r = P.insertSections(p, components, index, page);
      ids = r.ids;
      return r.project;
    });
    return ids;
  },
  remove: (id: string, blockId: string) => useProjects.getState().update(id, (p) => P.removeBlock(p, blockId)),
  duplicate(id: string, blockId: string): string | null {
    let copy: string | null = null;
    useProjects.getState().update(id, (p) => {
      const r = P.duplicateBlock(p, blockId);
      copy = r.id;
      return r.project;
    });
    return copy;
  },
  move: (id: string, blockId: string, to: number) => useProjects.getState().update(id, (p) => P.moveBlock(p, blockId, to)),
  setProp: (id: string, blockId: string, name: string, value: string) => useProjects.getState().update(id, (p) => P.setBlockProp(p, blockId, name, value), { coalesce: `prop:${blockId}:${name}` }),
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
