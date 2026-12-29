/** Drag data for blocks: from the palette, the library, or a layer being reordered. */
export type DragItem = { kind: 'library'; id: string } | { kind: 'section'; component: string } | { kind: 'move'; blockId: string };

export const DRAG_MIME = 'application/x-ui-studio-block';

export function setDrag(e: React.DragEvent, item: DragItem) {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(item));
  e.dataTransfer.setData('text/plain', item.kind === 'move' ? 'Move block' : 'Insert block');
  e.dataTransfer.effectAllowed = item.kind === 'move' ? 'move' : 'copy';
}

export function readDrag(e: React.DragEvent): DragItem | null {
  try {
    const raw = e.dataTransfer.getData(DRAG_MIME);
    return raw ? (JSON.parse(raw) as DragItem) : null;
  } catch {
    return null;
  }
}

export const isBlockDrag = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes(DRAG_MIME);

/** Where to insert, given the pointer's y inside the page and each block's box. */
export function insertionIndex(y: number, blocks: { top: number; height: number }[]): number {
  for (let i = 0; i < blocks.length; i++) if (y < blocks[i].top + blocks[i].height / 2) return i;
  return blocks.length;
}

/** The y position of the insertion line for an index. */
export function insertionY(index: number, blocks: { top: number; height: number }[]): number {
  if (!blocks.length) return 24;
  if (index >= blocks.length) {
    const last = blocks[blocks.length - 1];
    return last.top + last.height;
  }
  return blocks[index].top;
}

/** One block's box in the preview, in page coordinates, with the layout block it is inside. */
export interface BlockBox {
  id: string;
  parent: string | null;
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface DropTarget {
  /** The layout block to drop into, or null for the top of the page. */
  parent: string | null;
  /** Index among the parent's blocks, counted as they are before the move. */
  index: number;
  /** Where to draw the insertion mark, in page coordinates. */
  mark: { top: number; left: number; width: number; height: number; kind: 'line' | 'box' };
}

const contains = (b: BlockBox, x: number, y: number) => x >= b.left && x <= b.left + b.width && y >= b.top && y <= b.top + b.height;

/**
 * Where a block dropped at (x, y) goes: into the innermost layout block under
 * the pointer (never into the block being moved or anything inside it), at
 * the slot nearest the pointer. Children laid out in a row are read left to
 * right; children stacked down the page are read top to bottom.
 */
export function dropTarget(boxes: BlockBox[], containers: Set<string>, x: number, y: number, moving?: string | null, pageWidth = 0): DropTarget {
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const depth = (b: BlockBox) => {
    let d = 0;
    for (let p = b.parent; p; p = byId.get(p)?.parent ?? null) d++;
    return d;
  };
  const insideMoving = (b: BlockBox) => {
    if (!moving) return false;
    for (let cur: BlockBox | undefined = b; cur; cur = cur.parent ? byId.get(cur.parent) : undefined) if (cur.id === moving) return true;
    return false;
  };
  const host = boxes
    .filter((b) => containers.has(b.id) && contains(b, x, y) && !insideMoving(b))
    .sort((a, b) => depth(b) - depth(a))[0];
  const parent = host?.id ?? null;
  const kids = boxes.filter((b) => b.parent === parent);
  if (!kids.length) {
    const h = host ?? { top: 0, left: 0, width: pageWidth, height: 48 };
    return { parent, index: 0, mark: { top: h.top + 4, left: h.left + 4, width: Math.max(0, h.width - 8), height: Math.max(0, h.height - 8), kind: 'box' } };
  }
  const rowmate = (k: BlockBox) => kids.some((o) => o !== k && o.top < k.top + k.height - 2 && k.top < o.top + o.height - 2);
  let index = 0;
  kids.forEach((k, i) => {
    const after = rowmate(k) ? y > k.top + k.height || (y >= k.top && x > k.left + k.width / 2) : y > k.top + k.height / 2;
    if (after) index = i + 1;
  });
  const mark = (): DropTarget['mark'] => {
    const before = kids[index];
    const prev = kids[index - 1];
    const ref = before ?? prev!;
    if (rowmate(ref) && before && prev && Math.abs(before.top - prev.top) < Math.max(before.height, prev.height) / 2) {
      const xMid = (prev.left + prev.width + before.left) / 2;
      return { top: ref.top, left: xMid - 1, width: 2, height: ref.height, kind: 'line' };
    }
    if (rowmate(ref)) {
      const xAt = before ? before.left - 3 : prev!.left + prev!.width + 1;
      return { top: ref.top, left: xAt, width: 2, height: ref.height, kind: 'line' };
    }
    const yAt = before ? (prev ? (prev.top + prev.height + before.top) / 2 : before.top) : prev!.top + prev!.height;
    const span = host ?? { left: ref.left, width: ref.width };
    return { top: yAt - 1, left: span.left, width: span.width, height: 2, kind: 'line' };
  };
  return { parent, index, mark: mark() };
}
