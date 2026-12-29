import { useMemo, useState } from 'react';

type AuditLogProps = { heading?: string };
type Entry = { at: string; who: string; action: string; target: string; ip: string };

const ENTRIES: Entry[] = [
  { at: '2026-12-22 09:14', who: 'Maya Chen', action: 'Changed role', target: 'Ben Okafor to Editor', ip: '203.0.113.4' },
  { at: '2026-12-22 08:52', who: 'Omar Haddad', action: 'Signed in', target: 'Chrome on Mac', ip: '198.51.100.7' },
  { at: '2026-12-21 17:30', who: 'Maya Chen', action: 'Exported data', target: 'Orders, December', ip: '203.0.113.4' },
  { at: '2026-12-21 11:05', who: 'Ana Lopez', action: 'Removed record', target: 'Order 1033', ip: '192.0.2.18' },
  { at: '2026-12-20 16:41', who: 'Omar Haddad', action: 'Changed setting', target: 'Two-step sign-in required', ip: '198.51.100.7' },
  { at: '2026-12-20 10:02', who: 'Maya Chen', action: 'Invited', target: 'ben@fernway.com', ip: '203.0.113.4' },
];

/** Who did what and when, newest first, with filters and a CSV download. The entries come from your server; these are stand-ins. */
export function AuditLog({ heading = 'Audit log' }: AuditLogProps) {
  const [who, setWho] = useState('');
  const [action, setAction] = useState('');
  const people = [...new Set(ENTRIES.map((e) => e.who))];
  const actions = [...new Set(ENTRIES.map((e) => e.action))];
  const shown = useMemo(() => ENTRIES.filter((e) => (!who || e.who === who) && (!action || e.action === action)), [who, action]);
  const download = () => {
    const csv = ['When,Who,Action,Target,IP', ...shown.map((e) => [e.at, e.who, e.action, e.target, e.ip].map((v) => `"${v.replace(/"/g, '""')}"`).join(','))].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'audit-log.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <button type="button" className="ui-btn ui-btn-outline" onClick={download}>
            Download CSV
          </button>
        </div>
        <div className="ui-toolbar">
          <select className="ui-input" aria-label="Person" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Everyone</option>
            {people.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select className="ui-input" aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">Every action</option>
            {actions.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <p className="ui-muted" role="status">
          {shown.length} of {ENTRIES.length} entries
        </p>
        <div className="ui-scroll">
          <table className="ui-table">
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Who</th>
                <th scope="col">Action</th>
                <th scope="col">Target</th>
                <th scope="col">IP address</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={`${e.at}-${e.action}`}>
                  <td>
                    <time dateTime={e.at.replace(' ', 'T')}>{e.at}</time>
                  </td>
                  <td>{e.who}</td>
                  <td>
                    <span className="ui-badge">{e.action}</span>
                  </td>
                  <td>{e.target}</td>
                  <td>
                    <code>{e.ip}</code>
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
