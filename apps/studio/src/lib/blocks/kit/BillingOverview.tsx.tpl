type BillingOverviewProps = { plan?: string; price?: string; renews?: string };

const INVOICES: [string, string, string, string][] = [
  ['INV-2026-012', '2026-12-01', '$24.00', 'Paid'],
  ['INV-2026-011', '2026-11-01', '$24.00', 'Paid'],
  ['INV-2026-010', '2026-10-01', '$24.00', 'Paid'],
];

/** The billing page: current plan and when it renews, usage against the plan's limits, the card on file (only its last four digits), and invoices. Changing the plan or card goes through your payment provider's own pages. */
export function BillingOverview({ plan = 'Pro', price = '$24 per month', renews = '2027-01-01' }: BillingOverviewProps) {
  const usage: [string, number, number][] = [
    ['Projects', 7, 10],
    ['Team members', 4, 5],
    ['Storage (GB)', 31, 50],
  ];
  return (
    <section className="ui-section">
      <div className="ui-container ui-billing">
        <h2 className="ui-section-title">Billing</h2>
        <div className="ui-cols ui-cols-2 ui-gap-normal ui-align-stretch">
          <div className="ui-card ui-settings-card">
            <h3>{plan} plan</h3>
            <p>
              {price}. Renews on <time dateTime={renews}>{new Date(`${renews}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })}</time>.
            </p>
            <a className="ui-btn ui-btn-outline" href="__HREF:pricing__">
              Change plan
            </a>
          </div>
          <div className="ui-card ui-settings-card">
            <h3>Payment method</h3>
            <p>Visa ending in 4242, expires 08/28.</p>
            <a className="ui-btn ui-btn-outline" href="__HREF:settings/billing/card__">
              Update card
            </a>
          </div>
        </div>
        <h3 className="ui-detail-sub">Usage this month</h3>
        <ul className="ui-usage">
          {usage.map(([name, used, limit]) => (
            <li key={name} className="ui-progress">
              <div className="ui-progress-row">
                <span>{name}</span>
                <span className="ui-muted">
                  {used} of {limit}
                </span>
              </div>
              <progress max={limit} value={used} aria-label={`${name}: ${used} of ${limit}`} />
            </li>
          ))}
        </ul>
        <h3 className="ui-detail-sub">Invoices</h3>
        <div className="ui-scroll">
          <table className="ui-table">
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Date</th>
                <th scope="col">Amount</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="ui-sr-only">Download</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {INVOICES.map(([id, date, amount, status]) => (
                <tr key={id}>
                  <td>{id}</td>
                  <td>
                    <time dateTime={date}>{date}</time>
                  </td>
                  <td>{amount}</td>
                  <td>
                    <span className="ui-badge">{status}</span>
                  </td>
                  <td>
                    <a href={`__HREF:invoices__/${id}`}>
                      PDF<span className="ui-sr-only"> for {id}</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
