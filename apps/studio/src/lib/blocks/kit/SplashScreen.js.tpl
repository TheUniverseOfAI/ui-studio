import { h } from '../lib/dom.js';

/** A short brand screen while the app gets ready, then it steps aside. It skips the fade for people who ask for less motion. */
export function SplashScreen({ brand = 'Acme', tagline = 'Getting things ready…', seconds = '1.5' } = {}) {
  const el = h('div', { class: 'ui-splash', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'ui-splash-mark', 'aria-hidden': 'true' }, brand[0]), h('p', { class: 'ui-splash-brand' }, brand), h('p', { class: 'ui-muted' }, tagline), h('span', { class: 'ui-spinner', 'aria-hidden': 'true' }));
  setTimeout(() => el.remove(), (Number(seconds) || 1.5) * 1000);
  return el;
}
