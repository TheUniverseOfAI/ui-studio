import { type ReactNode, useEffect, useId, useRef, useState } from 'react';

type ModalProps = { buttonLabel?: string; title?: string; text?: string; confirmLabel?: string; children?: ReactNode };

/** A button that opens a dialog over the page. Focus moves into it, Escape closes it and focus goes back to the button. Blocks dropped inside show in the dialog. */
export function Modal({ buttonLabel = 'Invite people', title = 'Invite people', text = 'They get an email with a link to join.', confirmLabel = 'Send invites', children }: ModalProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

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

  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  return (
    <div className="ui-overlay-wrap">
      <button ref={opener} type="button" className="ui-btn ui-btn-primary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {buttonLabel}
      </button>
      <dialog ref={dialog} className="ui-dialog" aria-labelledby={`${id}-title`} aria-describedby={text ? `${id}-text` : undefined}>
        <div className="ui-dialog-head">
          <h2 id={`${id}-title`}>{title}</h2>
          <button type="button" className="ui-icon-btn" aria-label="Close" onClick={close}>
            <span className="ui-ico ui-ico-close" aria-hidden="true" />
          </button>
        </div>
        {text ? (
          <p id={`${id}-text`} className="ui-muted">
            {text}
          </p>
        ) : null}
        <div className="ui-dialog-body">{children}</div>
        <div className="ui-dialog-actions">
          <button type="button" className="ui-btn ui-btn-outline" onClick={close}>
            Cancel
          </button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={close}>
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </div>
  );
}
