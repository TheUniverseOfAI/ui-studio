import { h, uid } from '../lib/dom.js';

const SESSIONS = [
  { id: 's1', device: 'Chrome on Mac', place: 'Austin, US', last: 'Now', current: true },
  { id: 's2', device: 'Safari on iPhone', place: 'Austin, US', last: '2 hours ago' },
  { id: 's3', device: 'Firefox on Windows', place: 'Lisbon, PT', last: '3 days ago' },
];

/** Password, two-step sign-in and where you are signed in, with a way to sign out of other devices. The calls to your server are stand-ins. */
export function SecuritySettings({ heading = 'Security' } = {}) {
  const id = uid('sec');
  let sessions = [...SESSIONS];
  const live = h('p', { class: 'ui-sr-only', role: 'status' });
  const note = h('div', {});
  const say = (text) => {
    live.textContent = text;
    note.replaceChildren(h('p', { class: 'ui-success' }, text));
  };
  const error = h('p', { class: 'ui-field-error', role: 'alert', hidden: true });
  const pw = (name, label, auto, extra = {}) => h('div', { class: 'ui-field' }, h('label', { for: `${id}-${name}` }, label), extra.hint ?? null, h('input', { id: `${id}-${name}`, name, class: 'ui-input', type: 'password', autocomplete: auto, required: true, 'aria-describedby': extra.hint ? `${id}-rule` : null }));
  const form = h(
    'form',
    { class: 'ui-card ui-settings-card', novalidate: true },
    h('h3', {}, 'Password'),
    pw('now', 'Current password', 'current-password'),
    pw('next', 'New password', 'new-password', { hint: h('p', { id: `${id}-rule`, class: 'ui-hint' }, 'At least 12 characters. A short sentence works well.') }),
    pw('again', 'New password again', 'new-password'),
    error,
    h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Change password'),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const next = String(f.get('next') ?? '');
    const fail = next.length < 12 ? 'Use at least 12 characters.' : next !== String(f.get('again') ?? '') ? 'The two new passwords do not match.' : '';
    error.hidden = !fail;
    error.textContent = fail;
    if (fail) return;
    say('Password changed. Other devices stay signed in until you sign them out.');
    form.reset();
  });
  const list = h('ul', { class: 'ui-rows' });
  const all = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => { sessions = sessions.filter((s) => s.current); say('Signed out of every other device.'); render(); } }, 'Sign out of all other devices');
  function render() {
    list.replaceChildren(...sessions.map((s) => h('li', { class: 'ui-row' }, h('span', {}, h('strong', {}, s.device), h('br'), h('span', { class: 'ui-muted' }, `${s.place} · ${s.last}`)), s.current ? h('span', { class: 'ui-badge' }, 'This device') : h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { sessions = sessions.filter((x) => x.id !== s.id); say(`Signed out of ${s.device}.`); render(); } }, 'Sign out', h('span', { class: 'ui-sr-only' }, ` of ${s.device}`)))));
    all.hidden = sessions.length <= 1;
  }
  render();
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container ui-narrow ui-settings' },
      h('h2', { class: 'ui-section-title' }, heading),
      live,
      note,
      form,
      h('div', { class: 'ui-card ui-settings-card' }, h('h3', {}, 'Two-step sign-in'), h('p', {}, h('span', { class: 'ui-badge' }, 'Off'), ' Ask for a code from your phone as well as your password.'), h('a', { class: 'ui-btn ui-btn-outline', href: '__HREF:settings/two-step__' }, 'Turn on')),
      h('div', { class: 'ui-card ui-settings-card' }, h('h3', {}, 'Where you are signed in'), list, all),
    ),
  );
}
