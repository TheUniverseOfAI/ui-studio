import { useEffect, useState } from 'react';
import { SECTIONS } from '../lib/blocks/registry';
import { gen } from '../lib/codegen';
import { blockFilePath, flatBlocks, pageFilePath, type BlockInstance } from '../lib/page-model';
import { pinnedPackages } from '../lib/pinning';
import type { Project } from '../lib/project';
import { describeStack } from '../lib/stack';
import { IconCode, IconCopy, IconDown, IconTrash, IconUp } from '../components/Icons';
import { getPage, isContainer, type BlockPlace } from '../lib/project';
import { sectionTitle } from './Layers';

/** A text field that edits locally and saves after a short pause, so typing stays smooth. */
function PropInput({ id, value, onCommit }: { id: string; value: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  useEffect(() => {
    if (v === value) return;
    const t = setTimeout(() => onCommit(v), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v]);
  return <input id={id} className="input" value={v} onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)} />;
}

interface Props {
  project: Project;
  block: BlockInstance | null;
  index: number;
  onProp: (name: string, value: string) => void;
  /** Moves the block up or down among the blocks next to it. */
  onMove: (delta: -1 | 1) => void;
  /** Where the block is: its layout block and the blocks next to it. */
  place?: BlockPlace | null;
  onRemove: () => void;
  onDuplicate?: () => void;
  onOpenFile: (path: string) => void;
  pageName?: string;
}

export function Inspector({ project, block, index, onProp, onMove, onRemove, onDuplicate, onOpenFile, pageName = 'Home', place }: Props) {
  const page = getPage(project, pageName);
  const pageFile = pageFilePath(project.stack, page.name);
  if (!block) {
    const pkgs = pinnedPackages(project.stack).filter((p) => !p.dev);
    return (
      <aside className="ws-right" aria-label="Inspector">
        <div className="insp-head">
          <span className="node-icon" style={{ background: 'color-mix(in srgb, var(--gc-tool) 18%, transparent)', color: 'var(--gc-tool)' }}>
            P
          </span>
          <span className="font-semibold">Page: {page.name}</span>
          <span className="badge" style={{ marginLeft: 'auto' }}>
            Page
          </span>
        </div>
        <div className="insp-body">
          <div>
            <span className="label">File</span>
            <button type="button" className="link-btn mono text-xs" onClick={() => onOpenFile(pageFile)}>
              {pageFile}
            </button>
          </div>
          <div>
            <span className="label">Blocks</span>
            <span className="text-sm">{page.blocks.length === 0 ? 'None yet' : flatBlocks(page.blocks).length}</span>
          </div>
          <div>
            <span className="label">Stack</span>
            <span className="text-sm">{describeStack(project.stack)}</span>
          </div>
          <div className="border-t" style={{ paddingTop: 12 }}>
            <span className="label">Pinned packages</span>
            <ul className="pkg-list">
              {pkgs.length === 0 && <li className="text-xs text-muted">No packages: plain browser APIs only.</li>}
              {pkgs.map((p) => (
                <li key={p.name} title={p.note}>
                  <span className="mono text-xs">{p.name}</span>
                  <span className="mono text-xs text-muted">{p.version}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-muted">Select a block on the page or in Layers to edit its props.</p>
        </div>
      </aside>
    );
  }

  const def = SECTIONS[block.component];
  const wiring = def ? def.wiring(gen(project.stack)) : [];
  const file = blockFilePath(project.stack, block.component);
  const total = place?.siblings.length ?? page.blocks.length;
  return (
    <aside className="ws-right" aria-label="Inspector">
      <div className="insp-head">
        <span className="node-icon" style={{ background: 'color-mix(in srgb, var(--gc-llm) 18%, transparent)', color: 'var(--gc-llm)' }}>
          {def?.icon ?? block.component[0]}
        </span>
        <span className="font-semibold truncate">{sectionTitle(block.component)}</span>
        <span className="badge" style={{ marginLeft: 'auto' }}>
          {block.component}
        </span>
      </div>
      <div className="insp-body">
        {place?.parent && (
          <p className="text-xs text-muted">
            Inside {sectionTitle(place.parent.component)}, {index + 1} of {total}
          </p>
        )}
        {isContainer(block.component) && (
          <p className="text-xs text-muted">
            {(block.children?.length ?? 0) === 0 ? 'Empty. Drag blocks into it on the page or in Layers, or press Add inside.' : `Holds ${block.children!.length} block${block.children!.length === 1 ? '' : 's'}.`}
          </p>
        )}
        {!def && <p className="text-sm text-muted">This is your own component, so its props are edited in code.</p>}
        {def?.props.map((p) => {
          const id = `prop-${block.id}-${p.name}`;
          const value = block.props[p.name] ?? p.default;
          if (p.kind === 'choice')
            return (
              <div key={p.name}>
                <span className="label" id={`${id}-label`}>
                  {p.label}
                </span>
                <div className="flex gap-2" role="radiogroup" aria-labelledby={`${id}-label`}>
                  {p.options!.map((o) => (
                    <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="chip" onClick={() => onProp(p.name, o.value)}>
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          return (
            <div key={p.name}>
              <label className="label" htmlFor={id}>
                {p.label}
              </label>
              <PropInput id={id} value={value} onCommit={(v) => onProp(p.name, v)} />
            </div>
          );
        })}
        {wiring.length > 0 && (
          <div className="border-t" style={{ paddingTop: 12 }}>
            <span className="label">Wired to your stack</span>
            <ul className="wiring">
              {wiring.map((w) => (
                <li key={w.code}>
                  <code>{w.code}</code> <span className="text-xs text-muted">{w.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="border-t flex gap-2 wrap" style={{ paddingTop: 12 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onOpenFile(file)}>
            <IconCode />
            Open code
          </button>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Move up" title="Move up" disabled={index <= 0} onClick={() => onMove(-1)}>
            <IconUp />
          </button>
          <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label="Move down" title="Move down" disabled={index >= total - 1} onClick={() => onMove(1)}>
            <IconDown />
          </button>
          {onDuplicate && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onDuplicate}>
              <IconCopy />
              Duplicate
            </button>
          )}
          <button type="button" className="btn btn-danger btn-sm" style={{ marginLeft: 'auto' }} onClick={onRemove}>
            <IconTrash />
            Delete
          </button>
        </div>
        <p className="mono text-xs text-muted">{file}</p>
      </div>
    </aside>
  );
}
