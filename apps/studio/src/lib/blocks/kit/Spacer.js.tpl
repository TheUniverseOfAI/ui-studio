import { h } from '../lib/dom.js';

/** Empty space between blocks: small, medium or large. */
export function Spacer({ size = 'medium' } = {}) {
  return h('div', { class: `ui-spacer ui-spacer-${size}`, 'aria-hidden': 'true' });
}
