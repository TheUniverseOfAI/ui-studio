import { type DragEvent, useEffect, useId, useRef, useState } from 'react';

type FileManagerProps = { heading?: string; accept?: string; maxMb?: string };
type Item = { id: string; name: string; size: number; progress: number; error?: string };

const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/** Files in one place: drop them or pick them, watch each upload, and remove what you do not need. The upload is a stand-in; send each file to your storage instead. */
export function FileManager({ heading = 'Files', accept = '.pdf,.png,.jpg,.csv', maxMb = '10' }: FileManagerProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([
    { id: 'f1', name: 'Brand guide.pdf', size: 2400000, progress: 100 },
    { id: 'f2', name: 'Price list.csv', size: 18000, progress: 100 },
  ]);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState('');
  const busy = items.some((i) => i.progress < 100 && !i.error);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setItems((all) => all.map((i) => (i.progress < 100 && !i.error ? { ...i, progress: Math.min(100, i.progress + 25) } : i))), 300);
    return () => clearInterval(t);
  }, [busy]);
  const add = (files: FileList | null) => {
    if (!files) return;
    const limit = (Number(maxMb) || 10) * 1e6;
    const next = Array.from(files).map((f, n) => ({ id: `${Date.now()}-${n}`, name: f.name, size: f.size, progress: 0, error: f.size > limit ? `Larger than ${maxMb} MB` : undefined }));
    setItems((all) => [...next, ...all]);
    setMsg(`${next.length} ${next.length === 1 ? 'file' : 'files'} added.`);
  };
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        <div
          className={`ui-dropzone${over ? ' ui-dropzone-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          <p>Drop files here, or</p>
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => input.current?.click()}>
            Choose files
          </button>
          <p className="ui-hint" id={`${id}-hint`}>
            {accept.replace(/\./g, '').toUpperCase().split(',').join(', ')}, up to {maxMb} MB each
          </p>
          <input ref={input} className="ui-sr-only" type="file" multiple accept={accept} aria-label="Choose files" aria-describedby={`${id}-hint`} tabIndex={-1} onChange={(e) => add(e.target.files)} />
        </div>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <ul className="ui-rows">
          {items.map((i) => (
            <li key={i.id} className="ui-row">
              <span className="ui-file">
                <strong>{i.name}</strong>
                <span className="ui-muted">
                  {size(i.size)} · {i.error ?? (i.progress < 100 ? `Uploading ${i.progress}%` : 'Uploaded')}
                </span>
                {i.progress < 100 && !i.error ? <progress max={100} value={i.progress} aria-label={`Uploading ${i.name}`} /> : null}
              </span>
              <button
                type="button"
                className="ui-btn ui-btn-outline ui-btn-sm"
                onClick={() => {
                  setItems(items.filter((x) => x.id !== i.id));
                  setMsg(`${i.name} removed.`);
                }}
              >
                Remove<span className="ui-sr-only"> {i.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
