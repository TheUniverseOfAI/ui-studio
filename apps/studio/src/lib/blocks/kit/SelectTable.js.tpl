import { h } from '../lib/dom.js';
import { getOrders } from '../api/orders.js';

const PAGE = 5;

/** A table where you tick rows, a whole page or every row across pages, then act on them together. Loads orders from src/api/orders.js. */
export function SelectTable({ heading = 'Orders', action = 'Mark as shipped' } = {}) {
  let rows = [];
  let page = 0;
  const picked = new Set();
  const body = h('div', {}, h('p', { role: 'status' }, `Loading ${heading.toLowerCase()}…`));
  const announce = h('p', { class: 'ui-sr-only', role: 'status' });
  const note = h('div', {});

  function render() {
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    const visible = rows.slice(page * PAGE, page * PAGE + PAGE);
    const pageAll = visible.length > 0 && visible.every((r) => picked.has(r.id));
    const pageSome = visible.some((r) => picked.has(r.id));
    const all = h('input', { type: 'checkbox', 'aria-label': 'Select this page', checked: pageAll, onchange: () => { visible.forEach((r) => (pageAll ? picked.delete(r.id) : picked.add(r.id))); render(); } });
    all.indeterminate = pageSome && !pageAll;
    const bar =
      picked.size > 0
        ? h(
            'div',
            { class: 'ui-bulkbar', role: 'region', 'aria-label': 'Selected rows' },
            h('span', {}, `${picked.size} selected`),
            pageAll && picked.size < rows.length ? h('button', { type: 'button', class: 'ui-link-btn', onclick: () => { rows.forEach((r) => picked.add(r.id)); render(); } }, `Select all ${rows.length}`) : null,
            h('button', { type: 'button', class: 'ui-btn ui-btn-primary ui-btn-sm', onclick: () => { const msg = `${action}: ${picked.size} ${picked.size === 1 ? 'order' : 'orders'}.`; announce.textContent = msg; note.replaceChildren(h('p', { class: 'ui-success' }, msg)); picked.clear(); render(); } }, action),
            h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { picked.clear(); render(); } }, 'Clear'),
          )
        : null;
    body.replaceChildren(
      ...[bar].filter(Boolean),
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' },
        h('thead', {}, h('tr', {}, h('th', { scope: 'col', class: 'ui-cell-check' }, all), ...['Order', 'Customer', 'Status', 'Total'].map((c) => h('th', { scope: 'col' }, c)))),
        h('tbody', {}, visible.map((r) => h('tr', { class: picked.has(r.id) ? 'ui-row-picked' : null },
          h('td', { class: 'ui-cell-check' }, h('input', { type: 'checkbox', 'aria-label': `Select order ${r.id}`, checked: picked.has(r.id), onchange: () => { if (picked.has(r.id)) picked.delete(r.id); else picked.add(r.id); render(); } })),
          h('td', {}, `#${r.id}`), h('td', {}, r.customer), h('td', {}, h('span', { class: 'ui-badge' }, r.status)), h('td', {}, `$${r.total}`)))),
      )),
      h('div', { class: 'ui-pager' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', disabled: page === 0, onclick: () => { page -= 1; render(); } }, 'Previous'), h('span', {}, `Page ${page + 1} of ${pages}`), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', disabled: page >= pages - 1, onclick: () => { page += 1; render(); } }, 'Next')),
    );
  }
  getOrders()
    .then((list) => {
      rows = list;
      render();
    })
    .catch(() => body.replaceChildren(h('p', { class: 'ui-alert', role: 'alert' }, `Could not load ${heading.toLowerCase()}.`)));
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('h2', { class: 'ui-section-title' }, heading), announce, note, body));
}
