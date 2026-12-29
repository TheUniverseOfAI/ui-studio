import { useEffect, useState } from 'react';
import { getOrders, type Order } from '../api/orders';

type DetailViewProps = { heading?: string };

/** The id in the address, like #/orders/detail?id=1041, or the newest order. */
const idFromAddress = () => new URLSearchParams(location.hash.split('?')[1] ?? '').get('id');

/** One record in full: its fields, its status, what happened to it, and actions to edit or remove it. Loads orders from src/api/orders. */
export function DetailView({ heading = 'Order' }: DetailViewProps) {
  const [order, setOrder] = useState<Order | null | undefined>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const load = () =>
      getOrders().then(
        (list) => {
          const id = idFromAddress();
          setOrder(list.find((o) => o.id === id) ?? list[0] ?? null);
        },
        () => setError(true),
      );
    load();
    window.addEventListener('hashchange', load);
    return () => window.removeEventListener('hashchange', load);
  }, []);

  if (error)
    return (
      <p className="ui-alert" role="alert">
        Could not load this {heading.toLowerCase()}.
      </p>
    );
  if (order === undefined) return <p role="status">Loading {heading.toLowerCase()}…</p>;
  if (order === null)
    return (
      <div className="ui-empty">
        <p>This {heading.toLowerCase()} was not found. It may have been removed.</p>
        <a className="ui-btn ui-btn-outline" href="__HREF:orders__">
          Back to the list
        </a>
      </div>
    );
  return (
    <section className="ui-section">
      <div className="ui-container ui-detail">
        <div className="ui-detail-head">
          <div>
            <p className="ui-eyebrow">{heading}</p>
            <h2 className="ui-detail-title">
              #{order.id} <span className="ui-badge">{order.status}</span>
            </h2>
          </div>
          <div className="ui-detail-actions">
            <a className="ui-btn ui-btn-outline" href="__HREF:orders/edit__">
              Edit
            </a>
            <a className="ui-btn ui-btn-outline ui-btn-danger" href="__HREF:orders__">
              Remove
            </a>
          </div>
        </div>
        <dl className="ui-fields-list">
          <div>
            <dt>Customer</dt>
            <dd>{order.customer}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>${order.total}</dd>
          </div>
          <div>
            <dt>Placed</dt>
            <dd>
              <time dateTime={order.date}>{new Date(`${order.date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })}</time>
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{order.status}</dd>
          </div>
        </dl>
        <h3 className="ui-detail-sub">History</h3>
        <ol className="ui-history">
          <li>
            <strong>{order.status}</strong> <span className="ui-muted">latest</span>
          </li>
          <li>
            <strong>Placed</strong> <span className="ui-muted">{order.date}</span>
          </li>
        </ol>
      </div>
    </section>
  );
}
