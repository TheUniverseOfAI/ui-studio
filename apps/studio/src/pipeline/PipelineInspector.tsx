/** The right panel: the selected stage's settings and job, the selected dependency, or the pipeline's own settings. */
import { useEffect, useState, type ReactNode } from 'react';
import { ENV_LABEL, KINDS } from '../lib/pipeline/catalog';
import * as M from '../lib/pipeline/model';
import type { PipelineResult } from '../lib/pipeline/model';
import type { Browser, EnvId, NodeVersion, PackageManager, Pipeline, PipelineProblem, RunsOn, Stage, StageSettings } from '../lib/pipeline/types';
import type { WorkflowFile } from '../lib/pipeline/workflow';
import type { Stack } from '../lib/stack';
import { runsOnLabel, StageIcon, type PipelineSelection } from './PipelineCanvas';
import { ReadOnlyCode } from './ReadOnlyCode';

type Act = (op: (pl: Pipeline) => PipelineResult | Pipeline) => void;

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <div className="toggle-row">
      <div className="grow">
        <div className="text-sm">{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" disabled={disabled} onClick={() => onChange(!checked)}>
        <span />
      </button>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
      {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
    </div>
  );
}

/** A text input that saves on blur or Enter, so typing does not rewrite the workflow on every key. */
function TextField({ label, value, onSave, hint, placeholder, mono }: { label: string; value: string; onSave: (v: string) => void; hint?: string; placeholder?: string; mono?: boolean }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className={`input${mono ? ' mono' : ''}`}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== value && onSave(draft)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') setDraft(value);
        }}
      />
      {hint && <span className="text-xs text-muted mt-1 block">{hint}</span>}
    </label>
  );
}

function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg seg-sm" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function StageSettingsForm({ pl, s, stack, act }: { pl: Pipeline; s: Stage; stack: Stack; act: Act }) {
  const set = (settings: Partial<StageSettings>) => act((p) => M.updateStage(p, s.id, { settings }));
  const st = s.settings;
  switch (s.kind) {
    case 'install':
      return <p className="text-sm text-muted">Installs with the lockfile ({pl.packageManager}) and caches the packages. Every later stage installs from that cache. The package manager and Node version are pipeline settings: click the canvas background to change them.</p>;
    case 'lint':
      return (
        <>
          <Toggle label="ESLint" hint="Adds eslint.config.js and the ESLint packages." checked={!!st.eslint} onChange={(v) => set({ eslint: v })} />
          <Toggle label="TypeScript check" hint={stack.type === 'react' ? 'tsc --noEmit' : 'Pure JavaScript projects have no TypeScript check.'} checked={!!st.types && stack.type === 'react'} disabled={stack.type !== 'react'} onChange={(v) => set({ types: v })} />
          <Toggle label="Prettier check" hint="Fails when files are not formatted." checked={!!st.prettier} onChange={(v) => set({ prettier: v })} />
        </>
      );
    case 'unit':
      return <Toggle label="Coverage report" hint="Always on while the SonarQube gate is on." checked={!!st.coverage} onChange={(v) => set({ coverage: v })} />;
    case 'sonar':
      return (
        <>
          <Field label="Server">
            <Seg
              label="SonarQube server"
              value={st.server ?? 'cloud'}
              options={[
                { value: 'cloud', label: 'SonarQube Cloud' },
                { value: 'self-hosted', label: 'Own server' },
              ]}
              onChange={(v) => set({ server: v })}
            />
          </Field>
          <TextField label="Project key" mono value={st.projectKey ?? ''} placeholder="acme_storefront" onSave={(v) => set({ projectKey: v.trim() })} />
          {st.server !== 'self-hosted' && <TextField label="Organization key" mono value={st.organization ?? ''} placeholder="acme" onSave={(v) => set({ organization: v.trim() })} />}
          <Toggle label="Fail on the quality gate" hint="The stage waits for SonarQube's verdict and fails when the gate is red." checked={!!st.qualityGate} onChange={(v) => set({ qualityGate: v })} />
        </>
      );
    case 'e2e': {
      const browsers = st.browsers ?? ['chromium'];
      const toggleBrowser = (b: Browser) => set({ browsers: browsers.includes(b) ? browsers.filter((x) => x !== b) : [...browsers, b] });
      return (
        <>
          <Field label="Browsers">
            <div className="chips">
              {(['chromium', 'firefox', 'webkit'] as const).map((b) => (
                <button key={b} type="button" className="chip chip-sm" aria-pressed={browsers.includes(b)} onClick={() => toggleBrowser(b)}>
                  {b === 'webkit' ? 'WebKit' : b[0].toUpperCase() + b.slice(1)}
                </button>
              ))}
            </div>
          </Field>
          <Toggle label="Screenshots in light and dark" hint="Compares the home page with approved images." checked={!!st.visual} onChange={(v) => set({ visual: v })} />
          {st.visual && (
            <TextField
              label="Allowed change per screenshot"
              value={`${((st.maxDiffRatio ?? 0.001) * 100).toFixed(2).replace(/\.?0+$/, '')}%`}
              hint="Share of pixels that may differ."
              onSave={(v) => {
                const n = parseFloat(v.replace('%', ''));
                if (Number.isFinite(n) && n >= 0 && n <= 100) set({ maxDiffRatio: Math.round(n * 1000) / 100000 });
              }}
            />
          )}
          <Toggle label="Accessibility scan with axe" hint="WCAG 2.2 AA, in both themes." checked={!!st.a11y} onChange={(v) => set({ a11y: v })} />
        </>
      );
    }
    case 'build':
      return <p className="text-sm text-muted">Runs the project's build script with a relative base, so the same files work at the site root and under a pull request's preview folder. The files are kept for the deploy stages.</p>;
    case 'deploy':
      return (
        <>
          <Field label="Environment">
            <Seg
              label="Environment"
              value={(st.environment ?? 'staging') as 'preview' | 'staging'}
              options={[
                { value: 'preview', label: 'Preview' },
                { value: 'staging', label: 'Staging' },
              ]}
              onChange={(v) => set({ environment: v })}
            />
          </Field>
          {st.environment === 'preview' && <Toggle label="Remove when the pull request closes" hint="Adds a small cleanup workflow." checked={st.cleanup !== false} onChange={(v) => set({ cleanup: v })} />}
          <EnvUrl pl={pl} env={st.environment ?? 'staging'} act={act} />
        </>
      );
    case 'approval':
      return (
        <>
          <TextField label="Who approves" value={st.approvers ?? ''} placeholder="Team lead" hint="For the setup notes; you add the reviewers on GitHub." onSave={(v) => set({ approvers: v.trim() })} />
          <TextField label="GitHub environment" mono value={st.approvalEnvironment ?? ''} hint="Give it required reviewers on GitHub. The job waits there until one approves." onSave={(v) => set({ approvalEnvironment: v.trim() })} />
        </>
      );
    case 'release':
      return (
        <>
          <TextField
            label="Earlier releases to keep"
            value={String(st.keepReleases ?? 10)}
            hint="Rollback can go back to any of them."
            onSave={(v) => {
              const n = parseInt(v, 10);
              if (Number.isFinite(n)) set({ keepReleases: n });
            }}
          />
          <Toggle label="Tag the release on GitHub" hint="Creates a GitHub release named after the deploy." checked={!!st.githubRelease} onChange={(v) => set({ githubRelease: v })} />
          <Toggle label="One-click rollback" hint="Writes a workflow you run from the Actions tab." checked={pl.rollback} onChange={(v) => act((p) => M.updatePipeline(p, { rollback: v }))} />
          <EnvUrl pl={pl} env="production" act={act} />
        </>
      );
    case 'custom':
      return (
        <>
          <label className="block">
            <span className="label">Command</span>
            <CommandArea value={st.run ?? ''} onSave={(v) => set({ run: v })} />
          </label>
          <Toggle label="Install dependencies first" checked={st.installDeps !== false} onChange={(v) => set({ installDeps: v })} />
        </>
      );
  }
}

function CommandArea({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return <textarea className="input mono textarea" rows={4} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft !== value && onSave(draft)} />;
}

function EnvUrl({ pl, env, act }: { pl: Pipeline; env: EnvId; act: Act }) {
  const e = M.envFor(pl, env);
  return <TextField label={`${ENV_LABEL[env]} address (optional)`} value={e?.url ?? ''} placeholder="https://" hint="Shown on GitHub next to each deploy." onSave={(v) => act((p) => M.updateEnvironment(p, env, { url: v.trim().replace(/\/+$/, '') }))} />;
}

function StagePanel({ pl, s, stack, act, runsOn, problems, workflow, theme, onSelect }: { pl: Pipeline; s: Stage; stack: Stack; act: Act; runsOn: Set<RunsOn> | undefined; problems: PipelineProblem[]; workflow: WorkflowFile; theme: 'light' | 'dark'; onSelect: (s: PipelineSelection) => void }) {
  const [tab, setTab] = useState<'settings' | 'code'>('settings');
  const k = KINDS[s.kind];
  const before = s.needs.map((n) => M.byId(pl, n)).filter((x): x is Stage => !!x);
  const after = M.dependents(pl, s.id);
  const others = pl.stages.filter((x) => x.id !== s.id);
  const lines = workflow.content.split('\n');
  const start = workflow.jobLines[s.id];
  const ends = Object.values(workflow.jobLines).filter((l) => l > (start ?? 0)).sort((a, b) => a - b);
  const end = start ? (ends[0] ? ends[0] - 2 : lines.length) : 0;
  const snippet = start ? lines.slice(start - 1, end).join('\n') : '';
  const mine = problems.filter((p) => p.stage === s.id);

  return (
    <>
      <div className="insp-head">
        <StageIcon kind={s.kind} />
        <span className="font-semibold truncate grow">{s.name}</span>
        <span className={`badge ${s.enabled ? 'badge-ok' : ''}`}>{s.enabled ? runsOnLabel(runsOn, pl.triggers.branch) : 'off'}</span>
      </div>
      <div className="tabs insp-tabs" role="tablist" aria-label="Stage">
        <button type="button" role="tab" className="tab" aria-selected={tab === 'settings'} onClick={() => setTab('settings')}>
          Settings
        </button>
        <button type="button" role="tab" className="tab" aria-selected={tab === 'code'} onClick={() => setTab('code')}>
          Workflow code
        </button>
      </div>
      {tab === 'code' ? (
        <div className="insp-code">
          {snippet ? <ReadOnlyCode path={`job-${s.id}.yml`} value={snippet} theme={theme} label={`The ${s.name} job`} /> : <p className="text-sm text-muted p-4">This stage is off, so it is not in the workflow.</p>}
        </div>
      ) : (
        <div className="insp-body">
          {mine.map((p, i) => (
            <div key={i} className={`notice ${p.level === 'error' ? 'notice-bad' : 'notice-warn'}`} role={p.level === 'error' ? 'alert' : undefined}>
              {p.message}
            </div>
          ))}
          <p className="text-xs text-muted">{k.hint}</p>
          <TextField label="Name" value={s.name} onSave={(v) => v.trim() && act((p) => M.updateStage(p, s.id, { name: v.trim() }))} />
          <TextField label="Job id" mono value={s.id} hint="The job's key in the workflow." onSave={(v) => act((p) => M.renameStageId(p, s.id, v))} />
          <Toggle label={s.enabled ? 'On' : k.reserved ? 'Off: held for a later phase' : 'Off'} hint={s.enabled ? undefined : 'Left out of the workflow. Stages after it wait for what it waited for.'} checked={s.enabled} onChange={(v) => act((p) => M.updateStage(p, s.id, { enabled: v }))} />
          <StageSettingsForm pl={pl} s={s} stack={stack} act={act} />
          <Field label="Runs after" hint="Draw a line between stages on the canvas, or tick here.">
            <ul className="check-list">
              {others.map((o) => {
                const checked = s.needs.includes(o.id);
                const loop = !checked && M.dependsOn(pl, o.id, s.id);
                return (
                  <li key={o.id}>
                    <label className={loop ? 'text-dim' : ''} title={loop ? `${o.name} already runs after ${s.name}` : undefined}>
                      <input type="checkbox" checked={checked} disabled={loop} onChange={() => act((p) => (checked ? M.disconnect(p, o.id, s.id) : M.connect(p, o.id, s.id)))} /> {o.name}
                    </label>
                  </li>
                );
              })}
            </ul>
          </Field>
          {(before.length > 0 || after.length > 0) && (
            <Field label="Order">
              <div className="chips">
                {before.map((b) => (
                  <button key={b.id} type="button" className="btn btn-outline btn-sm" onClick={() => act((p) => M.swapStages(p, b.id, s.id))}>
                    Move before {b.name}
                  </button>
                ))}
                {after.map((a) => (
                  <button key={a.id} type="button" className="btn btn-outline btn-sm" onClick={() => act((p) => M.swapStages(p, s.id, a.id))}>
                    Move after {a.name}
                  </button>
                ))}
              </div>
            </Field>
          )}
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              act((p) => M.removeStage(p, s.id));
              onSelect(null);
            }}
          >
            Remove stage
          </button>
        </div>
      )}
    </>
  );
}

function PipelineSettings({ pl, act }: { pl: Pipeline; act: Act }) {
  const t = pl.triggers;
  const trig = (patch: Partial<Pipeline['triggers']>) => act((p) => M.updatePipeline(p, { triggers: { ...p.triggers, ...patch } }));
  return (
    <>
      <div className="insp-head">
        <span className="font-semibold grow">Pipeline settings</span>
      </div>
      <div className="insp-body">
        <TextField label="Workflow name" value={pl.name} onSave={(v) => v.trim() && act((p) => M.updatePipeline(p, { name: v.trim() }))} />
        <Field label="Starts on">
          <Toggle label="Pull requests" hint="Checks and a preview for each pull request." checked={t.pullRequest} onChange={(v) => trig({ pullRequest: v })} />
          <Toggle label={`Pushes to ${t.branch}`} hint="Staging, approval and release." checked={t.pushMain} onChange={(v) => trig({ pushMain: v })} />
          <Toggle label="Manual runs" hint="A Run workflow button on GitHub." checked={t.manual} onChange={(v) => trig({ manual: v })} />
        </Field>
        <TextField label="Main branch" mono value={t.branch} onSave={(v) => v.trim() && trig({ branch: v.trim() })} />
        <Field label="Package manager">
          <Seg<PackageManager>
            label="Package manager"
            value={pl.packageManager}
            options={[
              { value: 'npm', label: 'npm' },
              { value: 'pnpm', label: 'pnpm' },
              { value: 'yarn', label: 'Yarn' },
            ]}
            onChange={(v) => act((p) => M.updatePipeline(p, { packageManager: v }))}
          />
        </Field>
        <Field label="Node version">
          <Seg<NodeVersion>
            label="Node version"
            value={pl.node}
            options={[
              { value: '24', label: '24' },
              { value: '22', label: '22' },
              { value: '20', label: '20' },
            ]}
            onChange={(v) => act((p) => M.updatePipeline(p, { node: v }))}
          />
        </Field>
        <TextField label="AWS region" mono value={pl.awsRegion} onSave={(v) => act((p) => M.updatePipeline(p, { awsRegion: v.trim() }))} />
        <Toggle label="Write Terraform for AWS" hint="S3, CloudFront and an OIDC deploy role per environment, in infra/." checked={pl.terraform} onChange={(v) => act((p) => M.updatePipeline(p, { terraform: v }))} />
        <Toggle label="One-click rollback" hint="A workflow that puts an earlier production release back." checked={pl.rollback} onChange={(v) => act((p) => M.updatePipeline(p, { rollback: v }))} />
        <Field label="Environments">
          <ul className="env-list">
            {pl.environments.map((e) => (
              <li key={e.id}>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm grow">{ENV_LABEL[e.id]}</span>
                  <span className="text-xs text-muted">{e.runsOn === 'pr' ? 'each pull request' : `pushes to ${t.branch}`}</span>
                </div>
                <EnvUrl pl={pl} env={e.id} act={act} />
              </li>
            ))}
          </ul>
        </Field>
      </div>
    </>
  );
}

interface Props {
  pipeline: Pipeline;
  stack: Stack;
  selection: PipelineSelection;
  runsOn: Map<string, Set<RunsOn>>;
  problems: PipelineProblem[];
  workflow: WorkflowFile;
  theme: 'light' | 'dark';
  act: Act;
  onSelect: (s: PipelineSelection) => void;
}

export function PipelineInspector(p: Props) {
  const { pipeline: pl, selection } = p;
  let body: ReactNode;
  if (selection?.type === 'stage' && M.byId(pl, selection.id)) {
    const s = M.byId(pl, selection.id)!;
    body = <StagePanel key={s.id} pl={pl} s={s} stack={p.stack} act={p.act} runsOn={p.runsOn.get(s.id)} problems={p.problems} workflow={p.workflow} theme={p.theme} onSelect={p.onSelect} />;
  } else if (selection?.type === 'edge' && M.byId(pl, selection.from) && M.byId(pl, selection.to)) {
    const a = M.byId(pl, selection.from)!;
    const b = M.byId(pl, selection.to)!;
    body = (
      <>
        <div className="insp-head">
          <span className="font-semibold grow">Runs after</span>
        </div>
        <div className="insp-body">
          <p className="text-sm">
            <b>{b.name}</b> waits for <b>{a.name}</b> to pass. In the workflow, that is <code className="mono">needs: [{a.id}]</code> on the {b.id} job.
          </p>
          <div className="chips">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => p.act((x) => M.swapStages(x, a.id, b.id))}>
              Swap the two stages
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                p.act((x) => M.disconnect(x, a.id, b.id));
                p.onSelect(null);
              }}
            >
              Remove this link
            </button>
          </div>
          <p className="text-xs text-muted">Tip: select a link and press Delete to remove it.</p>
        </div>
      </>
    );
  } else body = <PipelineSettings pl={pl} act={p.act} />;
  return (
    <aside className="ws-right pinspector" aria-label="Inspector">
      {body}
    </aside>
  );
}
