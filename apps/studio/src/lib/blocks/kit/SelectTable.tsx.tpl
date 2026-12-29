import { useEffect, useMemo, useRef, useState } from 'react';
import { getOrders, type Order } from '../api/orders';

type SelectTableProps = { heading?: string; action?: string };

const PAGE = 5;

/** A table where you tick rows, a whole page or every row across pages, then act on them together. Loads orders from src/api/orders. */
export function SelectTable({ heading = 'Orders', action = 'Mark as shipped' }: SelectTableProps) {
  const [rows, setRows] = useState<Order[] | undefined>();
  const [error, setError] = useState(false);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [done, setDone] = useState('');
  const all = useRef<HTMLInputElement>(null);
  useEffect(() => {
    getOrders().then(setRows, () => setError(true));
  }, []);
  const list = rows ?? [];
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const visible = useMemo(() => list.slice(page * PAGE, page * PAGE + PAGE), [list, page]);
  const pageAll = visible.length > 0 && visible.every((r) => picked.has(r.id));
  const pageSome = visible.some((r) => picked.has(r.id));
  useEffect(() => {
    if (all.current) all.current.indeterminate = pageSome && !pageAll;
  }, [pageSome, pageAll]);

  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const togglePage = () =>
    setPicked((p) => {
      const next = new Set(p);
      visible.forEach((r) => (pageAll ? next.delete(r.id) : next.add(r.id)));
      return next;
    });
  const apply = () => {
    setDone(`${action}: ${picked.size} ${picked.size === 1 ? 'order' : 'orders'}.`);
    setPicked(new Set());
  };

  if (error)
    return (
      <p className="ui-alert" role="alert">
        Could not load {heading.toLowerCase()}.
      </p>
    );
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        {!rows ? <p role="status">Loading {heading.toLowerCase()}…</p> : null}
        {picked.size > 0 ? (
          <div className="ui-bulkbar" role="region" aria-label="Selected rows">
            <span>{picked.size} selected</span>
            {pageAll && picked.size < list.length ? (
              <button type="button" className="ui-link-btn" onClick={() => setPicked(new Set(list.map((r) => r.id)))}>
                Select all {list.length}
              </button>
            ) : null}
            <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={apply}>
              {action}
            </button>
            <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setPicked(new Set())}>
              Clear
            </button>
          </div>
        ) : null}
        <p className="ui-sr-only" role="status">
          {done}
        </p>
        {done ? <p className="ui-success">{done}</p> : null}
        <div className="ui-scroll">
          <table className="ui-table">
            <thead>
              <tr>
                <th scope="col" className="ui-cell-check">
                  <input ref={all} type="checkbox" aria-label="Select this page" checked={pageAll} onChange={togglePage} />
                </th>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Status</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id} className={picked.has(r.id) ? 'ui-row-picked' : undefined}>
                  <td className="ui-cell-check">
                    <input type="checkbox" aria-label={`Select order ${r.id}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} />
                  </td>
                  <td>#{r.id}</td>
                  <td>{r.customer}</td>
                  <td>
                    <span className="ui-badge">{r.status}</span>
                  </td>
                  <td>${r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="ui-pager">
          <button type="button" className="ui-btn ui-btn-outline" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span>
            Page {page + 1} of {pages}
          </span>
          <button type="button" className="ui-btn ui-btn-outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      </div>
    </section>
  );
}
