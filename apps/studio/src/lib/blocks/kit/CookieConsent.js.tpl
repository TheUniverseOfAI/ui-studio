import { h, uid } from '../lib/dom.js';

const ROUTER = __ROUTER__;
const KEY = 'cookie-choice';
/** Some browsers (and sandboxed previews) refuse storage; then the banner asks again next visit. */
const saved = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

/** Asks before any optional cookies: accept all, reject all with the same weight, or choose. Load analytics or marketing scripts only when the saved choice allows them. */
export function CookieConsent({ policy = '/privacy' } = {}) {
  const id = uid('cookies');
  const box = h('div', { class: 'ui-cookies', role: 'region', 'aria-labelledby': `${id}-t` });
  if (saved()) return box;
  const save = (c) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {
      // Storage refused: ask again next visit.
    }
    box.remove();
  };
  const analytics = h('input', { id: `${id}-a`, type: 'checkbox' });
  const marketing = h('input', { id: `${id}-m`, type: 'checkbox' });
  const choices = h('fieldset', { class: 'ui-choice-group', hidden: true }, h('legend', {}, 'Optional cookies'), h('div', { class: 'ui-check' }, analytics, h('label', { for: `${id}-a` }, 'Analytics: how people use the site')), h('div', { class: 'ui-check' }, marketing, h('label', { for: `${id}-m` }, 'Marketing: offers on other sites')));
  const middle = h('button', { type: 'button', class: 'ui-btn ui-btn-outline' }, 'Choose');
  middle.addEventListener('click', () => {
    if (choices.hidden) {
      choices.hidden = false;
      middle.textContent = 'Save choices';
    } else save({ analytics: analytics.checked, marketing: marketing.checked });
  });
  box.append(
    h('h2', { id: `${id}-t` }, 'Cookies'),
    h('p', {}, 'We use cookies that keep the site working. With your OK we also use them to see how the site is used and to show relevant offers. ', h('a', { href: `${ROUTER ? '#/' : '#'}${policy.replace(/^\//, '')}` }, 'Read the policy')),
    choices,
    h('div', { class: 'ui-cookies-actions' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => save({ analytics: false, marketing: false }) }, 'Reject all'), middle, h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => save({ analytics: true, marketing: true }) }, 'Accept all')),
  );
  return box;
}
