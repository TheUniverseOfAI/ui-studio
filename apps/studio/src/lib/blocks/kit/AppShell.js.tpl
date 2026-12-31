import { h, uid } from '../lib/dom.js';

/** Some browsers (and sandboxed previews) refuse storage; then it lasts for the visit. */
const store = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage refused: keep it for this visit.
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage refused.
    }
  },
};

const ROUTER = __ROUTER__;
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hrefOf = (path) => (ROUTER ? `#/${path}` : `#${path || 'top'}`);
const KEY = 'ui-shell-collapsed';

/** The frame of an app: a side menu that folds away (and opens as a menu on phones), a top bar and the main content. The second argument is the list of blocks in the main area. */
export function AppShell({ brand = 'Acme', items = 'Dashboard:/, Orders, Customers, Reports, Settings', user = 'Maya Chen' } = {}, children = []) {
  const id = uid('shell');
  const links = items
    .split(',')
    .map((i) => i.trim())
    .filter(Boolean)
    .map((i) => {
      const [name, path] = i.split(':').map((s) => s.trim());
      return { name, path: (path ?? slug(name)).replace(/^\//, '') };
    });
  const shell = h('div', { class: 'ui-shell' });
  const menuBtn = h('button', { type: 'button', class: 'ui-icon-btn ui-shell-menu-btn', 'aria-expanded': 'false', 'aria-controls': `${id}-nav` }, h('span', { class: 'ui-ico ui-ico-menu', 'aria-hidden': 'true' }), h('span', { class: 'ui-sr-only' }, 'Menu'));
  const setMenu = (open) => {
    shell.classList.toggle('ui-shell-menu-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', () => setMenu(!shell.classList.contains('ui-shell-menu-open')));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));
  const foldMark = h('span', { 'aria-hidden': 'true' });
  const fold = h('button', { type: 'button', class: 'ui-icon-btn ui-shell-fold' }, foldMark, h('span', { class: 'ui-sr-only' }, 'Collapse menu'));
  const setFold = (on) => {
    shell.classList.toggle('ui-shell-collapsed', on);
    fold.setAttribute('aria-pressed', String(on));
    foldMark.className = `ui-ico ui-ico-${on ? 'chevrons-right' : 'chevrons-left'}`;
    anchors.forEach((a, i) => (on ? a.setAttribute('title', links[i].name) : a.removeAttribute('title')));
  };
  fold.addEventListener('click', () => {
    const on = !shell.classList.contains('ui-shell-collapsed');
    store.set(KEY, on ? 'yes' : 'no');
    setFold(on);
  });
  const anchors = links.map((l) => h('a', { href: hrefOf(l.path) }, h('span', { class: 'ui-shell-initial', 'aria-hidden': 'true' }, l.name[0]), h('span', { class: 'ui-shell-label' }, l.name)));
  const mark = () => {
    const here = location.hash.replace(/^#\/?/, '');
    anchors.forEach((a, i) => {
      const p = links[i].path;
      if (here === p || (!here && !p)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    setMenu(false);
  };
  window.addEventListener('hashchange', mark);
  shell.append(
    h('a', { class: 'ui-skip', href: '#main', onclick: (e) => { e.preventDefault(); document.getElementById('main')?.focus(); } }, 'Skip to main content'),
    h('header', { class: 'ui-shell-top' }, menuBtn, h('a', { class: 'ui-shell-brand', href: hrefOf('') }, brand), h('span', { class: 'ui-shell-user' }, user)),
    h('nav', { id: `${id}-nav`, class: 'ui-shell-side', 'aria-label': 'Main' }, fold, h('ul', {}, anchors.map((a) => h('li', {}, a)))),
    h('main', { id: 'main', class: 'ui-shell-main', tabindex: '-1' }, ...children),
  );
  setFold(store.get(KEY) === 'yes');
  mark();
  return shell;
}
