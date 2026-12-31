import { h, uid } from '../lib/dom.js';

const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** A one to five star rating, made of radio buttons so arrow keys work and each star is read out. */
export function Rating({ label = 'Rate your order', value = '4' } = {}) {
  const name = uid('rating');
  const hint = h('p', { class: 'ui-hint' });
  const stars = WORDS.map((word, i) => h('label', { class: 'ui-star' }, h('input', { class: 'ui-sr-only', type: 'radio', name, value: i + 1, onchange: () => set(i + 1) }), h('span', { class: 'ui-ico ui-ico-star', 'aria-hidden': 'true' }), h('span', { class: 'ui-sr-only' }, `${i + 1} of 5, ${word}`)));
  function set(v) {
    stars.forEach((s, i) => {
      s.classList.toggle('ui-star-on', i < v);
      s.querySelector('input').checked = i + 1 === v;
    });
    hint.textContent = v ? WORDS[v - 1] : 'Not rated';
  }
  set(Number(value) || 0);
  return h('fieldset', { class: 'ui-rating' }, h('legend', {}, label), h('div', { class: 'ui-rating-stars' }, stars), hint);
}
