/**
 * The Pipeline editor: the build and deploy pipeline as a graph, with the
 * GitHub Actions workflow it writes updating live underneath. Nothing is pushed
 * to GitHub or deployed from here; the files land in the project.
 */
import { ReactFlowProvider } from '@xyflow/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { IconBack, IconCode } from '../components/Icons';

import { configFiles, generatedFiles, handEdited, packagePatch, setupSteps, SETUP_PATH } from '../lib/pipeline/files';
import * as M from '../lib/pipeline/model';
import type { Pipeline as PipelineModel, StageKind } from '../lib/pipeline/types';
import { validatePipeline, summarize } from '../lib/pipeline/validate';
import { generateWorkflows } from '../lib/pipeline/workflow';
import type { Project } from '../lib/project';
import { describeStack } from '../lib/stack';
import { projectActions } from '../store/projects';
import { go } from '../store/route';
import { useUi } from '../store/ui';
import { PipelineCanvas, type PipelineSelection } from '../pipeline/PipelineCanvas';
import { PipelineInspector } from '../pipeline/PipelineInspector';
import { PipelinePalette } from '../pipeline/PipelinePalette';
import { ReadOnlyCode } from '../pipeline/ReadOnlyCode';
import { prepareDownloads, saveFiles, type SaveOutcome } from '../lib/download';
import { slug } from '../lib/pipeline/files';

/** Shows `backticked` parts of the setup notes as code. */
function withCode(text: string) {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i} className="mono inline-code">{part}</code> : part));
}

type DockTab = 'workflow' | 'rollback' | 'cleanup' | 'setup' | 'problems' | 'files';

export function PipelineEditor({ project }: { project: Project }) {
  const theme = useUi((s) => s.theme);
  const added = !!project.pipeline;
  const pl = useMemo(() => M.pipelineFor(project), [project]);
  const [selection, setSelection] = useState<PipelineSelection>(null);
  const [tab, setTab] = useState<DockTab>('workflow');
  const [dockOpen, setDockOpen] = useState(true);
  const [toast, setToast] = useState<{ text: string; bad?: boolean } | null>(null);
  const [fitNonce, setFitNonce] = useState(0);

  const workflows = useMemo(() => generateWorkflows(pl, project.stack), [pl, project.stack]);
  const main = workflows[0];
  const problems = useMemo(() => validatePipeline(pl, project.stack), [pl, project.stack]);
  const counts = summarize(problems);
  const runsOn = useMemo(() => M.runsOnMap(pl), [pl]);
  const stageProblems = useMemo(() => {
    const m = new Map<string, 'error' | 'warning'>();
    for (const p of problems) if (p.stage && p.level === 'error') m.set(p.stage, 'error');
    for (const p of problems) if (p.stage && !m.has(p.stage) && p.level === 'warning' && M.byId(pl, p.stage)?.enabled) m.set(p.stage, 'warning');
    return m;
  }, [problems, pl]);
  const edited = handEdited(project);
  const enabledCount = pl.stages.filter((s) => s.enabled).length;
  const offCount = pl.stages.length - enabledCount;

  useEffect(() => {
    void prepareDownloads();
  }, []);
  const report = (o: SaveOutcome) => {
    if (o === 'declined') setToast({ text: 'Download cancelled.' });
    else if (o === 'failed') setToast({ text: 'Downloads are not available here. Use Copy, or open the project and copy the file from Code.', bad: true });
  };
  /** Everything the pipeline writes, as it would land in the project. */
  const allFiles = () => {
    const out: Record<string, string> = { ...generatedFiles(pl, project.stack, project.name) };
    for (const [path, content] of Object.entries(configFiles(pl, project.stack, project.name))) out[path] = project.files[path] ?? content;
    const applied = projectActions.preview(project.id, pl);
    if (applied?.files['package.json']) out['package.json'] = applied.files['package.json'];
    return out;
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (selection?.type === 'stage' && !M.byId(pl, selection.id)) setSelection(null);
  }, [pl, selection]);

  const act = useCallback(
    (op: (p: PipelineModel) => M.PipelineResult | PipelineModel) => {
      const r = projectActions.pipeline(project.id, op);
      if (r.error) setToast({ text: r.error, bad: true });
      else if (r.note) setToast({ text: r.note, bad: true });
      if (r.select) setSelection({ type: 'stage', id: r.select });
    },
    [project.id],
  );

  const addKind = (kind: StageKind, at?: { x: number; y: number }) => {
    const after = selection?.type === 'stage' ? selection.id : undefined;
    // A custom step or an approval goes after the selected stage; other kinds go where they belong.
    act((p) => M.addStage(p, kind, { at, after: !at && (kind === 'custom' || kind === 'approval') ? after : undefined }));
  };

  const fileTabs = workflows.map((w) => ({ id: (w.title === 'Workflow' ? 'workflow' : w.title === 'Rollback' ? 'rollback' : 'cleanup') as DockTab, file: w }));
  const currentFile = fileTabs.find((f) => f.id === tab)?.file;
  const highlight = tab === 'workflow' && selection?.type === 'stage' && main.jobLines[selection.id] ? (() => {
    const start = main.jobLines[selection.id];
    const later = Object.values(main.jobLines).filter((l) => l > start).sort((a, b) => a - b)[0];
    return { from: start - 1, to: later ? later - 2 : main.content.split('\n').length };
  })() : null;
  useEffect(() => {
    if (!fileTabs.some((f) => f.id === tab) && (tab === 'rollback' || tab === 'cleanup')) setTab('workflow');
  }, [fileTabs, tab]);

  const pkg = packagePatch(pl, project.stack);
  const configs = configFiles(pl, project.stack, project.name);
  const gens = generatedFiles(pl, project.stack, project.name);
  const steps = setupSteps(pl, project.stack);

  return (
    <div className="gc workspace pipeline-editor">
      <header className="ws-header">
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Back to the project" onClick={() => go({ name: 'project', id: project.id })}>
          <IconBack />
        </button>
        <div className="flex col" style={{ minWidth: 0 }}>
          <h1 className="ws-title-static">{project.name} / Release pipeline</h1>
          <span className="text-xs text-muted truncate">
            {added ? 'Saved' : 'Not in the project yet'} · writes {main.path} · {describeStack(project.stack)}
          </span>
        </div>
        <div className="grow" />
        <span className={`badge ${counts.errors ? 'badge-bad' : counts.warnings ? 'badge-warn' : 'badge-ok'}`} role="status">
          <span className="dot" aria-hidden="true" />
          {counts.errors ? `${counts.errors} to fix` : 'Valid'} · {enabledCount} stages{offCount ? ` · ${offCount} off` : ''}
        </span>
        <button type="button" className="btn btn-outline" onClick={() => go({ name: 'project', id: project.id })}>
          <IconCode />
          Open project
        </button>
        <button type="button" className="btn btn-accent" title="The workflows, config, Terraform and setup notes, in a zip" onClick={() => void saveFiles(allFiles(), `${slug(project.name)}-pipeline.zip`).then(report)}>
          Download files
        </button>
      </header>

      {!added && (
        <div className="pipe-banner" role="note">
          <span className="grow">
            This is the suggested pipeline. Add it to write <code className="mono">{main.path}</code> and the files it needs into the project. Any change you make adds it too.
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => act((p) => p)}>
            Add to project
          </button>
        </div>
      )}
      {edited.length > 0 && (
        <div className="pipe-banner pipe-banner-warn" role="alert">
          <span className="grow">
            You edited {edited.join(', ')} by hand, so UI Studio kept your version. The editor shows the generated version.
          </span>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => projectActions.pipeline(project.id, (p) => p, edited)}>
            Replace with generated
          </button>
        </div>
      )}

      <div className="ws-body pipe-body">
        <PipelinePalette pipeline={pl} onAdd={(k) => addKind(k)} onTurnOn={(id) => {
            act((p) => M.updateStage(p, id, { enabled: true }));
            setSelection({ type: 'stage', id });
          }} onSelect={(id) => setSelection({ type: 'stage', id })} />
        <section className="pipe-stage" aria-label="Pipeline graph">
          <ReactFlowProvider>
            <PipelineCanvas
              pipeline={pl}
              isReact={project.stack.type === 'react'}
              runsOn={runsOn}
              problems={stageProblems}
              selection={selection}
              colorMode={theme}
              fitNonce={fitNonce}
              onSelect={setSelection}
              onConnect={(a, b) => act((p) => M.connect(p, a, b))}
              onDisconnect={(a, b) => {
                act((p) => M.disconnect(p, a, b));
                setSelection(null);
              }}
              onMoved={(pos) => act((p) => M.setPositions(p, pos))}
              onDropKind={(k, at) => addKind(k, at)}
              onProblem={(text) => setToast({ text, bad: true })}
            />
          </ReactFlowProvider>
          <div className="pipe-tools">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                act((p) => M.resetLayout(p));
                setFitNonce((n) => n + 1);
              }}
            >
              Tidy up
            </button>
          </div>
          {toast && (
            <div className={`pipe-toast card${toast.bad ? ' is-bad' : ''}`} role="status">
              {toast.text}
            </div>
          )}
        </section>
        <PipelineInspector pipeline={pl} stack={project.stack} selection={selection} runsOn={runsOn} problems={problems} workflow={main} theme={theme} act={act} onSelect={setSelection} />
      </div>

      <section className={`dock pipe-dock${dockOpen ? '' : ' is-closed'}`} aria-label="Generated files">
        <div className="dock-bar">
          <div className="tabs" role="tablist" aria-label="Generated files">
            {fileTabs.map((f) => (
              <button key={f.id} type="button" role="tab" className="tab" aria-selected={tab === f.id && dockOpen} onClick={() => (setTab(f.id), setDockOpen(true))}>
                {f.file.title}
              </button>
            ))}
            <button type="button" role="tab" className="tab" aria-selected={tab === 'setup' && dockOpen} onClick={() => (setTab('setup'), setDockOpen(true))}>
              Setup on GitHub
            </button>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'problems' && dockOpen} onClick={() => (setTab('problems'), setDockOpen(true))}>
              Problems {problems.length > 0 && <span className={`badge ${counts.errors ? 'badge-bad' : 'badge-warn'}`}>{problems.length}</span>}
            </button>
            <button type="button" role="tab" className="tab" aria-selected={tab === 'files' && dockOpen} onClick={() => (setTab('files'), setDockOpen(true))}>
              Files
            </button>
          </div>
          <span className="grow" />
          {currentFile && dockOpen && (
            <>
              <span className="mono text-xs text-muted hide-sm">{currentFile.path}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(currentFile.content).then(() => setToast({ text: 'Copied.' }), () => setToast({ text: 'Copying is blocked here. Use Download.', bad: true }))}>
                Copy
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void saveFiles({ [currentFile.path]: currentFile.content }, `${currentFile.path.split('/').pop()}.zip`).then(report)}>
                Download
              </button>
            </>
          )}
          <button type="button" className="btn btn-ghost btn-sm" aria-expanded={dockOpen} onClick={() => setDockOpen((o) => !o)}>
            {dockOpen ? 'Hide' : 'Show'}
          </button>
        </div>
        {dockOpen && (
          <div className="dock-body">
            {currentFile && <ReadOnlyCode path={currentFile.path} value={currentFile.content} theme={theme} highlight={highlight} label={`Generated ${currentFile.title}`} />}
            {tab === 'setup' && (
              <div className="dock-scroll p-4">
                <p className="text-sm text-muted" style={{ maxWidth: 760 }}>
                  UI Studio has no backend yet, so nothing is pushed to GitHub or deployed from here. Push the project to a GitHub repository, then do these once. They are also written to <code className="mono">{SETUP_PATH}</code>.
                </p>
                <ol className="setup-list">
                  {steps.map((s, i) => (
                    <li key={i}>
                      <b>{withCode(s.title)}.</b> <span className="text-muted">{withCode(s.detail)}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {tab === 'problems' && (
              <div className="dock-scroll">
                {problems.length === 0 ? (
                  <p className="p-4 text-sm text-muted">No problems. The workflow parses and every stage can run.</p>
                ) : (
                  <ul className="checks">
                    {problems.map((p, i) => (
                      <li key={i} className="check-row">
                        <button type="button" className="check-main" onClick={() => p.stage && setSelection({ type: 'stage', id: p.stage })}>
                          <span className={`badge ${p.level === 'error' ? 'badge-bad' : 'badge-warn'}`}>{p.level === 'error' ? 'Error' : 'Warning'}</span>
                          <span className="grow">{p.message}</span>
                          {p.stage && <span className="text-xs text-muted">{M.byId(pl, p.stage)?.name}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {tab === 'files' && (
              <div className="dock-scroll p-4">
                <table className="table">
                  <thead>
                    <tr>
                      <th>File</th>
                      <th>What happens to it</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(gens).map((f) => (
                      <tr key={f}>
                        <td className="mono text-xs">{f}</td>
                        <td className="text-sm">{edited.includes(f) ? 'Edited by hand, so kept as you left it' : 'Rewritten on every change to the pipeline'}</td>
                      </tr>
                    ))}
                    {Object.keys(configs).map((f) => (
                      <tr key={f}>
                        <td className="mono text-xs">{f}</td>
                        <td className="text-sm">{f in project.files && added ? 'Written once; yours to change' : 'Written once when added; yours to change after that'}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="mono text-xs">package.json</td>
                      <td className="text-sm">
                        {Object.keys(pkg.scripts).length + Object.keys(pkg.devDependencies).length === 0
                          ? 'Nothing added'
                          : `Adds what is missing: ${[...Object.keys(pkg.scripts).map((s) => `the ${s} script`), ...Object.entries(pkg.devDependencies).map(([n, v]) => `${n} ${v}`)].join(', ')}`}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className="text-xs text-muted mt-2">Open the project and use Code to see or edit any of these. Turning a stage off later leaves its config files in place.</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

