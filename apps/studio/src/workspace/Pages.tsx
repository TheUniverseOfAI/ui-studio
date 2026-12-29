/** The project's pages: pick one to edit on the Canvas, add, rename, delete and reorder. Each page has a route. */
import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { IconDown, IconPage, IconPlus, IconTrash, IconUp } from '../components/Icons';
import { allPages, pageRoute, type Project } from '../lib/project';
import { PAGE_GROUPS, PAGE_TYPES } from '../lib/setup/pages';
import { hasRouter } from '../lib/stack';

export type PageAction =
  | { type: 'add'; pageType: string }
  | { type: 'add-blank'; name: string; route: string; path: string }
  | { type: 'rename'; name: string; to: string; path: string }
  | { type: 'delete'; name: string }
  | { type: 'move'; name: string; delta: -1 | 1 }
  | { type: 'router' };

interface Props {
  project: Project;
  current: string;
  onPick: (name: string) => void;
  onAction: (a: PageAction) => string | null;
}

export function Pages({ project, current, onPick, onAction }: Props) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blank, setBlank] = useState({ name: '', route: '', path: '' });
  const [rename, setRename] = useState({ to: '', path: '' });
  const pages = allPages(project);
  const router = hasRouter(project.stack);
  const run = (a: PageAction, done: () => void) => {
    const err = onAction(a);
    setError(err);
    if (!err) done();
  };
  const others = project.pages ?? [];

  return (
    <div className="pages-panel">
      <div className="flex items-center justify-between">
        <div className="eyebrow">Pages</div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setError(null), setAdding(true))}>
          <IconPlus /> Add page
        </button>
      </div>
      <ul className="pages-list" aria-label="Pages">
        {pages.map((pg) => {
          const r = pageRoute(project, pg.name);
          const i = others.findIndex((x) => x.name === pg.name);
          return (
            <li key={pg.name} className={pg.name === current ? 'sel' : undefined}>
              <button type="button" className="tree page-row" aria-current={pg.name === current ? 'page' : undefined} onClick={() => onPick(pg.name)}>
                <IconPage size={13} />
                <span className="truncate">{pg.name}</span>
                <span className="mono text-xs text-muted truncate">{pg.name === project.page.name ? '/' : (r?.path ?? '')}</span>
              </button>
              {pg.name !== project.page.name && (
                <span className="row-actions">
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${pg.name} up`} disabled={i <= 0} onClick={() => run({ type: 'move', name: pg.name, delta: -1 }, () => {})}>
                    <IconUp size={12} />
                  </button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Move ${pg.name} down`} disabled={i >= others.length - 1} onClick={() => run({ type: 'move', name: pg.name, delta: 1 }, () => {})}>
                    <IconDown size={12} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => {
                      setError(null);
                      setRename({ to: pg.name, path: r?.path ?? '' });
                      setEditing(pg.name);
                    }}
                  >
                    Rename
                  </button>
                  <button type="button" className="btn btn-ghost btn-icon btn-xs" aria-label={`Delete ${pg.name}`} onClick={() => (setError(null), setDeleting(pg.name))}>
                    <IconTrash size={12} />
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {error && !adding && !editing && !deleting && (
        <p className="text-xs" role="alert" style={{ color: 'var(--gc-bad)' }}>
          {error}
        </p>
      )}

      <Dialog
        open={adding}
        title="Add a page"
        wide
        onClose={() => setAdding(false)}
        actions={
          <button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>
            Close
          </button>
        }
      >
        {!router ? (
          <div className="grid gap-3">
            <p className="text-sm">This project was made with one page and no router. Add a router to give it more pages: {project.stack.type === 'react' ? 'React Router, with the version that fits your React version' : 'a small hash router in your own code'}. Your Home page stays at /.</p>
            <button type="button" className="btn btn-primary" onClick={() => run({ type: 'router' }, () => {})}>
              Add a router to this project
            </button>
          </div>
        ) : (
          <div className="grid gap-4">
            <p className="text-sm text-muted">Each page gets its own file in src/pages, a route in src/routes and a line in the router. Pick a type to start with its blocks, or start empty.</p>
            {PAGE_GROUPS.map((g) => (
              <section key={g} aria-label={g}>
                <div className="eyebrow">{g}</div>
                <ul className="picker-list">
                  {PAGE_TYPES.filter((t) => t.group === g).map((t) => {
                    const exists = pages.some((p) => p.name === t.page);
                    return (
                      <li key={t.id}>
                        <button type="button" className="picker-item" disabled={exists} onClick={() => run({ type: 'add', pageType: t.id }, () => setAdding(false))}>
                          <span className="font-medium text-sm">
                            {t.title} <span className="mono text-xs text-muted">{t.path}</span>
                          </span>
                          <span className="text-xs text-muted">{exists ? 'Already in this project' : t.description}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <form
              className="card p-4 grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const route = blank.route || (blank.name ? blank.name[0].toLowerCase() + blank.name.slice(1) : '');
                run({ type: 'add-blank', name: blank.name, route, path: blank.path || `/${route.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}` }, () => {
                  setAdding(false);
                  setBlank({ name: '', route: '', path: '' });
                });
              }}
            >
              <div className="font-semibold text-sm">Empty page</div>
              <div className="flex gap-3 wrap">
                <label className="field grow">
                  <span className="label">Page name</span>
                  <input className="input" value={blank.name} onChange={(e) => setBlank({ ...blank, name: e.target.value })} placeholder="OrderHistory" />
                </label>
                <label className="field grow">
                  <span className="label">Path</span>
                  <input className="input mono" value={blank.path} onChange={(e) => setBlank({ ...blank, path: e.target.value })} placeholder="/order-history" />
                </label>
              </div>
              <button type="submit" className="btn btn-primary" disabled={!blank.name.trim()}>
                Add empty page
              </button>
            </form>
          </div>
        )}
        {error && (
          <p className="text-sm" role="alert" style={{ color: 'var(--gc-bad)' }}>
            {error}
          </p>
        )}
      </Dialog>

      <Dialog
        open={editing != null}
        title={`Rename ${editing ?? ''}`}
        onClose={() => setEditing(null)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={() => editing && run({ type: 'rename', name: editing, to: rename.to, path: rename.path }, () => setEditing(null))}>
              Save
            </button>
          </>
        }
      >
        <div className="grid gap-3">
          <label className="field">
            <span className="label">Page name</span>
            <input className="input" value={rename.to} onChange={(e) => setRename({ ...rename, to: e.target.value })} />
          </label>
          <label className="field">
            <span className="label">Path</span>
            <input className="input mono" value={rename.path} onChange={(e) => setRename({ ...rename, path: e.target.value })} />
          </label>
          <p className="text-xs text-muted">The file, the component and the router line follow the new name. Links in your blocks keep their old path until you change them.</p>
          {error && (
            <p className="text-sm" role="alert" style={{ color: 'var(--gc-bad)' }}>
              {error}
            </p>
          )}
        </div>
      </Dialog>

      <Dialog
        open={deleting != null}
        title={`Delete the ${deleting ?? ''} page?`}
        onClose={() => setDeleting(null)}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={() => deleting && run({ type: 'delete', name: deleting }, () => setDeleting(null))}>
              Delete page
            </button>
          </>
        }
      >
        <p className="text-sm">The page file, its route and its router line go. Its blocks stay in src/blocks for other pages. Undo brings the page back.</p>
      </Dialog>
    </div>
  );
}
