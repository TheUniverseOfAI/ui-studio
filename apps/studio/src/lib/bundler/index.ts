/**
 * Picks the bundler: esbuild-wasm first, Sucrase if WebAssembly cannot start
 * (some locked-down pages forbid it). Both produce the same output shape.
 */
import { createEsbuildBundler, initEsbuild } from './esbuild-engine';
import { createSucraseBundler } from './sucrase-engine';
import type { Bundler } from './types';

export type { BundleResult, Bundler, Diagnostic } from './types';
export { createEsbuildBundler, createSucraseBundler };

let chosen: Promise<Bundler> | null = null;

export function getBundler(wasmURL: string): Promise<Bundler> {
  if (!chosen) {
    chosen = initEsbuild(wasmURL)
      .then(() => createEsbuildBundler(wasmURL))
      .catch((err) => {
        console.warn('esbuild-wasm could not start, using the Sucrase fallback.', err);
        return createSucraseBundler();
      });
  }
  return chosen;
}
