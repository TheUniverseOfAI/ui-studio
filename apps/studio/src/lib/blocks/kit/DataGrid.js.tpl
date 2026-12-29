import { h } from '../lib/dom.js';

const COLS = [['sku', 'SKU'], ['name', 'Product'], ['stock', 'In stock'], ['price', 'Price'], ['supplier', 'Supplier']];
const START = [
  { sku: 'MUG-01', name: 'Stoneware mug', stock: '42', price: '28', supplier: 'Terra Studio' },
  { sku: 'NAP-04', name: 'Linen napkins', stock: '120', price: '18', supplier: 'Flax & Co' },
  { sku: 'BRD-02', name: 'Oak serving board', stock: '9', price: '64', supplier: 'Woodline' },
  { sku: 'CRF-01', name: 'Glass carafe', stock: '31', price: '36', supplier: 'Clearworks' },
  { sku: 'THR-07', name: 'Wool throw', stock: '5', price: '120', supplier: 'Highland Mills' },
];

/** A spreadsheet-like grid: arrow keys move between cells, Enter or a double-click edits one, Escape cancels, columns can be hidden and sorted, and the first column stays put when you scroll. */
export function DataGrid({ heading = 'Inventory' } = {}) {
  const rows = START.map((r) => ({ ...r }));
  const hidden = new Set();
  let sort = null;
  let at = [0, 0];
  let editing = false;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const table = h('table', { class: 'ui-table ui-grid', role: 'grid', 'aria-label': heading });
  const cols = () => COLS.filter(([c]) => !hidden.has(c));
  const view = () => (sort ? [...rows].sort((a, b) => a[sort.col].localeCompare(b[sort.col], undefined, { numeric: true }) * (sort.asc ? 1 : -1)) : rows);
  const cell = () => table.querySelector(`[data-cell="${at[0]}-${at[1]}"]`);

  function render(focus = false) {
    const cs = cols();
    const v = view();
    table.replaceChildren(
      h('thead', {}, h('tr', {}, cs.map(([c, label]) => h('th', { scope: 'col', 'aria-sort': sort?.col === c ? (sort.asc ? 'ascending' : 'descending') : 'none' }, h('button', { type: 'button', class: 'ui-sort', onclick: () => { sort = { col: c, asc: sort?.col === c ? !sort.asc : true }; render(); } }, label))))),
      h('tbody', {}, v.map((row, r) => h('tr', {}, cs.map(([c], ci) => h('td', { role: 'gridcell', 'data-cell': `${r}-${ci}`, tabindex: at[0] === r && at[1] === ci ? '0' : '-1', onclick: () => { at = [r, ci]; render(true); }, ondblclick: () => { at = [r, ci]; edit(); } }, c === 'price' ? `$${row[c]}` : row[c]))))),
    );
    if (focus) cell()?.focus();
  }
  function edit() {
    const td = cell();
    if (!td) return;
    const [c, label] = cols()[at[1]];
    const row = view()[at[0]];
    editing = true;
    let done = false;
    const input = h('input', { class: 'ui-input ui-grid-input', 'aria-label': `${label} for ${row.name}`, value: row[c] });
    const finish = (save) => {
      if (done) return;
      done = true;
      editing = false;
      if (save) {
        row[c] = input.value;
        status.textContent = `${label} for ${row.name} set to ${input.value}.`;
      }
      render(true);
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') finish(true);
      else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
    td.replaceChildren(input);
    input.focus();
  }
  table.addEventListener('keydown', (e) => {
    if (editing) return;
    const [r, c] = at;
    const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[e.key]) at = [Math.min(rows.length - 1, Math.max(0, r + moves[e.key][0])), Math.min(cols().length - 1, Math.max(0, c + moves[e.key][1]))];
    else if (e.key === 'Home') at = [r, 0];
    else if (e.key === 'End') at = [r, cols().length - 1];
    else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      return edit();
    } else return;
    e.preventDefault();
    render(true);
  });
  const menu = h(
    'details',
    { class: 'ui-columns-menu' },
    h('summary', { class: 'ui-btn ui-btn-outline ui-btn-sm' }, 'Columns'),
    h('div', { class: 'ui-popover' }, COLS.slice(1).map(([c, label]) => h('label', { class: 'ui-check' }, h('input', { type: 'checkbox', checked: true, onchange: () => { if (hidden.has(c)) hidden.delete(c); else hidden.add(c); at = [at[0], 0]; render(); } }), label))),
  );
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), menu), status, h('div', { class: 'ui-scroll ui-grid-wrap' }, table), h('p', { class: 'ui-hint' }, 'Arrow keys move, Enter edits, Escape cancels.')));
}
