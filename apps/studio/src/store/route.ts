/** Hash routing with plain #name hashes: #projects, #new, #blocks, #project-<id>, #pipelines, #pipeline-<id>, #coverage. */
import { useSyncExternalStore } from 'react';

export type Route =
  | { name: 'projects' }
  | { name: 'new' }
  | { name: 'blocks' }
  | { name: 'project'; id: string }
  | { name: 'pipelines' }
  | { name: 'pipeline'; id: string }
  | { name: 'later'; screen: 'components' | 'health' | 'releases' }
  | { name: 'settings' }
  | { name: 'coverage' };

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h === 'new') return { name: 'new' };
  if (h === 'blocks') return { name: 'blocks' };
  if (h === 'settings') return { name: 'settings' };
  if (h === 'coverage') return { name: 'coverage' };
  if (h === 'pipelines') return { name: 'pipelines' };
  if (h === 'components' || h === 'health' || h === 'releases') return { name: 'later', screen: h };
  const m = h.match(/^project-([a-z0-9]+)$/);
  if (m) return { name: 'project', id: m[1] };
  const pm = h.match(/^pipeline-([a-z0-9]+)$/);
  if (pm) return { name: 'pipeline', id: pm[1] };
  return { name: 'projects' };
}

export function hrefFor(r: Route): string {
  switch (r.name) {
    case 'project':
      return `#project-${r.id}`;
    case 'pipeline':
      return `#pipeline-${r.id}`;
    case 'later':
      return `#${r.screen}`;
    default:
      return `#${r.name}`;
  }
}

export function go(r: Route) {
  const next = hrefFor(r);
  if (location.hash !== next) location.hash = next;
}

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  return parseHash(hash);
}
