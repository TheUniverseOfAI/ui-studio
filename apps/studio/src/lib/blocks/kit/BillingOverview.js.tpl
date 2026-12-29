import { h } from '../lib/dom.js';

const INVOICES = [
  ['INV-2026-012', '2026-12-01', '$24.00', 'Paid'],
  ['INV-2026-011', '2026-11-01', '$24.00', 'Paid'],
  ['INV-2026-010', '2026-10-01', '$24.00', 'Paid'],
];

/** The billing page: current plan and when it renews, usage against the plan's limits, the card on file (only its last four digits), and invoices. Changing the plan or card goes through your payment provider's own pages. */
export function BillingOverview({ plan = 'Pro', price = '$24 per month', renews = '2027-01-01' } = {}) {
  const usage = [['Projects', 7, 10], ['Team members', 4, 5], ['Storage (GB)', 31, 50]];
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container ui-billing' },
      h('h2', { class: 'ui-section-title' }, 'Billing'),
      h(
        'div',
        { class: 'ui-cols ui-cols-2 ui-gap-normal ui-align-stretch' },
        h('div', { class: 'ui-card ui-settings-card' }, h('h3', {}, `${plan} plan`), h('p', {}, `${price}. Renews on `, h('time', { datetime: renews }, new Date(`${renews}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })), '.'), h('a', { class: 'ui-btn ui-btn-outline', href: '__HREF:pricing__' }, 'Change plan')),
        h('div', { class: 'ui-card ui-settings-card' }, h('h3', {}, 'Payment method'), h('p', {}, 'Visa ending in 4242, expires 08/28.'), h('a', { class: 'ui-btn ui-btn-outline', href: '__HREF:settings/billing/card__' }, 'Update card')),
      ),
      h('h3', { class: 'ui-detail-sub' }, 'Usage this month'),
      h('ul', { class: 'ui-usage' }, usage.map(([name, used, limit]) => h('li', { class: 'ui-progress' }, h('div', { class: 'ui-progress-row' }, h('span', {}, name), h('span', { class: 'ui-muted' }, `${used} of ${limit}`)), h('progress', { max: limit, value: used, 'aria-label': `${name}: ${used} of ${limit}` })))),
      h('h3', { class: 'ui-detail-sub' }, 'Invoices'),
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, ['Invoice', 'Date', 'Amount', 'Status'].map((c) => h('th', { scope: 'col' }, c)), h('th', { scope: 'col' }, h('span', { class: 'ui-sr-only' }, 'Download')))), h('tbody', {}, INVOICES.map(([id, date, amount, status]) => h('tr', {}, h('td', {}, id), h('td', {}, h('time', { datetime: date }, date)), h('td', {}, amount), h('td', {}, h('span', { class: 'ui-badge' }, status)), h('td', {}, h('a', { href: `__HREF:invoices__/${id}` }, 'PDF', h('span', { class: 'ui-sr-only' }, ` for ${id}`)))))))),
    ),
  );
}
