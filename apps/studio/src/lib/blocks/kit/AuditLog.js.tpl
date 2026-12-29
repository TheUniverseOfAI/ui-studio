import { h } from '../lib/dom.js';

const ENTRIES = [
  { at: '2026-12-22 09:14', who: 'Maya Chen', action: 'Changed role', target: 'Ben Okafor to Editor', ip: '203.0.113.4' },
  { at: '2026-12-22 08:52', who: 'Omar Haddad', action: 'Signed in', target: 'Chrome on Mac', ip: '198.51.100.7' },
  { at: '2026-12-21 17:30', who: 'Maya Chen', action: 'Exported data', target: 'Orders, December', ip: '203.0.113.4' },
  { at: '2026-12-21 11:05', who: 'Ana Lopez', action: 'Removed record', target: 'Order 1033', ip: '192.0.2.18' },
  { at: '2026-12-20 16:41', who: 'Omar Haddad', action: 'Changed setting', target: 'Two-step sign-in required', ip: '198.51.100.7' },
  { at: '2026-12-20 10:02', who: 'Maya Chen', action: 'Invited', target: 'ben@fernway.com', ip: '203.0.113.4' },
];

/** Who did what and when, newest first, with filters and a CSV download. The entries come from your server; these are stand-ins. */
export function AuditLog({ heading = 'Audit log' } = {}) {
  const pick = (label, all, values) => h('select', { class: 'ui-input', 'aria-label': label, onchange: () => render() }, h('option', { value: '' }, all), values.map((v) => h('option', {}, v)));
  const who = pick('Person', 'Everyone', [...new Set(ENTRIES.map((e) => e.who))]);
  const action = pick('Action', 'Every action', [...new Set(ENTRIES.map((e) => e.action))]);
  const count = h('p', { class: 'ui-muted', role: 'status' });
  const body = h('tbody');
  let shown = ENTRIES;
  function render() {
    shown = ENTRIES.filter((e) => (!who.value || e.who === who.value) && (!action.value || e.action === action.value));
    count.textContent = `${shown.length} of ${ENTRIES.length} entries`;
    body.replaceChildren(...shown.map((e) => h('tr', {}, h('td', {}, h('time', { datetime: e.at.replace(' ', 'T') }, e.at)), h('td', {}, e.who), h('td', {}, h('span', { class: 'ui-badge' }, e.action)), h('td', {}, e.target), h('td', {}, h('code', {}, e.ip)))));
  }
  const download = () => {
    const csv = ['When,Who,Action,Target,IP', ...shown.map((e) => [e.at, e.who, e.action, e.target, e.ip].map((v) => `"${v.replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'audit-log.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  render();
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container' },
      h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: download }, 'Download CSV')),
      h('div', { class: 'ui-toolbar' }, who, action),
      count,
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, ['When', 'Who', 'Action', 'Target', 'IP address'].map((c) => h('th', { scope: 'col' }, c)))), body)),
    ),
  );
}
