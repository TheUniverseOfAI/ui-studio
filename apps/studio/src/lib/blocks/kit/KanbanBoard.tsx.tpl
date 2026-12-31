import { type DragEvent, useState } from 'react';

type KanbanBoardProps = { heading?: string; columns?: string };
type Card = { id: string; title: string; col: number };

const START: Card[] = [
  { id: 'c1', title: 'Write the launch email', col: 0 },
  { id: 'c2', title: 'Photograph new mugs', col: 0 },
  { id: 'c3', title: 'Fix the checkout total on phones', col: 1 },
  { id: 'c4', title: 'Update the return policy', col: 2 },
];

/** Cards in columns. Drag a card to another column, or use its arrow buttons, which work with a keyboard and a screen reader too. Columns are comma separated. */
export function KanbanBoard({ heading = 'Board', columns = 'To do, Doing, Done' }: KanbanBoardProps) {
  const cols = columns.split(',').map((c) => c.trim()).filter(Boolean);
  const [cards, setCards] = useState(START.map((c) => ({ ...c, col: Math.min(c.col, cols.length - 1) })));
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [draft, setDraft] = useState('');
  const move = (id: string, col: number) => {
    const card = cards.find((c) => c.id === id);
    if (!card || col < 0 || col >= cols.length || card.col === col) return;
    setCards(cards.map((c) => (c.id === id ? { ...c, col } : c)));
    setMsg(`${card.title} moved to ${cols[col]}.`);
  };
  const drop = (e: DragEvent, col: number) => {
    e.preventDefault();
    if (dragging) move(dragging, col);
    setDragging(null);
    setOver(null);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <div className="ui-board">
          {cols.map((name, ci) => (
            <section
              key={name}
              className={`ui-board-col${over === ci ? ' ui-board-over' : ''}`}
              aria-label={name}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(ci);
              }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => drop(e, ci)}
            >
              <h3>
                {name} <span className="ui-badge">{cards.filter((c) => c.col === ci).length}</span>
              </h3>
              <ul>
                {cards
                  .filter((c) => c.col === ci)
                  .map((c) => (
                    <li key={c.id} className="ui-board-card" draggable onDragStart={() => setDragging(c.id)} onDragEnd={() => setDragging(null)}>
                      <span>{c.title}</span>
                      <span className="ui-board-moves">
                        <button type="button" className="ui-icon-btn" disabled={ci === 0} aria-label={`Move ${c.title} to ${cols[ci - 1] ?? ''}`} onClick={() => move(c.id, ci - 1)}>
                          <span className="ui-ico ui-ico-arrow-left" aria-hidden="true" />
                        </button>
                        <button type="button" className="ui-icon-btn" disabled={ci === cols.length - 1} aria-label={`Move ${c.title} to ${cols[ci + 1] ?? ''}`} onClick={() => move(c.id, ci + 1)}>
                          <span className="ui-ico ui-ico-arrow-right" aria-hidden="true" />
                        </button>
                      </span>
                    </li>
                  ))}
              </ul>
              {ci === 0 ? (
                <form
                  className="ui-board-add"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    setCards([...cards, { id: String(Date.now()), title: draft.trim(), col: 0 }]);
                    setMsg(`${draft.trim()} added to ${cols[0]}.`);
                    setDraft('');
                  }}
                >
                  <input className="ui-input" aria-label={`New card in ${name}`} placeholder="Add a card" value={draft} onChange={(e) => setDraft(e.target.value)} />
                </form>
              ) : null}
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
