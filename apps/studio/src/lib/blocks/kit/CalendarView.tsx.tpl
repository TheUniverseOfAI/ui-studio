import { useState } from 'react';

type CalendarViewProps = { heading?: string; events?: string; month?: string };

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** "2026-12-22|Team call" into dated events. */
const parse = (events: string) =>
  events
    .split(';')
    .map((e) => e.split('|').map((s) => s.trim()))
    .filter(([d, t]) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '') && t)
    .map(([date, title]) => ({ date, title }));

/** A month of events: move between months, see each day's events, and the list of the month's events below for screen readers and phones. Each event is "YYYY-MM-DD|title", separated by semicolons. */
export function CalendarView({ heading = 'Calendar', events = '2026-12-02|Team call; 2026-12-09|Team call; 2026-12-16|Team call; 2026-12-18|Product launch; 2026-12-24|Office closed; 2026-12-31|Year-end review', month = '2026-12' }: CalendarViewProps) {
  const all = parse(events);
  const [y, m] = (/^\d{4}-\d{2}$/.test(month) ? month : iso(new Date()).slice(0, 7)).split('-').map(Number);
  const [view, setView] = useState(new Date(y, m - 1, 1, 12));
  const first = new Date(view.getFullYear(), view.getMonth(), 1, 12);
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - ((first.getDay() + 6) % 7), 12);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d, 12)));
  const name = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const inMonth = all.filter((e) => e.date.startsWith(iso(view).slice(0, 7)));
  const shift = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1, 12));
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <div className="ui-calendar-nav">
            <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => shift(-1)}>
              Previous month
            </button>
            <strong aria-live="polite">{name}</strong>
            <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => shift(1)}>
              Next month
            </button>
          </div>
        </div>
        <div className="ui-scroll">
          <table className="ui-month" aria-label={name}>
            <thead>
              <tr>
                {DAYS.map((d) => (
                  <th key={d} scope="col" abbr={d}>
                    {d.slice(0, 3)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={iso(week[0])}>
                  {week.map((d) => {
                    const day = iso(d);
                    const todays = all.filter((e) => e.date === day);
                    return (
                      <td key={day} className={`${d.getMonth() !== view.getMonth() ? 'ui-month-out' : ''}${day === iso(new Date()) ? ' ui-month-today' : ''}`}>
                        <span className="ui-month-day">{d.getDate()}</span>
                        {todays.map((e) => (
                          <span key={e.title} className="ui-month-event">
                            {e.title}
                          </span>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="ui-detail-sub">Events in {name}</h3>
        {inMonth.length ? (
          <ul className="ui-rows">
            {inMonth.map((e) => (
              <li key={`${e.date}-${e.title}`} className="ui-row">
                <span>{e.title}</span>
                <time dateTime={e.date} className="ui-muted">
                  {new Date(`${e.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ui-muted">Nothing this month.</p>
        )}
      </div>
    </section>
  );
}
