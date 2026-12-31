import { useEffect, useId, useRef, useState } from 'react';

type ShortcutsHelpProps = { shortcuts?: string };

/** "?|Show this list; g then o|Go to orders" into key and action pairs. */
const parse = (s: string) =>
  s
    .split(';')
    .map((p) => p.split('|').map((x) => x.trim()))
    .filter(([k, a]) => k && a);

/** A list of keyboard shortcuts that opens when someone presses ? (outside a text field) or the button. Each shortcut is "keys|what it does", separated by semicolons. */
export function ShortcutsHelp({ shortcuts = '?|Show this list; /|Search; g then o|Go to orders; g then c|Go to customers; n|New record; Escape|Close a dialog' }: ShortcutsHelpProps) {
  const id = useId();
  const list = parse(shortcuts);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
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
    const closed = () => setOpen(false);
    d?.addEventListener('close', closed);
    return () => d?.removeEventListener('close', closed);
  }, []);
  return (
    <div className="ui-overlay-wrap">
      <button type="button" className="ui-btn ui-btn-outline" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        Keyboard shortcuts <kbd>?</kbd>
      </button>
      <dialog ref={dialog} className="ui-dialog" aria-labelledby={`${id}-t`}>
        <div className="ui-dialog-head">
          <h2 id={`${id}-t`}>Keyboard shortcuts</h2>
          <button type="button" className="ui-icon-btn" aria-label="Close" onClick={() => setOpen(false)}>
            <span className="ui-ico ui-ico-close" aria-hidden="true" />
          </button>
        </div>
        <dl className="ui-shortcuts">
          {list.map(([keys, action]) => (
            <div key={keys}>
              <dt>
                {keys.split(' then ').map((k, i) => (
                  <span key={k}>
                    {i ? ' then ' : ''}
                    <kbd>{k}</kbd>
                  </span>
                ))}
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
      </dialog>
    </div>
  );
}
