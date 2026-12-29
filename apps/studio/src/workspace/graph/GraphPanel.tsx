/** The Graph view, full size with its palette and inspector, or as the right half of Split. */
import { flatBlocks } from '../../lib/page-model';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { componentFiles } from '../../lib/graph/analyze';
import { addApi, addRoute, addStore, type WireResult } from '../../lib/graph/wiring';
import type { XY } from '../../lib/graph/layout';
import type { GraphEdge, ProjectGraph } from '../../lib/graph/types';
import type { Project } from '../../lib/project';
import { projectActions } from '../../store/projects';
import { GraphCanvas, type GraphSelection } from './GraphCanvas';
import { GraphInspector } from './GraphInspector';
import { GraphPalette, NewThingDialog, type NewThing, type PaletteItem } from './GraphPalette';
import type { PreviewData } from './GraphNodeCard';

export interface Notice {
  text: string;
  tone: 'ok' | 'bad';
  reveal?: { path: string; line?: number };
  at: number;
}

interface Props {
  project: Project;
  graph: ProjectGraph;
  mode: 'full' | 'split';
  selection: GraphSelection;
  focus: { id: string; nonce: number } | null;
  preview: PreviewData;
  colorMode: 'light' | 'dark';
  onSelect: (s: GraphSelection) => void;
  onReveal: (path: string, line?: number) => void;
  /** A block was added from the palette; the Canvas selects it. */
  onBlockAdded: (blockId: string) => void;
}

export function GraphPanel(props: Props) {
  return (
    <ReactFlowProvider>
      <GraphPanelInner {...props} />
    </ReactFlowProvider>
  );
}

const EMPTY: Record<string, XY> = {};

function GraphPanelInner({ project, graph, mode, selection, focus, preview, colorMode, onSelect, onReveal, onBlockAdded }: Props) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dialog, setDialog] = useState<{ type: NewThing['type']; at: XY | null; error: string | null } | null>(null);
  const [fitNonce, setFitNonce] = useState(0);
  const pageOrder = useMemo(() => [project.page, ...(project.pages ?? [])].flatMap((pg) => flatBlocks(pg.blocks).map((b) => b.component)), [project.page, project.pages]);
  const saved = project.graphPositions ?? EMPTY;

  // Good news fades after a few seconds; problems stay until you close them.
  useEffect(() => {
    if (notice?.tone !== 'ok') return;
    const t = setTimeout(() => setNotice((n) => (n === notice ? null : n)), 7000);
    return () => clearTimeout(t);
  }, [notice]);

  const say = useCallback((r: { error?: string; note?: string; reveal?: Notice['reveal'] }) => {
    if (r.error) setNotice({ text: r.error, tone: 'bad', reveal: r.reveal, at: Date.now() });
    else if (r.note) setNotice({ text: r.note, tone: 'ok', reveal: r.reveal, at: Date.now() });
  }, []);

  const onConnect = useCallback(
    (source: string, target: string) => {
      const r = projectActions.connect(project.id, source, target);
      say(r);
      if (!r.error) onSelect(null);
    },
    [project.id, say, onSelect],
  );

  const onRemoveEdge = useCallback(
    (edge: GraphEdge) => {
      const r = projectActions.disconnect(project.id, edge);
      say(r);
      if (!r.error) onSelect(null);
    },
    [project.id, say, onSelect],
  );

  const onOp = useCallback(
    (op: (p: Project) => WireResult, select?: string) => {
      const r = projectActions.graph(project.id, op);
      say(r);
      if (!r.error && select) onSelect(select.startsWith('event:') ? { type: 'node', id: select } : { type: 'edge', id: select });
    },
    [project.id, say, onSelect],
  );

  const onMoved = useCallback((pos: Record<string, XY>) => projectActions.setGraphPositions(project.id, pos), [project.id]);

  const add = (item: PaletteItem, at: XY | null) => {
    if (item.type === 'section') {
      const existed = componentFiles(project.files).some((c) => c.name === item.component);
      const ids = projectActions.insert(project.id, [item.component]);
      if (at && !existed) projectActions.setGraphPositions(project.id, { [`comp:${item.component}`]: at });
      say({ note: `Added ${item.component} to the end of the page${existed ? '' : ` and wrote src/blocks/${item.component}`}.` });
      if (ids[0]) onBlockAdded(ids[0]);
      return;
    }
    setDialog({ type: item.type, at, error: null });
  };

  const submitNew = (t: NewThing) => {
    const op = t.type === 'store' ? (p: Project) => addStore(p, t.name) : t.type === 'api' ? (p: Project) => addApi(p, t.name, t.method ?? 'GET', t.path ?? '') : (p: Project) => addRoute(p, t.name, t.path ?? '');
    const r = projectActions.graph(project.id, op);
    if (r.error) {
      setDialog((d) => (d ? { ...d, error: r.error! } : d));
      return;
    }
    const name = t.name.trim().replace(/[^A-Za-z0-9]/g, '');
    const id = t.type === 'store' ? `store:${name[0].toLowerCase()}${name.slice(1)}` : t.type === 'api' ? `api:${name}` : `route:${name}`;
    if (dialog?.at) projectActions.setGraphPositions(project.id, { [id]: dialog.at });
    setDialog(null);
    say(r);
    onSelect({ type: 'node', id });
  };

  const canvas = (
    <GraphCanvas
      graph={graph}
      pageOrder={pageOrder}
      saved={saved}
      selection={selection}
      preview={preview}
      colorMode={colorMode}
      focus={focus}
      fitNonce={fitNonce}
      onSelect={onSelect}
      onConnect={onConnect}
      onRemoveEdge={onRemoveEdge}
      onMoved={onMoved}
      onDropItem={(data, at) => {
        try {
          add(JSON.parse(data) as PaletteItem, at);
        } catch {
          /* not ours */
        }
      }}
      onProblem={(text) => setNotice({ text, tone: 'bad', at: Date.now() })}
      minimap={mode === 'full'}
    />
  );

  const noticeBar = notice && (
    <div className={`gnotice ${notice.tone === 'bad' ? 'is-bad' : 'is-ok'}`} role="status" aria-live="polite">
      <span>{notice.text}</span>
      {notice.reveal && (
        <button type="button" className="link-btn text-sm" onClick={() => onReveal(notice.reveal!.path, notice.reveal!.line)}>
          Show code
        </button>
      )}
      <button type="button" className="link-btn text-sm" onClick={() => setNotice(null)} aria-label="Dismiss">
        ×
      </button>
    </div>
  );

  const dialogEl = <NewThingDialog key={dialog?.type ?? 'none'} type={dialog?.type ?? null} stack={project.stack} error={dialog?.error ?? null} onSubmit={submitNew} onClose={() => setDialog(null)} />;

  if (mode === 'split') {
    return (
      <section className="graph-split" aria-label="Graph">
        <div className="pane-head">
          <span className="font-semibold text-sm">Graph</span>
          <span className="grow" />
          <span className="badge badge-primary">
            <span className="dot" aria-hidden="true" /> Selection synced
          </span>
        </div>
        <GraphInspector project={project} graph={graph} selection={selection} onReveal={onReveal} onRemoveEdge={onRemoveEdge} onSelect={onSelect} onOp={onOp} strip />
        <div className="graph-host">
          {canvas}
          {noticeBar}
        </div>
        {dialogEl}
      </section>
    );
  }

  return (
    <>
      <GraphPalette
        stack={project.stack}
        onAdd={(item) => add(item, null)}
        onTidy={() => {
          projectActions.resetGraphLayout(project.id);
          setFitNonce((n) => n + 1);
        }}
      />
      <section className="graph-full" aria-label="Graph">
        <div className="graph-host">
          {canvas}
          {noticeBar}
        </div>
      </section>
      <GraphInspector project={project} graph={graph} selection={selection} onReveal={onReveal} onRemoveEdge={onRemoveEdge} onSelect={onSelect} onOp={onOp} />
      {dialogEl}
    </>
  );
}
