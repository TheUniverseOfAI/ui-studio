import { useEffect, useId, useRef, useState } from 'react';

type MediaLibraryProps = { heading?: string };
type Media = { id: string; name: string; kind: 'Image' | 'Video'; alt: string; hue: number };

const START: Media[] = [
  { id: 'm1', name: 'mug-sand.jpg', kind: 'Image', alt: 'A sand-coloured stoneware mug on oak', hue: 32 },
  { id: 'm2', name: 'napkins.jpg', kind: 'Image', alt: '', hue: 200 },
  { id: 'm3', name: 'studio-tour.mp4', kind: 'Video', alt: 'A walk through the studio', hue: 280 },
  { id: 'm4', name: 'carafe.jpg', kind: 'Image', alt: 'A glass carafe with water', hue: 170 },
  { id: 'm5', name: 'throw.jpg', kind: 'Image', alt: '', hue: 10 },
];

/** Images and videos in a grid: filter by kind, open one to see it larger, and write its description (alt text). Ones without a description are marked. */
export function MediaLibrary({ heading = 'Media' }: MediaLibraryProps) {
  const id = useId();
  const [items, setItems] = useState(START);
  const [kind, setKind] = useState('');
  const [open, setOpen] = useState<Media | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = items.filter((m) => !kind || (kind === 'missing' ? !m.alt : m.kind === kind));
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!open && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [open]);
  useEffect(() => {
    const d = dialog.current;
    const closed = () => setOpen(null);
    d?.addEventListener('close', closed);
    return () => d?.removeEventListener('close', closed);
  }, []);
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <select className="ui-input ui-media-filter" aria-label="Show" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Everything</option>
            <option value="Image">Images</option>
            <option value="Video">Videos</option>
            <option value="missing">No description yet</option>
          </select>
        </div>
        <ul className="ui-media-grid">
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" className="ui-media-item" onClick={() => setOpen(m)}>
                <span className="ui-media-thumb" style={{ background: `hsl(${m.hue} 45% 70%)` }} aria-hidden="true">
                  {m.kind === 'Video' ? '▶' : ''}
                </span>
                <span className="ui-media-name">{m.name}</span>
                {!m.alt ? <span className="ui-badge ui-badge-warn">No description</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <dialog ref={dialog} className="ui-dialog" aria-labelledby={`${id}-name`}>
          {open ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const alt = String(new FormData(e.currentTarget).get('alt') ?? '').trim();
                setItems(items.map((m) => (m.id === open.id ? { ...m, alt } : m)));
                setOpen(null);
              }}
            >
              <div className="ui-dialog-head">
                <h2 id={`${id}-name`}>{open.name}</h2>
                <button type="button" className="ui-icon-btn" aria-label="Close" onClick={() => setOpen(null)}>
                  <span className="ui-ico ui-ico-close" aria-hidden="true" />
                </button>
              </div>
              <div className="ui-media-large" style={{ background: `hsl(${open.hue} 45% 70%)` }} role="img" aria-label={open.alt || open.name} />
              <div className="ui-field">
                <label htmlFor={`${id}-alt`}>Description for screen readers</label>
                <textarea id={`${id}-alt`} name="alt" className="ui-input" defaultValue={open.alt} />
                <p className="ui-hint">Say what the picture shows, in a sentence. Leave it empty only for decoration.</p>
              </div>
              <div className="ui-dialog-actions">
                <button type="submit" className="ui-btn ui-btn-primary">
                  Save
                </button>
              </div>
            </form>
          ) : null}
        </dialog>
      </div>
    </section>
  );
}
