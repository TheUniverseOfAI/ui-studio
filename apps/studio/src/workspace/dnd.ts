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
