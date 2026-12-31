import { h } from '../lib/dom.js';

const COPY = {
  empty: { title: 'Nothing here yet', text: 'When you add the first one, it shows up here.', action: 'Add the first one' },
  'no-results': { title: 'No matches', text: 'Try fewer words, or clear the filters.', action: 'Clear filters' },
  error: { title: 'Could not load this', text: 'It may be your connection or our side. Your work is safe.', action: 'Try again' },
  offline: { title: 'You are offline', text: 'This shows again when you are back online.', action: 'Try again' },
  forbidden: { title: 'You do not have access', text: 'Ask an admin on your team to give you access.', action: 'Request access' },
  success: { title: 'All done', text: 'Everything is up to date.', action: 'Back to the list' },
};

/** What a part of the page shows while it loads, has nothing, fails, is offline, is not allowed, or has finished. Pick the state in the inspector. */
export function StatusState({ state = 'empty', what = 'orders' } = {}) {
  if (state === 'loading')
    return h('div', { class: 'ui-state', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), h('p', {}, `Loading ${what}…`), h('div', { class: 'ui-skeleton', 'aria-hidden': 'true' }, h('span'), h('span'), h('span')));
  const c = COPY[state] ?? COPY.empty;
  const urgent = state === 'error' || state === 'offline';
  const button = h('button', { type: 'button', class: 'ui-btn ui-btn-outline' }, c.action);
  if (urgent)
    button.addEventListener('click', () => {
      button.disabled = true;
      button.textContent = 'Trying again…';
      setTimeout(() => {
        button.disabled = false;
        button.textContent = c.action;
      }, 900);
    });
  return h(
    'div',
    { class: `ui-state ui-state-${state}`, role: urgent ? 'alert' : 'status' },
    h('span', { class: 'ui-state-mark', 'aria-hidden': 'true' }, h('span', { class: `ui-ico ui-ico-${state === 'success' ? 'check' : state === 'error' || state === 'forbidden' ? 'alert' : 'circle'}` })),
    h('h3', {}, c.title.replace('this', what)),
    h('p', { class: 'ui-muted' }, c.text),
    button,
  );
}
