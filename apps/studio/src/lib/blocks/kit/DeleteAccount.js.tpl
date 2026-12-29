import { h, uid } from '../lib/dom.js';

/** Closing an account for good: says what happens, offers a copy of the data first, and asks you to type the account name to confirm. There is a grace period to change your mind. */
export function DeleteAccount({ account = 'fernway', days = '14' } = {}) {
  const id = uid('close');
  const input = h('input', { id: `${id}-confirm`, class: 'ui-input', autocomplete: 'off' });
  const button = h('button', { type: 'submit', class: 'ui-btn ui-btn-danger-solid', disabled: true }, 'Close my account');
  input.addEventListener('input', () => (button.disabled = input.value !== account));
  const form = h(
    'form',
    { class: 'ui-card ui-danger-zone' },
    h('h3', {}, 'Close your account'),
    h('ul', { class: 'ui-checklist ui-checklist-plain' }, h('li', {}, `Your projects, files and team settings are removed after ${days} days.`), h('li', {}, 'Your team loses access at once.'), h('li', {}, 'Invoices you paid stay available by email, as the law asks.')),
    h('p', {}, h('a', { href: '__HREF:settings/export__' }, 'Download a copy of your data'), ' first if you want to keep it.'),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-confirm` }, 'Type ', h('strong', {}, account), ' to confirm'), input),
    button,
  );
  const root = h('div', {}, form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value !== account) return;
    root.replaceChildren(h('div', { class: 'ui-banner-alert ui-tone-warning', role: 'status' }, h('div', { class: 'ui-banner-alert-body' }, h('strong', {}, `Your account will close in ${days} days`), h('span', {}, 'We emailed you a link to keep it, in case you change your mind before then.')), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { input.value = ''; button.disabled = true; root.replaceChildren(form); } }, 'Keep my account')));
  });
  return root;
}
