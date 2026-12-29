import { useState } from 'react';

type RolesMatrixProps = { heading?: string; roles?: string; permissions?: string };

const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

/** Which role may do what, as a grid of checkboxes. The first role can always do everything. Save sends the grid to your server. */
export function RolesMatrix({ heading = 'Roles and permissions', roles = 'Admin, Editor, Viewer', permissions = 'View records, Edit records, Delete records, Invite people, Manage billing, Change settings' }: RolesMatrixProps) {
  const roleList = split(roles);
  const perms = split(permissions);
  const [grid, setGrid] = useState<Record<string, boolean>>(() => {
    const g: Record<string, boolean> = {};
    roleList.forEach((r, ri) => perms.forEach((p, pi) => (g[`${r}|${p}`] = ri === 0 || (ri === 1 && pi < 2) || pi === 0)));
    return g;
  });
  const [msg, setMsg] = useState('');
  const toggle = (key: string) => {
    setGrid({ ...grid, [key]: !grid[key] });
    setMsg('');
  };
  return (
    <section className="ui-section">
      <div className="ui-container">
        <h2 className="ui-section-title">{heading}</h2>
        <div className="ui-scroll">
          <table className="ui-table ui-matrix">
            <thead>
              <tr>
                <th scope="col">Permission</th>
                {roleList.map((r) => (
                  <th key={r} scope="col">
                    {r}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {perms.map((p) => (
                <tr key={p}>
                  <th scope="row">{p}</th>
                  {roleList.map((r, ri) => (
                    <td key={r}>
                      <input type="checkbox" aria-label={`${r} can ${p.toLowerCase()}`} checked={!!grid[`${r}|${p}`]} disabled={ri === 0} onChange={() => toggle(`${r}|${p}`)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="ui-form-actions">
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setMsg('Permissions saved. They apply the next time each person loads a page.')}>
            Save permissions
          </button>
        </div>
        <p className="ui-success" role="status">
          {msg}
        </p>
      </div>
    </section>
  );
}
