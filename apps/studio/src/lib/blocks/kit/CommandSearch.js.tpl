import { h, uid } from '../lib/dom.js';

const ROUTER = __ROUTER__;
const hrefOf = (path) => (ROUTER ? `#/${path.replace(/^\//, '')}` : `#${path.replace(/^\//, '') || 'top'}`);
/** "Orders:/orders|Page" into a searchable entry. */
const parse = (items) =>
  items
    .split(';')
    .map((i) => i.split('|').map((s) => s.trim()))
    .filter(([n]) => n)
    .map(([target, group]) => {
      const [name, path] = target.split(':').map((s) => s.trim());
      return { name, path: path ?? '/', group: group ?? 'Pages' };
    });

/** Search across the whole app from anywhere: press Ctrl+K (or ⌘K on a Mac) or the button, type, and go. Entries are "name:/path|group", separated by semicolons. */
export function CommandSearch({ label = 'Search everything', items = 'Dashboard:/|Pages; Orders:/orders|Pages; Customers:/customers|Pages; Settings:/settings|Pages; Order 1042:/orders/detail?id=1042|Orders; Maya Chen:/customers|Customers; Invite people:/team/invite|Actions; Sign out:/sign-in|Actions' } = {}) {
  const id = uid('cmd');
  const all = parse(items);
  let active = 0;
  let matches = all;
  const list = h('ul', { id: `${id}-list`, role: 'listbox', class: 'ui-command-list', 'aria-label': 'Results' });
  const none = h('p', { class: 'ui-muted', hidden: true });
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const input = h('input', { class: 'ui-input', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': `${id}-list`, 'aria-label': label, placeholder: 'Type a page, a record or an action' });
  const dialog = h('dialog', { class: 'ui-dialog ui-command', 'aria-label': label }, input, list, none, status);
  const opener = h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-search-btn', 'aria-haspopup': 'dialog' }, `${label} `, h('kbd', {}, 'Ctrl K'));
  const open = () => {
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    render();
    input.focus();
  };
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  const go = (path) => {
    close();
    input.value = '';
    location.hash = hrefOf(path);
  };
  function render() {
    matches = all.filter((i) => `${i.name} ${i.group}`.toLowerCase().includes(input.value.toLowerCase())).slice(0, 8);
    active = Math.min(active, Math.max(0, matches.length - 1));
    if (matches[active]) input.setAttribute('aria-activedescendant', `${id}-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...matches.map((m, i) => h('li', { id: `${id}-opt-${i}`, role: 'option', 'aria-selected': String(i === active), onclick: () => go(m.path) }, h('span', {}, m.name), h('span', { class: 'ui-muted' }, m.group))));
    none.hidden = matches.length > 0;
    none.textContent = `Nothing matches “${input.value}”.`;
    status.textContent = `${matches.length} results`;
  }
  input.addEventListener('input', () => { active = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') active = Math.min(active + 1, matches.length - 1);
    else if (e.key === 'ArrowUp') active = Math.max(active - 1, 0);
    else if (e.key === 'Enter' && matches[active]) return go(matches[active].path);
    else return;
    e.preventDefault();
    render();
  });
  dialog.addEventListener('close', () => opener.focus());
  opener.addEventListener('click', open);
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      open();
    }
  });
  render();
  return h('div', { class: 'ui-overlay-wrap' }, opener, dialog);
}
