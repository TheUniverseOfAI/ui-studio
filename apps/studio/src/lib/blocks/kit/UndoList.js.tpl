import { h, uid } from '../lib/dom.js';

/**
 * Removing with a safety net: you confirm first, then you can undo for a few
 * seconds, and anything removed stays in Recently removed until you restore it.
 * Items are comma separated.
 */
export function UndoList({ heading = 'Files', items = 'Q4 report.pdf, Team photo.jpg, Old invoices.zip, Brand guide.pdf', seconds = '8' } = {}) {
  const id = uid('undo');
  let list = items.split(',').map((i) => i.trim()).filter(Boolean);
  let removed = [];
  let asking = null;
  let opener = null;
  let timer = 0;
  const limit = Math.max(3, Number(seconds) || 8);
  const rows = h('ul', { class: 'ui-rows' });
  const trash = h('div', {});
  const snack = h('div', { class: 'ui-snackbar', role: 'status' });
  const question = h('h2', { id: `${id}-q` });
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  const dialog = h(
    'dialog',
    { class: 'ui-dialog', role: 'alertdialog', 'aria-labelledby': `${id}-q`, 'aria-describedby': `${id}-d` },
    question,
    h('p', { id: `${id}-d`, class: 'ui-muted' }, `You can undo for ${limit} seconds, and restore it later from Recently removed.`),
    h(
      'div',
      { class: 'ui-dialog-actions' },
      h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => { close(); opener?.focus(); } }, 'Keep it'),
      h('button', { type: 'button', class: 'ui-btn ui-btn-primary ui-btn-danger-solid', onclick: () => confirm() }, 'Remove'),
    ),
  );

  function render() {
    rows.replaceChildren(
      ...(list.length ? [] : [h('li', { class: 'ui-muted' }, 'Nothing here.')]),
      ...list.map((name) =>
        h('li', { class: 'ui-row' }, h('span', {}, name), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm ui-btn-danger', onclick: (e) => ask(name, e.currentTarget) }, 'Remove', h('span', { class: 'ui-sr-only' }, ` ${name}`))),
      ),
    );
    trash.replaceChildren(
      removed.length
        ? h('details', { class: 'ui-trash' }, h('summary', {}, `Recently removed (${removed.length})`), h('ul', { class: 'ui-rows' }, removed.map((r) => h('li', { class: 'ui-row' }, h('span', {}, r.name), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => restore(r) }, 'Restore', h('span', { class: 'ui-sr-only' }, ` ${r.name}`))))))
        : '',
    );
  }
  function ask(name, from) {
    asking = name;
    opener = from;
    question.textContent = `Remove ${name}?`;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }
  function confirm() {
    const item = { name: asking, index: list.indexOf(asking) };
    list = list.filter((x) => x !== asking);
    removed = [item, ...removed];
    close();
    render();
    countdown(item, limit);
  }
  function countdown(item, left) {
    clearTimeout(timer);
    if (left <= 0) {
      snack.replaceChildren();
      return;
    }
    snack.replaceChildren(h('span', {}, `${item.name} removed. Undo within ${left} s.`), h('button', { type: 'button', class: 'ui-link-btn', onclick: () => restore(item) }, 'Undo'));
    timer = setTimeout(() => countdown(item, left - 1), 1000);
  }
  function restore(r) {
    list = [...list.slice(0, r.index), r.name, ...list.slice(r.index)];
    removed = removed.filter((x) => x !== r);
    clearTimeout(timer);
    snack.replaceChildren();
    render();
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), rows, trash, snack, dialog));
}
