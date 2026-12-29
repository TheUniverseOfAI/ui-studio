import { h } from '../lib/dom.js';
import { getProducts } from '../api/products.js';

const VIEWS = [['grid', 'Grid'], ['list', 'List'], ['table', 'Table']];

/** A listing page: search, a category filter, sort and a switch between grid, list and table. Loads products from src/api/products.js. */
export function CollectionView({ heading = 'Products', view = 'grid' } = {}) {
  let items = null;
  let mode = view === 'list' || view === 'table' ? view : 'grid';
  const what = heading.toLowerCase();
  const body = h('div', {}, h('p', { role: 'status' }, `Loading ${what}…`));
  const search = h('input', { class: 'ui-input', type: 'search', 'aria-label': `Search ${what}`, placeholder: 'Search by name', oninput: () => render() });
  const category = h('select', { class: 'ui-input', 'aria-label': 'Category', onchange: () => render() }, h('option', { value: '' }, 'All categories'));
  const sort = h('select', { class: 'ui-input', 'aria-label': 'Sort by', onchange: () => render() }, h('option', { value: 'name' }, 'Name'), h('option', { value: 'price' }, 'Price, low to high'), h('option', { value: 'price-desc' }, 'Price, high to low'));
  const viewButtons = VIEWS.map(([v, label]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { mode = v; render(); } }, label));
  const link = (p) => h('a', { href: '__HREF:product__' }, p.name);

  function render() {
    viewButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(VIEWS[i][0] === mode)));
    if (!items) return;
    const q = search.value.toLowerCase();
    const shown = items
      .filter((p) => (!category.value || p.category === category.value) && p.name.toLowerCase().includes(q))
      .sort((a, b) => (sort.value === 'price' ? a.price - b.price : sort.value === 'price-desc' ? b.price - a.price : a.name.localeCompare(b.name)));
    const count = h('p', { class: 'ui-muted', role: 'status' }, shown.length === items.length ? `${items.length} ${what}` : `${shown.length} of ${items.length} ${what}`);
    let list;
    if (shown.length === 0)
      list = h('div', { class: 'ui-empty' }, h('p', {}, 'Nothing matches. Try another word or category.'), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => { search.value = ''; category.value = ''; render(); } }, 'Clear filters'));
    else if (mode === 'table')
      list = h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col' }, 'Category'), h('th', { scope: 'col' }, 'Price'))), h('tbody', {}, shown.map((p) => h('tr', {}, h('td', {}, link(p)), h('td', {}, p.category), h('td', {}, `$${p.price}`))))));
    else list = h('ul', { class: mode === 'grid' ? 'ui-collection-grid' : 'ui-collection-list' }, shown.map((p) => h('li', { class: 'ui-card' }, h('h3', {}, link(p)), h('p', {}, `${p.category} · $${p.price}`))));
    body.replaceChildren(count, list);
  }
  function load() {
    body.replaceChildren(h('p', { role: 'status' }, `Loading ${what}…`));
    getProducts()
      .then((list) => {
        items = list;
        category.replaceChildren(h('option', { value: '' }, 'All categories'), ...[...new Set(list.map((p) => p.category))].sort().map((c) => h('option', {}, c)));
        render();
      })
      .catch(() => body.replaceChildren(h('div', { class: 'ui-alert', role: 'alert' }, `Could not load ${what}. `, h('button', { type: 'button', class: 'ui-link-btn', onclick: load }, 'Try again'))));
  }
  load();
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Show as' }, viewButtons)), h('div', { class: 'ui-toolbar' }, search, category, sort), body));
}
