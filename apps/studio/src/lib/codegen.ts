import { hasRouter, type Stack } from './stack';

/** Joins lines, dropping false, null and undefined, so templates can use inline conditions. */
export function lines(...parts: (string | false | null | undefined)[]): string {
  return parts.filter((p): p is string => typeof p === 'string').join('\n');
}

export interface GenContext {
  s: Stack;
  react: boolean;
  /** File extension for components: tsx in React projects, js in pure JS. */
  ext: 'tsx' | 'js';
  /** File extension for plain modules: ts or js. */
  mod: 'ts' | 'js';
  /** TanStack Query 4 (React 17) names the pending flag isLoading; 5 uses isPending. */
  pendingFlag: 'isPending' | 'isLoading';
  /** React 18 and 19 have useId; React 17 gets a small stand-in. */
  hasUseId: boolean;
  tq: boolean;
  /** SWR for data fetching (React). */
  swr: boolean;
  /** The project has a router, so links are #/path routes instead of #anchors. */
  router: boolean;
}

/** A link target: a route (#/pricing) in projects with a router, an anchor (#pricing) otherwise. Empty means home or top. */
export const link = (g: GenContext, slug: string) => (g.router ? `#/${slug}` : `#${slug || 'top'}`);

export function gen(s: Stack): GenContext {
  const react = s.type === 'react';
  return {
    s,
    react,
    ext: react ? 'tsx' : 'js',
    mod: react ? 'ts' : 'js',
    pendingFlag: s.react === '17' ? 'isLoading' : 'isPending',
    hasUseId: s.react !== '17',
    tq: react && s.fetching === 'tanstack-query',
    swr: react && s.fetching === 'swr',
    router: hasRouter(s),
  };
}

/** A JS string literal with double quotes. */
export const q = (v: string) => JSON.stringify(v);

/** Path of a module relative to another file, without extension for TS and with .js for pure JS. */
export function rel(from: string, to: string, keepExt: boolean): string {
  const fromParts = from.split('/').slice(0, -1);
  const toParts = to.split('/');
  while (fromParts.length && toParts.length > 1 && fromParts[0] === toParts[0]) {
    fromParts.shift();
    toParts.shift();
  }
  const up = fromParts.map(() => '..');
  let p = [...up, ...toParts].join('/');
  if (!p.startsWith('.')) p = './' + p;
  return keepExt ? p : p.replace(/\.(tsx?|jsx?)$/, '');
}
