import { h, uid } from '../lib/dom.js';

/** "?|Show this list; g then o|Go to orders" into key and action pairs. */
const parse = (s) =>
  s
    .split(';')
    .map((p) => p.split('|').map((x) => x.trim()))
    .filter(([k, a]) => k && a);

/** A list of keyboard shortcuts that opens when someone presses ? (outside a text field) or the button. Each shortcut is "keys|what it does", separated by semicolons. */
export function ShortcutsHelp({ shortcuts = '?|Show this list; /|Search; g then o|Go to orders; g then c|Go to customers; n|New record; Escape|Close a dialog' } = {}) {
  const id = uid('keys');
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  const dialog = h(
    'dialog',
    { class: 'ui-dialog', 'aria-labelledby': `${id}-t` },
    h('div', { class: 'ui-dialog-head' }, h('h2', { id: `${id}-t` }, 'Keyboard shortcuts'), h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Close', onclick: close }, h('span', { class: 'ui-ico ui-ico-close', 'aria-hidden': 'true' }))),
    h('dl', { class: 'ui-shortcuts' }, parse(shortcuts).map(([keys, action]) => h('div', {}, h('dt', {}, keys.split(' then ').map((k, i) => h('span', {}, i ? ' then ' : '', h('kbd', {}, k)))), h('dd', {}, action)))),
  );
  const open = () => {
    if (dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  };
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === '?' && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) {
      e.preventDefault();
      open();
    }
  });
  return h('div', { class: 'ui-overlay-wrap' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', 'aria-haspopup': 'dialog', onclick: open }, 'Keyboard shortcuts ', h('kbd', {}, '?')), dialog);
}
