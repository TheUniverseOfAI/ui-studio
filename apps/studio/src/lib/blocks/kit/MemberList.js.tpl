import { h } from '../lib/dom.js';

const START = [
  { id: 'm1', name: 'Maya Chen', email: 'maya@fernway.com', role: 'Owner', status: 'Active' },
  { id: 'm2', name: 'Omar Haddad', email: 'omar@fernway.com', role: 'Admin', status: 'Active' },
  { id: 'm3', name: 'Ana Lopez', email: 'ana@fernway.com', role: 'Editor', status: 'Active' },
  { id: 'm4', name: 'Ben Okafor', email: 'ben@fernway.com', role: 'Viewer', status: 'Invited' },
];
const ROLES = ['Admin', 'Editor', 'Viewer'];

/** The people in a workspace: search them, change a role, resend an invite or remove someone. There is always one owner. */
export function MemberList({ heading = 'Team members' } = {}) {
  let members = [...START];
  const live = h('p', { class: 'ui-sr-only', role: 'status' });
  const note = h('div', {});
  const say = (t) => {
    live.textContent = t;
    note.replaceChildren(h('p', { class: 'ui-success' }, t));
  };
  const search = h('input', { class: 'ui-input', type: 'search', 'aria-label': 'Search members', placeholder: 'Search by name, email or role', oninput: () => render() });
  const body = h('tbody');
  const empty = h('p', { class: 'ui-muted', hidden: true }, 'No one matches.');
  function render() {
    const q = search.value.toLowerCase();
    const shown = members.filter((m) => `${m.name} ${m.email} ${m.role}`.toLowerCase().includes(q));
    empty.hidden = shown.length > 0;
    body.replaceChildren(
      ...shown.map((m) =>
        h(
          'tr',
          {},
          h('td', {}, h('strong', {}, m.name), h('br'), h('span', { class: 'ui-muted' }, m.email)),
          h('td', {}, m.role === 'Owner' ? 'Owner' : h('select', { class: 'ui-input', 'aria-label': `Role for ${m.name}`, onchange: (e) => { m.role = e.target.value; say(`${m.name} is now ${m.role === 'Admin' ? 'an' : 'a'} ${m.role.toLowerCase()}.`); } }, ROLES.map((r) => h('option', { selected: r === m.role }, r)))),
          h('td', {}, h('span', { class: 'ui-badge' }, m.status)),
          h(
            'td',
            { class: 'ui-cell-actions' },
            m.status === 'Invited' ? h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => say(`Invite sent again to ${m.email}.`) }, 'Resend', h('span', { class: 'ui-sr-only' }, ` invite to ${m.name}`)) : null,
            m.role !== 'Owner' ? h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm ui-btn-danger', onclick: () => { members = members.filter((x) => x !== m); say(`${m.name} was removed from the workspace.`); render(); } }, 'Remove', h('span', { class: 'ui-sr-only' }, ` ${m.name}`)) : null,
          ),
        ),
      ),
    );
  }
  render();
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container' },
      h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), search),
      live,
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Name'), h('th', { scope: 'col' }, 'Role'), h('th', { scope: 'col' }, 'Status'), h('th', { scope: 'col' }, h('span', { class: 'ui-sr-only' }, 'Actions')))), body)),
      empty,
      note,
    ),
  );
}
