/**
 * The project graph: components, the page, state stores, API calls, the HTTP
 * client, routes and events, with the wires between them. It is never saved
 * on its own. It is read from the project's source files every time, so the
 * code stays the one source of truth, and wiring in the graph writes code.
 */
export type NodeKind = 'page' | 'component' | 'event' | 'api' | 'client' | 'store' | 'route' | 'connector';

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  /** Short tag on the node, e.g. query, mutation, Zustand, Axios. */
  badge: string;
  /** One or two short lines shown on the node, e.g. "POST /auth/sign-in". */
  detail: string[];
  file?: string;
  line?: number;
  /** For component nodes: the component name, which matches page blocks. */
  component?: string;
}

/**
 * renders: page shows a component. uses: a component reads a store.
 * loads: a component loads data from a GET call. calls: a component (or its event) calls an API.
 * submit: a component's form fires its submit event. onSuccess: after a call succeeds, a store
 * setter runs or the app navigates. via: an API call goes through the HTTP client.
 * click: a component's button or link fires an event you made in the graph.
 * opens: a route shows a page, from the router file.
 */
export type EdgeKind = 'renders' | 'uses' | 'loads' | 'calls' | 'submit' | 'onSuccess' | 'via' | 'click' | 'opens';

/** page: from the Canvas page list. region: written by the graph and removable here. code: found in your own code. */
export type EdgeOrigin = 'page' | 'region' | 'code';

export interface GraphEdge {
  id: string;
  kind: EdgeKind;
  source: string;
  target: string;
  label: string;
  origin: EdgeOrigin;
  /** Components whose code holds this wire. */
  via: string[];
  file?: string;
  line?: number;
}

export interface GraphProblem {
  file: string;
  message: string;
}

export interface ProjectGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  problems: GraphProblem[];
}

export interface StoreInfo {
  id: string;
  /** session for src/store/session.ts and src/store/SessionContext.tsx. */
  name: string;
  file: string;
  flavor: 'zustand' | 'context' | 'store' | 'zustand-vanilla' | 'redux';
  /** React: the hook, e.g. useSession. */
  hook?: string;
  /** Pure JS: the store object, e.g. sessionStore. */
  storeVar?: string;
  /** Context stores: the provider component. */
  provider?: string;
  fields: string[];
  /** Functions that write the store, e.g. setSession. */
  setters: string[];
  line: number;
}

export interface ApiInfo {
  id: string;
  name: string;
  file: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  takesInput: boolean;
  line: number;
}

export interface RouteInfo {
  id: string;
  name: string;
  path: string;
  line: number;
}

export interface ClientInfo {
  id: string;
  file: string;
  transport: 'fetch' | 'axios';
  baseUrl: string;
}

/** A connector file in src/connectors, or the toast helper. */
export interface ConnectorInfo {
  id: string;
  /** analytics, auth, payments, ... or toast. */
  category: string;
  label: string;
  /** The provider's name, e.g. PostHog, or Toasts. */
  provider: string;
  file: string;
  hook: string;
  getter: string;
  varName: string;
  arg: 'component' | 'channel' | 'collection' | 'none';
  line: number;
}
