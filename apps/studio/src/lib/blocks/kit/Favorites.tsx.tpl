import { useEffect, useState } from 'react';

type FavoritesProps = { heading?: string; items?: string };

const KEY = 'favorites';
/** Some browsers (and sandboxed previews) refuse storage; then favorites last for the visit. */
const load = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
};

/** A heart on each item that saves it, and a Saved list of what you picked, kept on this device. Items are comma separated. */
export function Favorites({ heading = 'Products', items = 'Stoneware mug, Linen napkins, Oak serving board, Glass carafe, Wool throw' }: FavoritesProps) {
  const list = items.split(',').map((i) => i.trim()).filter(Boolean);
  const [saved, setSaved] = useState<string[]>(load);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // Storage refused: keep them for this visit.
    }
  }, [saved]);
  const toggle = (item: string) => {
    const on = saved.includes(item);
    setSaved(on ? saved.filter((s) => s !== item) : [...saved, item]);
    setMsg(on ? `${item} removed from Saved.` : `${item} saved.`);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <ul className="ui-collection-grid">
          {list.map((item) => (
            <li key={item} className="ui-card ui-fav-card">
              <h3>{item}</h3>
              <button type="button" className="ui-fav" aria-pressed={saved.includes(item)} aria-label={`Save ${item}`} onClick={() => toggle(item)}>
                <span className={`ui-ico ui-ico-${saved.includes(item) ? 'heart' : 'heart-outline'}`} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <h3 className="ui-detail-sub">Saved ({saved.length})</h3>
        {saved.length ? (
          <ul className="ui-rows">
            {saved.map((s) => (
              <li key={s} className="ui-row">
                <span>{s}</span>
                <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => toggle(s)}>
                  Remove<span className="ui-sr-only"> {s}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ui-muted">Tap the heart on anything you want to find again.</p>
        )}
      </div>
    </section>
  );
}
