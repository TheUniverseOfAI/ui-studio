import { h } from '../lib/dom.js';

/** Page numbers with the first and last always shown, gaps as …, and how many rows per page. */
export function Pagination({ total = '240', perPage = '20', label = 'Results pages' } = {}) {
  let size = Number(perPage) || 20;
  let page = 1;
  const nav = h('nav', { class: 'ui-pagination', 'aria-label': label });
  function render() {
    const count = Math.max(1, Math.ceil((Number(total) || 0) / size));
    page = Math.min(page, count);
    const shown = [...new Set([1, page - 1, page, page + 1, count])].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
    const go = (n) => () => { page = n; render(); nav.querySelector('[aria-current="page"]')?.focus(); };
    const select = h('select', { class: 'ui-input', onchange: (e) => { size = Number(e.target.value); page = 1; render(); } }, [10, 20, 50, 100].map((n) => h('option', { value: n, selected: n === size }, String(n))));
    nav.replaceChildren(
      h('p', { class: 'ui-muted', role: 'status' }, `${(page - 1) * size + 1} to ${Math.min(Number(total) || 0, page * size)} of ${total}`),
      h(
        'ul',
        {},
        h('li', {}, h('button', { type: 'button', class: 'ui-page-btn', disabled: page === 1, onclick: go(page - 1) }, 'Previous')),
        shown.map((n, i) => h('li', {}, i > 0 && n - shown[i - 1] > 1 ? h('span', { class: 'ui-page-gap', 'aria-hidden': 'true' }, '…') : null, h('button', { type: 'button', class: 'ui-page-btn', 'aria-current': n === page ? 'page' : null, 'aria-label': `Page ${n}`, onclick: go(n) }, String(n)))),
        h('li', {}, h('button', { type: 'button', class: 'ui-page-btn', disabled: page === count, onclick: go(page + 1) }, 'Next')),
      ),
      h('label', { class: 'ui-page-size' }, 'Rows per page', select),
    );
  }
  render();
  return nav;
}
