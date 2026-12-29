import { h } from '../lib/dom.js';

/** Stand-in visits per day; your analytics service supplies the real ones. */
const series = (days) => Array.from({ length: days }, (_, i) => Math.round(420 + 160 * Math.sin(i / 3) + i * 4));
const RANGES = [[7, '7 days'], [30, '30 days'], [90, '90 days']];
const PAGES = [['/', 4210], ['/pricing', 1830], ['/shop', 1544], ['/blog/how-we-cut-loads', 902], ['/about', 611]];
const NS = 'http://www.w3.org/2000/svg';

/** Traffic at a glance: pick a range, see visits, sign-ups and conversion with the change on the period before, a trend line, and the top pages. */
export function AnalyticsPanel({ heading = 'Analytics' } = {}) {
  let days = 30;
  const buttons = RANGES.map(([d, l]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { days = d; render(); } }, l));
  const kpis = h('dl', { class: 'ui-kpis' });
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 600 160');
  svg.setAttribute('class', 'ui-chart-svg');
  svg.setAttribute('role', 'img');
  const line = document.createElementNS(NS, 'path');
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'var(--gc-primary)');
  line.setAttribute('stroke-width', '2.5');
  svg.append(line);
  const body = h('tbody');
  const kpi = (label, value, note) => h('div', { class: 'ui-card ui-kpi' }, h('dt', {}, label), h('dd', {}, value), note ? h('dd', { class: 'ui-muted' }, note) : null);
  function render() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(RANGES[i][0] === days)));
    const now = series(days);
    const before = series(days * 2).slice(0, days);
    const visits = now.reduce((a, b) => a + b, 0);
    const prev = before.reduce((a, b) => a + b, 0);
    const change = prev ? Math.round(((visits - prev) / prev) * 100) : 0;
    kpis.replaceChildren(kpi('Visits', visits.toLocaleString(), `${change >= 0 ? '+' : ''}${change}% on the ${days} days before`), kpi('Sign-ups', Math.round(visits * 0.031).toLocaleString()), kpi('Conversion', '3.1%'));
    const max = Math.max(...now);
    const min = Math.min(...now);
    line.setAttribute('d', now.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, days - 1)) * 600},${150 - ((v - min) / Math.max(1, max - min)) * 130}`).join(' '));
    svg.setAttribute('aria-label', `Visits per day over ${days} days, from ${min} to ${max}.`);
    body.replaceChildren(...PAGES.map(([p, v]) => h('tr', {}, h('td', {}, h('code', {}, p)), h('td', {}, Math.round((v * days) / 30).toLocaleString()))));
  }
  render();
  return h(
    'section',
    { class: 'ui-section' },
    h(
      'div',
      { class: 'ui-container' },
      h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Range' }, buttons)),
      kpis,
      h('figure', { class: 'ui-chart' }, h('figcaption', { class: 'ui-chart-title' }, 'Visits per day'), svg),
      h('h3', { class: 'ui-detail-sub' }, 'Top pages'),
      h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Page'), h('th', { scope: 'col' }, 'Visits'))), body),
    ),
  );
}
