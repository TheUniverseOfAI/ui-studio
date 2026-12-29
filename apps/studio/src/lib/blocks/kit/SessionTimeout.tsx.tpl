import { useEffect, useId, useRef, useState } from 'react';

type SessionTimeoutProps = { minutes?: string; warnSeconds?: string };

/**
 * Signs people out after a quiet spell, and warns first with a countdown so
 * nobody loses work. Any click or key press restarts the clock. Your server
 * should end the session too; this keeps the page in step with it.
 */
export function SessionTimeout({ minutes = '15', warnSeconds = '60' }: SessionTimeoutProps) {
  const id = useId();
  const idle = (Number(minutes) || 15) * 60;
  const warn = Math.min(idle, Number(warnSeconds) || 60);
  const [left, setLeft] = useState(idle);
  const [ended, setEnded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const warning = left <= warn && !ended;

  useEffect(() => {
    const reset = () => !ended && setLeft((l) => (l > warn ? idle : l));
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    const t = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, reset));
      clearInterval(t);
    };
  }, [idle, warn, ended]);
  useEffect(() => {
    if (left === 0 && !ended) setEnded(true);
  }, [left, ended]);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (warning && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!warning && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [warning]);

  if (ended)
    return (
      <div className="ui-banner-alert ui-tone-warning" role="alert">
        <div className="ui-banner-alert-body">
          <strong>You were signed out</strong>
          <span>We signed you out after {minutes} minutes without activity, to keep your account safe.</span>
        </div>
        <a className="ui-btn ui-btn-primary ui-btn-sm" href="__HREF:sign-in__">
          Sign in again
        </a>
      </div>
    );
  return (
    <dialog ref={dialog} className="ui-dialog" role="alertdialog" aria-labelledby={`${id}-t`} aria-describedby={`${id}-d`}>
      <h2 id={`${id}-t`}>Still there?</h2>
      <p id={`${id}-d`} className="ui-muted">
        You will be signed out in <strong>{left}</strong> seconds to keep your account safe.
      </p>
      <div className="ui-dialog-actions">
        <button type="button" className="ui-btn ui-btn-outline" onClick={() => setEnded(true)}>
          Sign out now
        </button>
        <button type="button" className="ui-btn ui-btn-primary" onClick={() => setLeft(idle)}>
          Stay signed in
        </button>
      </div>
    </dialog>
  );
}
