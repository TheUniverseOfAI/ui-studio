import { h } from '../lib/dom.js';

const ROUTER = __ROUTER__;

/** A link back to the page above this one, like the list a record came from. */
export function BackLink({ label = 'Back to orders', to = '/orders' } = {}) {
  const path = to.replace(/^\//, '');
  return h('a', { class: 'ui-back', href: ROUTER ? `#/${path}` : `#${path || 'top'}` }, h('span', { class: 'ui-ico ui-ico-arrow-left', 'aria-hidden': 'true' }), ` ${label}`);
}
