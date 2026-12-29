import { h, uid } from '../lib/dom.js';

/** An on and off switch that takes effect at once, like a setting. */
export function Switch({ label = 'Email notifications', on = 'yes' } = {}) {
  const id = uid('switch');
  let checked = on === 'yes';
  const state = h('span', { class: 'ui-hint', 'aria-hidden': 'true' }, checked ? 'On' : 'Off');
  const button = h('button', { type: 'button', role: 'switch', class: 'ui-switch', 'aria-checked': String(checked), 'aria-labelledby': `${id}-label` }, h('span', { class: 'ui-switch-thumb', 'aria-hidden': 'true' }));
  button.addEventListener('click', () => {
    checked = !checked;
    button.setAttribute('aria-checked', String(checked));
    state.textContent = checked ? 'On' : 'Off';
  });
  return h('div', { class: 'ui-switch-row' }, h('span', { id: `${id}-label` }, label), button, state);
}
