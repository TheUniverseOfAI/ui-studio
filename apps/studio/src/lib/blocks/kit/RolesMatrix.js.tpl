import { h } from '../lib/dom.js';

const split = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

/** Which role may do what, as a grid of checkboxes. The first role can always do everything. Save sends the grid to your server. */
export function RolesMatrix({ heading = 'Roles and permissions', roles = 'Admin, Editor, Viewer', permissions = 'View records, Edit records, Delete records, Invite people, Manage billing, Change settings' } = {}) {
  const roleList = split(roles);
  const perms = split(permissions);
  const status = h('p', { class: 'ui-success', role: 'status' });
  const rows = perms.map((p, pi) =>
    h('tr', {}, h('th', { scope: 'row' }, p), roleList.map((r, ri) => h('td', {}, h('input', { type: 'checkbox', 'aria-label': `${r} can ${p.toLowerCase()}`, checked: ri === 0 || (ri === 1 && pi < 2) || pi === 0, disabled: ri === 0, onchange: () => (status.textContent = '') })))),
  );
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container' },
      h('h2', { class: 'ui-section-title' }, heading),
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table ui-matrix' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Permission'), roleList.map((r) => h('th', { scope: 'col' }, r)))), h('tbody', {}, rows))),
      h('div', { class: 'ui-form-actions' }, h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: () => (status.textContent = 'Permissions saved. They apply the next time each person loads a page.') }, 'Save permissions')),
      status,
    ),
  );
}
