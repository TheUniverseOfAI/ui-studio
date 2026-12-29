import { h, uid } from '../lib/dom.js';

/** A range slider with its value shown and read out. Arrow keys, Page Up and Page Down, Home and End move it. */
export function Slider({ label = 'Budget', min = '0', max = '500', step = '10', value = '120', unit = '$' } = {}) {
  const id = uid('slider');
  const fmt = (v) => (unit === '$' ? `$${v}` : `${v}${unit ? ` ${unit}` : ''}`);
  const out = h('output', { for: id }, fmt(value));
  const input = h('input', { id, type: 'range', min, max, step, value, 'aria-valuetext': fmt(value) });
  input.addEventListener('input', () => {
    out.textContent = fmt(input.value);
    input.setAttribute('aria-valuetext', fmt(input.value));
  });
  return h('div', { class: 'ui-field ui-slider' }, h('div', { class: 'ui-progress-row' }, h('label', { for: id }, label), out), input, h('div', { class: 'ui-slider-ends ui-hint', 'aria-hidden': 'true' }, h('span', {}, unit === '$' ? `$${min}` : min), h('span', {}, unit === '$' ? `$${max}` : max)));
}
