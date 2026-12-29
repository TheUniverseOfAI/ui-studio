import { h, uid } from '../lib/dom.js';

/** One choice from a few, as radio buttons in a group. Options are comma separated. */
export function RadioGroup({ legend = 'Contact me by', options = 'Email, Text message, Phone call', value = '' } = {}) {
  const id = uid('radio');
  const items = options.split(',').map((o) => o.trim()).filter(Boolean);
  const picked = value || items[0] || '';
  return h('fieldset', { class: 'ui-choice-group' }, h('legend', {}, legend), items.map((item, i) => h('div', { class: 'ui-check' }, h('input', { id: `${id}-${i}`, type: 'radio', name: id, value: item, checked: item === picked }), h('label', { for: `${id}-${i}` }, item))));
}
