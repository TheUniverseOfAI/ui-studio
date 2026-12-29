import { useState } from 'react';

type MemberListProps = { heading?: string };
type Member = { id: string; name: string; email: string; role: string; status: 'Active' | 'Invited' };

const START: Member[] = [
  { id: 'm1', name: 'Maya Chen', email: 'maya@fernway.com', role: 'Owner', status: 'Active' },
  { id: 'm2', name: 'Omar Haddad', email: 'omar@fernway.com', role: 'Admin', status: 'Active' },
  { id: 'm3', name: 'Ana Lopez', email: 'ana@fernway.com', role: 'Editor', status: 'Active' },
  { id: 'm4', name: 'Ben Okafor', email: 'ben@fernway.com', role: 'Viewer', status: 'Invited' },
];
const ROLES = ['Admin', 'Editor', 'Viewer'];

/** The people in a workspace: search them, change a role, resend an invite or remove someone. There is always one owner. */
export function MemberList({ heading = 'Team members' }: MemberListProps) {
  const [members, setMembers] = useState(START);
  const [query, setQuery] = useState('');
  const [msg, setMsg] = useState('');
  const shown = members.filter((m) => `${m.name} ${m.email} ${m.role}`.toLowerCase().includes(query.toLowerCase()));
  const setRole = (m: Member, role: string) => {
    setMembers(members.map((x) => (x.id === m.id ? { ...x, role } : x)));
    setMsg(`${m.name} is now ${role === 'Admin' ? 'an' : 'a'} ${role.toLowerCase()}.`);
  };
  const remove = (m: Member) => {
    setMembers(members.filter((x) => x.id !== m.id));
    setMsg(`${m.name} was removed from the workspace.`);
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <input className="ui-input" type="search" aria-label="Search members" placeholder="Search by name, email or role" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <div className="ui-scroll">
          <table className="ui-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="ui-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <br />
                    <span className="ui-muted">{m.email}</span>
                  </td>
                  <td>
                    {m.role === 'Owner' ? (
                      'Owner'
                    ) : (
                      <select className="ui-input" aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => setRole(m, e.target.value)}>
                        {ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td>
                    <span className="ui-badge">{m.status}</span>
                  </td>
                  <td className="ui-cell-actions">
                    {m.status === 'Invited' ? (
                      <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setMsg(`Invite sent again to ${m.email}.`)}>
                        Resend<span className="ui-sr-only"> invite to {m.name}</span>
                      </button>
                    ) : null}
                    {m.role !== 'Owner' ? (
                      <button type="button" className="ui-btn ui-btn-outline ui-btn-sm ui-btn-danger" onClick={() => remove(m)}>
                        Remove<span className="ui-sr-only"> {m.name}</span>
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length === 0 ? <p className="ui-muted">No one matches.</p> : null}
        {msg ? <p className="ui-success">{msg}</p> : null}
      </div>
    </section>
  );
}
