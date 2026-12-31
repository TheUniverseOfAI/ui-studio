import { type DragEvent, useState } from 'react';

type SortableListProps = { heading?: string; items?: string };

/** A list you put in order: drag an item by its handle, or use Move up and Move down, which work from the keyboard and are read out. Items are comma separated. */
export function SortableList({ heading = 'Menu order', items = 'Home, Shop, Pricing, Blog, About, Contact' }: SortableListProps) {
  const [list, setList] = useState(() => items.split(',').map((i) => i.trim()).filter(Boolean));
  const [drag, setDrag] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setList(next);
    setMsg(`${item} moved to position ${to + 1} of ${next.length}.`);
  };
  const drop = (e: DragEvent, to: number) => {
    e.preventDefault();
    if (drag !== null) move(drag, to);
    setDrag(null);
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <ol className="ui-rows ui-sortable">
          {list.map((item, i) => (
            <li key={item} className={`ui-row${drag === i ? ' ui-row-dragging' : ''}`} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, i)} onDragEnd={() => setDrag(null)}>
              <span>
                <span className="ui-handle ui-ico ui-ico-grip" aria-hidden="true" />{' '}
                {item}
              </span>
              <span className="ui-board-moves">
                <button type="button" className="ui-icon-btn" disabled={i === 0} aria-label={`Move ${item} up`} onClick={() => move(i, i - 1)}>
                  <span className="ui-ico ui-ico-arrow-up" aria-hidden="true" />
                </button>
                <button type="button" className="ui-icon-btn" disabled={i === list.length - 1} aria-label={`Move ${item} down`} onClick={() => move(i, i + 1)}>
                  <span className="ui-ico ui-ico-arrow-down" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
