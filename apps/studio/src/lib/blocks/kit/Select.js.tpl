import { h, uid } from '../lib/dom.js';

/** A labelled drop-down list. Options are comma separated. */
export function Select({ label = 'Country', options = 'United States, Canada, Mexico, United Kingdom', hint = '' } = {}) {
  const id = uid('select');
  const items = options.split(',').map((o) => o.trim()).filter(Boolean);
  return h('div', { class: 'ui-field' }, h('label', { for: id }, label), hint ? h('p', { id: `${id}-hint`, class: 'ui-hint' }, hint) : null, h('select', { id, class: 'ui-input ui-select', 'aria-describedby': hint ? `${id}-hint` : null }, h('option', { value: '' }, 'Choose one'), items.map((item) => h('option', { value: item }, item))));
}
