/**
 * The graph canvas, on React Flow. Nodes and wires are read from the project's
 * code on every change; drawing a wire calls the wiring operations, which
 * write code; removing one does the reverse. Node positions are the only thing
 * the graph keeps for itself, and only for nodes you moved.
 */
import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Background, BackgroundVariant, ConnectionMode, Controls, MarkerType, MiniMap, Panel, ReactFlow, useReactFlow, type Edge, type EdgeChangeset, type NodeChangeset } from '@xyflow/react';
import { connectionProblem } from '../../lib/graph/wiring';
import { nodeHeight, NODE_WIDTH, placeNodes, type XY } from '../../lib/graph/layout';
import type { GraphEdge, ProjectGraph } from '../../lib/graph/types';
import { UsNode, type PreviewData, type UsFlowNode } from './GraphNodeCard';

const nodeTypes = { us: UsNode };

export const GRAPH_DRAG = 'application/x-ui-studio-graph';

export type GraphSelection = { type: 'node'; id: string } | { type: 'edge'; id: string } | null;

const EDGE_COLOR: Record<GraphEdge['kind'], string> = {
  renders: 'var(--gc-border-strong)',
  uses: 'var(--gc-sub)',
  loads: 'var(--gc-tool)',
  calls: 'var(--gc-tool)',
  submit: 'var(--gc-ctl)',
  onSuccess: 'var(--gc-fn)',
  via: 'var(--gc-human)',
  click: 'var(--gc-ctl)',
  opens: 'var(--gc-border-strong)',
};

interface Props {
  graph: ProjectGraph;
  pageOrder: string[];
  saved: Record<string, XY>;
  selection: GraphSelection;
  preview: PreviewData;
  colorMode: 'light' | 'dark';
  /** Changes when something outside the graph selected a node, so the graph scrolls to it. */
  focus: { id: string; nonce: number } | null;
  /** Bumps to fit the whole graph in view, e.g. after Tidy up. */
  fitNonce: number;
  onSelect: (s: GraphSelection) => void;
  onConnect: (source: string, target: string) => void;
  onRemoveEdge: (edge: GraphEdge) => void;
  onMoved: (positions: Record<string, XY>) => void;
  onDropItem: (data: string, at: XY) => void;
  onProblem: (message: string) => void;
  minimap?: boolean;
}

export function GraphCanvas(props: Props) {
  const { graph, pageOrder, saved, selection, preview, colorMode, focus, fitNonce, onSelect, onConnect, onRemoveEdge, onMoved, onDropItem, onProblem, minimap = true } = props;
  const rf = useReactFlow<UsFlowNode>();
  const placed = useMemo(() => placeNodes(graph, saved, pageOrder), [graph, saved, pageOrder]);
  const [dragPos, setDragPos] = useState<Record<string, XY>>({});
  const wrap = useRef<HTMLDivElement>(null);

  const selectedId = selection?.id ?? null;
  const related = useMemo(() => {
    const ids = new Set<string>();
    if (!selection) return ids;
    if (selection.type === 'node') {
      ids.add(selection.id);
      for (const e of graph.edges) if (e.source === selection.id || e.target === selection.id) ids.add(e.source).add(e.target).add(e.id);
    } else {
      const e = graph.edges.find((x) => x.id === selection.id);
      if (e) ids.add(e.id).add(e.source).add(e.target);
    }
    return ids;
  }, [selection, graph.edges]);

  const problemByFile = useMemo(() => new Map(graph.problems.map((p) => [p.file, p.message])), [graph.problems]);

  const nodes: UsFlowNode[] = useMemo(
    () =>
      graph.nodes.map((n) => ({
        id: n.id,
        type: 'us' as const,
        position: dragPos[n.id] ?? placed[n.id] ?? { x: 0, y: 0 },
        width: NODE_WIDTH,
        selected: selection?.type === 'node' && selection.id === n.id,
        ariaLabel: `${n.label}, ${n.badge || n.kind}`,
        data: {
          node: n,
          dim: related.size > 0 && !related.has(n.id),
          related: related.has(n.id) && selectedId !== n.id,
          preview: n.kind === 'component' || n.kind === 'page' ? preview : null,
          error: n.kind === 'component' && n.file ? (problemByFile.get(n.file) ?? null) : null,
        },
      })),
    [graph.nodes, placed, dragPos, selection, related, selectedId, preview, problemByFile],
  );

  const edges: Edge[] = useMemo(
    () =>
      graph.edges.map((e) => {
        const on = related.has(e.id);
        const color = EDGE_COLOR[e.kind];
        const isSel = selection?.type === 'edge' && selection.id === e.id;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          selected: isSel,
          animated: on && e.kind !== 'renders',
          label: on || e.kind === 'onSuccess' ? e.label : undefined,
          className: `gedge gedge-${e.origin}${related.size && !on ? ' is-dim' : ''}${isSel ? ' is-selected' : ''}`,
          style: { stroke: isSel ? 'var(--gc-primary)' : color, strokeWidth: isSel ? 2.5 : on ? 2 : 1.5, strokeDasharray: e.kind === 'renders' || e.kind === 'via' || e.kind === 'opens' ? '5 4' : undefined },
          markerEnd: { type: MarkerType.ArrowClosed, color: isSel ? 'var(--gc-primary)' : color, width: 16, height: 16 },
          ariaLabel: `${e.label} wire from ${e.source} to ${e.target}`,
          focusable: true,
        };
      }),
    [graph.edges, related, selection],
  );

  const onNodesChange = useCallback((changes: NodeChangeset<UsFlowNode>) => {
    // Keyboard selection (Tab to a node, then Enter or Space) arrives as a select change.
    const picked = changes.getByType('select').find((c) => c.selected);
    if (picked) onSelect({ type: 'node', id: picked.id });
    const moves = changes.getByType('position');
    if (!moves.length) return;
    setDragPos((prev) => {
      const next = { ...prev };
      for (const m of moves) if (m.position) next[m.id] = m.position;
      return next;
    });
  }, [onSelect]);

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<Edge>) => {
      const picked = changes.getByType('select').find((c) => c.selected);
      if (picked) onSelect({ type: 'edge', id: picked.id });
    },
    [onSelect],
  );

  // Commit dragged positions to the project once the drag ends.
  const onNodeDragStop = useCallback(
    (_: unknown, __: UsFlowNode, moved: UsFlowNode[]) => {
      const out: Record<string, XY> = {};
      for (const n of moved) out[n.id] = { x: Math.round(n.position.x), y: Math.round(n.position.y) };
      onMoved(out);
    },
    [onMoved],
  );

  // Once saved, the project's positions take over from the local drag state.
  useEffect(() => {
    setDragPos((prev) => {
      const keep = Object.fromEntries(Object.entries(prev).filter(([id, pos]) => !saved[id] || saved[id].x !== Math.round(pos.x) || saved[id].y !== Math.round(pos.y)));
      return Object.keys(keep).length === Object.keys(prev).length ? prev : keep;
    });
  }, [saved]);

  useEffect(() => {
    if (!focus) return;
    const pos = placed[focus.id];
    const n = graph.nodes.find((x) => x.id === focus.id);
    if (!pos || !n) return;
    void rf.setCenter(pos.x + NODE_WIDTH / 2, pos.y + nodeHeight(n) / 2, { zoom: Math.max(rf.getZoom(), 0.7), duration: 350 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.nonce]);

  useEffect(() => {
    if (fitNonce) void rf.fitView({ padding: 0.15, duration: 300 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitNonce]);

  const isValidConnection = useCallback(
    (c: { source: string | null; target: string | null }) => !!c.source && !!c.target && (!connectionProblem(graph, c.source, c.target) || !connectionProblem(graph, c.target, c.source)),
    [graph],
  );

  const onDrop = (e: DragEvent) => {
    const data = e.dataTransfer.getData(GRAPH_DRAG);
    if (!data) return;
    e.preventDefault();
    const at = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    onDropItem(data, { x: Math.round(at.x - NODE_WIDTH / 2), y: Math.round(at.y - 30) });
  };

  return (
    <div
      ref={wrap}
      className="graph-canvas"
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(GRAPH_DRAG)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
        }
      }}
      onDrop={onDrop}
      onKeyDown={(e) => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && selection?.type === 'edge' && !(e.target as HTMLElement).closest('input, textarea, [contenteditable]')) {
          const edge = graph.edges.find((x) => x.id === selection.id);
          if (edge) {
            e.preventDefault();
            onRemoveEdge(edge);
          }
        }
      }}
    >
      <ReactFlow<UsFlowNode>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        forceColorMode={colorMode}
        connectionMode={ConnectionMode.Loose}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onNodeClick={(_, n) => onSelect({ type: 'node', id: n.id })}
        onEdgeClick={(_, e) => onSelect({ type: 'edge', id: e.id })}
        onPaneClick={() => onSelect(null)}
        onConnect={(c) => c.source && c.target && onConnect(c.source, c.target)}
        onConnectEnd={(event, state) => {
          // Dropping a wire anywhere on a node counts, not only on its small handle.
          if (state.isValid === true || !state.fromNode) return;
          const point = 'changedTouches' in event ? event.changedTouches[0] : event;
          const under = point ? document.elementFromPoint(point.clientX, point.clientY)?.closest('.react-flow__node')?.getAttribute('data-id') : null;
          if (!under || under === state.fromNode.id) return;
          const p = connectionProblem(graph, state.fromNode.id, under) && connectionProblem(graph, under, state.fromNode.id);
          if (p) onProblem(connectionProblem(graph, state.fromNode.id, under)!);
          else onConnect(state.fromNode.id, under);
        }}
        isValidConnection={isValidConnection}
        deleteKeyCode={null}
        selectionKeyCode={null}
        multiSelectionKeyCode={null}
        fitView
        fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={1.75}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="var(--gc-border-strong)" />
        <Controls showInteractive={false} position="bottom-left" />
        {minimap && <MiniMap pannable zoomable position="bottom-right" nodeColor={() => 'var(--gc-surface-3)'} maskColor="color-mix(in srgb, var(--gc-bg) 60%, transparent)" />}
        {graph.nodes.length <= 2 && (
          <Panel position="top-center">
            <div className="graph-empty card">Add blocks on the Canvas or drag them from the left, then draw wires between nodes.</div>
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
}
