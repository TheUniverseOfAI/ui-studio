import { h, uid } from '../lib/dom.js';

/** A multi-line text box with a character count. Near the limit, the count is read out. */
export function TextArea({ label = 'Message', hint = 'Tell us what you need.', maxLength = '280' } = {}) {
  const id = uid('area');
  const limit = Number(maxLength) || 280;
  const count = h('p', { id: `${id}-count`, class: 'ui-hint ui-count' }, `0 of ${limit} characters`);
  const live = h('p', { class: 'ui-sr-only', 'aria-live': 'polite' });
  const area = h('textarea', { id, class: 'ui-input ui-textarea', rows: '4', maxlength: String(limit), 'aria-describedby': `${hint ? `${id}-hint ` : ''}${id}-count` });
  area.addEventListener('input', () => {
    count.textContent = `${area.value.length} of ${limit} characters`;
    const left = limit - area.value.length;
    live.textContent = left <= 20 ? `${left} characters left` : '';
  });
  return h('div', { class: 'ui-field' }, h('label', { for: id }, label), hint ? h('p', { id: `${id}-hint`, class: 'ui-hint' }, hint) : null, area, count, live);
}
