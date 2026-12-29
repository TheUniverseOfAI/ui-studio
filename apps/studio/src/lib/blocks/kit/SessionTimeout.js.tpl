import { h, uid } from '../lib/dom.js';

/**
 * Signs people out after a quiet spell, and warns first with a countdown so
 * nobody loses work. Any click or key press restarts the clock. Your server
 * should end the session too; this keeps the page in step with it.
 */
export function SessionTimeout({ minutes = '15', warnSeconds = '60' } = {}) {
  const id = uid('session');
  const idle = (Number(minutes) || 15) * 60;
  const warn = Math.min(idle, Number(warnSeconds) || 60);
  let left = idle;
  let ended = false;
  const count = h('strong', {});
  const close = () => {
    if (!dialog.open) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  const end = () => {
    ended = true;
    clearInterval(timer);
    close();
    root.replaceChildren(h('div', { class: 'ui-banner-alert ui-tone-warning', role: 'alert' }, h('div', { class: 'ui-banner-alert-body' }, h('strong', {}, 'You were signed out'), h('span', {}, `We signed you out after ${minutes} minutes without activity, to keep your account safe.`)), h('a', { class: 'ui-btn ui-btn-primary ui-btn-sm', href: '__HREF:sign-in__' }, 'Sign in again')));
  };
  const dialog = h(
    'dialog',
    { class: 'ui-dialog', role: 'alertdialog', 'aria-labelledby': `${id}-t`, 'aria-describedby': `${id}-d` },
    h('h2', { id: `${id}-t` }, 'Still there?'),
    h('p', { id: `${id}-d`, class: 'ui-muted' }, 'You will be signed out in ', count, ' seconds to keep your account safe.'),
    h('div', { class: 'ui-dialog-actions' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: end }, 'Sign out now'), h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: () => { left = idle; close(); } }, 'Stay signed in')),
  );
  const root = h('div', {}, dialog);
  const reset = () => {
    if (!ended && left > warn) left = idle;
  };
  ['pointerdown', 'keydown', 'scroll'].forEach((e) => window.addEventListener(e, reset, { passive: true }));
  const timer = setInterval(() => {
    left = Math.max(0, left - 1);
    count.textContent = String(left);
    if (left === 0) return end();
    if (left <= warn && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }, 1000);
  return root;
}
