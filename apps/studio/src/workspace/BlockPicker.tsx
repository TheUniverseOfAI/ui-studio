/** A searchable list of library blocks, for inserting above or below the selected block. */
import { useMemo, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { CATEGORIES, LIBRARY, blockProblem, type LibraryBlock } from '../lib/blocks/registry';
import type { Stack } from '../lib/stack';

export function BlockPicker({ open, title, stack, onPick, onClose }: { open: boolean; title: string; stack: Stack; onPick: (b: LibraryBlock) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    return CATEGORIES.map((c) => ({ c, items: LIBRARY.filter((b) => b.category === c && (!term || `${b.title} ${b.description}`.toLowerCase().includes(term))) })).filter((g) => g.items.length);
  }, [q]);
  return (
    <Dialog open={open} title={title} onClose={onClose} wide actions={<button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>}>
      <input className="input" type="search" aria-label="Search blocks" placeholder="Search blocks" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="picker">
        {groups.map((g) => (
          <section key={g.c} aria-label={g.c}>
            <div className="eyebrow">{g.c}</div>
            <ul className="picker-list">
              {g.items.map((b) => {
                const problem = b.sections.map((c) => blockProblem(c, stack)).find(Boolean) ?? null;
                return (
                  <li key={b.id}>
                    <button type="button" className="picker-item" disabled={!!problem} title={problem ?? b.description} onClick={() => onPick(b)}>
                      <span className="font-medium text-sm">{b.title}</span>
                      <span className="text-xs text-muted">{problem ?? b.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {groups.length === 0 && <p className="text-sm text-muted">No blocks match.</p>}
      </div>
    </Dialog>
  );
}
