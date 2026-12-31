import { h, uid } from '../lib/dom.js';

/** A number with minus and plus buttons, kept between the lowest and highest values. */
export function NumberStepper({ label = 'Guests', min = '1', max = '12', value = '2' } = {}) {
  const id = uid('stepper');
  const lo = Number(min) || 0;
  const hi = Number(max) || 99;
  const input = h('input', { id, class: 'ui-input', type: 'number', inputmode: 'numeric', min: lo, max: hi, value: Number(value) || lo });
  const less = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', 'aria-label': `Fewer ${label.toLowerCase()}` }, h('span', { class: 'ui-ico ui-ico-minus', 'aria-hidden': 'true' }));
  const more = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', 'aria-label': `More ${label.toLowerCase()}` }, h('span', { class: 'ui-ico ui-ico-plus', 'aria-hidden': 'true' }));
  const set = (n) => {
    const v = Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
    input.value = String(v);
    less.disabled = v <= lo;
    more.disabled = v >= hi;
  };
  less.addEventListener('click', () => set(Number(input.value) - 1));
  more.addEventListener('click', () => set(Number(input.value) + 1));
  input.addEventListener('change', () => set(Number(input.value)));
  set(Number(input.value));
  return h('div', { class: 'ui-field' }, h('label', { for: id }, label), h('div', { class: 'ui-stepper' }, less, input, more));
}
