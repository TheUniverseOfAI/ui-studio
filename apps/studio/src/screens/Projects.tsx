import { flatBlocks } from '../lib/page-model';
import { useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { IconPlus, IconSearch, IconTrash, IconCopy, IconDownload, IconUpload } from '../components/Icons';
import { backupToJson, importProjects, projectFileName, projectToJson } from '../lib/project-file';
import { prepareDownloads, saveFiles, type SaveOutcome } from '../lib/download';
import { PageThumb } from '../components/PageThumb';
import { duplicateProject, sampleProject, type Project } from '../lib/project';
import { describeStack } from '../lib/stack';
import { ago } from '../lib/time';
import { useProjects, useSaveStatus } from '../store/projects';
import { go } from '../store/route';

type Filter = 'all' | 'react' | 'js';

export function Projects() {
  const { projects, add, remove } = useProjects();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [deleting, setDeleting] = useState<Project | null>(null);
  const [notice, setNotice] = useState<{ text: string; bad?: boolean } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const save = useSaveStatus();

  const report = (o: SaveOutcome, what: string) =>
    setNotice(o === 'failed' ? { text: 'Downloads are blocked here.', bad: true } : o === 'declined' ? { text: 'Saving was cancelled.' } : { text: `Saved ${what}.` });

  const importFile = async (file: File) => {
    const r = importProjects(await file.text(), projects.map((p) => p.name));
    if (!r.ok) {
      setNotice({ text: `${file.name} was not imported. ${r.error}`, bad: true });
      return;
    }
    for (const p of [...r.projects].reverse()) add(p);
    setNotice({ text: `Imported ${r.projects.length === 1 ? r.projects[0].name : `${r.projects.length} projects`} from ${file.name}.${r.notes.length ? ' ' + r.notes.join(' ') : ''}` });
    if (r.projects.length === 1) go({ name: 'project', id: r.projects[0].id });
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => (filter === 'all' || p.stack.type === filter) && (!q || p.name.toLowerCase().includes(q) || describeStack(p.stack).toLowerCase().includes(q)));
  }, [projects, query, filter]);

  const openSample = () => {
    const p = sampleProject();
    add(p);
    go({ name: 'project', id: p.id });
  };

  return (
    <>
      <header className="topbar">
        <label className="search">
          <IconSearch />
          <span className="sr-only">Search projects</span>
          <input type="search" placeholder="Search projects" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="grow" />
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void importFile(f);
          }}
        />
        <button type="button" className="btn btn-outline" onClick={() => fileInput.current?.click()} title="Open a project or backup saved as JSON">
          <IconUpload />
          Import
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={!projects.length}
          onPointerEnter={() => void prepareDownloads()}
          title="Saves every project in one JSON backup file"
          onClick={() => void saveFiles({ 'ui-studio-projects.json': backupToJson(projects) }, 'ui-studio-projects.zip').then((o) => report(o, 'ui-studio-projects.json'))}
        >
          <IconDownload />
          Export all
        </button>
        <button type="button" className="btn btn-outline" onClick={openSample}>
          Open a sample project
        </button>
        <button type="button" className="btn btn-primary" onClick={() => go({ name: 'new' })}>
          <IconPlus />
          New project
        </button>
      </header>
      <div className="page">
        <div className="page-head">
          <div>
            <h1 className="text-2xl font-semibold">Projects</h1>
            <p className="text-muted mt-1">Pure JavaScript and React projects you build and check right here in the browser.</p>
          </div>
          <div className="tabs" role="tablist" aria-label="Project type">
            {(
              [
                ['all', 'All'],
                ['react', 'React'],
                ['js', 'JavaScript'],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" role="tab" className="tab" aria-selected={filter === v} onClick={() => setFilter(v)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <p className={`notice text-sm${notice.bad ? ' notice-bad' : ''}`} role="status">
            {notice.text}
          </p>
        )}
        {save.message && (
          <p className={`notice text-sm${save.state === 'error' ? ' notice-bad' : ''}`} role="alert">
            {save.message}
          </p>
        )}
        {projects.length === 0 ? (
          <div className="empty card">
            <h2 className="text-xl font-semibold">Make your first project</h2>
            <p className="text-muted">Pick pure JavaScript or React 19, 18 or 17 and the stack your team uses. Then drag blocks onto a live page and edit the code.</p>
            <div className="flex gap-3 wrap" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn btn-primary" onClick={() => go({ name: 'new' })}>
                <IconPlus />
                New project
              </button>
              <button type="button" className="btn btn-outline" onClick={openSample}>
                Open a sample project
              </button>
            </div>
            <p className="text-xs text-muted">The sample is a React 18 storefront with Zustand and TanStack Query.</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="text-muted" role="status">
            No projects match.
          </p>
        ) : (
          <ul className="project-grid">
            {shown.map((p) => (
              <li key={p.id} className="card project-card">
                <a className="project-thumb" href={`#project-${p.id}`} aria-label={`Open ${p.name}`}>
                  <PageThumb blocks={p.page.blocks} />
                </a>
                <div className="project-body">
                  <div className="flex items-center justify-between gap-2">
                    <a className="project-name" href={`#project-${p.id}`}>
                      {p.name}
                    </a>
                    <span className={`badge ${p.stack.type === 'react' ? 'badge-primary' : 'badge-warn'}`}>{p.stack.type === 'react' ? `React ${p.stack.react}` : 'JavaScript'}</span>
                  </div>
                  <p className="text-sm text-muted">{describeStack(p.stack)}</p>
                  <div className="project-meta">
                    <span className="text-xs text-muted">
                      {flatBlocks(p.page.blocks).length} block{flatBlocks(p.page.blocks).length === 1 ? '' : 's'} · edited {ago(p.updatedAt)}
                    </span>
                    <span className="flex gap-1">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm btn-icon"
                        aria-label={`Save ${p.name} as JSON`}
                        title="Save as JSON"
                        onPointerEnter={() => void prepareDownloads()}
                        onClick={() => void saveFiles({ [projectFileName(p.name)]: projectToJson(p) }, `${projectFileName(p.name)}.zip`).then((o) => report(o, projectFileName(p.name)))}
                      >
                        <IconDownload />
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Duplicate ${p.name}`} title="Duplicate" onClick={() => add(duplicateProject(p))}>
                        <IconCopy />
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Delete ${p.name}`} title="Delete" onClick={() => setDeleting(p)}>
                        <IconTrash />
                      </button>
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Dialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? 'project'}?`}
        onClose={() => setDeleting(null)}
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setDeleting(null)}>
              Keep it
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                if (deleting) remove(deleting.id);
                setDeleting(null);
              }}
            >
              Delete project
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">It is only saved in this browser, so this cannot be undone. Save it as JSON first if you may want it back.</p>
      </Dialog>
    </>
  );
}
