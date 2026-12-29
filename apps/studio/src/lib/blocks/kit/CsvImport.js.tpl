import { h, uid } from '../lib/dom.js';

/** Reads simple CSV: commas, quoted values with commas inside, and "" for a quote. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

const SAMPLE = 'Name,Email,Plan\nMaya Chen,maya@fernway.com,Pro\nOmar Haddad,omar@,Starter\nAna Lopez,ana@fernway.com,Team';

/** Bring in a CSV file: preview the first rows, match each column to a field, see which rows have problems, then import the good ones. Fields are comma separated; "email" fields are checked. */
export function CsvImport({ heading = 'Import customers', fields = 'Name, Email, Plan' } = {}) {
  const id = uid('csv');
  const want = fields.split(',').map((f) => f.trim()).filter(Boolean);
  let rows = [];
  let map = [];
  const box = h('div', {}, h('p', { class: 'ui-muted' }, `The first row should name the columns, like ${want.join(', ')}.`));
  const problem = (r) => {
    for (let i = 0; i < want.length; i++) {
      const v = map[i] >= 0 ? r[map[i]] ?? '' : '';
      if (!v) return `${want[i]} is empty`;
      if (/email/i.test(want[i]) && !/^\S+@\S+\.\S+$/.test(v)) return `${want[i]} is not an email address`;
    }
    return '';
  };
  function render() {
    const body = rows.slice(1);
    const good = body.filter((r) => !problem(r));
    const done = h('p', { class: 'ui-success', role: 'status' });
    box.replaceChildren(
      h('fieldset', { class: 'ui-map' }, h('legend', {}, 'Match the columns'), want.map((f, i) => h('div', { class: 'ui-field' }, h('label', { for: `${id}-${i}` }, f), h('select', { id: `${id}-${i}`, class: 'ui-input', onchange: (e) => { map[i] = Number(e.target.value); render(); } }, h('option', { value: -1, selected: map[i] === -1 }, 'Not in the file'), rows[0].map((col, k) => h('option', { value: k, selected: map[i] === k }, col)))))),
      h('p', { role: 'status' }, `${body.length} rows: ${good.length} ready, ${body.length - good.length} with problems.`),
      h('div', { class: 'ui-scroll' }, h('table', { class: 'ui-table' }, h('thead', {}, h('tr', {}, want.map((f) => h('th', { scope: 'col' }, f)), h('th', { scope: 'col' }, 'Check'))), h('tbody', {}, body.slice(0, 10).map((r) => h('tr', {}, want.map((f, i) => h('td', {}, map[i] >= 0 ? r[map[i]] ?? '' : '')), h('td', {}, problem(r) ? h('span', { class: 'ui-field-error' }, problem(r)) : h('span', { class: 'ui-success' }, 'Ready'))))))),
      h('button', { type: 'button', class: 'ui-btn ui-btn-primary', disabled: !good.length, onclick: () => (done.textContent = `Imported ${good.length} ${good.length === 1 ? 'row' : 'rows'}. Rows with problems were left out.`) }, `Import ${good.length} ${good.length === 1 ? 'row' : 'rows'}`),
      done,
    );
  }
  const load = (text) => {
    rows = parseCsv(text);
    const head = (rows[0] ?? []).map((c) => c.toLowerCase());
    map = want.map((f) => head.indexOf(f.toLowerCase()));
    if (rows.length) render();
  };
  const file = h('input', { class: 'ui-sr-only', type: 'file', accept: '.csv,text/csv', onchange: async (e) => e.target.files?.[0] && load(await e.target.files[0].text()) });
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('h2', { class: 'ui-section-title' }, heading), h('div', { class: 'ui-toolbar' }, h('label', { class: 'ui-btn ui-btn-outline' }, 'Choose a CSV file', file), h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => load(SAMPLE) }, 'Try a sample')), box));
}
