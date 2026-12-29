import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconBack, IconCode, IconCopy, IconEye, IconPipeline, IconPlay, IconPlus, IconPointer, IconRedo, IconTrash, IconUndo } from '../components/Icons';
import { PreviewFrame, type FrameLayout, type RunPayload } from '../components/PreviewFrame';
import { findLibraryBlock } from '../lib/blocks/registry';
import type { Diagnostic } from '../lib/bundler';
import { CheckRunner, type CheckReport, type Theme } from '../lib/checks/a11y';
import { pageFilePath } from '../lib/page-model';
import { runtimeTarget } from '../lib/pinning';
import * as P from '../lib/project';
import { getPage, pageRoute, type Project } from '../lib/project';
import { useBuild } from '../lib/preview/useBuild';
import { describeStack, hasRouter, type WorkspaceView } from '../lib/stack';
import { entryFile } from '../lib/templates';
import { history, projectActions } from '../store/projects';
import { BlockPicker } from '../workspace/BlockPicker';
import { Pages, type PageAction } from '../workspace/Pages';
import { go } from '../store/route';
import { useUi } from '../store/ui';
import { Dock, type ConsoleLine, type DockTab } from '../workspace/Dock';
import { Inspector } from '../workspace/Inspector';
import { Layers, sectionTitle } from '../workspace/Layers';
import { insertionIndex, insertionY, isBlockDrag, readDrag, type DragItem } from '../workspace/dnd';
import { analyzeProject } from '../lib/graph/analyze';
import { galleryFiles } from '../lib/graph/gallery';
import { GraphPanel } from '../workspace/graph/GraphPanel';
import type { GraphSelection } from '../workspace/graph/GraphCanvas';

type StageTheme = 'light' | 'dark' | 'both';

export function Workspace({ project }: { project: Project }) {
  const appTheme = useUi((s) => s.theme);
  const target = runtimeTarget(project.stack);
  const entry = entryFile(project.stack);
  const build = useBuild(project.files, entry);

  const view: WorkspaceView = project.view ?? 'canvas';
  const setView = (v: WorkspaceView) => {
    projectActions.setView(project.id, v);
    // The graph needs the room: tuck away the checks panel, but keep the code drawer if it is open.
    if (v !== 'canvas') setDock((d) => (d.open && d.tab !== 'code' ? { ...d, open: false } : d));
  };
  const [graphSel, setGraphSel] = useState<GraphSelection>(null);
  const [pageName, setPageName] = useState('Home');
  const [picker, setPicker] = useState<{ at: number; where: 'above' | 'below' } | null>(null);
  const [, setHistoryTick] = useState(0);
  useEffect(() => history.subscribe(() => setHistoryTick((n) => n + 1)), []);
  const canUndo = history.canUndo(project.id);
  const canRedo = history.canRedo(project.id);
  const [focus, setFocus] = useState<{ id: string; nonce: number } | null>(null);
  const [stageTheme, setStageTheme] = useState<StageTheme>(appTheme);
  const [interact, setInteract] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [dock, setDock] = useState<{ open: boolean; tab: DockTab; height: number }>({ open: (project.view ?? 'canvas') === 'canvas', tab: 'a11y', height: 300 });
  const [file, setFile] = useState(() => pageFilePath(project.stack));
  const [reveal, setReveal] = useState<{ path: string; line: number; nonce: number } | null>(null);
  const [report, setReport] = useState<CheckReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [run, setRun] = useState<RunPayload | null>(null);
  const [checkId, setCheckId] = useState<number | null>(null);
  const [runtimeErrors, setRuntimeErrors] = useState<Diagnostic[]>([]);
  const [typeErrors, setTypeErrors] = useState<Diagnostic[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [layout, setLayout] = useState<FrameLayout>({ height: 0, blocks: [] });
  const [dragging, setDragging] = useState(false);
  const [dropAt, setDropAt] = useState<number | null>(null);
  const [lastMs, setLastMs] = useState<number | null>(null);
  const [renaming, setRenaming] = useState(false);
  const firstFrame = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);

  const themes: Theme[] = stageTheme === 'both' ? ['light', 'dark'] : [stageTheme];
  const runner = useMemo(
    () =>
      new CheckRunner((r) => {
        setReport(r);
        setChecking(false);
      }),
    [],
  );

  // A finished build starts a new run in every frame, with a fresh accessibility check.
  useEffect(() => {
    const r = build.result;
    if (!r || !r.ok) return;
    const id = runner.start(themes);
    runIdRef.current = id;
    setChecking(true);
    setRuntimeErrors([]);
    setRun({ id, code: r.code, css: r.css });
    setLastMs(r.ms);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.version]);

  // Changing which themes are shown re-runs the check without rebuilding.
  const themeKey = themes.join(',');
  const firstThemeKey = useRef(themeKey);
  useEffect(() => {
    if (firstThemeKey.current === themeKey) return;
    firstThemeKey.current = themeKey;
    if (!run) return;
    const id = runner.start(themes);
    setChecking(true);
    setCheckId(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeKey]);

  const runChecks = () => {
    if (!run) return;
    const id = runner.start(themes);
    setChecking(true);
    setCheckId(id);
    setDock((d) => ({ ...d, open: true, tab: 'a11y' }));
  };

  const page = getPage(project, pageName);
  useEffect(() => {
    if (page.name !== pageName) setPageName(page.name);
  }, [page.name, pageName]);
  const blocks = page.blocks;
  const pageHash = hasRouter(project.stack) ? `#${page.name === project.page.name ? '/' : (pageRoute(project, page.name)?.path ?? '/')}` : undefined;
  const selectedIndex = selected ? blocks.findIndex((b) => b.id === selected) : -1;
  const selectedBlock = selectedIndex >= 0 ? blocks[selectedIndex] : null;
  const labels = useMemo(() => blocks.map((b) => sectionTitle(b.component)), [blocks]);

  useEffect(() => {
    if (selected && !blocks.some((b) => b.id === selected)) setSelected(null);
  }, [blocks, selected]);

  // The graph is read from the code on every change, so code edits show up in it at once.
  const graph = useMemo(() => analyzeProject(project), [project.files, project.page, project.stack]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (graphSel?.type === 'node' && !graph.nodes.some((n) => n.id === graphSel.id)) setGraphSel(null);
    if (graphSel?.type === 'edge' && !graph.edges.some((e) => e.id === graphSel.id)) setGraphSel(null);
  }, [graph, graphSel]);

  // Live node previews: one extra bundle with the page swapped for a component picker, only while the graph shows.
  const galleryInput = useMemo(() => galleryFiles(project.files, project.stack, project.page), [project.files, project.stack, project.page]);
  const gallery = useBuild(galleryInput, entry, 450, view !== 'canvas');
  const galleryRun = useMemo<RunPayload | null>(() => (gallery.result?.ok ? { id: 100000 + gallery.version, code: gallery.result.code, css: gallery.result.css } : null), [gallery.version]); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useMemo(() => ({ run: galleryRun, target, theme: appTheme }), [galleryRun, target, appTheme]);

  // Selection stays in sync: a block on the Canvas is its component's node in the graph.
  const selectBlock = (id: string | null, fromCanvas = true) => {
    setSelected(id);
    const comp = id ? blocks.find((b) => b.id === id)?.component : null;
    if (comp) {
      setGraphSel({ type: 'node', id: `comp:${comp}` });
      if (fromCanvas) setFocus({ id: `comp:${comp}`, nonce: Date.now() });
    }
  };
  const selectInGraph = (sel: GraphSelection) => {
    setGraphSel(sel);
    if (sel?.type !== 'node') return;
    const node = graph.nodes.find((n) => n.id === sel.id);
    if (node?.kind === 'component') {
      const current = selected && blocks.find((b) => b.id === selected);
      if (!(current && current.component === node.component)) setSelected(blocks.find((b) => b.component === node.component)?.id ?? null);
    } else setSelected(null);
    if (node?.file && dock.open && dock.tab === 'code') {
      setFile(node.file);
      if (node.line) setReveal({ path: node.file, line: node.line, nonce: Date.now() });
    }
  };

  const insert = useCallback(
    (item: DragItem, index?: number) => {
      if (item.kind === 'move') {
        if (index != null) projectActions.move(project.id, item.blockId, index);
        setSelected(item.blockId);
        return;
      }
      const components = item.kind === 'library' ? (findLibraryBlock(item.id)?.sections ?? []) : [item.component];
      const at = index ?? (selectedIndex >= 0 ? selectedIndex + 1 : blocks.length);
      const ids = projectActions.insert(project.id, components, at, page.name);
      if (ids.length) {
        setSelected(ids[ids.length - 1]);
        setGraphSel({ type: 'node', id: `comp:${components[components.length - 1]}` });
      }
    },
    [project.id, selectedIndex, blocks.length, page.name],
  );

  const removeBlock = (id: string) => {
    const i = blocks.findIndex((b) => b.id === id);
    projectActions.remove(project.id, id);
    const next = blocks[i + 1] ?? blocks[i - 1];
    setSelected(next && next.id !== id ? next.id : null);
  };
  const duplicateBlock = (id: string) => {
    const copy = projectActions.duplicate(project.id, id);
    if (copy) setSelected(copy);
  };
  const undo = () => history.undo(project.id);
  const redo = () => history.redo(project.id);

  // Ctrl or Cmd+Z undoes, Shift+Z or Y redoes. Typing in a field or the code editor keeps its own undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, [contenteditable="true"], .monaco-editor') || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        if (history.undo(project.id)) e.preventDefault();
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        if (history.redo(project.id)) e.preventDefault();
      } else if (k === 'd' && selected) {
        e.preventDefault();
        duplicateBlock(selected);
      }
    };
    const onDel = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const t = e.target as HTMLElement | null;
      if (!selected || (t && t.closest('input, textarea, select, [contenteditable="true"], .monaco-editor, .react-flow'))) return;
      e.preventDefault();
      removeBlock(selected);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onDel);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onDel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, selected, blocks]);

  const pageAction = (a: PageAction): string | null => {
    const r =
      a.type === 'add'
        ? projectActions.page(project.id, (p) => P.addPage(p, a.pageType))
        : a.type === 'add-blank'
          ? projectActions.page(project.id, (p) => P.addPage(p, a.name, { route: a.route, path: a.path }))
          : a.type === 'rename'
            ? projectActions.page(project.id, (p) => P.renamePage(p, a.name, a.to, a.path))
            : a.type === 'delete'
              ? projectActions.page(project.id, (p) => P.deletePage(p, a.name))
              : a.type === 'move'
                ? projectActions.page(project.id, (p) => P.movePage(p, a.name, a.delta))
                : projectActions.page(project.id, (p) => P.enableRouter(p));
    if (r.error) return r.error;
    if ((a.type === 'add' || a.type === 'add-blank' || a.type === 'rename') && 'page' in r && r.page) {
      setPageName(r.page);
      setSelected(null);
    }
    if (a.type === 'delete' && a.name === pageName) setPageName('Home');
    return null;
  };

  const pagesPanel = <Pages project={project} current={page.name} onPick={(n) => (setPageName(n), setSelected(null))} onAction={pageAction} />;

  const openFile = (path: string) => {
    setFile(path);
    setDock((d) => ({ ...d, open: true, tab: 'code' }));
  };

  const onReveal = (path: string, line?: number) => {
    setFile(path);
    setDock((d) => ({ ...d, open: true, tab: 'code' }));
    setReveal({ path, line: line ?? 1, nonce: Date.now() });
  };

  const diagnostics = useMemo(() => {
    const bundle = build.result && !build.result.ok ? build.result.diagnostics : (build.result?.diagnostics ?? []).filter((d) => d.severity === 'warning');
    return [...bundle, ...runtimeErrors, ...typeErrors.filter((d) => d.severity === 'error')];
  }, [build.result, runtimeErrors, typeErrors]);

  const buildFailed = build.result && !build.result.ok;

  // Stage drag and drop: the iframe swallows drag events, so a layer covers it while dragging.
  const dropIndexFor = (clientY: number) => {
    const frame = firstFrame.current?.querySelector('iframe');
    if (!frame) return blocks.length;
    const top = frame.getBoundingClientRect().top;
    return insertionIndex(clientY - top, layout.blocks);
  };

  const frameEvents = (theme: Theme, primary: boolean) => ({
    onLayout: primary ? setLayout : undefined,
    onSelect: primary ? (i: number) => blocks[i] && selectBlock(blocks[i].id) : undefined,
    onAxe: (id: number, t: Theme, results: Parameters<CheckRunner['receive']>[2]) => runner.receive(id, t, results),
    onError: (e: { runId: number; message: string; stack?: string; kind: string }) => {
      if (e.kind === 'checks') {
        setChecking(false);
        return;
      }
      if (!primary && theme === 'dark') return;
      setRuntimeErrors((prev) => (prev.some((p) => p.message === e.message) ? prev : [...prev, { severity: 'error', source: 'runtime', message: e.message }]));
    },
    onConsole: primary
      ? (l: { level: string; text: string }) => setConsoleLines((prev) => [...prev.slice(-199), { ...l, at: Date.now() }])
      : undefined,
  });

  const stageEl = (
        <section className={`stage${view === 'split' ? ' stage-split' : ''}`} aria-label="Canvas">
          {view === 'split' && (
            <div className="pane-head stage-head">
              <span className="font-semibold text-sm">Canvas</span>
              <span className="grow" />
              <span className="text-xs text-muted">{selectedBlock ? `${sectionTitle(selectedBlock.component)} selected` : 'Nothing selected'}</span>
            </div>
          )}
          <div className="stage-tools">
            <div className="seg seg-sm" role="group" aria-label="Preview theme">
              {(['light', 'dark', 'both'] as const).map((t) => (
                <button key={t} type="button" aria-pressed={stageTheme === t} onClick={() => setStageTheme(t)}>
                  {t === 'both' ? 'Both' : t === 'light' ? 'Light' : 'Dark'}
                </button>
              ))}
            </div>
            <div className="seg seg-sm" role="group" aria-label="Pointer mode">
              <button type="button" aria-pressed={!interact} onClick={() => setInteract(false)} title="Click a block to select it">
                <IconPointer size={13} /> Select
              </button>
              <button type="button" aria-pressed={interact} onClick={() => setInteract(true)} title="Use the page like a visitor">
                <IconEye size={13} /> Try it
              </button>
            </div>
            <span className="text-xs text-muted hide-sm">React and library versions: {target === 'js' ? 'plain JavaScript' : target.replace('react', 'React ')}</span>
          </div>

            {selectedBlock && (
              <div className="sel-bar" role="toolbar" aria-label={`${sectionTitle(selectedBlock.component)} actions`}>
                <span className="text-sm font-medium truncate">{sectionTitle(selectedBlock.component)}</span>
                <span className="grow" />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicker({ at: selectedIndex, where: 'above' })}>
                  <IconPlus /> Insert above
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicker({ at: selectedIndex + 1, where: 'below' })}>
                  <IconPlus /> Insert below
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicateBlock(selectedBlock.id)} title="Ctrl or Cmd+D">
                  <IconCopy /> Duplicate
                </button>
                <button type="button" className="btn btn-ghost btn-sm text-bad" onClick={() => removeBlock(selectedBlock.id)} title="Delete key">
                  <IconTrash /> Delete
                </button>
              </div>
            )}
            <div className={`stage-frames${stageTheme === 'both' ? ' two' : ''}`}>
              {themes.map((t, i) => (
                <div key={t} className="browser card" ref={i === 0 ? firstFrame : undefined}>
                  <div className="browser-bar">
                    <span className="dot" style={{ color: 'var(--gc-bad)' }} />
                    <span className="dot" style={{ color: 'var(--gc-warn)' }} />
                    <span className="dot" style={{ color: 'var(--gc-ok)' }} />
                    <span className="mono text-xs text-muted" style={{ marginLeft: 8 }}>
                      localhost · {pageHash ? pageHash.slice(1) : '/'}
                    </span>
                    {stageTheme === 'both' && <span className="badge" style={{ marginLeft: 'auto' }}>{t === 'light' ? 'Light' : 'Dark'}</span>}
                  </div>
                  <div className="browser-page">
                    <PreviewFrame
                      target={target}
                      run={run}
                      theme={t}
                      checkId={checkId}
                      labels={labels}
                      selectable={!interact && !dragging}
                      selectedIndex={selectedIndex >= 0 ? selectedIndex : null}
                      autoHeight
                      minHeight={520}
                      title={`Live preview, ${t} theme`}
                      hash={pageHash}
                      {...frameEvents(t, i === 0)}
                    />
                    {blocks.length === 0 && !dragging && (
                      <div className="stage-empty">
                        <p className="font-semibold">Drag a block here</p>
                        <p className="text-sm text-muted">{page.name === 'Home' ? 'Start with the Home page, a Contact form or Email and password sign-in.' : `The ${page.name} page is empty. Add blocks from the left, or press Insert block.`}</p>
                        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 8, pointerEvents: 'auto' }} onClick={() => setPicker({ at: 0, where: 'below' })}>
                          <IconPlus /> Insert block
                        </button>
                      </div>
                    )}
                    {buildFailed && i === 0 && (
                      <div className="stage-error" role="alert">
                        <b>The code does not build yet.</b> The preview shows the last version that did. See Problems.
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {dragging && (
                <div
                  className="drop-layer"
                  onDragOver={(e) => {
                    if (!isBlockDrag(e)) return;
                    e.preventDefault();
                    setDropAt(dropIndexFor(e.clientY));
                  }}
                  onDragLeave={() => setDropAt(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const item = readDrag(e);
                    const index = dropIndexFor(e.clientY);
                    setDragging(false);
                    setDropAt(null);
                    if (item) insert(item, index);
                  }}
                >
                  {dropAt != null && <div className="drop-line" style={{ top: (firstFrame.current?.querySelector('iframe')?.offsetTop ?? 0) + (firstFrame.current?.offsetTop ?? 0) + insertionY(dropAt, layout.blocks) }} />}
                </div>
              )}
            </div>
        </section>
  );

  return (
    <div className="gc workspace">
      <header className="ws-header">
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Back to projects" onClick={() => go({ name: 'projects' })}>
          <IconBack />
        </button>
        <div className="flex col" style={{ minWidth: 0 }}>
          {renaming ? (
            <input
              className="input"
              style={{ height: 28 }}
              aria-label="Project name"
              defaultValue={project.name}
              autoFocus
              onBlur={(e) => {
                projectActions.rename(project.id, e.target.value);
                setRenaming(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') setRenaming(false);
              }}
            />
          ) : (
            <h1 className="ws-title-h">
              <button type="button" className="ws-title" title="Rename" onClick={() => setRenaming(true)}>
                {project.name} / {page.name} page
              </button>
            </h1>
          )}
          <span className="text-xs text-muted truncate">{describeStack(project.stack)}</span>
        </div>
        <div className="seg seg-sm" role="group" aria-label="History">
          <button type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl or Cmd+Z)">
            <IconUndo size={14} />
          </button>
          <button type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl or Cmd+Shift+Z)">
            <IconRedo size={14} />
          </button>
        </div>
        <div className="grow" />
        <span className="text-xs text-muted hide-sm">View as</span>
        <div className="seg" role="group" aria-label="Workspace view">
          {(['canvas', 'graph', 'split'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <div className="grow" />
        <span className={`badge hide-sm ${build.building ? '' : buildFailed ? 'badge-bad' : 'badge-ok'}`} role="status">
          <span className="dot" aria-hidden="true" />
          {build.building && !build.result ? 'Starting the bundler…' : build.building ? 'Building…' : buildFailed ? 'Build failed' : `Built in your browser · ${lastMs ?? 0} ms`}
        </span>
        <button type="button" className="btn btn-outline hide-sm" onClick={() => go({ name: 'pipeline', id: project.id })}>
          <IconPipeline />
          Pipeline
        </button>
        <button type="button" className={`btn ${dock.open && dock.tab === 'code' ? 'btn-primary' : 'btn-outline'}`} aria-pressed={dock.open && dock.tab === 'code'} onClick={() => setDock((d) => (d.open && d.tab === 'code' ? { ...d, open: false } : { ...d, open: true, tab: 'code' }))}>
          <IconCode />
          Code
        </button>
        <button type="button" className="btn btn-accent" onClick={runChecks} disabled={!run}>
          <IconPlay size={12} />
          Run checks
        </button>
      </header>

      <main className={`ws-body ws-${view}`}>
        {view === 'canvas' && (
          <>
            <Layers
              blocks={blocks}
              selected={selected}
              onSelect={(id) => selectBlock(id)}
              onDrop={(item, index) => insert(item, index)}
              onAdd={(item) => insert(item)}
              onDragState={setDragging}
              onRemove={removeBlock}
              onDuplicate={duplicateBlock}
              pageName={page.name}
              pages={pagesPanel}
            />

            {stageEl}

            <Inspector
              project={project}
              block={selectedBlock}
              index={selectedIndex}
              onProp={(name, value) => selected && projectActions.setProp(project.id, selected, name, value)}
              onMove={(to) => selected && projectActions.move(project.id, selected, to)}
              onRemove={() => selected && removeBlock(selected)}
              onDuplicate={() => selected && duplicateBlock(selected)}
              onOpenFile={openFile}
              pageName={page.name}
            />

          </>
        )}
        {view === 'split' && (
          <>
            {stageEl}

            <GraphPanel project={project} graph={graph} mode="split" selection={graphSel} focus={focus} preview={preview} colorMode={appTheme} onSelect={selectInGraph} onReveal={onReveal} onBlockAdded={(id) => selectBlock(id, false)} />
          </>
        )}
        {view === 'graph' && <GraphPanel project={project} graph={graph} mode="full" selection={graphSel} focus={focus} preview={preview} colorMode={appTheme} onSelect={selectInGraph} onReveal={onReveal} onBlockAdded={(id) => selectBlock(id, false)} />}
      </main>

      <BlockPicker
        open={picker != null}
        title={picker?.where === 'above' ? 'Insert a block above' : 'Insert a block below'}
        stack={project.stack}
        onClose={() => setPicker(null)}
        onPick={(b) => {
          const at = picker?.at ?? blocks.length;
          setPicker(null);
          insert({ kind: 'library', id: b.id }, at);
        }}
      />
      <Dock
        project={project}
        pageFile={pageFilePath(project.stack, page.name)}
        open={dock.open}
        tab={dock.tab}
        height={dock.height}
        file={file in project.files ? file : pageFilePath(project.stack, page.name)}
        theme={appTheme}
        report={report}
        checking={checking}
        diagnostics={diagnostics}
        consoleLines={consoleLines}
        reveal={reveal}
        onTab={(tab) => setDock((d) => ({ ...d, open: true, tab }))}
        onToggle={() => setDock((d) => ({ ...d, open: !d.open }))}
        onResize={(height) => setDock((d) => ({ ...d, height }))}
        onFile={setFile}
        onEdit={(path, value) => projectActions.editFile(project.id, path, value)}
        onMarkers={setTypeErrors}
        onReveal={onReveal}
        onClearConsole={() => setConsoleLines([])}
      />
    </div>
  );
}

