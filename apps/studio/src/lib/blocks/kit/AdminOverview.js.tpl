import { h, uid } from '../lib/dom.js';

const HEALTH = [
  ['API', 'Answering in 120 ms', 'ok'],
  ['Payments', 'All charges going through', 'ok'],
  ['Email', '3 messages waiting to retry', 'warn'],
  ['Storage', '62% of 50 GB used', 'ok'],
];
const FLAGS = [['new-checkout', 'New checkout', true], ['gift-wrap', 'Gift wrap option', false], ['maintenance', 'Maintenance banner', false]];

/** The admin home: how each service is doing, quick links to the admin pages, and switches for features. Health and switches come from your server; these are stand-ins. */
export function AdminOverview({ heading = 'Administration' } = {}) {
  const id = uid('admin');
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const link = (slug, text) => h('li', {}, h('a', { href: slug }, text));
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container ui-admin' },
      h('h2', { class: 'ui-section-title' }, heading),
      h('h3', { class: 'ui-detail-sub' }, 'Service health'),
      h('ul', { class: 'ui-health' }, HEALTH.map(([name, text, state]) => h('li', { class: 'ui-card' }, h('span', { class: `ui-dot ui-dot-${state}`, 'aria-hidden': 'true' }), h('strong', {}, name), h('span', { class: 'ui-muted' }, text), h('span', { class: 'ui-sr-only' }, state === 'ok' ? 'Working' : 'Needs a look')))),
      h('h3', { class: 'ui-detail-sub' }, 'Admin pages'),
      h('ul', { class: 'ui-admin-links' }, link('__HREF:team__', 'Team and roles'), link('__HREF:admin/audit__', 'Audit log'), link('__HREF:settings/billing__', 'Billing'), link('__HREF:settings/integrations__', 'Integrations')),
      h('h3', { class: 'ui-detail-sub' }, 'Features'),
      h(
        'ul',
        { class: 'ui-rows' },
        FLAGS.map(([key, label, on]) => {
          const sw = h('button', { type: 'button', role: 'switch', class: 'ui-switch', 'aria-checked': String(on), 'aria-labelledby': `${id}-${key}` }, h('span', { class: 'ui-switch-thumb', 'aria-hidden': 'true' }));
          sw.addEventListener('click', () => {
            const next = sw.getAttribute('aria-checked') !== 'true';
            sw.setAttribute('aria-checked', String(next));
            status.textContent = `${label} turned ${next ? 'on' : 'off'}.`;
          });
          return h('li', { class: 'ui-row' }, h('span', { id: `${id}-${key}` }, label), sw);
        }),
      ),
      status,
    ),
  );
}
