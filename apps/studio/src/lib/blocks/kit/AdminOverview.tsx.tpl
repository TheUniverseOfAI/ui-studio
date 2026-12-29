import { useId, useState } from 'react';

type AdminOverviewProps = { heading?: string };

const HEALTH: [string, string, 'ok' | 'warn'][] = [
  ['API', 'Answering in 120 ms', 'ok'],
  ['Payments', 'All charges going through', 'ok'],
  ['Email', '3 messages waiting to retry', 'warn'],
  ['Storage', '62% of 50 GB used', 'ok'],
];
const FLAGS: [string, string][] = [
  ['new-checkout', 'New checkout'],
  ['gift-wrap', 'Gift wrap option'],
  ['maintenance', 'Maintenance banner'],
];

/** The admin home: how each service is doing, quick links to the admin pages, and switches for features. Health and switches come from your server; these are stand-ins. */
export function AdminOverview({ heading = 'Administration' }: AdminOverviewProps) {
  const id = useId();
  const [flags, setFlags] = useState<Record<string, boolean>>({ 'new-checkout': true, 'gift-wrap': false, maintenance: false });
  const [msg, setMsg] = useState('');
  return (
    <section className="ui-section">
      <div className="ui-container ui-admin">
        <h2 className="ui-section-title">{heading}</h2>
        <h3 className="ui-detail-sub">Service health</h3>
        <ul className="ui-health">
          {HEALTH.map(([name, text, state]) => (
            <li key={name} className="ui-card">
              <span className={`ui-dot ui-dot-${state}`} aria-hidden="true" />
              <strong>{name}</strong>
              <span className="ui-muted">{text}</span>
              <span className="ui-sr-only">{state === 'ok' ? 'Working' : 'Needs a look'}</span>
            </li>
          ))}
        </ul>
        <h3 className="ui-detail-sub">Admin pages</h3>
        <ul className="ui-admin-links">
          <li>
            <a href="__HREF:team__">Team and roles</a>
          </li>
          <li>
            <a href="__HREF:admin/audit__">Audit log</a>
          </li>
          <li>
            <a href="__HREF:settings/billing__">Billing</a>
          </li>
          <li>
            <a href="__HREF:settings/integrations__">Integrations</a>
          </li>
        </ul>
        <h3 className="ui-detail-sub">Features</h3>
        <ul className="ui-rows">
          {FLAGS.map(([key, label]) => (
            <li key={key} className="ui-row">
              <span id={`${id}-${key}`}>{label}</span>
              <button
                type="button"
                role="switch"
                className="ui-switch"
                aria-checked={flags[key]}
                aria-labelledby={`${id}-${key}`}
                onClick={() => {
                  setFlags({ ...flags, [key]: !flags[key] });
                  setMsg(`${label} turned ${flags[key] ? 'off' : 'on'}.`);
                }}
              >
                <span className="ui-switch-thumb" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
      </div>
    </section>
  );
}
