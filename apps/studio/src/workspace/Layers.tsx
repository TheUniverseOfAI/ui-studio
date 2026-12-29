import { useState, type ReactNode } from 'react';
import { SECTIONS, LIBRARY } from '../lib/blocks/registry';
import type { BlockInstance } from '../lib/page-model';
import { isContainer } from '../lib/project';
import { IconCopy, IconDrag, IconPlus, IconTrash } from '../components/Icons';
import { isBlockDrag, readDrag, setDrag, type DragItem } from './dnd';

interface Props {
  blocks: BlockInstance[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onDrop: (item: DragItem, at: { parent: string | null; index: number }) => void;
  onAdd: (item: DragItem) => void;
  /** A drag started or ended; a block being moved gives its id. */
  onDragState: (dragging: boolean, blockId?: string) => void;
  onRemove: (id: string) => void;
  onDuplicate?: (id: string) => void;
  /** The page whose layers these are. */
  pageName?: string;
  /** The pages list, shown above the layers. */
  pages?: ReactNode;
}

export const sectionTitle = (component: string) => SECTIONS[component]?.title ?? component;

type Over = { parent: string | null; index: number; row: string | null; mode: 'before' | 'after' | 'inside' | 'end' };

export function Layers({ blocks, selected, onSelect, onDrop, onAdd, onDragState, onRemove, onDuplicate, pageName = 'Home', pages }: Props) {
  const [over, setOver] = useState<Over | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const row = (b: BlockInstance, i: number, parent: string | null, depth: number): ReactNode => {
    const container = isContainer(b.component);
    const cls = over?.row === b.id ? (over.mode === 'inside' ? 'drop-inside' : over.mode === 'before' ? 'drop-before' : 'drop-after') : undefined;
    return (
      <li key={b.id} role="none">
        <div
          className={`layer-row${cls ? ` ${cls}` : ''}`}
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            setDrag(e, { kind: 'move', blockId: b.id });
            setDragId(b.id);
            onDragState(true, b.id);
          }}
          onDragEnd={() => {
            onDragState(false);
            setOver(null);
            setDragId(null);
          }}
          onDragOver={(e) => {
            if (!isBlockDrag(e)) return;
            e.preventDefault();
            e.stopPropagation();
            if (dragId === b.id) return setOver(null);
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const f = (e.clientY - r.top) / r.height;
            if (container && f > 0.3 && f < 0.7) setOver({ parent: b.id, index: b.children?.length ?? 0, row: b.id, mode: 'inside' });
            else if (f <= 0.5) setOver({ parent, index: i, row: b.id, mode: 'before' });
            else setOver({ parent, index: i + 1, row: b.id, mode: 'after' });
          }}
        >
          <button
            type="button"
            className={`tree${selected === b.id ? ' sel' : ''}`}
            style={{ paddingLeft: 10 + depth * 14 }}
            aria-current={selected === b.id ? 'true' : undefined}
            aria-label={`${sectionTitle(b.component)}${container ? `, layout block with ${b.children?.length ?? 0} inside` : ''}`}
            onClick={() => onSelect(b.id)}
          >
            <IconDrag className="drag-handle" />
            <span className="truncate">{sectionTitle(b.component)}</span>
            {container && <span className="text-xs text-muted layer-count">{b.children?.length ?? 0}</span>}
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
        </div>
        {container && (b.children?.length ?? 0) > 0 && (
          <ul className="layers layers-nested" role="group">
            {b.children!.map((c, j) => row(c, j, b.id, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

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
          if (e.target === e.currentTarget) setOver({ parent: null, index: blocks.length, row: null, mode: 'end' });
        }}
        onDragLeave={(e) => {
          if (e.target === e.currentTarget) setOver(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          const item = readDrag(e);
          if (item) onDrop(item, over ? { parent: over.parent, index: over.index } : { parent: null, index: blocks.length });
          setOver(null);
          setDragId(null);
          onDragState(false);
        }}
      >
        <li>
          <button type="button" className={`tree${selected === null ? ' sel' : ''}`} onClick={() => onSelect(null)}>
            Page: {pageName}
          </button>
        </li>
        {blocks.map((b, i) => row(b, i, null, 1))}
        {over?.mode === 'end' && blocks.length > 0 && <li className="drop-end" aria-hidden="true" />}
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
