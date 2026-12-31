import { h } from '../lib/dom.js';

/** A message across the page: information, success, warning or a problem. Problems and warnings are announced at once. */
export function Alert({ tone = 'info', title = 'New billing page', text = 'Invoices now live under Settings, Billing.', actionLabel = 'Take a look', dismissible = 'yes' } = {}) {
  const urgent = tone === 'danger' || tone === 'warning';
  const el = h(
    'div',
    { class: `ui-banner-alert ui-tone-${tone}`, role: urgent ? 'alert' : 'status' },
    h('div', { class: 'ui-banner-alert-body' }, title ? h('strong', {}, title) : null, text ? h('span', {}, text) : null),
    h(
      'div',
      { class: 'ui-banner-alert-actions' },
      actionLabel ? h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm' }, actionLabel) : null,
      dismissible === 'yes' ? h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Dismiss', onclick: () => el.remove() }, h('span', { class: 'ui-ico ui-ico-close', 'aria-hidden': 'true' })) : null,
    ),
  );
  return el;
}
