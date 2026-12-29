import { h, uid } from '../lib/dom.js';

/** One checkbox with its label and an optional hint. */
export function Checkbox({ label = 'Email me about new features', hint = 'About once a month. Unsubscribe any time.', checked = 'no' } = {}) {
  const id = uid('check');
  return h('div', { class: 'ui-check' }, h('input', { id, type: 'checkbox', checked: checked === 'yes', 'aria-describedby': hint ? `${id}-hint` : null }), h('div', {}, h('label', { for: id }, label), hint ? h('p', { id: `${id}-hint`, class: 'ui-hint' }, hint) : null));
}
