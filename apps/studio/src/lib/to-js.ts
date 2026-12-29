/**
 * JavaScript React projects. Every generator writes TypeScript; for a project
 * whose language is JavaScript the files are turned into JSX and JS here, with
 * the types removed and the layout kept, so both languages get the same code.
 */
import { transform } from 'sucrase';
import { srcPath, type Stack } from './stack';

export function stripTypes(code: string, path: string): string {
  const out = transform(code, { transforms: ['typescript', 'jsx'], jsxRuntime: 'preserve', disableESTransforms: true, filePath: path }).code;
  return tidy(out);
}

function tidy(code: string): string {
  return (
    code
      // "import { a, } from" after a type-only name was dropped
      .replace(/^(import \{[^}\n]*?),\s*\}/gm, '$1 }')
      .replace(/^import \{\s*\} from [^\n]*\n/gm, '')
      .replace(/[ \t]+;/g, ';')
      .replace(/[ \t]+$/gm, '')
      .replace(/^\n+/, '')
      .replace(/\n{3,}/g, '\n\n')
  );
}

const TS_FILE = /\.tsx?$/;

/** Turns a batch of generated files into the project's language. Declaration files are dropped in JavaScript projects. */
export function adaptFiles(s: Pick<Stack, 'type' | 'lang'>, files: Record<string, string>): Record<string, string> {
  if (s.type !== 'react' || s.lang !== 'js') return files;
  const out: Record<string, string> = {};
  for (const [path, code] of Object.entries(files)) {
    if (path.endsWith('.d.ts')) continue;
    if (!TS_FILE.test(path) || path === 'vite.config.ts') {
      out[path === 'vite.config.ts' ? 'vite.config.js' : path] = path === 'vite.config.ts' ? stripTypes(code, path) : code;
      continue;
    }
    out[srcPath(s, path)] = stripTypes(code, path);
  }
  return out;
}

/** One piece of code, for lines the graph writes into a file. */
export function adaptCode(s: Pick<Stack, 'type' | 'lang'>, code: string, path = 'x.tsx'): string {
  return s.type === 'react' && s.lang === 'js' ? stripTypes(code, path) : code;
}
