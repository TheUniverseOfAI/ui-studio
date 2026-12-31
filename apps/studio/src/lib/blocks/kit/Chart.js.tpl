import { uid } from '../lib/dom.js';

/** "Mon:12, Tue:18" into labels and numbers. */
const parse = (data) =>
  data
    .split(',')
    .map((p) => p.split(':').map((s) => s.trim()))
    .filter(([l, v]) => l && v !== undefined && !Number.isNaN(Number(v)))
    .map(([label, v]) => ({ label, value: Number(v) }));

const COLORS = ['var(--gc-primary)', 'var(--gc-accent)', 'var(--gc-ok)', 'var(--gc-warn)', 'var(--gc-fn)', 'var(--gc-sub)'];
const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...children) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...children);
  return el;
};
const el = (tag, attrs = {}, ...children) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : String(v));
  e.append(...children.flat().filter((c) => c != null));
  return e;
};

/** A bar, line or donut chart drawn as SVG, with the numbers in a table for screen readers and anyone who wants them. Data is "label:number" pairs, comma separated. */
export function Chart({ title = 'Orders this week', kind = 'bar', data = 'Mon:12, Tue:18, Wed:9, Thu:22, Fri:27, Sat:15, Sun:8', unit = '' } = {}) {
  const id = uid('chart');
  const points = parse(data);
  const max = Math.max(1, ...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);
  const fmt = (v) => `${unit === '$' ? '$' : ''}${v.toLocaleString()}${unit && unit !== '$' ? ` ${unit}` : ''}`;
  const W = 480;
  const H = 200;
  const pad = 28;
  const step = (W - pad * 2) / Math.max(1, points.length);
  const y = (v) => H - pad - (v / max) * (H - pad * 2);
  const summary = points.length ? `${title}: ${points.map((p) => `${p.label} ${fmt(p.value)}`).join(', ')}.` : `${title}: no data.`;
  const chart = svg('svg', { viewBox: `0 0 ${W} ${kind === 'donut' ? H : H - pad + 4}`, role: 'img', 'aria-label': summary, class: 'ui-chart-svg' });
  if (kind === 'donut') {
    let at = 0;
    const r = 70;
    const c = 2 * Math.PI * r;
    const g = svg('g', { transform: `translate(${W / 2} ${H / 2}) rotate(-90)` });
    points.forEach((p, i) => {
      const len = total ? (p.value / total) * c : 0;
      g.append(svg('circle', { r, fill: 'none', stroke: COLORS[i % COLORS.length], 'stroke-width': 28, 'stroke-dasharray': `${len} ${c - len}`, 'stroke-dashoffset': -at }));
      at += len;
    });
    chart.append(g);
  } else {
    chart.append(svg('line', { x1: pad, x2: W - pad, y1: H - pad, y2: H - pad, stroke: 'var(--gc-border-strong)' }));
    if (kind === 'line') {
      chart.append(svg('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${pad + step * i + step / 2},${y(p.value)}`).join(' '), fill: 'none', stroke: 'var(--gc-primary)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
      points.forEach((p, i) => chart.append(svg('circle', { cx: pad + step * i + step / 2, cy: y(p.value), r: 3.5, fill: 'var(--gc-primary)' })));
    } else points.forEach((p, i) => chart.append(svg('rect', { x: pad + step * i + step * 0.2, y: y(p.value), width: step * 0.6, height: H - pad - y(p.value), rx: 3, fill: 'var(--gc-primary)' })));
  }
  const table = el('table', { id: `${id}-table`, class: 'ui-table', hidden: true }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Label'), el('th', { scope: 'col' }, 'Value'))), el('tbody', {}, points.map((p) => el('tr', {}, el('td', {}, p.label), el('td', {}, fmt(p.value))))));
  const toggle = el('button', { type: 'button', class: 'ui-link-btn', 'aria-expanded': 'false', 'aria-controls': `${id}-table` }, 'Show the numbers');
  toggle.addEventListener('click', () => {
    table.hidden = !table.hidden;
    toggle.setAttribute('aria-expanded', String(!table.hidden));
    toggle.textContent = table.hidden ? 'Show the numbers' : 'Hide the numbers';
  });
  const legend =
    kind === 'donut'
      ? el('ul', { class: 'ui-chart-legend' }, points.map((p, i) => {
          const key = el('span', { class: 'ui-chart-key', 'aria-hidden': 'true' });
          key.style.background = COLORS[i % COLORS.length];
          return el('li', {}, key, `${p.label} ${total ? Math.round((p.value / total) * 100) : 0}%`);
        }))
      : null;
  const axis = kind === 'donut' ? null : el('ol', { class: 'ui-chart-axis', 'aria-hidden': 'true' }, points.map((p) => el('li', {}, p.label)));
  if (axis) {
    axis.style.gridTemplateColumns = `repeat(${Math.max(1, points.length)}, 1fr)`;
    axis.style.padding = `0 ${(pad / W) * 100}%`;
  }
  return el('figure', { class: 'ui-chart', 'aria-labelledby': `${id}-title` }, el('figcaption', { id: `${id}-title`, class: 'ui-chart-title' }, title), el('div', { class: 'ui-chart-plot' }, chart, axis), legend, toggle, table);
}
