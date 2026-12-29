/**
 * The pipeline graph on React Flow. Each node is a stage (one GitHub Actions
 * job); each edge means "runs after" (a `needs:` entry). Drawing an edge adds
 * a dependency, Delete removes the selected one, and dragging from the palette
 * adds a stage where it is dropped.
 */
import '@xyflow/react/dist/style.css';
import { memo, useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { Background, BackgroundVariant, ConnectionMode, Controls, Handle, MarkerType, Position, ReactFlow, useReactFlow, type Edge, type EdgeChangeset, type Node, type NodeChangeset, type NodeProps } from '@xyflow/react';
import { KINDS, stageSummary } from '../lib/pipeline/catalog';
import { STAGE_WIDTH, placeStages, type XY } from '../lib/pipeline/layout';
import { connectProblem } from '../lib/pipeline/model';
import { TRIGGER_ID, type Pipeline, type RunsOn, type Stage, type StageKind } from '../lib/pipeline/types';

export const PIPELINE_DRAG = 'application/x-ui-studio-stage';

export type PipelineSelection = { type: 'stage'; id: string } | { type: 'edge'; from: string; to: string } | null;

type StageData = { stage: Stage; isReact: boolean; runsOn: Set<RunsOn> | undefined; problem: 'error' | 'warning' | null; dim: boolean };
type TriggerData = { label: string; detail: string };
type StageNode = Node<StageData, 'stage'>;
type TriggerNode = Node<TriggerData, 'trigger'>;
type FlowNode = StageNode | TriggerNode;

export function StageIcon({ kind, size = 24 }: { kind: StageKind; size?: number }) {
  const k = KINDS[kind];
  return (
    <span className="node-icon" aria-hidden="true" style={{ width: size, height: size, background: `color-mix(in srgb, ${k.color} 16%, transparent)`, color: k.color }}>
      {k.letter}
    </span>
  );
}

export function runsOnLabel(r: Set<RunsOn> | undefined, branch: string): string {
  if (!r || r.size === 0) return 'never runs';
  if (r.size === 2) return 'every run';
  return r.has('pr') ? 'pull requests' : branch;
}

function badgeFor(d: StageData): { text: string; cls: string } | null {
  const s = d.stage;
  if (!s.enabled) return { text: 'off', cls: '' };
  if (d.problem === 'error') return { text: 'fix', cls: 'badge-bad' };
  if (s.kind === 'approval') return { text: 'waits', cls: 'badge-warn' };
  if (d.runsOn?.size === 1) return { text: d.runsOn.has('pr') ? 'PR' : 'main', cls: 'badge-primary' };
  return null;
}

function StageNodeView({ data, selected }: NodeProps<StageNode>) {
  const s = data.stage;
  const badge = badgeFor(data);
  return (
    <div className={`pnode pnode-${s.kind}${selected ? ' is-selected' : ''}${s.enabled ? '' : ' is-off'}${data.problem ? ` has-${data.problem}` : ''}${data.dim ? ' is-dim' : ''}`}>
      <Handle type="target" position={Position.Left} className="gnode-handle" />
      <div className="pnode-head">
        <StageIcon kind={s.kind} />
        <span className="pnode-title">{s.name}</span>
        {badge && <span className={`badge gnode-badge ${badge.cls}`}>{badge.text}</span>}
      </div>
      <div className="pnode-detail mono">{s.enabled ? stageSummary(s.kind, s.settings, data.isReact) : 'left out of the workflow'}</div>
      <Handle type="source" position={Position.Right} className="gnode-handle" />
    </div>
  );
}

function TriggerNodeView({ data }: NodeProps<TriggerNode>) {
  return (
    <div className="ptrigger" title={data.detail}>
      <span className="font-semibold text-sm">{data.label}</span>
      <span className="text-xs text-muted">{data.detail}</span>
      <Handle type="source" position={Position.Right} className="gnode-handle" isConnectable={false} />
    </div>
  );
}

const nodeTypes = { stage: memo(StageNodeView), trigger: memo(TriggerNodeView) };

interface Props {
  pipeline: Pipeline;
  isReact: boolean;
  runsOn: Map<string, Set<RunsOn>>;
  problems: Map<string, 'error' | 'warning'>;
  selection: PipelineSelection;
  colorMode: 'light' | 'dark';
  fitNonce: number;
  onSelect: (s: PipelineSelection) => void;
  onConnect: (from: string, to: string) => void;
  onDisconnect: (from: string, to: string) => void;
  onMoved: (positions: Record<string, XY>) => void;
  onDropKind: (kind: StageKind, at: XY) => void;
  onProblem: (message: string) => void;
}

export function PipelineCanvas(p: Props) {
  const { pipeline: pl, selection, onSelect, onConnect, onDisconnect, onMoved, onDropKind, onProblem } = p;
  const rf = useReactFlow<FlowNode>();
  const placed = useMemo(() => placeStages(pl), [pl]);
  const [dragPos, setDragPos] = useState<Record<string, XY>>({});

  const t = pl.triggers;
  const triggerDetail = [t.pullRequest && 'pull request', t.pushMain && `push to ${t.branch}`, t.manual && 'manual'].filter(Boolean).join(' · ') || 'nothing starts it';

  const related = useMemo(() => {
    const ids = new Set<string>();
    if (selection?.type === 'stage') {
      ids.add(selection.id);
      for (const s of pl.stages) {
        if (s.id === selection.id) s.needs.forEach((n) => ids.add(n));
        if (s.needs.includes(selection.id)) ids.add(s.id);
      }
    }
    return ids;
  }, [selection, pl.stages]);

  const nodes: FlowNode[] = useMemo(() => {
    const out: FlowNode[] = [
      { id: TRIGGER_ID, type: 'trigger', position: dragPos[TRIGGER_ID] ?? placed[TRIGGER_ID] ?? { x: 0, y: 0 }, data: { label: 'Start', detail: triggerDetail }, selectable: false, draggable: true, ariaLabel: `Pipeline starts on ${triggerDetail}` },
    ];
    for (const s of pl.stages)
      out.push({
        id: s.id,
        type: 'stage',
        position: dragPos[s.id] ?? placed[s.id] ?? { x: 0, y: 0 },
        width: STAGE_WIDTH,
        selected: selection?.type === 'stage' && selection.id === s.id,
        ariaLabel: `${s.name} stage${s.enabled ? '' : ', off'}`,
        data: { stage: s, isReact: p.isReact, runsOn: p.runsOn.get(s.id), problem: p.problems.get(s.id) ?? null, dim: related.size > 0 && !related.has(s.id) },
      });
    return out;
  }, [pl.stages, placed, dragPos, selection, p.isReact, p.runsOn, p.problems, related, triggerDetail]);

  const edges: Edge[] = useMemo(() => {
    const out: Edge[] = [];
    for (const s of pl.stages) {
      if (!s.needs.length)
        out.push({ id: `${TRIGGER_ID}->${s.id}`, source: TRIGGER_ID, target: s.id, selectable: false, focusable: false, className: 'pedge-start', style: { stroke: 'var(--gc-border-strong)', strokeDasharray: '4 4' } });
      for (const n of s.needs) {
        const from = pl.stages.find((x) => x.id === n);
        const isSel = selection?.type === 'edge' && selection.from === n && selection.to === s.id;
        const off = !s.enabled || !from?.enabled;
        const on = related.has(s.id) && related.has(n) && selection?.type === 'stage' && (selection.id === s.id || selection.id === n);
        const color = isSel ? 'var(--gc-primary)' : on ? 'color-mix(in srgb, var(--gc-primary) 70%, var(--gc-border-strong))' : 'var(--gc-muted)';
        out.push({
          id: `${n}->${s.id}`,
          source: n,
          target: s.id,
          selected: isSel,
          focusable: true,
          ariaLabel: `${s.name} runs after ${from?.name ?? n}`,
          className: `pedge${related.size && !on ? ' is-dim' : ''}`,
          style: { stroke: color, strokeWidth: isSel ? 2.5 : on ? 2 : 1.5, strokeDasharray: off ? '5 4' : undefined },
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        });
      }
    }
    return out;
  }, [pl.stages, selection, related]);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<FlowNode>) => {
      const picked = changes.getByType('select').find((c) => c.selected && c.id !== TRIGGER_ID);
      if (picked) onSelect({ type: 'stage', id: picked.id });
      const moves = changes.getByType('position');
      if (!moves.length) return;
      setDragPos((prev) => {
        const next = { ...prev };
        for (const m of moves) if (m.position) next[m.id] = m.position;
        return next;
      });
    },
    [onSelect],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => {
      const picked = changes.getByType('select').find((c) => c.selected);
      if (!picked || picked.id.startsWith(TRIGGER_ID)) return;
      const [from, to] = picked.id.split('->');
      onSelect({ type: 'edge', from, to });
    },
    [onSelect],
  );

  useEffect(() => {
    setDragPos((prev) => {
      const keep = Object.fromEntries(Object.entries(prev).filter(([id, pos]) => !pl.positions[id] || pl.positions[id].x !== Math.round(pos.x) || pl.positions[id].y !== Math.round(pos.y)));
      return Object.keys(keep).length === Object.keys(prev).length ? prev : keep;
    });
  }, [pl.positions]);

  useEffect(() => {
    if (p.fitNonce) void rf.fitView({ padding: 0.06, duration: 300, maxZoom: 1, minZoom: 0.45 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.fitNonce]);

  // Delete or Backspace removes the selected link, wherever focus is (but not while typing).
  useEffect(() => {
    if (selection?.type !== 'edge') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const t = e.target as HTMLElement | null;
      if (t?.closest('input, textarea, select, [contenteditable], .monaco-editor')) return;
      e.preventDefault();
      onDisconnect(selection.from, selection.to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selection, onDisconnect]);

  const valid = useCallback((c: { source: string | null; target: string | null }) => !!c.source && !!c.target && c.source !== TRIGGER_ID && !connectProblem(pl, c.source, c.target), [pl]);

  const onDrop = (e: DragEvent) => {
    const kind = e.dataTransfer.getData(PIPELINE_DRAG) as StageKind;
    if (!kind || !KINDS[kind]) return;
    e.preventDefault();
    const at = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    onDropKind(kind, { x: Math.round(at.x - STAGE_WIDTH / 2), y: Math.round(at.y - 30) });
  };

  return (
    <div
      className="graph-canvas pipeline-canvas"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(PIPELINE_DRAG)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={onDrop}
    >
      <ReactFlow<FlowNode>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        forceColorMode={p.colorMode}
        connectionMode={ConnectionMode.Strict}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={(_, __, moved) => {
          const out: Record<string, XY> = {};
          for (const n of moved) out[n.id] = { x: Math.round(n.position.x), y: Math.round(n.position.y) };
          onMoved(out);
        }}
        onNodeClick={(_, n) => n.id !== TRIGGER_ID && onSelect({ type: 'stage', id: n.id })}
        onEdgeClick={(_, e) => {
          if (e.id.startsWith(TRIGGER_ID)) return;
          const [from, to] = e.id.split('->');
          onSelect({ type: 'edge', from, to });
        }}
        onPaneClick={() => onSelect(null)}
        onConnect={(c) => c.source && c.target && onConnect(c.source, c.target)}
        onConnectEnd={(event, state) => {
          // Dropping a wire anywhere on a stage counts, not only on its handle.
          if (state.isValid === true || !state.fromNode || state.fromNode.id === TRIGGER_ID) return;
          const point = 'changedTouches' in event ? event.changedTouches[0] : event;
          const under = point ? document.elementFromPoint(point.clientX, point.clientY)?.closest('.react-flow__node')?.getAttribute('data-id') : null;
          if (!under || under === state.fromNode.id || under === TRIGGER_ID) return;
          const why = connectProblem(pl, state.fromNode.id, under);
          if (why) onProblem(why);
          else onConnect(state.fromNode.id, under);
        }}
        isValidConnection={valid}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        fitView
        fitViewOptions={{ padding: 0.06, maxZoom: 1, minZoom: 0.45 }}
        minZoom={0.25}
        maxZoom={1.6}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--gc-border-strong)" />
        <Controls showInteractive={false} position="bottom-left" />
      </ReactFlow>
    </div>
  );
}
