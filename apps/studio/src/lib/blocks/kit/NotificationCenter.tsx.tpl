import { useId, useState } from 'react';

type NotificationCenterProps = { heading?: string };
type Notice = { id: string; kind: 'mention' | 'order' | 'team'; title: string; text: string; when: string; read: boolean };

const START: Notice[] = [
  { id: 'n1', kind: 'mention', title: 'Omar mentioned you', text: 'Can you check the refund on order 1040?', when: '5 minutes ago', read: false },
  { id: 'n2', kind: 'order', title: 'New order', text: 'Maya Chen bought two items for $74.', when: '1 hour ago', read: false },
  { id: 'n3', kind: 'team', title: 'Ana joined your team', text: 'She accepted the invite you sent on Monday.', when: 'Yesterday', read: true },
  { id: 'n4', kind: 'order', title: 'Payout sent', text: '$1,240 is on its way to your bank.', when: '2 days ago', read: true },
];
const FILTERS: [string, string][] = [['all', 'All'], ['unread', 'Unread'], ['mention', 'Mentions']];

/** Notices with unread ones marked: filter them, mark one or all as read, and choose which kinds also come by email. */
export function NotificationCenter({ heading = 'Notifications' }: NotificationCenterProps) {
  const id = useId();
  const [items, setItems] = useState(START);
  const [filter, setFilter] = useState('all');
  const [email, setEmail] = useState<Record<string, boolean>>({ mention: true, order: false, team: true });
  const unread = items.filter((n) => !n.read).length;
  const shown = items.filter((n) => (filter === 'unread' ? !n.read : filter === 'mention' ? n.kind === 'mention' : true));
  const mark = (id: string, read: boolean) => setItems(items.map((n) => (n.id === id ? { ...n, read } : n)));
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <div className="ui-table-head">
          <h2 className="ui-section-title">
            {heading} {unread ? <span className="ui-badge">{unread} unread</span> : null}
          </h2>
          <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" disabled={!unread} onClick={() => setItems(items.map((n) => ({ ...n, read: true })))}>
            Mark all as read
          </button>
        </div>
        <div className="ui-seg" role="group" aria-label="Show">
          {FILTERS.map(([v, l]) => (
            <button key={v} type="button" className="ui-seg-btn" aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <ul className="ui-rows ui-notice-list">
          {shown.length === 0 ? <li className="ui-row ui-muted">You are all caught up.</li> : null}
          {shown.map((n) => (
            <li key={n.id} className={`ui-row${n.read ? '' : ' ui-unread'}`}>
              <span>
                {!n.read ? <span className="ui-sr-only">Unread: </span> : null}
                <strong>{n.title}</strong>
                <br />
                {n.text} <span className="ui-muted">· {n.when}</span>
              </span>
              <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => mark(n.id, !n.read)}>
                {n.read ? 'Mark unread' : 'Mark read'}
                <span className="ui-sr-only">: {n.title}</span>
              </button>
            </li>
          ))}
        </ul>
        <fieldset className="ui-choice-group ui-notice-prefs">
          <legend>Also send by email</legend>
          {[
            ['mention', 'When someone mentions me'],
            ['order', 'New orders'],
            ['team', 'Team changes'],
          ].map(([k, l]) => (
            <div key={k} className="ui-check">
              <input id={`${id}-${k}`} type="checkbox" checked={email[k]} onChange={(e) => setEmail({ ...email, [k]: e.target.checked })} />
              <label htmlFor={`${id}-${k}`}>{l}</label>
            </div>
          ))}
        </fieldset>
      </div>
    </section>
  );
}
