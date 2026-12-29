import { h } from '../lib/dom.js';

const ROUTER = __ROUTER__;
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const hrefOf = (path) => (ROUTER ? `#/${path}` : `#${path || 'top'}`);
/** "Orders" goes to /orders; write "Orders:/sales/orders" to pick the path yourself. */
const parse = (item) => {
  const [name, path] = item.split(':').map((s) => s.trim());
  return { name, path: (path ?? slug(name)).replace(/^\//, '') };
};

/** Links between sections of the app. The one for the page you are on is marked as current. */
export function NavTabs({ label = 'Sections', items = 'Overview:/, Orders, Customers, Settings' } = {}) {
  const links = items.split(',').map((i) => i.trim()).filter(Boolean).map(parse);
  const anchors = links.map((l) => h('a', { href: hrefOf(l.path) }, l.name));
  const mark = () => {
    const here = location.hash.replace(/^#\/?/, '');
    anchors.forEach((a, i) => {
      const p = links[i].path;
      if (here === p || (!here && !p)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  };
  window.addEventListener('hashchange', mark);
  mark();
  return h('nav', { class: 'ui-navtabs', 'aria-label': label }, h('ul', {}, anchors.map((a) => h('li', {}, a))));
}
