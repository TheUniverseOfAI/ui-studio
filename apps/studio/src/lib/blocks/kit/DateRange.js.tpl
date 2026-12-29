import { h, uid } from '../lib/dom.js';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = (n) => iso(new Date(Date.now() - n * 86400000));

/** A from and to date with quick ranges. It says so when the end is before the start. */
export function DateRange({ label = 'Report period', presets = 'yes' } = {}) {
  const id = uid('range');
  const from = h('input', { id: `${id}-from`, class: 'ui-input', type: 'date', value: daysAgo(29) });
  const to = h('input', { id: `${id}-to`, class: 'ui-input', type: 'date', value: daysAgo(0) });
  const error = h('p', { id: `${id}-error`, class: 'ui-field-error', hidden: true }, 'The end date is before the start date.');
  const quick = [['Last 7 days', 6], ['Last 30 days', 29], ['Last 90 days', 89]];
  const buttons = quick.map(([name, n]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { from.value = daysAgo(n); to.value = daysAgo(0); check(); } }, name));
  function check() {
    const wrong = from.value && to.value && to.value < from.value;
    error.hidden = !wrong;
    if (wrong) { to.setAttribute('aria-invalid', 'true'); to.setAttribute('aria-describedby', `${id}-error`); }
    else { to.removeAttribute('aria-invalid'); to.removeAttribute('aria-describedby'); }
    from.max = to.value;
    to.min = from.value;
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(from.value === daysAgo(quick[i][1]) && to.value === daysAgo(0))));
  }
  from.addEventListener('change', check);
  to.addEventListener('change', check);
  check();
  return h(
    'fieldset',
    { class: 'ui-daterange' },
    h('legend', {}, label),
    presets === 'yes' ? h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Quick ranges' }, buttons) : null,
    h('div', { class: 'ui-daterange-fields' }, h('div', { class: 'ui-field' }, h('label', { for: `${id}-from` }, 'From'), from), h('div', { class: 'ui-field' }, h('label', { for: `${id}-to` }, 'To'), to)),
    error,
  );
}
