import { useState, type ReactNode } from 'react';
import { SECTIONS, LIBRARY } from '../lib/blocks/registry';
import type { BlockInstance } from '../lib/page-model';
import { IconCopy, IconDrag, IconPlus, IconTrash } from '../components/Icons';
import { isBlockDrag, readDrag, setDrag, type DragItem } from './dnd';

interface Props {
  blocks: BlockInstance[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onDrop: (item: DragItem, index: number) => void;
  onAdd: (item: DragItem) => void;
  onDragState: (dragging: boolean) => void;
  onRemove: (id: string) => void;
  onDuplicate?: (id: string) => void;
  /** The page whose layers these are. */
  pageName?: string;
  /** The pages list, shown above the layers. */
  pages?: ReactNode;
}

export const sectionTitle = (component: string) => SECTIONS[component]?.title ?? component;

export function Layers({ blocks, selected, onSelect, onDrop, onAdd, onDragState, onRemove, onDuplicate, pageName = 'Home', pages }: Props) {
  const [over, setOver] = useState<number | null>(null);
  return (
    <aside className="ws-left" aria-label="Pages, layers and blocks">
      {pages}
      <div className="eyebrow" style={{ marginTop: pages ? 12 : 0 }}>
        Layers
      </div>
      <ul
        className="layers"
        aria-label="Page layers"
        onDragOver={(e) => {
          if (!isBlockDrag(e)) return;
          e.preventDefault();
          if (e.target === e.currentTarget) setOver(blocks.length);
        }}
        onDragLeave={(e) => {
          if (e.target === e.currentTarget) setOver(null);
        }}
        onDrop={(e) => {
          const item = readDrag(e);
          if (item) onDrop(item, over ?? blocks.length);
          setOver(null);
        }}
      >
        <li>
          <button type="button" className={`tree${selected === null ? ' sel' : ''}`} onClick={() => onSelect(null)}>
            Page: {pageName}
          </button>
        </li>
        {blocks.map((b, i) => (
          <li
            key={b.id}
            className={over === i ? 'drop-before' : undefined}
            draggable
            onDragStart={(e) => {
              setDrag(e, { kind: 'move', blockId: b.id });
              onDragState(true);
            }}
            onDragEnd={() => {
              onDragState(false);
              setOver(null);
            }}
            onDragOver={(e) => {
              if (!isBlockDrag(e)) return;
              e.preventDefault();
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              setOver(e.clientY < r.top + r.height / 2 ? i : i + 1);
            }}
          >
            <button
              type="button"
              className={`tree indent${selected === b.id ? ' sel' : ''}`}
              aria-current={selected === b.id ? 'true' : undefined}
              onClick={() => onSelect(b.id)}
            >
              <IconDrag className="drag-handle" />
              <span className="truncate">{sectionTitle(b.component)}</span>
            </button>
            <span className="row-actions">
              {onDuplicate && (
                <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Duplicate ${sectionTitle(b.component)}`} title="Duplicate" onClick={() => onDuplicate(b.id)}>
                  <IconCopy size={12} />
                </button>
              )}
              <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Delete ${sectionTitle(b.component)}`} title="Delete" onClick={() => onRemove(b.id)}>
                <IconTrash size={12} />
              </button>
            </span>
          </li>
        ))}
        {over === blocks.length && blocks.length > 0 && <li className="drop-end" aria-hidden="true" />}
      </ul>
      {blocks.length === 0 && <p className="text-xs text-muted" style={{ padding: '4px 8px' }}>The page is empty. Drag a block onto the page, or press Add.</p>}

      <div className="eyebrow" style={{ marginTop: 16 }}>
        Blocks
      </div>
      <p className="text-xs text-muted" style={{ margin: '2px 0 8px' }}>
        Drag onto the page or press Add.
      </p>
      <ul className="palette">
        {LIBRARY.map((lib) => (
          <li key={lib.id}>
            <div
              className="palette-item"
              draggable
              onDragStart={(e) => {
                setDrag(e, { kind: 'library', id: lib.id });
                onDragState(true);
              }}
              onDragEnd={() => onDragState(false)}
            >
              <IconDrag className="drag-handle" />
              <span className="grow">
                <span className="text-sm font-medium">{lib.title}</span>
                <span className="text-xs text-muted" style={{ display: 'block' }}>
                  {lib.category}
                  {lib.sections.length > 1 ? ` · ${lib.sections.length} sections` : ''}
                </span>
              </span>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Add ${lib.title}`} onClick={() => onAdd({ kind: 'library', id: lib.id })}>
                <IconPlus />
                Add
              </button>
            </div>
          </li>
        ))}
        {LIBRARY.find((l) => l.id === 'home-page')!.sections.map((c) => (
          <li key={c}>
            <div
              className="palette-item palette-sub"
              draggable
              onDragStart={(e) => {
                setDrag(e, { kind: 'section', component: c });
                onDragState(true);
              }}
              onDragEnd={() => onDragState(false)}
            >
              <IconDrag className="drag-handle" />
              <span className="grow text-sm">{sectionTitle(c)}</span>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Add ${sectionTitle(c)}`} onClick={() => onAdd({ kind: 'section', component: c })}>
                <IconPlus />
                Add
              </button>
            </div>
          </li>
        ))}
      </ul>
      <a className="text-xs" href="#blocks" style={{ display: 'block', marginTop: 10 }}>
        Open the blocks library
      </a>
    </aside>
  );
}
