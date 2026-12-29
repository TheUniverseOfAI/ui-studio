import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

type CommandSearchProps = { label?: string; items?: string };

const ROUTER = __ROUTER__;
const hrefOf = (path: string) => (ROUTER ? `#/${path.replace(/^\//, '')}` : `#${path.replace(/^\//, '') || 'top'}`);
/** "Orders:/orders|Page" into a searchable entry. */
const parse = (items: string) =>
  items
    .split(';')
    .map((i) => i.split('|').map((s) => s.trim()))
    .filter(([n]) => n)
    .map(([target, group]) => {
      const [name, path] = target.split(':').map((s) => s.trim());
      return { name, path: path ?? '/', group: group ?? 'Pages' };
    });

/** Search across the whole app from anywhere: press Ctrl+K (or ⌘K on a Mac) or the button, type, and go. Entries are "name:/path|group", separated by semicolons. */
export function CommandSearch({ label = 'Search everything', items = 'Dashboard:/|Pages; Orders:/orders|Pages; Customers:/customers|Pages; Settings:/settings|Pages; Order 1042:/orders/detail?id=1042|Orders; Maya Chen:/customers|Customers; Invite people:/team/invite|Actions; Sign out:/sign-in|Actions' }: CommandSearchProps) {
  const id = useId();
  const all = parse(items);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const matches = all.filter((i) => `${i.name} ${i.group}`.toLowerCase().includes(query.toLowerCase())).slice(0, 8);

  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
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
    const closed = () => {
      setOpen(false);
      opener.current?.focus();
    };
    d?.addEventListener('close', closed);
    return () => d?.removeEventListener('close', closed);
  }, []);
  const go = (path: string) => {
    setOpen(false);
    setQuery('');
    location.hash = hrefOf(path);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, matches.length - 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0));
    else if (e.key === 'Enter' && matches[active]) go(matches[active].path);
    else return;
    e.preventDefault();
  };
  return (
    <div className="ui-overlay-wrap">
      <button ref={opener} type="button" className="ui-btn ui-btn-outline ui-search-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label} <kbd>Ctrl K</kbd>
      </button>
      <dialog ref={dialog} className="ui-dialog ui-command" aria-label={label}>
        <input
          className="ui-input"
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-activedescendant={matches[active] ? `${id}-opt-${active}` : undefined}
          aria-label={label}
          placeholder="Type a page, a record or an action"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
        />
        <ul id={`${id}-list`} role="listbox" className="ui-command-list" aria-label="Results">
          {matches.map((m, i) => (
            <li key={`${m.group}-${m.name}`} id={`${id}-opt-${i}`} role="option" aria-selected={i === active} onClick={() => go(m.path)}>
              <span>{m.name}</span>
              <span className="ui-muted">{m.group}</span>
            </li>
          ))}
        </ul>
        {matches.length === 0 ? <p className="ui-muted">Nothing matches “{query}”.</p> : null}
        <p className="ui-sr-only" role="status">
          {matches.length} results
        </p>
      </dialog>
    </div>
  );
}
