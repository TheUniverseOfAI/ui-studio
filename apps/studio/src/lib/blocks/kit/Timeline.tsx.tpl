type TimelineProps = { heading?: string; events?: string };

/** "2026-12-20|Order placed|Maya paid by card" into events, newest first. */
const parse = (events: string) =>
  events
    .split(';')
    .map((e) => e.split('|').map((s) => s.trim()))
    .filter(([date, title]) => date && title)
    .map(([date, title, text]) => ({ date, title, text: text ?? '' }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

/** What happened and when, newest first, grouped by day. Each event is "date|title|detail", separated by semicolons. */
export function Timeline({ heading = 'Activity', events = '2026-12-20|Order placed|Maya Chen paid $74 by card; 2026-12-20|Payment confirmed|Stripe confirmed the charge; 2026-12-21|Packed|Two items packed in Austin; 2026-12-22|Shipped|Tracking number sent by email' }: TimelineProps) {
  const items = parse(events);
  const days = [...new Set(items.map((i) => i.date))];
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        {days.map((day) => (
          <div key={day} className="ui-events-day">
            <h3 className="ui-events-date">
              <time dateTime={day}>{new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time>
            </h3>
            <ol className="ui-events">
              {items
                .filter((i) => i.date === day)
                .map((i) => (
                  <li key={`${i.date}-${i.title}`} className="ui-events-item">
                    <span className="ui-events-dot" aria-hidden="true" />
                    <strong>{i.title}</strong>
                    {i.text ? <p className="ui-muted">{i.text}</p> : null}
                  </li>
                ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
