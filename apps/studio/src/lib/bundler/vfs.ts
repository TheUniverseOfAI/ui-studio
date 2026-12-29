/** Module resolution over the project's in-memory files. */
const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '.css', '.json', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];

export function normalize(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

export const isBare = (spec: string) => !spec.startsWith('.') && !spec.startsWith('/');

/** Resolves a relative import against the importing file. Returns null when nothing matches. */
export function resolveRelative(files: Record<string, string>, importer: string, spec: string): string | null {
  const base = spec.startsWith('/') ? normalize(spec) : normalize(`${dirname(importer)}/${spec}`);
  for (const ext of EXTENSIONS) {
    const candidate = base + ext;
    if (candidate in files) return candidate;
  }
  return null;
}

/** The package name of a bare import: react-dom/client -> react-dom, @scope/pkg/x -> @scope/pkg. */
export function packageName(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

export function loaderFor(path: string): 'tsx' | 'ts' | 'jsx' | 'js' | 'css' | 'json' {
  const m = path.match(/\.(tsx|ts|jsx|js|css|json)$/);
  return (m?.[1] as 'tsx') ?? 'js';
}

/** Wraps CommonJS output so the preview can run it with its module registry. */
export function wrapCjs(code: string): string {
  return `(function (require, module, exports) {\n${code}\n})(window.__usRequire, { exports: {} }, {});`;
}

/** The preview has no Vite, so import.meta.env becomes a plain object: no VITE_ keys, so connectors use their stand-ins. */
export const PREVIEW_ENV = '({ "MODE": "preview", "DEV": true, "PROD": false, "BASE_URL": "/" })';
export function previewSource(code: string): string {
  return code.includes('import.meta.env') ? code.replace(/\bimport\.meta\.env\b/g, PREVIEW_ENV) : code;
}
