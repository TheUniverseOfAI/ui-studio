import { useState } from 'react';
import runtimeVersions from '../generated/runtime-versions.json';
import { Dialog } from '../components/Dialog';
import { useProjects } from '../store/projects';
import { useUi } from '../store/ui';

export function Settings() {
  const { theme, setTheme } = useUi();
  const { projects, clear } = useProjects();
  const [confirm, setConfirm] = useState(false);
  const rv = runtimeVersions as Record<string, Record<string, string>>;
  return (
    <div className="page">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <div className="grid gap-4" style={{ maxWidth: 720, marginTop: 20 }}>
        <section className="card p-5 grid gap-3" aria-labelledby="set-theme">
          <h2 id="set-theme" className="font-semibold">
            Theme
          </h2>
          <div className="seg" role="group" aria-label="Theme">
            <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
              Light
            </button>
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
              Dark
            </button>
          </div>
        </section>
        <section className="card p-5 grid gap-3" aria-labelledby="set-data">
          <h2 id="set-data" className="font-semibold">
            Your projects
          </h2>
          <p className="text-sm text-muted">
            {projects.length} project{projects.length === 1 ? ' is' : 's are'} saved in this browser only. Accounts, sync and GitHub come with the backend in milestone 3.
          </p>
          <div>
            <button type="button" className="btn btn-danger" disabled={!projects.length} onClick={() => setConfirm(true)}>
              Delete all projects
            </button>
          </div>
        </section>
        <section className="card p-5 grid gap-3" aria-labelledby="set-runtime">
          <h2 id="set-runtime" className="font-semibold">
            Preview runtimes
          </h2>
          <p className="text-sm text-muted">The live preview runs these exact versions, the same ones each project pins.</p>
          <table className="table">
            <thead>
              <tr>
                <th>Package</th>
                <th>React 19</th>
                <th>React 18</th>
                <th>React 17</th>
                <th>JavaScript</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(rv.react19).map((name) => (
                <tr key={name}>
                  <td className="mono text-xs">{name}</td>
                  {(['react19', 'react18', 'react17', 'js'] as const).map((t) => (
                    <td key={t} className="mono text-xs">
                      {rv[t][name] ?? '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
      <Dialog
        open={confirm}
        title="Delete all projects?"
        onClose={() => setConfirm(false)}
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setConfirm(false)}>
              Keep them
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                clear();
                setConfirm(false);
              }}
            >
              Delete all
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">They are only saved in this browser, so this cannot be undone.</p>
      </Dialog>
    </div>
  );
}
