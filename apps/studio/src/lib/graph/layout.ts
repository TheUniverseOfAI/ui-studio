/**
 * Places graph nodes in columns that follow the data: page, components,
 * events, API calls, then stores and routes, with the HTTP client last.
 * Rows follow the page order, so the graph reads in the same order as the Canvas.
 */
import type { GraphNode, NodeKind, ProjectGraph } from './types';

export interface XY {
  x: number;
  y: number;
}

const COLUMN: Record<NodeKind, number> = { page: 0, component: 1, event: 2, api: 3, store: 4, route: 4, client: 4, connector: 5 };
export const NODE_WIDTH = 230;
const COL_GAP = 290;
const ROW_GAP = 28;

/** Height a node takes on screen. Component and page nodes carry a live preview. */
export function nodeHeight(n: Pick<GraphNode, 'kind'>): number {
  return n.kind === 'component' || n.kind === 'page' ? 196 : 92;
}

export function autoLayout(graph: ProjectGraph, pageOrder: string[] = []): Record<string, XY> {
  const rank = new Map<string, number>();
  pageOrder.forEach((c, i) => !rank.has(`comp:${c}`) && rank.set(`comp:${c}`, i));
  const byCol = new Map<number, GraphNode[]>();
  for (const n of graph.nodes) (byCol.get(COLUMN[n.kind]) ?? byCol.set(COLUMN[n.kind], []).get(COLUMN[n.kind])!).push(n);
  const neighbours = (id: string) => graph.edges.filter((e) => e.target === id || e.source === id).map((e) => (e.target === id ? e.source : e.target));
  const out: Record<string, XY> = {};
  const centre = (id: string) => {
    const n = graph.nodes.find((x) => x.id === id);
    return out[id] && n ? out[id].y + nodeHeight(n) / 2 : undefined;
  };

  // Components follow the page order. Every other column sits next to what it is wired to,
  // so a store lines up with the call that writes it, then overlaps are pushed down.
  for (const col of [...byCol.keys()].sort((a, b) => a - b)) {
    const list = byCol.get(col)!;
    const want = new Map<string, number>();
    for (const n of list) {
      if (n.kind === 'component') want.set(n.id, rank.has(n.id) ? rank.get(n.id)! * 1000 : 1e7 + list.indexOf(n));
      else {
        const ys = neighbours(n.id).map(centre).filter((v): v is number => v != null);
        want.set(n.id, ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length - nodeHeight(n) / 2 : 1e7 + list.indexOf(n));
      }
    }
    list.sort((a, b) => want.get(a.id)! - want.get(b.id)! || (n2k(a) - n2k(b)) || a.id.localeCompare(b.id));
    let y = 0;
    for (const n of list) {
      const w = want.get(n.id)!;
      const target = n.kind === 'component' || w >= 1e7 ? y : Math.max(y, Math.round(w));
      out[n.id] = { x: col * COL_GAP, y: target };
      y = target + nodeHeight(n) + ROW_GAP;
    }
  }
  return out;
}

/** Inside a shared column, stores come before routes and the client goes last. */
const n2k = (n: GraphNode) => ({ store: 0, route: 1, client: 2 } as Record<string, number>)[n.kind] ?? 0;

/** Saved positions win; new nodes get a free spot in their column. */
export function placeNodes(graph: ProjectGraph, saved: Record<string, XY>, pageOrder: string[]): Record<string, XY> {
  const auto = autoLayout(graph, pageOrder);
  const out: Record<string, XY> = {};
  const placed: { id: string; x: number; y: number; h: number }[] = [];
  for (const n of graph.nodes) if (saved[n.id]) {
    out[n.id] = saved[n.id];
    placed.push({ id: n.id, ...saved[n.id], h: nodeHeight(n) });
  }
  for (const n of graph.nodes) {
    if (out[n.id]) continue;
    let { x, y } = auto[n.id];
    const h = nodeHeight(n);
    // Move down until it does not overlap anything already placed.
    for (let guard = 0; guard < 200; guard++) {
      const hit = placed.find((q) => Math.abs(q.x - x) < NODE_WIDTH && y < q.y + q.h + 12 && q.y < y + h + 12);
      if (!hit) break;
      y = hit.y + hit.h + ROW_GAP;
    }
    out[n.id] = { x, y };
    placed.push({ id: n.id, x, y, h });
  }
  return out;
}
