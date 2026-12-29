import { h } from '../lib/dom.js';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** "2026-12-22|Team call" into dated events. */
const parse = (events) =>
  events
    .split(';')
    .map((e) => e.split('|').map((s) => s.trim()))
    .filter(([d, t]) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && t)
    .map(([date, title]) => ({ date, title }));

/** A month of events: move between months, see each day's events, and the list of the month's events below for screen readers and phones. Each event is "YYYY-MM-DD|title", separated by semicolons. */
export function CalendarView({ heading = 'Calendar', events = '2026-12-02|Team call; 2026-12-09|Team call; 2026-12-16|Team call; 2026-12-18|Product launch; 2026-12-24|Office closed; 2026-12-31|Year-end review', month = '2026-12' } = {}) {
  const all = parse(events);
  const [y, m] = (/^\d{4}-\d{2}$/.test(month) ? month : iso(new Date()).slice(0, 7)).split('-').map(Number);
  let view = new Date(y, m - 1, 1, 12);
  const title = h('strong', { 'aria-live': 'polite' });
  const table = h('table', { class: 'ui-month' });
  const listHead = h('h3', { class: 'ui-detail-sub' });
  const list = h('div', {});
  const shift = (n) => () => { view = new Date(view.getFullYear(), view.getMonth() + n, 1, 12); render(); };
  function render() {
    const name = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    title.textContent = name;
    table.setAttribute('aria-label', name);
    const first = new Date(view.getFullYear(), view.getMonth(), 1, 12);
    const start = new Date(first.getFullYear(), first.getMonth(), 1 - ((first.getDay() + 6) % 7), 12);
    table.replaceChildren(
      h('thead', {}, h('tr', {}, DAYS.map((d) => h('th', { scope: 'col', abbr: d }, d.slice(0, 3))))),
      h('tbody', {}, Array.from({ length: 6 }, (_, w) => h('tr', {}, Array.from({ length: 7 }, (_, k) => {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + k, 12);
        const day = iso(d);
        return h('td', { class: `${d.getMonth() !== view.getMonth() ? 'ui-month-out' : ''}${day === iso(new Date()) ? ' ui-month-today' : ''}` }, h('span', { class: 'ui-month-day' }, String(d.getDate())), all.filter((e) => e.date === day).map((e) => h('span', { class: 'ui-month-event' }, e.title)));
      })))),
    );
    const inMonth = all.filter((e) => e.date.startsWith(iso(view).slice(0, 7)));
    listHead.textContent = `Events in ${name}`;
    list.replaceChildren(inMonth.length ? h('ul', { class: 'ui-rows' }, inMonth.map((e) => h('li', { class: 'ui-row' }, h('span', {}, e.title), h('time', { datetime: e.date, class: 'ui-muted' }, new Date(`${e.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))))) : h('p', { class: 'ui-muted' }, 'Nothing this month.'));
  }
  render();
  return h(
    'section',
    { class: 'ui-section' },
    h('div', { class: 'ui-container' }, h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), h('div', { class: 'ui-calendar-nav' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: shift(-1) }, 'Previous month'), title, h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: shift(1) }, 'Next month'))), h('div', { class: 'ui-scroll' }, table), listHead, list),
  );
}
