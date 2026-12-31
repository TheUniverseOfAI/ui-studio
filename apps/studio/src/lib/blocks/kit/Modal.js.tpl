import { h, uid } from '../lib/dom.js';

/** A button that opens a dialog over the page. Focus moves into it, Escape closes it and focus goes back to the button. The second argument is the list of blocks shown in the dialog. */
export function Modal({ buttonLabel = 'Invite people', title = 'Invite people', text = 'They get an email with a link to join.', confirmLabel = 'Send invites' } = {}, children = []) {
  const id = uid('dialog');
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
    opener.focus();
  };
  const dialog = h(
    'dialog',
    { class: 'ui-dialog', 'aria-labelledby': `${id}-title`, 'aria-describedby': text ? `${id}-text` : null },
    h('div', { class: 'ui-dialog-head' }, h('h2', { id: `${id}-title` }, title), h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Close', onclick: close }, h('span', { class: 'ui-ico ui-ico-close', 'aria-hidden': 'true' }))),
    text ? h('p', { id: `${id}-text`, class: 'ui-muted' }, text) : null,
    h('div', { class: 'ui-dialog-body' }, ...children),
    h('div', { class: 'ui-dialog-actions' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: close }, 'Cancel'), h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: close }, confirmLabel)),
  );
  dialog.addEventListener('close', () => opener.focus());
  const opener = h(
    'button',
    {
      type: 'button',
      class: 'ui-btn ui-btn-primary',
      'aria-haspopup': 'dialog',
      onclick: () => {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      },
    },
    buttonLabel,
  );
  return h('div', { class: 'ui-overlay-wrap' }, opener, dialog);
}
