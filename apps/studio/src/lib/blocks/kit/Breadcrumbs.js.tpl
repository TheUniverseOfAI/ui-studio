import { h } from '../lib/dom.js';

const ROUTER = __ROUTER__;
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Where this page sits: each step links back up, and the last one is the page you are on. Steps are comma separated, starting with Home. */
export function Breadcrumbs({ trail = 'Home, Orders, Order 1042' } = {}) {
  const steps = trail.split(',').map((s) => s.trim()).filter(Boolean);
  const href = (i) => {
    const path = steps.slice(1, i + 1).map(slug).join('/');
    return ROUTER ? `#/${path}` : `#${path || 'top'}`;
  };
  return h('nav', { class: 'ui-breadcrumbs', 'aria-label': 'Breadcrumb' }, h('ol', {}, steps.map((step, i) => h('li', {}, i === steps.length - 1 ? h('span', { 'aria-current': 'page' }, step) : h('a', { href: href(i) }, step)))));
}
