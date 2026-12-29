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

interface ProjectsState {
  projects: Project[];
  add: (p: Project) => void;
  update: (id: string, fn: (p: Project) => Project) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useProjects = create<ProjectsState>()(
  persist(
    (set) => ({
      projects: [],
      add: (p) => set((s) => ({ projects: [p, ...s.projects] })),
      update: (id, fn) => set((s) => ({ projects: s.projects.map((p) => (p.id === id ? fn(p) : p)) })),
      remove: (id) => set((s) => ({ projects: s.projects.filter((p) => p.id !== id) })),
      clear: () => set({ projects: [] }),
    }),
    { name: 'ui-studio:projects:v1', storage: createJSONStorage(() => safeStorage), version: 1 },
  ),
);

export const projectActions = {
  insert(id: string, components: string[], index?: number): string[] {
    let ids: string[] = [];
    useProjects.getState().update(id, (p) => {
      const r = P.insertSections(p, components, index);
      ids = r.ids;
      return r.project;
    });
    return ids;
  },
  remove: (id: string, blockId: string) => useProjects.getState().update(id, (p) => P.removeBlock(p, blockId)),
  move: (id: string, blockId: string, to: number) => useProjects.getState().update(id, (p) => P.moveBlock(p, blockId, to)),
  setProp: (id: string, blockId: string, name: string, value: string) => useProjects.getState().update(id, (p) => P.setBlockProp(p, blockId, name, value)),
  editFile: (id: string, path: string, content: string) => useProjects.getState().update(id, (p) => P.editFile(p, path, content)),
  rename: (id: string, name: string) => useProjects.getState().update(id, (p) => P.renameProject(p, name)),
  setView: (id: string, view: WorkspaceView) => useProjects.getState().update(id, (p) => (p.view === view ? p : { ...p, view })),
  setGraphPositions: (id: string, positions: Record<string, { x: number; y: number }>) =>
    useProjects.getState().update(id, (p) => ({ ...p, graphPositions: { ...p.graphPositions, ...positions } })),
  resetGraphLayout: (id: string) => useProjects.getState().update(id, (p) => ({ ...p, graphPositions: {} })),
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
