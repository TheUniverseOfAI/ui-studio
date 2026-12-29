import { h } from '../lib/dom.js';

/** A line between parts of the page, with an optional label in the middle. */
export function Divider({ label = '', spacing = 'normal' } = {}) {
  if (!label) return h('hr', { class: `ui-divider ui-divider-${spacing}` });
  return h('div', { class: `ui-divider-label ui-divider-${spacing}`, role: 'separator', 'aria-label': label }, h('span', { 'aria-hidden': 'true' }, label));
}
