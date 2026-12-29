import { useMemo, useState } from 'react';

type ReportBuilderProps = { heading?: string };

const DATA: Record<string, Record<string, number[]>> = {
  Revenue: { Week: [1200, 1480, 990, 1720, 2100, 1640, 880], Month: [9800, 11200, 10400, 12480] },
  Orders: { Week: [12, 18, 9, 22, 27, 15, 8], Month: [96, 120, 104, 214] },
  Refunds: { Week: [1, 0, 2, 0, 1, 0, 0], Month: [4, 3, 6, 4] },
};
const LABELS: Record<string, string[]> = { Week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], Month: ['Week 1', 'Week 2', 'Week 3', 'Week 4'] };

/** Build a report: pick a measure and a period, see it as bars and a table with a total, and download it as CSV. The numbers come from your API; these are stand-ins. */
export function ReportBuilder({ heading = 'Reports' }: ReportBuilderProps) {
  const [metric, setMetric] = useState('Revenue');
  const [period, setPeriod] = useState('Week');
  const values = DATA[metric][period];
  const labels = LABELS[period];
  const total = values.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...values);
  const fmt = (v: number) => (metric === 'Revenue' ? `$${v.toLocaleString()}` : v.toLocaleString());
  const csv = useMemo(() => ['Label,Value', ...labels.map((l, i) => `${l},${values[i]}`), `Total,${total}`].join('\n'), [labels, values, total]);
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${metric.toLowerCase()}-${period.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <button type="button" className="ui-btn ui-btn-outline" onClick={download}>
            Download CSV
          </button>
        </div>
        <div className="ui-toolbar">
          <select className="ui-input" aria-label="Measure" value={metric} onChange={(e) => setMetric(e.target.value)}>
            {Object.keys(DATA).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <select className="ui-input" aria-label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
            <option value="Week">This week</option>
            <option value="Month">This month</option>
          </select>
        </div>
        <p className="ui-report-total" role="status">
          {metric}, {period === 'Week' ? 'this week' : 'this month'}: <strong>{fmt(total)}</strong>
        </p>
        <ul className="ui-hbars" aria-hidden="true">
          {labels.map((l, i) => (
            <li key={l}>
              <span>{l}</span>
              <span className="ui-hbar" style={{ width: `${(values[i] / max) * 100}%` }} />
              <span>{fmt(values[i])}</span>
            </li>
          ))}
        </ul>
        <table className="ui-table">
          <caption className="ui-sr-only">
            {metric} by {period === 'Week' ? 'day' : 'week'}
          </caption>
          <thead>
            <tr>
              <th scope="col">{period === 'Week' ? 'Day' : 'Week'}</th>
              <th scope="col">{metric}</th>
            </tr>
          </thead>
          <tbody>
            {labels.map((l, i) => (
              <tr key={l}>
                <td>{l}</td>
                <td>{fmt(values[i])}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>{fmt(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
