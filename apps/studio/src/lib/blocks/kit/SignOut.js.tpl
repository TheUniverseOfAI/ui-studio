import { h } from '../lib/dom.js';

/** Signs out: clears what this app keeps in the browser (the keys you list, comma separated), then shows a signed-out page with a way back in. Tell your server too. */
export function SignOut({ label = 'Sign out', keys = 'session, token' } = {}) {
  const button = h('button', { type: 'button', class: 'ui-btn ui-btn-outline' }, label);
  button.addEventListener('click', () => {
    for (const k of keys.split(',').map((s) => s.trim()).filter(Boolean)) {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {
        // Storage refused: nothing was kept there.
      }
    }
    button.replaceWith(h('div', { class: 'ui-form ui-center', role: 'status' }, h('h2', {}, 'You are signed out'), h('p', { class: 'ui-muted' }, 'You can close this tab, or sign in again.'), h('a', { class: 'ui-btn ui-btn-primary', href: '__HREF:sign-in__' }, 'Sign in again')));
  });
  return button;
}
