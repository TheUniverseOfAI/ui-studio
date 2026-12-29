import { useState } from 'react';

type PaginationProps = { total?: string; perPage?: string; label?: string };

/** Page numbers with the first and last always shown, gaps as …, and how many rows per page. */
export function Pagination({ total = '240', perPage = '20', label = 'Results pages' }: PaginationProps) {
  const [size, setSize] = useState(Number(perPage) || 20);
  const [page, setPage] = useState(1);
  const count = Math.max(1, Math.ceil((Number(total) || 0) / size));
  const current = Math.min(page, count);
  const shown = [...new Set([1, current - 1, current, current + 1, count])].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
  const from = (current - 1) * size + 1;
  const to = Math.min(Number(total) || 0, current * size);
  return (
    <nav className="ui-pagination" aria-label={label}>
      <p className="ui-muted" role="status">
        {from} to {to} of {total}
      </p>
      <ul>
        <li>
          <button type="button" className="ui-page-btn" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </button>
        </li>
        {shown.map((n, i) => (
          <li key={n}>
            {i > 0 && n - shown[i - 1] > 1 ? (
              <span className="ui-page-gap" aria-hidden="true">
                …
              </span>
            ) : null}
            <button type="button" className="ui-page-btn" aria-current={n === current ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => setPage(n)}>
              {n}
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="ui-page-btn" disabled={current === count} onClick={() => setPage(current + 1)}>
            Next
          </button>
        </li>
      </ul>
      <label className="ui-page-size">
        Rows per page
        <select
          className="ui-input"
          value={size}
          onChange={(e) => {
            setSize(Number(e.target.value));
            setPage(1);
          }}
        >
          {[10, 20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
