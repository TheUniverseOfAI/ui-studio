/** Stages to add: drag onto the canvas, or press Add. Reserved slots that are off can be switched on here. */
import { useState } from 'react';
import { KINDS, PALETTE_GROUPS } from '../lib/pipeline/catalog';
import type { Pipeline, StageKind } from '../lib/pipeline/types';
import { PIPELINE_DRAG, StageIcon } from './PipelineCanvas';

interface Props {
  pipeline: Pipeline;
  onAdd: (kind: StageKind) => void;
  onTurnOn: (id: string) => void;
  onSelect: (id: string) => void;
}

export function PipelinePalette({ pipeline: pl, onAdd, onTurnOn, onSelect }: Props) {
  const [q, setQ] = useState('');
  const match = (label: string, hint: string) => !q.trim() || `${label} ${hint}`.toLowerCase().includes(q.trim().toLowerCase());
  return (
    <aside className="ws-left ppalette" aria-label="Stages">
      <label className="search search-sm">
        <span className="sr-only">Find a stage</span>
        <input type="search" placeholder="Add a stage" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {PALETTE_GROUPS.map((group) => {
        const kinds = Object.values(KINDS).filter((k) => k.group === group && match(k.label, k.hint));
        if (!kinds.length) return null;
        return (
          <section key={group} className="ppalette-group">
            <h2 className="ppalette-title">{group}</h2>
            <ul className="palette">
              {kinds.map((k) => {
                const existing = pl.stages.find((s) => s.kind === k.kind);
                const placed = k.single && existing;
                return (
                  <li key={k.kind}>
                    <div
                      className={`palette-item pitem${placed ? ' is-placed' : ''}`}
                      draggable={!placed}
                      title={k.hint}
                      onDragStart={(e) => {
                        e.dataTransfer.setData(PIPELINE_DRAG, k.kind);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                    >
                      <StageIcon kind={k.kind} size={22} />
                      <span className="grow text-sm">{k.label}</span>
                      {!placed && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAdd(k.kind)} aria-label={`Add ${k.label}`}>
                          Add
                        </button>
                      )}
                      {placed && existing.enabled && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSelect(existing.id)} aria-label={`Show ${k.label}`}>
                          Show
                        </button>
                      )}
                      {placed && !existing.enabled && (
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => onTurnOn(existing.id)} aria-label={`Turn on ${k.label}`}>
                          Turn on
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <p className="text-xs text-muted">Drag onto the canvas, then draw a line from one stage to the next to set the order.</p>
    </aside>
  );
}
