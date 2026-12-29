import { h } from '../lib/dom.js';

/** Tells people when the connection drops and when it comes back. It stays out of the way while all is well. */
export function OfflineBanner({ offlineText = 'You are offline. Changes stay on this device until you are back.', backText = 'Back online.' } = {}) {
  const slot = h('div', { class: 'ui-offline-slot', role: 'status' });
  let t = 0;
  const show = (text, back) => slot.replaceChildren(h('div', { class: back ? 'ui-offline ui-offline-back' : 'ui-offline' }, text));
  window.addEventListener('offline', () => {
    clearTimeout(t);
    show(offlineText, false);
  });
  window.addEventListener('online', () => {
    show(backText, true);
    clearTimeout(t);
    t = setTimeout(() => slot.replaceChildren(), 4000);
  });
  if (!navigator.onLine) show(offlineText, false);
  return slot;
}
