/** Bundles the project with esbuild compiled to WebAssembly, entirely in the browser. */
import * as esbuild from 'esbuild-wasm';
import type { Bundler, Diagnostic } from './types';
import { isBare, loaderFor, normalize, packageName, previewSource, resolveRelative, wrapCjs } from './vfs';

let ready: Promise<void> | null = null;

/** Starts esbuild once. In the browser pass the URL of esbuild.wasm; in Node leave it out. */
export function initEsbuild(wasmURL?: string): Promise<void> {
  if (!ready) {
    ready = esbuild.initialize(wasmURL ? { wasmURL, worker: true } : {}).catch((err: unknown) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

function toDiagnostics(messages: esbuild.Message[], severity: 'error' | 'warning'): Diagnostic[] {
  return messages.map((m) => ({
    severity,
    source: 'bundle',
    message: m.text,
    file: m.location?.file?.replace(/^vfs:/, ''),
    line: m.location?.line,
    column: m.location ? m.location.column + 1 : undefined,
  }));
}

export function createEsbuildBundler(wasmURL?: string): Bundler {
  return {
    engine: 'esbuild',
    async bundle(files, entry) {
      const started = performance.now();
      await initEsbuild(wasmURL);
      const packages = new Set<string>();
      const plugin: esbuild.Plugin = {
        name: 'ui-studio-vfs',
        setup(build) {
          build.onResolve({ filter: /.*/ }, (args) => {
            if (args.kind === 'entry-point') return { path: normalize(args.path), namespace: 'vfs' };
            if (isBare(args.path)) {
              if (args.kind === 'import-rule' || args.kind === 'url-token') return { path: args.path, external: true };
              packages.add(packageName(args.path));
              return { path: args.path, external: true };
            }
            const resolved = resolveRelative(files, args.importer, args.path);
            if (!resolved) return { errors: [{ text: `Cannot find "${args.path}" from ${args.importer}` }] };
            return { path: resolved, namespace: 'vfs' };
          });
          build.onLoad({ filter: /.*/, namespace: 'vfs' }, (args) => {
            const contents = files[normalize(args.path)];
            if (contents === undefined) return { errors: [{ text: `File not found: ${args.path}` }] };
            return { contents: previewSource(contents), loader: loaderFor(args.path) };
          });
        },
      };
      try {
        const result = await esbuild.build({
          entryPoints: [entry],
          bundle: true,
          write: false,
          outdir: '/out',
          format: 'cjs',
          platform: 'browser',
          target: 'es2020',
          jsx: 'automatic',
          sourcemap: false,
          logLevel: 'silent',
          plugins: [plugin],
          define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env.DEV': 'true' },
        });
        const js = result.outputFiles.find((f) => f.path.endsWith('.js'))?.text ?? '';
        const css = result.outputFiles.find((f) => f.path.endsWith('.css'))?.text ?? '';
        return { ok: true, code: wrapCjs(js), css, diagnostics: toDiagnostics(result.warnings, 'warning'), engine: 'esbuild', ms: Math.round(performance.now() - started), packages: [...packages] };
      } catch (err) {
        const failure = err as esbuild.BuildFailure;
        const diagnostics = failure.errors ? [...toDiagnostics(failure.errors, 'error'), ...toDiagnostics(failure.warnings ?? [], 'warning')] : [{ severity: 'error' as const, source: 'bundle' as const, message: String(err) }];
        return { ok: false, code: '', css: '', diagnostics, engine: 'esbuild', ms: Math.round(performance.now() - started), packages: [...packages] };
      }
    },
  };
}
