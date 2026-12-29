import { h, uid } from '../lib/dom.js';

/** Stand-in secret and codes: your server makes the real ones and checks the code. Never make them in the browser for real use. */
const SECRET = 'JBSW Y3DP EHPK 3PXP';
const BACKUP = ['4F7K-29QD', '8MZP-3XTA', 'Q2RV-7HN5', 'C9WE-4LJB', 'T6YS-1KGU', 'N3DF-8PRQ'];

/** Turning on two-step sign-in: add the key to an authenticator app, prove it works with a code, then keep the backup codes. */
export function MfaSetup({ app = 'Acme' } = {}) {
  const id = uid('mfa');
  const root = h('div', {});
  const done = () => root.replaceChildren(h('div', { class: 'ui-form ui-form-wide', role: 'status' }, h('h2', {}, 'Two-step sign-in is on'), h('p', { class: 'ui-muted' }, `Next time you sign in to ${app}, you will be asked for a code from your app.`)));
  const codes = () => {
    const status = h('p', { class: 'ui-sr-only', role: 'status' });
    const copy = h('button', { type: 'button', class: 'ui-btn ui-btn-outline' }, 'Copy codes');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(BACKUP.join('\n'));
        copy.textContent = 'Copied';
        status.textContent = 'Backup codes copied.';
      } catch {
        copy.textContent = 'Copy codes';
      }
    });
    root.replaceChildren(h('div', { class: 'ui-form ui-form-wide' }, h('h2', {}, 'Save your backup codes'), h('p', { class: 'ui-muted' }, 'Each code works once, if you lose your phone. Keep them somewhere safe, like a password manager.'), h('ul', { class: 'ui-codes' }, BACKUP.map((c) => h('li', {}, h('code', {}, c)))), h('div', { class: 'ui-form-actions' }, copy, h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: done }, 'I saved them')), status));
  };
  const error = h('p', { id: `${id}-error`, class: 'ui-field-error', hidden: true });
  const input = h('input', { id: `${id}-code`, class: 'ui-input ui-code-input', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, oninput: (e) => (e.target.value = e.target.value.replace(/\D/g, '')) });
  const form = h(
    'form',
    { class: 'ui-form ui-form-wide', novalidate: true },
    h('h2', {}, 'Turn on two-step sign-in'),
    h('ol', { class: 'ui-mfa-steps' }, h('li', {}, 'Open an authenticator app, like 1Password, Google Authenticator or Authy.'), h('li', {}, 'Add a new account and type this key: ', h('code', { class: 'ui-mfa-key' }, SECRET)), h('li', {}, 'Enter the 6-digit code it shows.')),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-code` }, 'Code from your app'), input, error),
    h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Check the code'),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(input.value)) {
      error.textContent = 'Enter the 6 digits your app shows.';
      error.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', `${id}-error`);
      return;
    }
    codes();
  });
  root.append(form);
  return root;
}
