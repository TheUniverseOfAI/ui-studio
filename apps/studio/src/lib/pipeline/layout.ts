/** Lays the pipeline out left to right: each stage one column after the latest stage it waits for. */
import { byId } from './model';
import { TRIGGER_ID, type Pipeline } from './types';

export const STAGE_WIDTH = 184;
export const STAGE_HEIGHT = 84;
const COL = 216;
const ROW = 100;

export type XY = { x: number; y: number };

export function columns(pl: Pipeline): Record<string, number> {
  const col: Record<string, number> = {};
  const visit = (id: string, stack: Set<string>): number => {
    if (id in col) return col[id];
    const s = byId(pl, id);
    if (!s || stack.has(id)) return 0;
    stack.add(id);
    const c = 1 + Math.max(0, ...s.needs.map((n) => visit(n, stack)));
    stack.delete(id);
    col[id] = c;
    return c;
  };
  for (const s of pl.stages) visit(s.id, new Set());
  return col;
}

export function autoLayout(pl: Pipeline): Record<string, XY> {
  const col = columns(pl);
  const byCol = new Map<number, string[]>();
  for (const s of pl.stages) byCol.set(col[s.id], [...(byCol.get(col[s.id]) ?? []), s.id]);
  const tallest = Math.max(1, ...[...byCol.values()].map((v) => v.length));
  const out: Record<string, XY> = {};
  for (const [c, ids] of byCol) {
    const top = ((tallest - ids.length) * ROW) / 2;
    ids.forEach((id, i) => (out[id] = { x: c * COL, y: top + i * ROW }));
  }
  out[TRIGGER_ID] = { x: COL - 170, y: ((tallest - 1) * ROW) / 2 + 18 };
  return out;
}

/** Saved positions win; the rest come from the automatic layout. */
export function placeStages(pl: Pipeline): Record<string, XY> {
  return { ...autoLayout(pl), ...pl.positions };
}
