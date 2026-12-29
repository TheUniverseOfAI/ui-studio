import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

type DataGridProps = { heading?: string };
type Row = { sku: string; name: string; stock: string; price: string; supplier: string };
type Col = keyof Row;

const COLS: [Col, string][] = [['sku', 'SKU'], ['name', 'Product'], ['stock', 'In stock'], ['price', 'Price'], ['supplier', 'Supplier']];
const START: Row[] = [
  { sku: 'MUG-01', name: 'Stoneware mug', stock: '42', price: '28', supplier: 'Terra Studio' },
  { sku: 'NAP-04', name: 'Linen napkins', stock: '120', price: '18', supplier: 'Flax & Co' },
  { sku: 'BRD-02', name: 'Oak serving board', stock: '9', price: '64', supplier: 'Woodline' },
  { sku: 'CRF-01', name: 'Glass carafe', stock: '31', price: '36', supplier: 'Clearworks' },
  { sku: 'THR-07', name: 'Wool throw', stock: '5', price: '120', supplier: 'Highland Mills' },
];

/** A spreadsheet-like grid: arrow keys move between cells, Enter or a double-click edits one, Escape cancels, columns can be hidden and sorted, and the first column stays put when you scroll. */
export function DataGrid({ heading = 'Inventory' }: DataGridProps) {
  const [rows, setRows] = useState(START);
  const [hidden, setHidden] = useState<Set<Col>>(new Set());
  const [sort, setSort] = useState<{ col: Col; asc: boolean } | null>(null);
  const [at, setAt] = useState<[number, number]>([0, 0]);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const table = useRef<HTMLTableElement>(null);
  const cancelled = useRef(false);
  // Focus follows the current cell only once you are using the grid, never on page load.
  const [engaged, setEngaged] = useState(false);
  const cols = COLS.filter(([c]) => !hidden.has(c));
  const view = sort ? [...rows].sort((a, b) => a[sort.col].localeCompare(b[sort.col], undefined, { numeric: true }) * (sort.asc ? 1 : -1)) : rows;

  useEffect(() => {
    if (engaged && editing === null) table.current?.querySelector<HTMLElement>(`[data-cell="${at[0]}-${at[1]}"]`)?.focus();
  }, [at, editing, engaged]);

  const commit = (row: Row, col: Col, value: string) => {
    setRows(rows.map((r) => (r === row ? { ...r, [col]: value } : r)));
    setEditing(null);
    setMsg(`${COLS.find(([c]) => c === col)![1]} for ${row.name} set to ${value}.`);
  };
  const onKey = (e: KeyboardEvent) => {
    if (editing !== null) return;
    setEngaged(true);
    const [r, c] = at;
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[e.key]) setAt([Math.min(view.length - 1, Math.max(0, r + moves[e.key][0])), Math.min(cols.length - 1, Math.max(0, c + moves[e.key][1]))]);
    else if (e.key === 'Home') setAt([r, 0]);
    else if (e.key === 'End') setAt([r, cols.length - 1]);
    else if (e.key === 'Enter' || e.key === 'F2') setEditing(`${r}-${c}`);
    else return;
    e.preventDefault();
  };

  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <details className="ui-columns-menu">
            <summary className="ui-btn ui-btn-outline ui-btn-sm">Columns</summary>
            <div className="ui-popover">
              {COLS.slice(1).map(([c, label]) => (
                <label key={c} className="ui-check">
                  <input
                    type="checkbox"
                    checked={!hidden.has(c)}
                    onChange={() => {
                      const next = new Set(hidden);
                      if (next.has(c)) next.delete(c);
                      else next.add(c);
                      setHidden(next);
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </details>
        </div>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <div className="ui-scroll ui-grid-wrap">
          <table ref={table} className="ui-table ui-grid" role="grid" aria-label={heading} onKeyDown={onKey}>
            <thead>
              <tr>
                {cols.map(([c, label]) => (
                  <th key={c} scope="col" aria-sort={sort?.col === c ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
                    <button type="button" className="ui-sort" onClick={() => setSort({ col: c, asc: sort?.col === c ? !sort.asc : true })}>
                      {label}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {view.map((row, r) => (
                <tr key={row.sku}>
                  {cols.map(([c, label], ci) => {
                    const key = `${r}-${ci}`;
                    return (
                      <td
                        key={c}
                        role="gridcell"
                        data-cell={key}
                        tabIndex={at[0] === r && at[1] === ci ? 0 : -1}
                        onClick={() => {
                          setEngaged(true);
                          setAt([r, ci]);
                        }}
                        onDoubleClick={() => {
                          setEngaged(true);
                          setAt([r, ci]);
                          setEditing(key);
                        }}
                      >
                        {editing === key ? (
                          <input
                            className="ui-input ui-grid-input"
                            aria-label={`${label} for ${row.name}`}
                            defaultValue={row[c]}
                            autoFocus
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commit(row, c, e.currentTarget.value);
                              else if (e.key === 'Escape') {
                                cancelled.current = true;
                                setEditing(null);
                              }
                              e.stopPropagation();
                            }}
                            onBlur={(e) => {
                              if (cancelled.current) cancelled.current = false;
                              else commit(row, c, e.currentTarget.value);
                            }}
                          />
                        ) : c === 'price' ? (
                          `$${row[c]}`
                        ) : (
                          row[c]
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="ui-hint">Arrow keys move, Enter edits, Escape cancels.</p>
      </div>
    </section>
  );
}
