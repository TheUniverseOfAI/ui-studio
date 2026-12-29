import { useId, useState } from 'react';

type CsvImportProps = { heading?: string; fields?: string };

/** Reads simple CSV: commas, quoted values with commas inside, and "" for a quote. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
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
export function CsvImport({ heading = 'Import customers', fields = 'Name, Email, Plan' }: CsvImportProps) {
  const id = useId();
  const want = fields.split(',').map((f) => f.trim()).filter(Boolean);
  const [rows, setRows] = useState<string[][]>([]);
  const [map, setMap] = useState<number[]>([]);
  const [done, setDone] = useState('');
  const load = (text: string) => {
    const parsed = parseCsv(text);
    setRows(parsed);
    setDone('');
    const head = (parsed[0] ?? []).map((h) => h.toLowerCase());
    setMap(want.map((f) => head.indexOf(f.toLowerCase())));
  };
  const body = rows.slice(1);
  const problem = (r: string[]) => {
    for (let i = 0; i < want.length; i++) {
      const v = map[i] >= 0 ? r[map[i]] ?? '' : '';
      if (!v) return `${want[i]} is empty`;
      if (/email/i.test(want[i]) && !/^\S+@\S+\.\S+$/.test(v)) return `${want[i]} is not an email address`;
    }
    return '';
  };
  const good = body.filter((r) => !problem(r));
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <div className="ui-toolbar">
          <label className="ui-btn ui-btn-outline">
            Choose a CSV file
            <input className="ui-sr-only" type="file" accept=".csv,text/csv" onChange={async (e) => e.target.files?.[0] && load(await e.target.files[0].text())} />
          </label>
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => load(SAMPLE)}>
            Try a sample
          </button>
        </div>
        {rows.length ? (
          <>
            <fieldset className="ui-map">
              <legend>Match the columns</legend>
              {want.map((f, i) => (
                <div key={f} className="ui-field">
                  <label htmlFor={`${id}-${i}`}>{f}</label>
                  <select id={`${id}-${i}`} className="ui-input" value={map[i] ?? -1} onChange={(e) => setMap(map.map((m, k) => (k === i ? Number(e.target.value) : m)))}>
                    <option value={-1}>Not in the file</option>
                    {rows[0].map((h, k) => (
                      <option key={k} value={k}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </fieldset>
            <p role="status">
              {body.length} rows: {good.length} ready, {body.length - good.length} with problems.
            </p>
            <div className="ui-scroll">
              <table className="ui-table">
                <thead>
                  <tr>
                    {want.map((f) => (
                      <th key={f} scope="col">
                        {f}
                      </th>
                    ))}
                    <th scope="col">Check</th>
                  </tr>
                </thead>
                <tbody>
                  {body.slice(0, 10).map((r, ri) => (
                    <tr key={ri}>
                      {want.map((f, i) => (
                        <td key={f}>{map[i] >= 0 ? r[map[i]] : ''}</td>
                      ))}
                      <td>{problem(r) ? <span className="ui-field-error">{problem(r)}</span> : <span className="ui-success">Ready</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="ui-btn ui-btn-primary" disabled={!good.length} onClick={() => setDone(`Imported ${good.length} ${good.length === 1 ? 'row' : 'rows'}. Rows with problems were left out.`)}>
              Import {good.length} {good.length === 1 ? 'row' : 'rows'}
            </button>
            <p className="ui-success" role="status">
              {done}
            </p>
          </>
        ) : (
          <p className="ui-muted">The first row should name the columns, like {want.join(', ')}.</p>
        )}
      </div>
    </section>
  );
}
