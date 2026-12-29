/** The Graph view's left panel: things you can drag onto the graph, grouped like the mock. */
import { useState, type ReactNode } from 'react';
import { Dialog } from '../../components/Dialog';
import { SECTIONS } from '../../lib/blocks/registry';
import { activeConnectors } from '../../lib/connectors/catalog';
import type { Stack } from '../../lib/stack';
import { GRAPH_DRAG } from './GraphCanvas';
import { KIND } from './GraphNodeCard';

export type PaletteItem = { type: 'section'; component: string } | { type: 'store' } | { type: 'api' } | { type: 'route' };

export interface NewThing {
  type: 'store' | 'api' | 'route';
  name: string;
  method?: string;
  path?: string;
}

function Item({ item, color, letter, children, onAdd }: { item: PaletteItem; color: string; letter: string; children: ReactNode; onAdd: (item: PaletteItem) => void }) {
  return (
    <li>
      <button
        type="button"
        className="palette-item gpal-item"
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData(GRAPH_DRAG, JSON.stringify(item));
          e.dataTransfer.effectAllowed = 'copy';
        }}
        onClick={() => onAdd(item)}
        title="Drag onto the graph, or click to add"
      >
        <span className="node-icon" aria-hidden="true" style={{ width: 20, height: 20, fontSize: 10, background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}>
          {letter}
        </span>
        <span className="text-sm">{children}</span>
      </button>
    </li>
  );
}

export function GraphPalette({ stack, onAdd, onTidy }: { stack: Stack; onAdd: (item: PaletteItem) => void; onTidy: () => void }) {
  const tq = stack.type === 'react' && (stack.fetching === 'tanstack-query' || stack.fetching === 'swr');
  const storeLabel =
    stack.type === 'react'
      ? stack.state === 'zustand'
        ? 'Zustand store'
        : stack.state === 'redux'
          ? 'Redux slice'
          : stack.state === 'context'
            ? 'Context store'
            : null
      : stack.state === 'zustand-vanilla'
        ? 'Zustand vanilla store'
        : stack.state === 'store'
          ? 'Built-in store'
          : null;
  const client = stack.fetching === 'axios' || (tq && stack.http === 'axios') ? 'Axios' : 'fetch';
  return (
    <aside className="ws-left gpal" aria-label="Graph palette">
      <div className="eyebrow">Components</div>
      <ul className="gpal-list">
        {Object.values(SECTIONS).map((s) => (
          <Item key={s.component} item={{ type: 'section', component: s.component }} color={KIND.component.color} letter="C" onAdd={onAdd}>
            {s.title}
          </Item>
        ))}
      </ul>
      <div className="eyebrow">State</div>
      <ul className="gpal-list">
        {storeLabel ? (
          <Item item={{ type: 'store' }} color={KIND.store.color} letter="S" onAdd={onAdd}>
            {storeLabel}
          </Item>
        ) : (
          <li className="text-xs text-muted">This project keeps state inside each block, so there are no stores.</li>
        )}
      </ul>
      <div className="eyebrow">Data</div>
      <ul className="gpal-list">
        <Item item={{ type: 'api' }} color={KIND.api.color} letter={tq ? 'Q' : 'A'} onAdd={onAdd}>
          {tq ? `Query or mutation (${stack.fetching === 'swr' ? 'SWR' : 'TanStack'})` : `API call (${client})`}
        </Item>
      </ul>
      <div className="eyebrow">Flow</div>
      <ul className="gpal-list">
        <Item item={{ type: 'route' }} color={KIND.route.color} letter="R" onAdd={onAdd}>
          Route
        </Item>
        <li className="text-xs text-muted">Events: select a component and add a click event to one of its buttons or links. A form's submit shows up as an event on its own.</li>
        <li className="text-xs text-muted">Pages: add them in the Pages list on the Canvas. Each page gets a route node that opens it.</li>
      </ul>
      <div className="eyebrow">Connectors</div>
      <ul className="gpal-list">
        {activeConnectors(stack).length ? (
          activeConnectors(stack).map(({ cat, provider }) => (
            <li key={cat.id} className="text-xs">
              <b>{cat.title}</b> · {provider.label}
            </li>
          ))
        ) : (
          <li className="text-xs text-muted">No connectors chosen at setup. Each one shows up as a node you can wire.</li>
        )}
      </ul>
      <p className="text-xs text-muted">Drag onto the graph, then draw a wire from a node's right edge to another node. Every wire is written as code.</p>
      <button type="button" className="btn btn-outline btn-sm" onClick={onTidy}>
        Tidy up layout
      </button>
    </aside>
  );
}

/** Asks for the name (and for API calls, the method and path) of a new store, call or route. */
export function NewThingDialog({ type, stack, error, onSubmit, onClose }: { type: NewThing['type'] | null; stack: Stack; error: string | null; onSubmit: (t: NewThing) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [method, setMethod] = useState('GET');
  const [path, setPath] = useState('');
  const tq = stack.type === 'react' && stack.fetching === 'tanstack-query';
  const title = type === 'store' ? 'New store' : type === 'api' ? (tq ? 'New query or mutation' : 'New API call') : 'New route';
  const submit = () => type && onSubmit({ type, name, method, path });
  return (
    <Dialog
      open={type != null}
      title={title}
      onClose={() => {
        setName('');
        setPath('');
        onClose();
      }}
      actions={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={!name.trim() || (type !== 'store' && !path.trim())}>
            Add to the graph
          </button>
        </>
      }
    >
      <form
        className="gform"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="field">
          <span className="label">{type === 'store' ? 'Store name' : type === 'api' ? 'Function name' : 'Route name'}</span>
          <input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={type === 'store' ? 'cart' : type === 'api' ? 'getOrders' : 'dashboard'} />
        </label>
        {type === 'api' && (
          <label className="field">
            <span className="label">Method</span>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
              {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
        {type !== 'store' && (
          <label className="field">
            <span className="label">Path</span>
            <input className="input mono" value={path} onChange={(e) => setPath(e.target.value)} placeholder={type === 'api' ? '/orders' : '/dashboard'} />
          </label>
        )}
        <p className="text-xs text-muted">
          {type === 'store'
            ? 'Writes a store file for your state library, with data, a setter and clear.'
            : type === 'api'
              ? `Writes a function in src/api that answers with stand-in data until your backend is ready. ${tq ? 'GET becomes a query, anything else a mutation.' : ''}`
              : 'Adds the route to src/routes. Wire an API call to it to go there after the call succeeds.'}
        </p>
        {error && (
          <p className="text-sm" role="alert" style={{ color: 'var(--gc-bad)' }}>
            {error}
          </p>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}
