import { useMemo, useState } from 'react';
import { CodeEditor } from '../components/CodeEditor';
import { IconChevron, IconDown, IconFile, IconUp } from '../components/Icons';
import type { Diagnostic } from '../lib/bundler';
import type { CheckItem, CheckReport } from '../lib/checks/a11y';
import { pageFilePath } from '../lib/page-model';
import type { Project } from '../lib/project';
import { ago } from '../lib/time';

export type DockTab = 'code' | 'a11y' | 'problems' | 'console';

export interface ConsoleLine {
  level: string;
  text: string;
  at: number;
}

interface Props {
  /** The page file the Canvas is editing, marked as synced. */
  pageFile?: string;
  project: Project;
  open: boolean;
  tab: DockTab;
  height: number;
  file: string;
  theme: 'light' | 'dark';
  report: CheckReport | null;
  checking: boolean;
  diagnostics: Diagnostic[];
  consoleLines: ConsoleLine[];
  reveal: { path: string; line: number; nonce: number } | null;
  onTab: (t: DockTab) => void;
  onToggle: () => void;
  onResize: (h: number) => void;
  onFile: (path: string) => void;
  onEdit: (path: string, value: string) => void;
  onMarkers: (d: Diagnostic[]) => void;
  onReveal: (path: string, line: number) => void;
  onClearConsole: () => void;
}

function FileTree({ files, current, onPick, pageFile }: { files: string[]; current: string; onPick: (p: string) => void; pageFile: string }) {
  const groups = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const f of files) {
      const dir = f.includes('/') ? f.slice(0, f.lastIndexOf('/')) : '';
      m.set(dir, [...(m.get(dir) ?? []), f]);
    }
    return [...m.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)));
  }, [files]);
  return (
    <nav className="file-tree" aria-label="Project files">
      {groups.map(([dir, list]) => (
        <div key={dir || 'root'}>
          <div className="file-dir mono">{dir || 'project'}</div>
          <ul>
            {list.sort().map((f) => (
              <li key={f}>
                <button type="button" className={`file-item mono${f === current ? ' sel' : ''}`} aria-current={f === current ? 'true' : undefined} onClick={() => onPick(f)}>
                  <IconFile size={13} />
                  <span className="truncate">{f.slice(dir ? dir.length + 1 : 0)}</span>
                  {f === pageFile && <span className="dot" style={{ color: 'var(--gc-primary)' }} title="Synced with the Canvas" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function A11yRow({ item }: { item: CheckItem }) {
  const [open, setOpen] = useState(false);
  const color = item.status === 'fail' ? 'var(--gc-bad)' : item.status === 'review' ? 'var(--gc-warn)' : 'var(--gc-ok)';
  return (
    <li className="check-row">
      <button type="button" className="check-main" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="dot" style={{ color }} aria-hidden="true" />
        <span className="grow">
          <span className={item.status === 'pass' ? '' : 'font-semibold'}>{item.title}</span>
          <span className="text-xs text-muted">
            {' '}
            · {item.status === 'fail' ? `${item.impact ?? 'issue'}` : item.status === 'review' ? 'needs review' : 'pass'} · {item.rule}
            {item.wcag.length ? ` · WCAG ${item.wcag.join(', ')}` : ''}
          </span>
        </span>
        {item.status !== 'pass' &&
          item.themes.map((t) => (
            <span key={t} className="badge">
              {t === 'light' ? 'Light' : 'Dark'}
            </span>
          ))}
        <span className="text-xs text-muted">
          {item.nodes.length} element{item.nodes.length === 1 ? '' : 's'}
        </span>
        <IconChevron className={open ? 'rot90' : ''} />
      </button>
      {open && (
        <div className="check-detail">
          {item.nodes.slice(0, 8).map((n, i) => (
            <div key={i} className="check-node">
              <code className="mono text-xs">{n.target}</code>
              {n.summary && <p className="text-xs text-muted">{n.summary}</p>}
            </div>
          ))}
          {item.helpUrl && (
            <a className="text-xs" href={item.helpUrl} target="_blank" rel="noreferrer">
              How to fix this rule
            </a>
          )}
        </div>
      )}
    </li>
  );
}

export function Dock(p: Props) {
  const [showPasses, setShowPasses] = useState(false);
  const files = Object.keys(p.project.files);
  const pageFile = p.pageFile ?? pageFilePath(p.project.stack);
  const fails = p.report?.items.filter((i) => i.status !== 'pass') ?? [];
  const passes = p.report?.items.filter((i) => i.status === 'pass') ?? [];
  const errors = p.diagnostics.filter((d) => d.severity === 'error').length;

  const startResize = (e: React.PointerEvent) => {
    const startY = e.clientY;
    const startH = p.height;
    const move = (ev: PointerEvent) => p.onResize(Math.max(160, Math.min(window.innerHeight - 160, startH + (startY - ev.clientY))));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const tabs: { id: DockTab; label: string }[] = [
    { id: 'code', label: 'Code' },
    { id: 'a11y', label: `Accessibility${p.report ? ` (${p.report.counts.fail + p.report.counts.review})` : ''}` },
    { id: 'problems', label: `Problems (${p.diagnostics.length})` },
    { id: 'console', label: `Console${p.consoleLines.length ? ` (${p.consoleLines.length})` : ''}` },
  ];

  return (
    <section className="dock" style={{ height: p.open ? p.height : 41 }} aria-label="Code and checks">
      {p.open && <div className="dock-resize" role="separator" aria-orientation="horizontal" aria-label="Resize panel" onPointerDown={startResize} />}
      <div className="dock-bar">
        <div className="tabs" role="tablist" aria-label="Panel">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={p.open && p.tab === t.id}
              onClick={() => {
                p.onTab(t.id);
              }}
            >
              {t.label}
              {t.id === 'problems' && errors > 0 && <span className="dot" style={{ color: 'var(--gc-bad)', marginLeft: 6 }} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div className="grow" />
        {p.tab === 'a11y' && p.open && (
          <span className="text-xs text-muted">
            {p.checking ? 'Checking…' : p.report ? `Checked ${ago(p.report.checkedAt)} · axe-core · ${p.report.themes.map((t) => (t === 'light' ? 'light' : 'dark')).join(' and ')}` : 'Waiting for the preview'}
          </span>
        )}
        {p.tab === 'code' && p.open && p.file === pageFile && (
          <span className={`text-xs ${p.project.pageSyncError ? 'text-warn' : 'text-muted'}`}>{p.project.pageSyncError ? 'The Canvas cannot read this file right now' : 'Synced with the Canvas'}</span>
        )}
        {p.tab === 'console' && p.open && p.consoleLines.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={p.onClearConsole}>
            Clear
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={p.open ? 'Collapse panel' : 'Expand panel'} aria-expanded={p.open} onClick={p.onToggle}>
          {p.open ? <IconDown /> : <IconUp />}
        </button>
      </div>
      {p.open && (
        <div className="dock-body">
          {/* The editor stays mounted while the panel is open, so undo history survives tab switches. */}
          <div className="dock-code" hidden={p.tab !== 'code'}>
            <FileTree files={files} current={p.file} onPick={p.onFile} pageFile={pageFile} />
            <div className="dock-editor">
              <div className="editor-path mono text-xs">
                {p.file}
                {p.project.pageSyncError && p.file === pageFile && <span className="text-warn"> · {p.project.pageSyncError}</span>}
              </div>
              <CodeEditor projectId={p.project.id} files={p.project.files} path={p.file} theme={p.theme} reveal={p.reveal} onChange={p.onEdit} onMarkers={p.onMarkers} />
            </div>
          </div>
          {p.tab === 'a11y' && (
            <div className="dock-scroll">
              {!p.report && <p className="text-sm text-muted p-4">{p.checking ? 'Running axe-core in the preview…' : 'Results show here once the preview has built.'}</p>}
              {p.report && (
                <>
                  {fails.length === 0 ? (
                    <p className="text-sm p-4">
                      <span className="text-ok font-semibold">No accessibility problems found</span>
                      <span className="text-muted"> in {p.report.themes.join(' and ')} theme. Colour contrast, labels, names and roles were checked against WCAG 2.2 AA.</span>
                    </p>
                  ) : (
                    <ul className="checks">{fails.map((i) => <A11yRow key={`${i.status}:${i.rule}`} item={i} />)}</ul>
                  )}
                  <button type="button" className="link-btn text-xs" style={{ margin: '8px 16px' }} aria-expanded={showPasses} onClick={() => setShowPasses(!showPasses)}>
                    {showPasses ? 'Hide' : 'Show'} {passes.length} passing rules
                  </button>
                  {showPasses && <ul className="checks">{passes.map((i) => <A11yRow key={`pass:${i.rule}`} item={i} />)}</ul>}
                </>
              )}
            </div>
          )}
          {p.tab === 'problems' && (
            <div className="dock-scroll">
              {p.diagnostics.length === 0 ? (
                <p className="text-sm text-muted p-4">No problems. The project builds, runs and type-checks.</p>
              ) : (
                <ul className="checks">
                  {p.diagnostics.map((d, i) => (
                    <li key={i} className="check-row">
                      <button type="button" className="check-main" onClick={() => d.file && p.onReveal(d.file, d.line ?? 1)}>
                        <span className="dot" style={{ color: d.severity === 'error' ? 'var(--gc-bad)' : 'var(--gc-warn)' }} aria-hidden="true" />
                        <span className="grow">
                          <span className="font-medium">{d.message}</span>
                          <span className="text-xs text-muted">
                            {' '}
                            · {d.source === 'types' ? 'TypeScript' : d.source === 'bundle' ? 'build' : 'runtime'}
                          </span>
                        </span>
                        {d.file && (
                          <span className="mono text-xs text-muted">
                            {d.file}
                            {d.line ? `:${d.line}` : ''}
                          </span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {p.tab === 'console' && (
            <div className="dock-scroll console">
              {p.consoleLines.length === 0 ? (
                <p className="text-sm text-muted p-4">Nothing logged yet. console.log in your code shows here.</p>
              ) : (
                p.consoleLines.map((l, i) => (
                  <div key={i} className={`console-line ${l.level}`}>
                    <span className="mono text-xs">{l.text}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
