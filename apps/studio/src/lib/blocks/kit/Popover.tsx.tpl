import { useEffect, useId, useRef, useState } from 'react';

type PopoverProps = { buttonLabel?: string; title?: string; text?: string };

/** A small panel that opens next to its button and stays until you close it, click elsewhere or press Escape. */
export function Popover({ buttonLabel = 'What is this?', title = 'Shared projects', text = 'Everyone on your team can see and edit shared projects.' }: PopoverProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={wrap} className="ui-popover-wrap">
      <button ref={button} type="button" className="ui-btn ui-btn-outline" aria-expanded={open} aria-controls={`${id}-pop`} onClick={() => setOpen(!open)}>
        {buttonLabel}
      </button>
      <div id={`${id}-pop`} className="ui-popover" role="dialog" aria-labelledby={`${id}-title`} hidden={!open}>
        <strong id={`${id}-title`}>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}
