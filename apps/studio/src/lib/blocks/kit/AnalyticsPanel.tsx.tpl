import { useState } from 'react';

type AnalyticsPanelProps = { heading?: string };

/** Stand-in visits per day; your analytics service supplies the real ones. */
const series = (days: number) => Array.from({ length: days }, (_, i) => Math.round(420 + 160 * Math.sin(i / 3) + i * 4));
const RANGES: [number, string][] = [[7, '7 days'], [30, '30 days'], [90, '90 days']];
const PAGES: [string, number][] = [['/', 4210], ['/pricing', 1830], ['/shop', 1544], ['/blog/how-we-cut-loads', 902], ['/about', 611]];

/** Traffic at a glance: pick a range, see visits, sign-ups and conversion with the change on the period before, a trend line, and the top pages. */
export function AnalyticsPanel({ heading = 'Analytics' }: AnalyticsPanelProps) {
  const [days, setDays] = useState(30);
  const now = series(days);
  const before = series(days * 2).slice(0, days);
  const visits = now.reduce((a, b) => a + b, 0);
  const prev = before.reduce((a, b) => a + b, 0);
  const signups = Math.round(visits * 0.031);
  const change = prev ? Math.round(((visits - prev) / prev) * 100) : 0;
  const max = Math.max(...now);
  const min = Math.min(...now);
  const path = now.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, days - 1)) * 600},${150 - ((v - min) / Math.max(1, max - min)) * 130}`).join(' ');
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <div className="ui-seg" role="group" aria-label="Range">
            {RANGES.map(([d, l]) => (
              <button key={d} type="button" className="ui-seg-btn" aria-pressed={days === d} onClick={() => setDays(d)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <dl className="ui-kpis">
          <div className="ui-card ui-kpi">
            <dt>Visits</dt>
            <dd>{visits.toLocaleString()}</dd>
            <dd className="ui-muted">
              {change >= 0 ? '+' : ''}
              {change}% on the {days} days before
            </dd>
          </div>
          <div className="ui-card ui-kpi">
            <dt>Sign-ups</dt>
            <dd>{signups.toLocaleString()}</dd>
          </div>
          <div className="ui-card ui-kpi">
            <dt>Conversion</dt>
            <dd>3.1%</dd>
          </div>
        </dl>
        <figure className="ui-chart">
          <figcaption className="ui-chart-title">Visits per day</figcaption>
          <svg viewBox="0 0 600 160" className="ui-chart-svg" role="img" aria-label={`Visits per day over ${days} days, from ${min} to ${max}.`}>
            <path d={path} fill="none" stroke="var(--gc-primary)" strokeWidth="2.5" />
          </svg>
        </figure>
        <h3 className="ui-detail-sub">Top pages</h3>
        <table className="ui-table">
          <thead>
            <tr>
              <th scope="col">Page</th>
              <th scope="col">Visits</th>
            </tr>
          </thead>
          <tbody>
            {PAGES.map(([p, v]) => (
              <tr key={p}>
                <td>
                  <code>{p}</code>
                </td>
                <td>{Math.round((v * days) / 30).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
