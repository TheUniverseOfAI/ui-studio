import { h } from '../lib/dom.js';

const DATA = {
  Revenue: { Week: [1200, 1480, 990, 1720, 2100, 1640, 880], Month: [9800, 11200, 10400, 12480] },
  Orders: { Week: [12, 18, 9, 22, 27, 15, 8], Month: [96, 120, 104, 214] },
  Refunds: { Week: [1, 0, 2, 0, 1, 0, 0], Month: [4, 3, 6, 4] },
};
const LABELS = { Week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], Month: ['Week 1', 'Week 2', 'Week 3', 'Week 4'] };

/** Build a report: pick a measure and a period, see it as bars and a table with a total, and download it as CSV. The numbers come from your API; these are stand-ins. */
export function ReportBuilder({ heading = 'Reports' } = {}) {
  const metric = h('select', { class: 'ui-input', 'aria-label': 'Measure', onchange: () => render() }, Object.keys(DATA).map((m) => h('option', {}, m)));
  const period = h('select', { class: 'ui-input', 'aria-label': 'Period', onchange: () => render() }, h('option', { value: 'Week' }, 'This week'), h('option', { value: 'Month' }, 'This month'));
  const total = h('p', { class: 'ui-report-total', role: 'status' });
  const bars = h('ul', { class: 'ui-hbars', 'aria-hidden': 'true' });
  const table = h('table', { class: 'ui-table' });
  let csv = '';
  function render() {
    const m = metric.value;
    const p = period.value;
    const values = DATA[m][p];
    const labels = LABELS[p];
    const sum = values.reduce((a, b) => a + b, 0);
    const max = Math.max(1, ...values);
    const fmt = (v) => (m === 'Revenue' ? `$${v.toLocaleString()}` : v.toLocaleString());
    total.replaceChildren(`${m}, ${p === 'Week' ? 'this week' : 'this month'}: `, h('strong', {}, fmt(sum)));
    bars.replaceChildren(...labels.map((l, i) => {
      const bar = h('span', { class: 'ui-hbar' });
      bar.style.width = `${(values[i] / max) * 100}%`;
      return h('li', {}, h('span', {}, l), bar, h('span', {}, fmt(values[i])));
    }));
    table.replaceChildren(h('caption', { class: 'ui-sr-only' }, `${m} by ${p === 'Week' ? 'day' : 'week'}`), h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, p === 'Week' ? 'Day' : 'Week'), h('th', { scope: 'col' }, m))), h('tbody', {}, labels.map((l, i) => h('tr', {}, h('td', {}, l), h('td', {}, fmt(values[i]))))), h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, 'Total'), h('td', {}, fmt(sum)))));
    csv = ['Label,Value', ...labels.map((l, i) => `${l},${values[i]}`), `Total,${sum}`].join('\n');
  }
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${metric.value.toLowerCase()}-${period.value.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: download }, 'Download CSV')), h('div', { class: 'ui-toolbar' }, metric, period), total, bars, table));
}
