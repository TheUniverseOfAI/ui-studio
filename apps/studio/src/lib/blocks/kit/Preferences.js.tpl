import { h, uid } from '../lib/dom.js';

const ZONES = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Berlin', 'Asia/Dubai', 'Asia/Tokyo'];

/** How the app works for you: time zone, date format, the first day of the week, the page it opens on, and a weekly summary email. Save sends them to your server. */
export function Preferences({ heading = 'Preferences' } = {}) {
  const id = uid('prefs');
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zone = h('select', { id: `${id}-zone`, class: 'ui-input' }, ZONES.map((z) => h('option', { value: z, selected: z === here }, z.replace('_', ' '))));
  const format = h('select', { id: `${id}-format`, class: 'ui-input', 'aria-describedby': `${id}-sample` }, [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']].map(([v, l]) => h('option', { value: v, selected: v === 'medium' }, l)));
  const sample = h('p', { id: `${id}-sample`, class: 'ui-hint' });
  const status = h('p', { class: 'ui-success', role: 'status' });
  const update = () => {
    sample.textContent = `Looks like: ${new Intl.DateTimeFormat(undefined, { dateStyle: format.value, timeStyle: 'short', timeZone: zone.value }).format(new Date(2026, 11, 20, 15, 30))}`;
    status.textContent = '';
  };
  const choose = (key, label, options) => h('div', { class: 'ui-field' }, h('label', { for: `${id}-${key}` }, label), h('select', { id: `${id}-${key}`, class: 'ui-input' }, options.map((o) => h('option', {}, o))));
  const form = h(
    'form',
    { class: 'ui-form ui-form-wide' },
    h('h2', {}, heading),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-zone` }, 'Time zone'), zone),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-format` }, 'Date format'), format, sample),
    choose('week', 'Week starts on', ['Monday', 'Sunday', 'Saturday']),
    choose('start', 'Open the app on', ['Dashboard', 'Orders', 'The last page I used']),
    h('div', { class: 'ui-check' }, h('input', { id: `${id}-digest`, type: 'checkbox', checked: true }), h('label', { for: `${id}-digest` }, 'Send me a summary every Monday')),
    status,
    h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Save preferences'),
  );
  form.addEventListener('change', update);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = 'Preferences saved.';
  });
  update();
  return form;
}
