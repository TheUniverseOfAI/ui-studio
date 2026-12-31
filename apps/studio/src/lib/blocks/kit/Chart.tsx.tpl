import { type ReactElement, useId, useState } from 'react';

type ChartProps = { title?: string; kind?: string; data?: string; unit?: string };

/** "Mon:12, Tue:18" into labels and numbers. */
const parse = (data: string) =>
  data
    .split(',')
    .map((p) => p.split(':').map((s) => s.trim()))
    .filter(([l, v]) => l && v !== undefined && !Number.isNaN(Number(v)))
    .map(([label, v]) => ({ label, value: Number(v) }));

const COLORS = ['var(--gc-primary)', 'var(--gc-accent)', 'var(--gc-ok)', 'var(--gc-warn)', 'var(--gc-fn)', 'var(--gc-sub)'];

/** A bar, line or donut chart drawn as SVG, with the numbers in a table for screen readers and anyone who wants them. Data is "label:number" pairs, comma separated. */
export function Chart({ title = 'Orders this week', kind = 'bar', data = 'Mon:12, Tue:18, Wed:9, Thu:22, Fri:27, Sat:15, Sun:8', unit = '' }: ChartProps) {
  const id = useId();
  const points = parse(data);
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  const fmt = (v: number) => `${unit === '$' ? '$' : ''}${v.toLocaleString()}${unit && unit !== '$' ? ` ${unit}` : ''}`;
  const W = 480;
  const H = 200;
  const pad = 28;
  const step = (W - pad * 2) / Math.max(1, points.length);
  const y = (v: number) => H - pad - (v / max) * (H - pad * 2);
  const summary = points.length ? `${title}: ${points.map((p) => `${p.label} ${fmt(p.value)}`).join(', ')}.` : `${title}: no data.`;

  let shape: ReactElement;
  if (kind === 'donut') {
    let at = 0;
    const r = 70;
    const c = 2 * Math.PI * r;
    shape = (
      <g transform={`translate(${W / 2} ${H / 2}) rotate(-90)`}>
        {points.map((p, i) => {
          const len = total ? (p.value / total) * c : 0;
          const seg = <circle key={p.label} r={r} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth="28" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-at} />;
          at += len;
          return seg;
        })}
      </g>
    );
  } else if (kind === 'line') {
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${pad + step * i + step / 2},${y(p.value)}`).join(' ');
    shape = (
      <g>
        <path d={path} fill="none" stroke="var(--gc-primary)" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={p.label} cx={pad + step * i + step / 2} cy={y(p.value)} r="3.5" fill="var(--gc-primary)" />
        ))}
      </g>
    );
  } else {
    shape = (
      <g>
        {points.map((p, i) => (
          <rect key={p.label} x={pad + step * i + step * 0.2} y={y(p.value)} width={step * 0.6} height={H - pad - y(p.value)} rx="3" fill="var(--gc-primary)" />
        ))}
      </g>
    );
  }

  return (
    <figure className="ui-chart" aria-labelledby={`${id}-title`}>
      <figcaption id={`${id}-title`} className="ui-chart-title">
        {title}
      </figcaption>
      <div className="ui-chart-plot">
        <svg viewBox={`0 0 ${W} ${kind === 'donut' ? H : H - pad + 4}`} role="img" aria-label={summary} className="ui-chart-svg">
          {kind !== 'donut' ? <line x1={pad} x2={W - pad} y1={H - pad} y2={H - pad} stroke="var(--gc-border-strong)" /> : null}
          {shape}
        </svg>
        {kind !== 'donut' ? (
          <ol className="ui-chart-axis" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${Math.max(1, points.length)}, 1fr)`, padding: `0 ${(pad / W) * 100}%` }}>
            {points.map((p) => (
              <li key={p.label}>{p.label}</li>
            ))}
          </ol>
        ) : null}
      </div>
      {kind === 'donut' ? (
        <ul className="ui-chart-legend">
          {points.map((p, i) => (
            <li key={p.label}>
              <span className="ui-chart-key" style={{ background: COLORS[i % COLORS.length] }} aria-hidden="true" />
              {p.label} {total ? Math.round((p.value / total) * 100) : 0}%
            </li>
          ))}
        </ul>
      ) : null}
      <button type="button" className="ui-link-btn" aria-expanded={showTable} aria-controls={`${id}-table`} onClick={() => setShowTable(!showTable)}>
        {showTable ? 'Hide the numbers' : 'Show the numbers'}
      </button>
      <table id={`${id}-table`} className="ui-table" hidden={!showTable}>
        <thead>
          <tr>
            <th scope="col">Label</th>
            <th scope="col">Value</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.label}>
              <td>{p.label}</td>
              <td>{fmt(p.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
