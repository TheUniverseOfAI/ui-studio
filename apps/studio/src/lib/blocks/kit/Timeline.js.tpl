import { h } from '../lib/dom.js';

/** "2026-12-20|Order placed|Maya paid by card" into events, newest first. */
const parse = (events) =>
  events
    .split(';')
    .map((e) => e.split('|').map((s) => s.trim()))
    .filter(([date, title]) => date && title)
    .map(([date, title, text]) => ({ date, title, text: text ?? '' }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

/** What happened and when, newest first, grouped by day. Each event is "date|title|detail", separated by semicolons. */
export function Timeline({ heading = 'Activity', events = '2026-12-20|Order placed|Maya Chen paid $74 by card; 2026-12-20|Payment confirmed|Stripe confirmed the charge; 2026-12-21|Packed|Two items packed in Austin; 2026-12-22|Shipped|Tracking number sent by email' } = {}) {
  const items = parse(events);
  const days = [...new Set(items.map((i) => i.date))];
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container ui-narrow' },
      h('h2', { class: 'ui-section-title' }, heading),
      days.map((day) =>
        h(
          'div',
          { class: 'ui-events-day' },
          h('h3', { class: 'ui-events-date' }, h('time', { datetime: day }, new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' }))),
          h('ol', { class: 'ui-events' }, items.filter((i) => i.date === day).map((i) => h('li', { class: 'ui-events-item' }, h('span', { class: 'ui-events-dot', 'aria-hidden': 'true' }), h('strong', {}, i.title), i.text ? h('p', { class: 'ui-muted' }, i.text) : null))),
        ),
      ),
    ),
  );
}
