import { useState } from 'react';

type IntegrationListProps = { heading?: string };
type App = { id: string; name: string; text: string; connected: boolean };

const START: App[] = [
  { id: 'slack', name: 'Slack', text: 'Post new orders to a channel.', connected: true },
  { id: 'stripe', name: 'Stripe', text: 'Take card payments and send receipts.', connected: true },
  { id: 'mailchimp', name: 'Mailchimp', text: 'Add customers to your newsletter.', connected: false },
  { id: 'sheets', name: 'Google Sheets', text: 'Copy each order to a spreadsheet.', connected: false },
];

/** The services this app talks to: connect or disconnect each one, with a confirm before disconnecting. Connecting opens the service's own sign-in in your real app; here it is a stand-in. */
export function IntegrationList({ heading = 'Integrations' }: IntegrationListProps) {
  const [apps, setApps] = useState(START);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const set = (a: App, connected: boolean) => {
    setApps(apps.map((x) => (x.id === a.id ? { ...x, connected } : x)));
    setConfirm(null);
    setMsg(`${a.name} ${connected ? 'connected' : 'disconnected'}.`);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <ul className="ui-collection-grid">
          {apps.map((a) => (
            <li key={a.id} className="ui-card ui-integration">
              <div className="ui-integration-head">
                <span className="ui-shell-initial" aria-hidden="true">
                  {a.name[0]}
                </span>
                <h3>{a.name}</h3>
                {a.connected ? <span className="ui-badge">Connected</span> : null}
              </div>
              <p>{a.text}</p>
              {confirm === a.id ? (
                <div className="ui-integration-confirm" role="group" aria-label={`Disconnect ${a.name}?`}>
                  <span>Stop syncing with {a.name}?</span>
                  <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setConfirm(null)}>
                    Keep
                  </button>
                  <button type="button" className="ui-btn ui-btn-danger-solid ui-btn-sm" onClick={() => set(a, false)}>
                    Disconnect
                  </button>
                </div>
              ) : a.connected ? (
                <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setConfirm(a.id)}>
                  Disconnect<span className="ui-sr-only"> {a.name}</span>
                </button>
              ) : (
                <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => set(a, true)}>
                  Connect<span className="ui-sr-only"> {a.name}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
