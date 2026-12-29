import { h, uid } from '../lib/dom.js';

/** A short hint that shows on hover or keyboard focus, and hides with Escape. Keep it to a few words; it is read out with the button. */
export function Tooltip({ label = 'Export', tip = 'Download the table as CSV' } = {}) {
  const id = uid('tip');
  const bubble = h('span', { id: `${id}-tip`, role: 'tooltip', class: 'ui-tip' }, tip);
  const show = (on) => bubble.classList.toggle('ui-tip-shown', on);
  const button = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', 'aria-describedby': `${id}-tip`, onfocus: () => show(true), onblur: () => show(false) }, label);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && show(false));
  return h('span', { class: 'ui-tip-wrap', onmouseenter: () => show(true), onmouseleave: () => show(false) }, button, bubble);
}
