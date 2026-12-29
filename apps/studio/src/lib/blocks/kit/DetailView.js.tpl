import { h } from '../lib/dom.js';
import { getOrders } from '../api/orders.js';

/** The id in the address, like #/orders/detail?id=1041, or the newest order. */
const idFromAddress = () => new URLSearchParams(location.hash.split('?')[1] ?? '').get('id');

/** One record in full: its fields, its status, what happened to it, and actions to edit or remove it. Loads orders from src/api/orders.js. */
export function DetailView({ heading = 'Order' } = {}) {
  const what = heading.toLowerCase();
  const root = h('div', {}, h('p', { role: 'status' }, `Loading ${what}…`));
  const field = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, value));
  const show = (order) => {
    if (!order) {
      root.replaceChildren(h('div', { class: 'ui-empty' }, h('p', {}, `This ${what} was not found. It may have been removed.`), h('a', { class: 'ui-btn ui-btn-outline', href: '__HREF:orders__' }, 'Back to the list')));
      return;
    }
    root.replaceChildren(
      h(
        'section',
        { class: 'ui-section' },
        h(
          'div',
          { class: 'ui-container ui-detail' },
          h(
            'div',
            { class: 'ui-detail-head' },
            h('div', {}, h('p', { class: 'ui-eyebrow' }, heading), h('h2', { class: 'ui-detail-title' }, `#${order.id} `, h('span', { class: 'ui-badge' }, order.status))),
            h('div', { class: 'ui-detail-actions' }, h('a', { class: 'ui-btn ui-btn-outline', href: '__HREF:orders/edit__' }, 'Edit'), h('a', { class: 'ui-btn ui-btn-outline ui-btn-danger', href: '__HREF:orders__' }, 'Remove')),
          ),
          h('dl', { class: 'ui-fields-list' }, field('Customer', order.customer), field('Total', `$${order.total}`), field('Placed', h('time', { datetime: order.date }, new Date(`${order.date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' }))), field('Status', order.status)),
          h('h3', { class: 'ui-detail-sub' }, 'History'),
          h('ol', { class: 'ui-history' }, h('li', {}, h('strong', {}, order.status), ' ', h('span', { class: 'ui-muted' }, 'latest')), h('li', {}, h('strong', {}, 'Placed'), ' ', h('span', { class: 'ui-muted' }, order.date))),
        ),
      ),
    );
  };
  const load = () =>
    getOrders()
      .then((list) => show(list.find((o) => o.id === idFromAddress()) ?? list[0]))
      .catch(() => root.replaceChildren(h('p', { class: 'ui-alert', role: 'alert' }, `Could not load this ${what}.`)));
  window.addEventListener('hashchange', load);
  load();
  return root;
}
