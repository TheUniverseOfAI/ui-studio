/** One node on the graph, in the GraphCanvas node style. Component and page nodes carry a small live preview. */
import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { PreviewFrame, type RunPayload } from '../../components/PreviewFrame';
import { PAGE_PREVIEW } from '../../lib/graph/gallery';
import type { GraphNode, NodeKind } from '../../lib/graph/types';
import type { RuntimeTarget } from '../../lib/pinning';

export const KIND: Record<NodeKind, { letter: string; color: string; name: string }> = {
  page: { letter: 'P', color: 'var(--gc-tool)', name: 'Page' },
  component: { letter: 'C', color: 'var(--gc-llm)', name: 'Component' },
  event: { letter: 'E', color: 'var(--gc-ctl)', name: 'Event' },
  api: { letter: 'A', color: 'var(--gc-tool)', name: 'API call' },
  client: { letter: 'H', color: 'var(--gc-human)', name: 'HTTP client' },
  store: { letter: 'S', color: 'var(--gc-sub)', name: 'Store' },
  route: { letter: 'R', color: 'var(--gc-fn)', name: 'Route' },
  connector: { letter: 'X', color: 'var(--gc-human)', name: 'Connector' },
};

export const kindLetter = (n: Pick<GraphNode, 'kind' | 'badge'>) => (n.kind === 'api' && (n.badge === 'query' || n.badge === 'mutation') ? 'Q' : KIND[n.kind].letter);

export interface PreviewData {
  run: RunPayload | null;
  target: RuntimeTarget;
  theme: 'light' | 'dark';
  /** Address hash that opens a page, e.g. #/pricing, for projects with a router. */
  pageHash?: (page: string) => string | undefined;
}

export type UsNodeData = {
  node: GraphNode;
  dim: boolean;
  related: boolean;
  preview: PreviewData | null;
  error: string | null;
};

export type UsFlowNode = Node<UsNodeData, 'us'>;

export function NodeIcon({ node }: { node: Pick<GraphNode, 'kind' | 'badge'> }) {
  const c = KIND[node.kind].color;
  return (
    <span className="node-icon" aria-hidden="true" style={{ background: `color-mix(in srgb, ${c} 16%, transparent)`, color: c }}>
      {kindLetter(node)}
    </span>
  );
}

function UsNodeView({ data, selected }: NodeProps<UsFlowNode>) {
  const { node, dim, related, preview, error } = data;
  const withPreview = (node.kind === 'component' || node.kind === 'page') && preview;
  return (
    <div className={`gnode gnode-${node.kind}${selected ? ' is-selected' : ''}${related ? ' is-related' : ''}${dim ? ' is-dim' : ''}`} title={node.file}>
      <Handle type="target" position={Position.Left} className="gnode-handle" />
      <div className="gnode-head">
        <NodeIcon node={node} />
        <span className="gnode-title">{node.label}</span>
        {node.badge && <span className={`badge gnode-badge${node.badge === 'not on page' ? ' badge-warn' : ''}`}>{node.badge}</span>}
      </div>
      {withPreview && (
        <div className="gnode-preview">
          <PreviewFrame
            className="gnode-frame"
            target={preview.target}
            run={preview.run}
            theme={preview.theme}
            check={false}
            gallery={node.kind === 'page' ? PAGE_PREVIEW : node.component}
            hash={node.kind === 'page' ? preview.pageHash?.(node.label) : undefined}
            title={`Live preview of ${node.label}`}
          />
          {!preview.run && <span className="gnode-preview-note">Building…</span>}
        </div>
      )}
      {node.detail.filter(Boolean).length > 0 && (
        <div className="gnode-detail mono">
          {node.detail.map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
      )}
      {error && <div className="gnode-error">{error}</div>}
      <Handle type="source" position={Position.Right} className="gnode-handle" />
    </div>
  );
}

export const UsNode = memo(UsNodeView);
