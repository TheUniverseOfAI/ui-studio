import { useEffect, useId, useRef, useState } from 'react';

type UndoListProps = { heading?: string; items?: string; seconds?: string };
type Removed = { name: string; index: number };

/**
 * Removing with a safety net: you confirm first, then you can undo for a few
 * seconds, and anything removed stays in Recently removed until you restore it.
 * Items are comma separated.
 */
export function UndoList({ heading = 'Files', items = 'Q4 report.pdf, Team photo.jpg, Old invoices.zip, Brand guide.pdf', seconds = '8' }: UndoListProps) {
  const id = useId();
  const [list, setList] = useState(() => items.split(',').map((i) => i.trim()).filter(Boolean));
  const [removed, setRemoved] = useState<Removed[]>([]);
  const [asking, setAsking] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ item: Removed; left: number } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const limit = Math.max(3, Number(seconds) || 8);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (asking && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!asking && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [asking]);
  useEffect(() => {
    const d = dialog.current;
    const closed = () => setAsking(null);
    d?.addEventListener('close', closed);
    return () => d?.removeEventListener('close', closed);
  }, []);
  useEffect(() => {
    if (!undo) return;
    if (undo.left <= 0) {
      setUndo(null);
      return;
    }
    const t = setTimeout(() => setUndo({ ...undo, left: undo.left - 1 }), 1000);
    return () => clearTimeout(t);
  }, [undo]);

  const restore = (r: Removed) => {
    setList((l) => [...l.slice(0, r.index), r.name, ...l.slice(r.index)]);
    setRemoved((all) => all.filter((x) => x !== r));
    setUndo(null);
  };
  const confirm = () => {
    if (!asking) return;
    const index = list.indexOf(asking);
    const item = { name: asking, index };
    setList(list.filter((x) => x !== asking));
    setRemoved([item, ...removed]);
    setUndo({ item, left: limit });
    setAsking(null);
  };

  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        {list.length === 0 ? <p className="ui-muted">Nothing here.</p> : null}
        <ul className="ui-rows">
          {list.map((name) => (
            <li key={name} className="ui-row">
              <span>{name}</span>
              <button
                type="button"
                className="ui-btn ui-btn-outline ui-btn-sm ui-btn-danger"
                onClick={(e) => {
                  opener.current = e.currentTarget;
                  setAsking(name);
                }}
              >
                Remove<span className="ui-sr-only"> {name}</span>
              </button>
            </li>
          ))}
        </ul>
        {removed.length > 0 ? (
          <details className="ui-trash">
            <summary>Recently removed ({removed.length})</summary>
            <ul className="ui-rows">
              {removed.map((r) => (
                <li key={r.name} className="ui-row">
                  <span>{r.name}</span>
                  <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => restore(r)}>
                    Restore<span className="ui-sr-only"> {r.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
        <div className="ui-snackbar" role="status">
          {undo ? (
            <>
              <span>
                {undo.item.name} removed. Undo within {undo.left} s.
              </span>
              <button type="button" className="ui-link-btn" onClick={() => restore(undo.item)}>
                Undo
              </button>
            </>
          ) : null}
        </div>
        <dialog ref={dialog} className="ui-dialog" role="alertdialog" aria-labelledby={`${id}-q`} aria-describedby={`${id}-d`}>
          <h2 id={`${id}-q`}>Remove {asking}?</h2>
          <p id={`${id}-d`} className="ui-muted">
            You can undo for {limit} seconds, and restore it later from Recently removed.
          </p>
          <div className="ui-dialog-actions">
            <button
              type="button"
              className="ui-btn ui-btn-outline"
              onClick={() => {
                setAsking(null);
                opener.current?.focus();
              }}
            >
              Keep it
            </button>
            <button type="button" className="ui-btn ui-btn-primary ui-btn-danger-solid" onClick={confirm}>
              Remove
            </button>
          </div>
        </dialog>
      </div>
    </section>
  );
}
