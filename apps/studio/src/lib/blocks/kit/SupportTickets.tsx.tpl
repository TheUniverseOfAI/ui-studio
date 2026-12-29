import { type FormEvent, useId, useState } from 'react';

type SupportTicketsProps = { heading?: string };
type Ticket = { id: string; subject: string; status: 'Open' | 'Waiting on you' | 'Solved'; updated: string };

const START: Ticket[] = [
  { id: '#2041', subject: 'Refund for a broken vase', status: 'Waiting on you', updated: 'Today' },
  { id: '#2017', subject: 'Change the store name', status: 'Solved', updated: 'Dec 12' },
];

/** Support requests: open a new one with a topic and details, and follow the ones you sent with their status. Sending goes to your help desk; here it stays on the page. */
export function SupportTickets({ heading = 'Support' }: SupportTicketsProps) {
  const id = useId();
  const [tickets, setTickets] = useState(START);
  const [msg, setMsg] = useState('');
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const subject = String(f.get('subject') ?? '').trim();
    if (!subject || !String(f.get('details') ?? '').trim()) return e.currentTarget.reportValidity();
    const ticket: Ticket = { id: `#${2042 + tickets.length}`, subject, status: 'Open', updated: 'Just now' };
    setTickets([ticket, ...tickets]);
    setMsg(`Request ${ticket.id} sent. We reply within one working day.`);
    e.currentTarget.reset();
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        <form className="ui-form ui-form-wide" onSubmit={send}>
          <h3>New request</h3>
          <div className="ui-field">
            <label htmlFor={`${id}-topic`}>Topic</label>
            <select id={`${id}-topic`} name="topic" className="ui-input">
              <option>Orders and refunds</option>
              <option>Billing</option>
              <option>Something is broken</option>
              <option>Other</option>
            </select>
          </div>
          <div className="ui-field">
            <label htmlFor={`${id}-subject`}>Subject</label>
            <input id={`${id}-subject`} name="subject" className="ui-input" required />
          </div>
          <div className="ui-field">
            <label htmlFor={`${id}-details`}>What happened?</label>
            <textarea id={`${id}-details`} name="details" className="ui-input" required />
          </div>
          <button type="submit" className="ui-btn ui-btn-primary">
            Send request
          </button>
          <p className="ui-success" role="status">
            {msg}
          </p>
        </form>
        <h3 className="ui-detail-sub">Your requests</h3>
        <ul className="ui-rows">
          {tickets.map((t) => (
            <li key={t.id} className="ui-row">
              <span>
                <strong>{t.subject}</strong>
                <br />
                <span className="ui-muted">
                  {t.id} · updated {t.updated}
                </span>
              </span>
              <span className={t.status === 'Waiting on you' ? 'ui-badge ui-badge-warn' : 'ui-badge'}>{t.status}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
