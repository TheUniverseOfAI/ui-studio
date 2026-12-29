import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { IconSearch } from '../components/Icons';
import { PageThumb } from '../components/PageThumb';
import { PreviewFrame, type RunPayload } from '../components/PreviewFrame';
import { CATEGORIES, LATER, LIBRARY, blockProblem, libraryFiles, libraryWiring, type Category, type LibraryBlock } from '../lib/blocks/registry';
import { CATEGORIES as CONNECTORS } from '../lib/connectors/catalog';
import { runtimeTarget } from '../lib/pinning';
import { createProject, insertSections } from '../lib/project';
import { useBuild } from '../lib/preview/useBuild';
import { defaultSetup, describeStack, type Stack } from '../lib/stack';
import { entryFile } from '../lib/templates';
import { projectActions, useProjects } from '../store/projects';
import { go } from '../store/route';
import { useUi } from '../store/ui';

export function BlocksLibrary() {
  const projects = useProjects((s) => s.projects);
  const appTheme = useUi((s) => s.theme);
  const [category, setCategory] = useState<Category>('Pages');
  const [query, setQuery] = useState('');
  const [blockId, setBlockId] = useState<string>('home-page');
  const [projectId, setProjectId] = useState<string>(projects[0]?.id ?? '');
  const [theme, setTheme] = useState<'light' | 'dark'>(appTheme);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeFile, setCodeFile] = useState('');

  const project = projects.find((p) => p.id === projectId);
  const stack: Stack = project?.stack ?? defaultSetup('react', '19');
  const block = LIBRARY.find((b) => b.id === blockId) ?? LIBRARY[0];

  const q = query.trim().toLowerCase();
  const matches = (b: LibraryBlock) => !q || `${b.title} ${b.description} ${b.category}`.toLowerCase().includes(q);
  const inCategory = LIBRARY.filter((b) => (q ? matches(b) : b.category === category));
  const later = q ? [] : (LATER[category] ?? []);

  // Why this block cannot go into the chosen project yet, such as a missing connector.
  const problem = block.sections.map((c) => blockProblem(c, stack)).find(Boolean) ?? null;
  // A throwaway project with just this block, built for the chosen stack. A block that needs a
  // connector or feature the project lacks is previewed with them added, so you can still see it.
  const previewStack = useMemo<Stack>(
    () => (problem ? { ...stack, features: { errorBoundary: true, toasts: true, theme: true, authGuard: false, tests: false }, connectors: Object.fromEntries(CONNECTORS.map((c) => [c.id, stack.connectors?.[c.id] ?? c.providers[0].id])), state: stack.state === 'none' ? (stack.type === 'react' ? 'zustand' : 'store') : stack.state } : stack),
    [stack, problem],
  );
  const preview = useMemo(() => insertSections(createProject('Preview', previewStack), block.sections).project, [previewStack, block]);
  const build = useBuild(preview.files, entryFile(previewStack), 120);
  const [run, setRun] = useState<RunPayload | null>(null);
  const runId = useRef(0);
  useEffect(() => {
    if (build.result?.ok) setRun({ id: ++runId.current, code: build.result.code, css: build.result.css });
  }, [build.version, build.result]);
  const [a11y, setA11y] = useState<'pass' | 'fail' | null>(null);
  useEffect(() => setA11y(null), [build.version]);

  const files = useMemo(() => libraryFiles(block, previewStack), [block, previewStack]);
  const wiring = useMemo(() => libraryWiring(block, previewStack), [block, previewStack]);

  const insert = () => {
    if (!project) return;
    projectActions.insert(project.id, block.sections);
    go({ name: 'project', id: project.id });
  };

  return (
    <>
      <header className="topbar">
        <label className="search">
          <IconSearch />
          <span className="sr-only">Search blocks</span>
          <input type="search" placeholder="Search blocks" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label className="text-sm text-muted flex items-center gap-2" htmlFor="lib-project">
          Inserting into
        </label>
        <select id="lib-project" className="input" style={{ width: 'auto', minWidth: 200 }} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.length === 0 && <option value="">No project yet (React 19 defaults)</option>}
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="text-xs text-muted hide-sm">{describeStack(stack)}</span>
      </header>
      <div className="library">
        <nav className="lib-cats" aria-label="Block categories">
          {CATEGORIES.map((c) => {
            const n = LIBRARY.filter((b) => b.category === c).length;
            return (
              <button key={c} type="button" className={`nav-item${category === c && !q ? ' active' : ''}`} aria-current={category === c && !q ? 'true' : undefined} onClick={() => setCategory(c)}>
                <span className="grow" style={{ textAlign: 'left' }}>
                  {c}
                </span>
                <span className="text-xs text-muted">{n ? `${n} ready` : 'later'}</span>
              </button>
            );
          })}
        </nav>

        <section className="lib-main" aria-labelledby="lib-title">
          <h1 id="lib-title" className="text-2xl font-semibold">
            {q ? 'Search results' : category}
          </h1>
          <p className="text-muted mt-1">Each block lands as plain source files in your project, wired to its stack.</p>
          <ul className="lib-grid">
            {inCategory.map((b) => (
              <li key={b.id}>
                <button type="button" className={`card lib-card${b.id === block.id ? ' sel' : ''}`} aria-pressed={b.id === block.id} onClick={() => setBlockId(b.id)}>
                  <span className="lib-thumb">
                    <PageThumb blocks={b.sections.map((c, i) => ({ id: String(i), component: c, props: {} }))} />
                  </span>
                  <span className="lib-card-body">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{b.title}</span>
                      <span className="badge">{stack.type === 'react' ? `React ${stack.react}` : 'JS'}</span>
                    </span>
                    <span className="text-xs text-muted">{b.description}</span>
                  </span>
                </button>
              </li>
            ))}
            {later.map((name) => (
              <li key={name}>
                <div className="card lib-card later" aria-disabled="true">
                  <span className="lib-card-body">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-medium text-muted">{name}</span>
                      <span className="badge">Later</span>
                    </span>
                  </span>
                </div>
              </li>
            ))}
            {inCategory.length === 0 && later.length === 0 && <li className="text-muted">No blocks match.</li>}
          </ul>
        </section>

        <aside className="card lib-side" aria-label={`${block.title} preview`}>
          <div className="p-4 border-b grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{block.title}</h2>
              {a11y && <span className={`badge ${a11y === 'pass' ? 'badge-ok' : 'badge-bad'}`}>{a11y === 'pass' ? 'a11y pass' : 'a11y issues'}</span>}
            </div>
            <div className="seg seg-sm" role="group" aria-label="Preview theme" style={{ justifySelf: 'start' }}>
              <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>
                Light
              </button>
              <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>
                Dark
              </button>
            </div>
          </div>
          <div className="lib-preview">
            <PreviewFrame
              target={runtimeTarget(stack)}
              run={run}
              theme={theme}
              title={`${block.title} preview`}
              onAxe={(_id, _t, results) => setA11y(results.violations.filter((v) => !['region', 'landmark-one-main', 'page-has-heading-one'].includes(v.id)).length ? 'fail' : 'pass')}
            />
          </div>
          <div className="p-4 border-t grid gap-2">
            <div className="eyebrow">Wired to your stack</div>
            <ul className="wiring">
              {wiring.map((w) => (
                <li key={w.code}>
                  <code>{w.code}</code> <span className="text-xs text-muted">{w.text}</span>
                </li>
              ))}
            </ul>
            <div className="eyebrow" style={{ marginTop: 8 }}>
              Adds files
            </div>
            <p className="mono text-xs text-muted" style={{ lineHeight: 1.8 }}>
              {Object.keys(files).join(' · ')}
            </p>
          </div>
          <div className="p-4 border-t flex gap-2">
            <button
              type="button"
              className="btn btn-outline grow"
              onClick={() => {
                setCodeFile(Object.keys(files)[0]);
                setCodeOpen(true);
              }}
            >
              View code
            </button>
            {project ? (
              <button type="button" className="btn btn-primary grow" onClick={insert} disabled={!!problem} aria-describedby={problem ? 'lib-problem' : undefined}>
                Insert block
              </button>
            ) : (
              <button type="button" className="btn btn-primary grow" onClick={() => go({ name: 'new' })}>
                Make a project first
              </button>
            )}
          </div>
          {problem && (
            <p id="lib-problem" className="p-4 border-t text-xs text-warn">
              {problem} The preview shows it with one added.
            </p>
          )}
        </aside>
      </div>
      <Dialog open={codeOpen} title={`${block.title} code`} onClose={() => setCodeOpen(false)} wide actions={<button type="button" className="btn btn-primary" onClick={() => setCodeOpen(false)}>Done</button>}>
        <div className="tabs" role="tablist" aria-label="Files">
          {Object.keys(files).map((f) => (
            <button key={f} type="button" role="tab" className="tab mono text-xs" aria-selected={codeFile === f} onClick={() => setCodeFile(f)}>
              {f.split('/').pop()}
            </button>
          ))}
        </div>
        <pre className="code-view">{files[codeFile]}</pre>
        <p className="text-xs text-muted">Written for {describeStack(stack)}. Inserting adds these files to the project, and an edited file is never replaced.</p>
      </Dialog>
    </>
  );
}
