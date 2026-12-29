/** Details for the selected node or wire, with the code it stands for. */
import type { Project } from '../../lib/project';
import type { GraphEdge, ProjectGraph } from '../../lib/graph/types';
import { IconCode, IconTrash } from '../../components/Icons';
import { KIND, NodeIcon } from './GraphNodeCard';
import type { GraphSelection } from './GraphCanvas';

const EDGE_TEXT: Record<GraphEdge['kind'], string> = {
  renders: 'The page renders this component. It is the list the Canvas keeps in sync.',
  uses: 'The component reads this store.',
  loads: 'The component loads data from this call when it mounts.',
  calls: 'This calls the API, for example when the form is submitted.',
  submit: 'The form fires its submit event.',
  onSuccess: 'After the call succeeds, this step runs with the data it returned.',
  via: 'The call goes through the project’s HTTP client.',
};

const ORIGIN_TEXT: Record<GraphEdge['origin'], string> = {
  page: 'From the page. Removing it takes the block off the page; its file stays.',
  region: 'Written by the graph, between graph:start and graph:end. You can remove it here or in the code.',
  code: 'Found in your own code. Change the code to change it.',
};

function codeLine(project: Project, file?: string, line?: number): string | null {
  if (!file || !line) return null;
  return project.files[file]?.split('\n')[line - 1]?.trim() ?? null;
}

function FileLink({ file, line, onReveal }: { file?: string; line?: number; onReveal: (path: string, line?: number) => void }) {
  if (!file) return null;
  return (
    <button type="button" className="link-btn mono text-xs" onClick={() => onReveal(file, line)}>
      {file}
      {line ? `:${line}` : ''}
    </button>
  );
}

interface Props {
  project: Project;
  graph: ProjectGraph;
  selection: GraphSelection;
  onReveal: (path: string, line?: number) => void;
  onRemoveEdge: (edge: GraphEdge) => void;
  onSelect: (s: GraphSelection) => void;
  /** Compact strip for the Split view instead of a side panel. */
  strip?: boolean;
}

export function GraphInspector({ project, graph, selection, onReveal, onRemoveEdge, onSelect, strip }: Props) {
  const node = selection?.type === 'node' ? graph.nodes.find((n) => n.id === selection.id) : undefined;
  const edge = selection?.type === 'edge' ? graph.edges.find((e) => e.id === selection.id) : undefined;
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;

  if (strip) {
    if (!node && !edge) return <div className="gstrip text-xs text-muted">Select a node or a wire. Drag from a node’s edge to another node to wire them.</div>;
    return (
      <div className="gstrip" role="region" aria-label="Graph selection">
        {node && (
          <>
            <NodeIcon node={node} />
            <b className="text-sm">{node.label}</b>
            <span className="badge">{node.badge || KIND[node.kind].name}</span>
            <span className="text-xs text-muted truncate">{node.detail.join(' · ')}</span>
            <span className="grow" />
            {node.file && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onReveal(node.file!, node.line)}>
                <IconCode size={13} /> Code
              </button>
            )}
          </>
        )}
        {edge && (
          <>
            <span className="text-sm">
              <b>{name(edge.source)}</b> {edge.label} <b>{name(edge.target)}</b>
            </span>
            <span className={`badge ${edge.origin === 'region' ? 'badge-primary' : ''}`}>{edge.origin === 'region' ? 'graph wire' : edge.origin === 'page' ? 'page' : 'your code'}</span>
            <span className="grow" />
            {edge.file && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onReveal(edge.file!, edge.line)}>
                <IconCode size={13} /> Code
              </button>
            )}
            {edge.origin !== 'code' && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onRemoveEdge(edge)}>
                <IconTrash size={13} /> Remove wire
              </button>
            )}
          </>
        )}
      </div>
    );
  }

  if (edge) {
    const line = codeLine(project, edge.file, edge.line);
    return (
      <aside className="ws-right" aria-label="Wire details">
        <div className="insp-head">
          <span className="font-semibold">Wire</span>
          <span className={`badge ${edge.origin === 'region' ? 'badge-primary' : ''}`} style={{ marginLeft: 'auto' }}>
            {edge.origin === 'region' ? 'Graph wire' : edge.origin === 'page' ? 'Page' : 'Your code'}
          </span>
        </div>
        <div className="insp-body">
          <p className="text-sm">
            <button type="button" className="link-btn" onClick={() => onSelect({ type: 'node', id: edge.source })}>
              {name(edge.source)}
            </button>{' '}
            {edge.label}{' '}
            <button type="button" className="link-btn" onClick={() => onSelect({ type: 'node', id: edge.target })}>
              {name(edge.target)}
            </button>
          </p>
          <p className="text-sm text-muted">{EDGE_TEXT[edge.kind]}</p>
          <p className="text-xs text-muted">{ORIGIN_TEXT[edge.origin]}</p>
          {edge.via.length > 0 && (
            <div>
              <span className="label">In</span>
              <span className="text-sm">{edge.via.join(', ')}</span>
            </div>
          )}
          {line && (
            <div>
              <span className="label">Code</span>
              <pre className="code-view gcode">{line}</pre>
              <FileLink file={edge.file} line={edge.line} onReveal={onReveal} />
            </div>
          )}
          {edge.origin !== 'code' ? (
            <button type="button" className="btn btn-outline" onClick={() => onRemoveEdge(edge)}>
              <IconTrash size={14} /> Remove wire
            </button>
          ) : (
            edge.file && (
              <button type="button" className="btn btn-outline" onClick={() => onReveal(edge.file!, edge.line)}>
                <IconCode size={14} /> Show in code
              </button>
            )
          )}
        </div>
      </aside>
    );
  }

  if (!node) {
    const counts = (['component', 'store', 'api', 'route'] as const).map((k) => [k, graph.nodes.filter((n) => n.kind === k).length] as const);
    return (
      <aside className="ws-right" aria-label="Graph details">
        <div className="insp-head">
          <span className="font-semibold">Project graph</span>
        </div>
        <div className="insp-body">
          <p className="text-sm text-muted">Every node and wire is read from your code. Drawing a wire writes code; removing one takes it out again.</p>
          <ul className="wiring">
            {counts.map(([k, c]) => (
              <li key={k}>
                <b>{c}</b> {({ component: ['component', 'components'], store: ['store', 'stores'], api: ['API call', 'API calls'], route: ['route', 'routes'] } as const)[k][c === 1 ? 0 : 1]}
              </li>
            ))}
            <li>
              <b>{graph.edges.length}</b> wires, {graph.edges.filter((e) => e.origin === 'region').length} written by the graph
            </li>
          </ul>
          {graph.problems.length > 0 && (
            <div role="alert">
              <span className="label">Needs a look</span>
              <ul className="wiring">
                {graph.problems.map((p, i) => (
                  <li key={i} className="text-sm" style={{ color: 'var(--gc-warn)' }}>
                    {p.message} <FileLink file={p.file} onReveal={onReveal} />
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <span className="label">How to wire</span>
            <ul className="wiring text-sm text-muted">
              <li>Component to a store: the component reads it.</li>
              <li>Component to an API call: it loads (GET) or calls it.</li>
              <li>API call to a store or route: after it succeeds, save the data or go there.</li>
              <li>Page to a component: put the block on the page.</li>
            </ul>
          </div>
        </div>
      </aside>
    );
  }

  const wires = graph.edges.filter((e) => e.source === node.id || e.target === node.id);
  const block = node.component ? project.page.blocks.find((b) => b.component === node.component) : undefined;
  return (
    <aside className="ws-right" aria-label="Node details">
      <div className="insp-head">
        <NodeIcon node={node} />
        <span className="font-semibold truncate">{node.label}</span>
        <span className="badge" style={{ marginLeft: 'auto' }}>
          {node.badge || KIND[node.kind].name}
        </span>
      </div>
      <div className="insp-body">
        <div>
          <span className="label">{KIND[node.kind].name}</span>
          {node.detail.map((d, i) => (
            <div key={i} className="mono text-xs">
              {d}
            </div>
          ))}
          {node.kind === 'component' && <div className="text-sm">{block ? `On the page${project.page.blocks.filter((b) => b.component === node.component).length > 1 ? ', more than once' : ''}` : 'Not on the page. Wire the page to it to add it.'}</div>}
        </div>
        {node.file && (
          <div>
            <span className="label">File</span>
            <FileLink file={node.file} line={node.line} onReveal={onReveal} />
          </div>
        )}
        {block && Object.keys(block.props).length > 0 && (
          <div>
            <span className="label">Props on the page</span>
            <ul className="wiring">
              {Object.entries(block.props).map(([k, v]) => (
                <li key={k} className="text-xs">
                  <span className="mono">{k}</span>: {v}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <span className="label">Wires</span>
          {wires.length === 0 ? (
            <p className="text-sm text-muted">None yet. Drag from this node’s right edge to another node.</p>
          ) : (
            <ul className="wiring">
              {wires.map((e) => (
                <li key={e.id}>
                  <button type="button" className="link-btn text-sm" onClick={() => onSelect({ type: 'edge', id: e.id })}>
                    {e.source === node.id ? `${e.label} ${name(e.target)}` : `${name(e.source)} ${e.label}`}
                  </button>{' '}
                  <span className="text-xs text-muted">{e.origin === 'region' ? 'graph' : e.origin === 'page' ? 'page' : 'code'}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {node.file && (
          <button type="button" className="btn btn-outline" onClick={() => onReveal(node.file!, node.line)}>
            <IconCode size={14} /> Open code
          </button>
        )}
      </div>
    </aside>
  );
}
