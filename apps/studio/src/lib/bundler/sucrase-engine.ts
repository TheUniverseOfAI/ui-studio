/**
 * A fallback bundler for browsers where WebAssembly is not allowed. It strips
 * types and JSX with Sucrase file by file and links the modules itself.
 */
import { transform } from 'sucrase';
import type { Bundler, Diagnostic } from './types';
import { isBare, packageName, previewSource, resolveRelative, wrapCjs } from './vfs';

export function createSucraseBundler(): Bundler {
  return {
    engine: 'sucrase',
    async bundle(files, entry) {
      const started = performance.now();
      const modules = new Map<string, { code: string; deps: Record<string, string> }>();
      const cssParts: string[] = [];
      const packages = new Set<string>();
      const diagnostics: Diagnostic[] = [];
      const queue = [entry];
      while (queue.length) {
        const path = queue.shift()!;
        if (modules.has(path)) continue;
        const source = files[path];
        if (source === undefined) {
          diagnostics.push({ severity: 'error', source: 'bundle', message: `File not found: ${path}` });
          continue;
        }
        if (path.endsWith('.css')) {
          cssParts.push(source);
          modules.set(path, { code: '', deps: {} });
          continue;
        }
        let code: string;
        try {
          const isTs = /\.tsx?$/.test(path);
          code = transform(previewSource(source), {
            transforms: isTs ? ['typescript', 'jsx', 'imports'] : ['jsx', 'imports'],
            jsxRuntime: 'automatic',
            production: false,
            filePath: path,
          }).code;
        } catch (err) {
          const e = err as Error & { loc?: { line: number; column: number } };
          diagnostics.push({ severity: 'error', source: 'bundle', message: e.message.replace(/\s*\(\d+:\d+\)$/, ''), file: path, line: e.loc?.line, column: e.loc ? e.loc.column + 1 : undefined });
          continue;
        }
        const deps: Record<string, string> = {};
        for (const m of code.matchAll(/require\((['"])([^'"]+)\1\)/g)) {
          const spec = m[2];
          if (isBare(spec)) {
            packages.add(packageName(spec));
            continue;
          }
          const resolved = resolveRelative(files, path, spec);
          if (!resolved) {
            diagnostics.push({ severity: 'error', source: 'bundle', message: `Cannot find "${spec}" from ${path}`, file: path });
            continue;
          }
          deps[spec] = resolved;
          queue.push(resolved);
        }
        modules.set(path, { code, deps });
      }
      const ms = Math.round(performance.now() - started);
      if (diagnostics.some((d) => d.severity === 'error')) return { ok: false, code: '', css: '', diagnostics, engine: 'sucrase', ms, packages: [...packages] };
      const defs = [...modules.entries()]
        .map(([path, m]) => `${JSON.stringify(path)}: [function (require, module, exports) {\n${m.code}\n}, ${JSON.stringify(m.deps)}]`)
        .join(',\n');
      const runner = [
        `var defs = {\n${defs}\n};`,
        'var cache = {};',
        'function load(path) {',
        '  if (cache[path]) return cache[path].exports;',
        '  var mod = (cache[path] = { exports: {} });',
        '  var def = defs[path];',
        '  def[0](function (spec) { return def[1][spec] ? load(def[1][spec]) : require(spec); }, mod, mod.exports);',
        '  return mod.exports;',
        '}',
        `load(${JSON.stringify(entry)});`,
      ].join('\n');
      return { ok: true, code: wrapCjs(runner), css: cssParts.join('\n'), diagnostics, engine: 'sucrase', ms, packages: [...packages] };
    },
  };
}
