import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';

type DropdownMenuProps = { label?: string; items?: string };

/** A button that opens a menu of actions. Arrow keys move through it, Escape closes it. Items are comma separated. */
export function DropdownMenu({ label = 'Options', items = 'Rename, Duplicate, Move to folder, Delete' }: DropdownMenuProps) {
  const id = useId();
  const options = items.split(',').map((item) => item.trim()).filter(Boolean);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (open) menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]')[active]?.focus();
  }, [open, active]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, [open]);

  const openAt = (i: number) => {
    setActive(i);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onButtonKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openAt(e.key === 'ArrowDown' ? 0 : options.length - 1);
    }
  };
  const onMenuKey = (e: KeyboardEvent) => {
    const n = options.length;
    if (e.key === 'ArrowDown') setActive((a) => (a + 1) % n);
    else if (e.key === 'ArrowUp') setActive((a) => (a - 1 + n) % n);
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(n - 1);
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') setOpen(false);
    else return;
    if (e.key !== 'Tab') e.preventDefault();
  };

  return (
    <div className="ui-menu-wrap">
      <button ref={button} type="button" className="ui-btn ui-btn-outline" aria-haspopup="menu" aria-expanded={open} aria-controls={`${id}-menu`} onClick={() => (open ? setOpen(false) : openAt(0))} onKeyDown={onButtonKey}>
        {label} <span className="ui-ico ui-ico-chevron-down" aria-hidden="true" />
      </button>
      <ul ref={menu} id={`${id}-menu`} className="ui-menu" role="menu" aria-label={label} hidden={!open} onKeyDown={onMenuKey}>
        {options.map((item, i) => (
          <li key={item} role="none">
            <button
              type="button"
              role="menuitem"
              tabIndex={i === active ? 0 : -1}
              onClick={() => {
                setPicked(item);
                close();
              }}
            >
              {item}
            </button>
          </li>
        ))}
      </ul>
      <p className="ui-sr-only" role="status">
        {picked ? `${picked} chosen` : ''}
      </p>
    </div>
  );
}
