import { h, uid } from '../lib/dom.js';

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T12:00:00`) : null);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

/** A date field with a month calendar. Arrow keys move by day and week, Page Up and Page Down by month, Enter picks, Escape closes. */
export function DatePicker({ label = 'Delivery date', value = '', min = '' } = {}) {
  const id = uid('date');
  let picked = parse(value);
  let focus = picked ?? new Date();
  const earliest = parse(min);
  const allowed = (d) => !earliest || iso(d) >= iso(earliest);
  const shown = h('span', { id: `${id}-value` });
  const hidden = h('input', { type: 'hidden', name: label });
  const button = h('button', { type: 'button', class: 'ui-input ui-date-button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-labelledby': `${id}-label ${id}-value` }, shown, h('span', { class: 'ui-ico ui-ico-calendar', 'aria-hidden': 'true' }));
  const title = h('span', { 'aria-live': 'polite' });
  const body = h('tbody');
  const grid = h('table', { class: 'ui-calendar-grid', role: 'grid' }, h('thead', {}, h('tr', {}, DAYS.map((d) => h('th', { scope: 'col', abbr: d }, d)))), body);
  const month = (n) => () => { focus = new Date(focus.getFullYear(), focus.getMonth() + n, 1, 12); render(true); };
  const panel = h(
    'div',
    { class: 'ui-calendar', role: 'dialog', 'aria-label': `Pick ${label.toLowerCase()}`, hidden: true },
    h('div', { class: 'ui-calendar-head' }, h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Previous month', onclick: month(-1) }, h('span', { class: 'ui-ico ui-ico-chevron-left', 'aria-hidden': 'true' })), title, h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Next month', onclick: month(1) }, h('span', { class: 'ui-ico ui-ico-chevron-right', 'aria-hidden': 'true' }))),
    grid,
  );
  const setOpen = (open) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) render(true);
    else button.focus();
  };
  function render(moveFocus = false) {
    shown.textContent = picked ? picked.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Pick a date';
    hidden.value = picked ? iso(picked) : '';
    const name = focus.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    title.textContent = name;
    grid.setAttribute('aria-label', name);
    const first = new Date(focus.getFullYear(), focus.getMonth(), 1, 12);
    const start = addDays(first, -((first.getDay() + 6) % 7));
    body.replaceChildren(
      ...Array.from({ length: 6 }, (_, w) =>
        h(
          'tr',
          {},
          Array.from({ length: 7 }, (_, k) => {
            const d = addDays(start, w * 7 + k);
            const key = iso(d);
            const cls = `ui-day${d.getMonth() !== focus.getMonth() ? ' ui-day-out' : ''}${key === iso(new Date()) ? ' ui-day-today' : ''}`;
            return h('td', {}, h('button', { type: 'button', 'data-day': key, tabindex: key === iso(focus) ? '0' : '-1', class: cls, 'aria-pressed': String(!!picked && key === iso(picked)), 'aria-label': d.toLocaleDateString(undefined, { dateStyle: 'full' }), disabled: !allowed(d), onclick: () => { picked = d; setOpen(false); render(); } }, String(d.getDate())));
          }),
        ),
      ),
    );
    if (moveFocus && !panel.hidden) body.querySelector(`[data-day="${iso(focus)}"]`)?.focus();
  }
  grid.addEventListener('keydown', (e) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (moves[e.key]) focus = addDays(focus, moves[e.key]);
    else if (e.key === 'PageUp') focus = new Date(focus.getFullYear(), focus.getMonth() - 1, focus.getDate(), 12);
    else if (e.key === 'PageDown') focus = new Date(focus.getFullYear(), focus.getMonth() + 1, focus.getDate(), 12);
    else if (e.key === 'Escape') return setOpen(false);
    else return;
    e.preventDefault();
    render(true);
  });
  button.addEventListener('click', () => setOpen(panel.hidden));
  render();
  return h('div', { class: 'ui-field ui-datepicker' }, h('span', { id: `${id}-label`, class: 'ui-label' }, label), button, panel, hidden);
}
