import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IconBack, IconCode, IconCopy, IconDownload, IconEye, IconPipeline, IconPlay, IconPlus, IconPointer, IconRedo, IconTrash, IconUndo } from '../components/Icons';
import { PreviewFrame, type FrameDrag, type FrameLayout, type FrameMark, type RunPayload } from '../components/PreviewFrame';
import { SECTIONS, findLibraryBlock } from '../lib/blocks/registry';
import type { Diagnostic } from '../lib/bundler';
import { CheckRunner, type CheckReport, type Theme } from '../lib/checks/a11y';
import { flatBlocks, pageFilePath, previewPageFile } from '../lib/page-model';
import { projectFileName, projectToJson } from '../lib/project-file';
import { exportFiles, folderName, runSteps } from '../lib/export';
import { Dialog } from '../components/Dialog';
import { prepareDownloads, saveFiles } from '../lib/download';
import { runtimeTarget } from '../lib/pinning';
import * as P from '../lib/project';
import { allPages, findBlock, getPage, isContainer, pageRoute, type Project } from '../lib/project';
import { useBuild } from '../lib/preview/useBuild';
import { describeStack, hasRouter, type WorkspaceView } from '../lib/stack';
import { entryFile } from '../lib/templates';
import { history, projectActions, useSaveStatus } from '../store/projects';
import { BlockPicker } from '../workspace/BlockPicker';
import { Pages, type PageAction } from '../workspace/Pages';
import { go } from '../store/route';
import { useUi } from '../store/ui';
import { Dock, type ConsoleLine, type DockTab } from '../workspace/Dock';
import { Inspector } from '../workspace/Inspector';
import { Layers, sectionTitle } from '../workspace/Layers';
import { dropTarget, isBlockDrag, readDrag, type DragItem, type DropTarget } from '../workspace/dnd';
import { analyzeProject } from '../lib/graph/analyze';
import { galleryFiles } from '../lib/graph/gallery';
import { GraphPanel } from '../workspace/graph/GraphPanel';
import type { GraphSelection } from '../workspace/graph/GraphCanvas';

type StageTheme = 'light' | 'dark' | 'both';

export function Workspace({ project }: { project: Project }) {
  const appTheme = useUi((s) => s.theme);
  const save = useSaveStatus();
  const target = runtimeTarget(project.stack);
  const entry = entryFile(project.stack);
  // The Canvas runs a copy of the page files with each block wrapped in a marker, so clicks and drags map to blocks.
  const canvasFiles = useMemo(() => {
    const files = { ...project.files };
    for (const pg of allPages(project)) {
      const path = pageFilePath(project.stack, pg.name);
      if (files[path] !== undefined && !(project.pageSyncError && project.pageSyncFile === path)) files[path] = previewPageFile(project.stack, files[path], pg);
    }
    return files;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.files, project.page, project.pages, project.stack, project.pageSyncError]);
  const build = useBuild(canvasFiles, entry);

  const view: WorkspaceView = project.view ?? 'canvas';
  const setView = (v: WorkspaceView) => {
    projectActions.setView(project.id, v);
    // The graph needs the room: tuck away the checks panel, but keep the code drawer if it is open.
    if (v !== 'canvas') setDock((d) => (d.open && d.tab !== 'code' ? { ...d, open: false } : d));
  };
  const [graphSel, setGraphSel] = useState<GraphSelection>(null);
  const [pageName, setPageName] = useState('Home');
  const [picker, setPicker] = useState<{ at: number; parent: string | null; title: string } | null>(null);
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
  const [drop, setDrop] = useState<DropTarget | null>(null);
  /** The block being moved by a drag, from Layers or on the page itself. */
  const moving = useRef<string | null>(null);
  const [editReq, setEditReq] = useState<{ id: string; prop: string; nonce: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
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
  const hashOf = (name: string) => (hasRouter(project.stack) ? `#${name === project.page.name ? '/' : (pageRoute(project, name)?.path ?? '/')}` : undefined);
  const pageHash = hashOf(page.name);
  const flat = useMemo(() => flatBlocks(blocks), [blocks]);
  const place = selected ? findBlock(blocks, selected) : null;
  const selectedBlock = place?.block ?? null;
  const selectedIndex = place?.index ?? -1;
  const containers = useMemo(() => new Set(flat.filter((b) => isContainer(b.component)).map((b) => b.id)), [flat]);
  const labels = useMemo(() => Object.fromEntries(flat.map((b) => [b.id, sectionTitle(b.component)])), [flat]);
  const textProps = useMemo(
    () =>
      Object.fromEntries(
        flat.map((b) => [b.id, Object.fromEntries((SECTIONS[b.component]?.props ?? []).filter((d) => d.kind === 'text').map((d) => [d.name, b.props[d.name] ?? d.default]))]),
      ),
    [flat],
  );
  const firstTextProp = (id: string) => {
    const b = flat.find((x) => x.id === id);
    return (SECTIONS[b?.component ?? '']?.props ?? []).find((d) => d.kind === 'text')?.name ?? null;
  };

  useEffect(() => {
    if (selected && !flat.some((b) => b.id === selected)) setSelected(null);
  }, [flat, selected]);
  // A block selected from Layers, the graph or a new insert scrolls into view on the stage.
  const scrollWanted = useRef(false);
  useEffect(() => {
    if (!scrollWanted.current || !selected) return;
    const box = layout.blocks.find((b) => b.id === selected);
    const frame = firstFrame.current?.querySelector('iframe');
    const stage = firstFrame.current?.closest('.stage') as HTMLElement | null;
    if (!box || !frame || !stage) return;
    scrollWanted.current = false;
    const top = frame.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop + box.top;
    if (top < stage.scrollTop + 40 || top + Math.min(box.height, 200) > stage.scrollTop + stage.clientHeight) stage.scrollTo({ top: Math.max(0, top - 80), behavior: 'smooth' });
  }, [selected, layout]);
  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 3500);
    return () => clearTimeout(t);
  }, [hint]);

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
  // Each page node in the graph opens the gallery at its own route; the Home route shows the switcher.
  const pageHashes = useMemo(() => Object.fromEntries(allPages(project).map((pg) => [pg.name, hashOf(pg.name)])), [project.files, project.stack, project.page.name, project.pages]); // eslint-disable-line react-hooks/exhaustive-deps
  const preview = useMemo(() => ({ run: galleryRun, target, theme: appTheme, pageHash: (n: string) => pageHashes[n] }), [galleryRun, target, appTheme, pageHashes]);

  // Selection stays in sync: a block on the Canvas is its component's node in the graph.
  const selectBlock = (id: string | null, fromCanvas = true) => {
    setSelected(id);
    scrollWanted.current = !fromCanvas;
    const comp = id ? flat.find((b) => b.id === id)?.component : null;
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
      const current = selected && flat.find((b) => b.id === selected);
      if (!(current && current.component === node.component)) setSelected(flat.find((b) => b.component === node.component)?.id ?? null);
    } else setSelected(null);
    if (node?.file && dock.open && dock.tab === 'code') {
      setFile(node.file);
      if (node.line) setReveal({ path: node.file, line: node.line, nonce: Date.now() });
    }
  };

  /** Where a new block goes when no place is given: inside a selected layout block, else after the selected block, else at the end. */
  const defaultTarget = (): { parent: string | null; index: number } => {
    if (place && isContainer(place.block.component)) return { parent: place.block.id, index: place.block.children?.length ?? 0 };
    if (place) return { parent: place.parent?.id ?? null, index: place.index + 1 };
    return { parent: null, index: blocks.length };
  };

  const insert = useCallback(
    (item: DragItem, at?: { parent: string | null; index: number }) => {
      if (item.kind === 'move') {
        if (at) projectActions.move(project.id, item.blockId, at.index, at.parent);
        setSelected(item.blockId);
        return;
      }
      const components = item.kind === 'library' ? (findLibraryBlock(item.id)?.sections ?? []) : [item.component];
      const where = at ?? defaultTarget();
      const ids = projectActions.insert(project.id, components, where.index, page.name, where.parent);
      if (ids.length) {
        scrollWanted.current = true;
        setSelected(ids[ids.length - 1]);
        setGraphSel({ type: 'node', id: `comp:${components[components.length - 1]}` });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [project.id, place, blocks.length, page.name],
  );

  const removeBlock = (id: string) => {
    const at = findBlock(blocks, id);
    projectActions.remove(project.id, id);
    const next = at ? (at.siblings[at.index + 1] ?? at.siblings[at.index - 1] ?? at.parent) : null;
    setSelected(next && next.id !== id ? next.id : null);
  };
  const duplicateBlock = (id: string) => {
    const copy = projectActions.duplicate(project.id, id);
    if (copy) setSelected(copy);
  };
  /** Moves the selected block up or down among the blocks next to it. */
  const nudge = (id: string, delta: -1 | 1) => {
    const at = findBlock(blocks, id);
    if (!at) return;
    const to = delta < 0 ? at.index - 1 : at.index + 2;
    if (to < 0 || to > at.siblings.length) return;
    projectActions.move(project.id, id, to, at.parent?.id ?? null);
  };
  const editText = (id: string) => {
    const prop = firstTextProp(id);
    if (prop) setEditReq({ id, prop, nonce: Date.now() });
    else setHint('This block has no text to edit on the page. Change it in the inspector.');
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
    const onNav = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.closest('input, textarea, select, [contenteditable="true"], .monaco-editor, .react-flow, [role="dialog"]') || t.isContentEditable)) return;
      if (!selected) return;
      if (e.key === 'Escape') {
        const at = findBlock(blocks, selected);
        setSelected(at?.parent?.id ?? null);
      } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        nudge(selected, e.key === 'ArrowUp' ? -1 : 1);
      } else if ((e.key === 'Enter' || e.key === 'F2') && !(t && t.closest('button, a'))) {
        e.preventDefault();
        editText(selected);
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
    window.addEventListener('keydown', onNav);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onDel);
      window.removeEventListener('keydown', onNav);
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

  // Stage drag and drop: the iframe swallows drag events, so a layer covers it while dragging from the side.
  const frameRect = () => firstFrame.current?.querySelector('iframe')?.getBoundingClientRect() ?? null;
  const targetAt = (x: number, y: number) => dropTarget(layout.blocks, containers, x, y, moving.current, layout.width ?? 0);
  const dropForClient = (clientX: number, clientY: number) => {
    const r = frameRect();
    return r ? targetAt(clientX - r.left, clientY - r.top) : { parent: null, index: blocks.length, mark: { top: 0, left: 0, width: 0, height: 0, kind: 'line' as const } };
  };

  // Dragging a block on the page itself: the frame reports the pointer, the studio decides where it lands.
  const onFrameDrag = (d: FrameDrag) => {
    if (d.phase === 'start') {
      moving.current = d.id;
      setSelected(d.id);
    }
    if (d.phase === 'start' || d.phase === 'move') {
      setDrop(targetAt(d.x, d.y));
      return;
    }
    const t = d.phase === 'end' ? targetAt(d.x, d.y) : null;
    moving.current = null;
    setDrop(null);
    if (t) insert({ kind: 'move', blockId: d.id }, { parent: t.parent, index: t.index });
  };
  const mark: FrameMark | null = drop ? drop.mark : null;

  const frameEvents = (theme: Theme, primary: boolean) => ({
    onLayout: primary ? setLayout : undefined,
    onSelect: primary ? (id: string | null) => id && selectBlock(id) : undefined,
    onDrag: primary ? onFrameDrag : undefined,
    onEditText: primary ? (e: { id: string; prop: string; value: string | null }) => e.value != null && projectActions.setProp(project.id, e.id, e.prop, e.value) : undefined,
    onNoText: primary ? () => setHint('Double-click a heading, a line of text or a button label to edit it here.') : undefined,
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
                {place?.parent && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(place.parent!.id)} title="Select the layout block it is in (Escape)">
                    {sectionTitle(place.parent.component)} ›
                  </button>
                )}
                <span className="text-sm font-medium truncate">{sectionTitle(selectedBlock.component)}</span>
                {(SECTIONS[selectedBlock.component]?.props ?? [])
                  .filter((d) => d.kind === 'choice')
                  .map((d) => (
                    <label key={d.name} className="sel-prop">
                      <span className="text-xs text-muted">{d.label}</span>
                      <select className="select select-sm" value={selectedBlock.props[d.name] ?? d.default} onChange={(e) => projectActions.setProp(project.id, selectedBlock.id, d.name, e.target.value)}>
                        {d.options!.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                <span className="grow" />
                {firstTextProp(selectedBlock.id) && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => editText(selectedBlock.id)} title="Or double-click the text (Enter)">
                    Edit text
                  </button>
                )}
                {isContainer(selectedBlock.component) && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicker({ at: selectedBlock.children?.length ?? 0, parent: selectedBlock.id, title: `Add a block inside ${sectionTitle(selectedBlock.component)}` })}>
                    <IconPlus /> Add inside
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicker({ at: selectedIndex, parent: place?.parent?.id ?? null, title: 'Insert a block above' })}>
                  <IconPlus /> Above
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicker({ at: selectedIndex + 1, parent: place?.parent?.id ?? null, title: 'Insert a block below' })}>
                  <IconPlus /> Below
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicateBlock(selectedBlock.id)} title="Ctrl or Cmd+D">
                  <IconCopy /> Duplicate
                </button>
                <button type="button" className="btn btn-ghost btn-sm text-bad" onClick={() => removeBlock(selectedBlock.id)} title="Delete key">
                  <IconTrash /> Delete
                </button>
              </div>
            )}
            {project.pageSyncError && (
              <div className="sync-bar" role="alert">
                <span className="text-sm">
                  <b>{project.pageSyncFile ?? 'The page file'} has code the Canvas cannot read,</b> so Canvas edits wait until it does. {project.pageSyncError}
                </span>
                <span className="flex gap-2">
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openFile(project.pageSyncFile ?? pageFilePath(project.stack, page.name))}>
                    <IconCode /> Fix it in code
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    title="Writes the block list between canvas:start and canvas:end again from the Canvas. The rest of the file stays."
                    onClick={() => {
                      const name = (project.pageSyncFile && project.pageSyncFile.match(/^src\/pages\/([A-Z]\w*)\./)?.[1]) ?? page.name;
                      projectActions.restorePage(project.id, name);
                    }}
                  >
                    Use the Canvas version
                  </button>
                </span>
              </div>
            )}
            {hint && (
              <p className="stage-hint text-xs" role="status">
                {hint}
              </p>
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
                      blockProps={textProps}
                      selectable={!interact && !dragging}
                      selectedId={selected}
                      mark={i === 0 ? mark : null}
                      editRequest={i === 0 ? editReq : null}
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
                        <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 8, pointerEvents: 'auto' }} onClick={() => setPicker({ at: 0, parent: null, title: 'Insert a block' })}>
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
                    setDrop(dropForClient(e.clientX, e.clientY));
                  }}
                  onDragLeave={() => setDrop(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    const item = readDrag(e);
                    const t = dropForClient(e.clientX, e.clientY);
                    setDragging(false);
                    setDrop(null);
                    moving.current = null;
                    if (item) insert(item, { parent: t.parent, index: t.index });
                  }}
                />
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
        <span className="text-xs text-muted hide-md">View as</span>
        <div className="seg" role="group" aria-label="Workspace view">
          {(['canvas', 'graph', 'split'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {v[0].toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
        <div className="grow" />
        <span className={`badge hide-sm ${save.state === 'error' ? 'badge-bad' : ''}`} role="status" title={save.message ?? (save.backend === 'indexeddb' ? 'Saved in this browser (IndexedDB)' : save.backend === 'localStorage' ? 'Saved in this browser (localStorage)' : undefined)}>
          {save.state === 'error' ? 'Not saved' : save.state === 'saving' ? 'Saving…' : save.backend === 'memory' ? 'Not saved after you close the tab' : 'Saved'}
        </span>
        <span className={`badge hide-sm ${build.building ? '' : buildFailed ? 'badge-bad' : 'badge-ok'}`} role="status">
          <span className="dot" aria-hidden="true" />
          {build.building && !build.result ? 'Starting the bundler…' : build.building ? 'Building…' : buildFailed ? 'Build failed' : `Built in your browser · ${lastMs ?? 0} ms`}
        </span>
        <button type="button" className="btn btn-outline hide-sm" aria-label="Pipeline" title="Pipeline" onClick={() => go({ name: 'pipeline', id: project.id })}>
          <IconPipeline />
          <span className="hide-md">Pipeline</span>
        </button>
        <button type="button" className="btn btn-outline" aria-label="Export" title="Download the code to run, or save the project as JSON" onPointerEnter={() => void prepareDownloads()} onClick={() => setExporting(true)}>
          <IconDownload />
          <span className="hide-md">Export</span>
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
              onSelect={(id) => selectBlock(id, false)}
              onDrop={(item, at) => insert(item, at)}
              onAdd={(item) => insert(item)}
              onDragState={(on, id) => {
                setDragging(on);
                moving.current = on ? (id ?? null) : null;
                if (!on) setDrop(null);
              }}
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
              onMove={(delta) => selected && nudge(selected, delta)}
              place={place}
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

      <Dialog
        open={exporting}
        title="Export this project"
        onClose={() => {
          setExporting(false);
          setExportNote(null);
        }}
        actions={
          <button type="button" className="btn btn-ghost" onClick={() => (setExporting(false), setExportNote(null))}>
            Close
          </button>
        }
      >
        <div className="export-options">
          <section className="export-option">
            <h3 className="font-semibold text-sm">Code to run</h3>
            <p className="text-sm text-muted">Every file in one folder, the same code as in the code drawer. It runs on its own, with no UI Studio needed:</p>
            <pre className="mono text-xs export-steps">{runSteps(project).join('\n')}</pre>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void saveFiles(exportFiles(project), `${folderName(project.name)}.zip`).then((o) => setExportNote(o === 'failed' ? 'Downloads are blocked here.' : o === 'declined' ? 'Cancelled.' : `Saved ${folderName(project.name)}.zip.`))}
            >
              <IconDownload /> Download code (.zip)
            </button>
          </section>
          <section className="export-option">
            <h3 className="font-semibold text-sm">Project file</h3>
            <p className="text-sm text-muted">Pages, blocks, code and settings in one JSON file. Import it on Projects, in this or another browser, to keep working.</p>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => void saveFiles({ [projectFileName(project.name)]: projectToJson(project) }, `${projectFileName(project.name)}.zip`).then((o) => setExportNote(o === 'failed' ? 'Downloads are blocked here.' : o === 'declined' ? 'Cancelled.' : `Saved ${projectFileName(project.name)}.`))}
            >
              <IconDownload /> Save as JSON
            </button>
          </section>
          {exportNote && (
            <p className="text-sm" role="status">
              {exportNote}
            </p>
          )}
        </div>
      </Dialog>
      <BlockPicker
        open={picker != null}
        title={picker?.title ?? 'Insert a block'}
        stack={project.stack}
        onClose={() => setPicker(null)}
        onPick={(b) => {
          const at = picker ? { parent: picker.parent, index: picker.at } : undefined;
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

