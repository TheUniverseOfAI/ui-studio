import { h, uid } from '../lib/dom.js';

const START = [
  { id: 'n1', kind: 'mention', title: 'Omar mentioned you', text: 'Can you check the refund on order 1040?', when: '5 minutes ago', read: false },
  { id: 'n2', kind: 'order', title: 'New order', text: 'Maya Chen bought two items for $74.', when: '1 hour ago', read: false },
  { id: 'n3', kind: 'team', title: 'Ana joined your team', text: 'She accepted the invite you sent on Monday.', when: 'Yesterday', read: true },
  { id: 'n4', kind: 'order', title: 'Payout sent', text: '$1,240 is on its way to your bank.', when: '2 days ago', read: true },
];
const FILTERS = [['all', 'All'], ['unread', 'Unread'], ['mention', 'Mentions']];

/** Notices with unread ones marked: filter them, mark one or all as read, and choose which kinds also come by email. */
export function NotificationCenter({ heading = 'Notifications' } = {}) {
  const id = uid('notify');
  const items = START.map((n) => ({ ...n }));
  let filter = 'all';
  const title = h('h2', { class: 'ui-section-title' });
  const allRead = h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { items.forEach((n) => (n.read = true)); render(); } }, 'Mark all as read');
  const filters = FILTERS.map(([v, l]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { filter = v; render(); } }, l));
  const list = h('ul', { class: 'ui-rows ui-notice-list' });
  function render() {
    const unread = items.filter((n) => !n.read).length;
    title.replaceChildren(`${heading} `, unread ? h('span', { class: 'ui-badge' }, `${unread} unread`) : '');
    allRead.disabled = !unread;
    filters.forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i][0] === filter)));
    const shown = items.filter((n) => (filter === 'unread' ? !n.read : filter === 'mention' ? n.kind === 'mention' : true));
    list.replaceChildren(
      ...(shown.length ? [] : [h('li', { class: 'ui-row ui-muted' }, 'You are all caught up.')]),
      ...shown.map((n) => h('li', { class: n.read ? 'ui-row' : 'ui-row ui-unread' }, h('span', {}, !n.read ? h('span', { class: 'ui-sr-only' }, 'Unread: ') : null, h('strong', {}, n.title), h('br'), `${n.text} `, h('span', { class: 'ui-muted' }, `· ${n.when}`)), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { n.read = !n.read; render(); } }, n.read ? 'Mark unread' : 'Mark read', h('span', { class: 'ui-sr-only' }, `: ${n.title}`)))),
    );
  }
  render();
  const prefs = [['mention', 'When someone mentions me', true], ['order', 'New orders', false], ['team', 'Team changes', true]].map(([k, l, on]) => h('div', { class: 'ui-check' }, h('input', { id: `${id}-${k}`, type: 'checkbox', checked: on }), h('label', { for: `${id}-${k}` }, l)));
  return h(
    'section',
    { class: 'ui-section' },
    h('div', { class: 'ui-container ui-narrow' }, h('div', { class: 'ui-table-head' }, title, allRead), h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Show' }, filters), list, h('fieldset', { class: 'ui-choice-group ui-notice-prefs' }, h('legend', {}, 'Also send by email'), prefs)),
  );
}
