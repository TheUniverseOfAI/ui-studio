/** Bundles the project in the browser whenever its files change (debounced). */
import { useEffect, useRef, useState } from 'react';
import { getBundler, type BundleResult } from '../bundler';

export const wasmURL = () => new URL('esbuild.wasm', document.baseURI).href;

export interface BuildState {
  result: BundleResult | null;
  building: boolean;
  /** Increments with every finished build. */
  version: number;
}

export function useBuild(files: Record<string, string>, entry: string, delay = 220, enabled = true): BuildState {
  const [state, setState] = useState<BuildState>({ result: null, building: true, version: 0 });
  const latest = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    const ticket = ++latest.current;
    setState((s) => (s.building ? s : { ...s, building: true }));
    const timer = setTimeout(async () => {
      const bundler = await getBundler(wasmURL());
      const result = await bundler.bundle(files, entry);
      if (ticket === latest.current) setState((s) => ({ result, building: false, version: s.version + 1 }));
    }, delay);
    return () => clearTimeout(timer);
  }, [files, entry, delay, enabled]);
  return state;
}
