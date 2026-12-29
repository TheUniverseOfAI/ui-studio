/**
 * Small, careful source helpers for the graph: reading import statements,
 * finding a component's body, and keeping the import lines the graph writes.
 * They only touch lines the graph marked, so your own code is left alone.
 */
import { resolveRelative } from '../bundler/vfs';

export interface ImportBinding {
  /** The local name, e.g. useSession. */
  local: string;
  /** The imported name, e.g. useSession (differs for "a as b"). */
  imported: string;
  typeOnly: boolean;
}

export interface ImportStmt {
  spec: string;
  bindings: ImportBinding[];
  /** 0-based line where the statement starts and ends. */
  start: number;
  end: number;
  /** Written by the graph (ends with a // graph comment). */
  graph: boolean;
}

export const GRAPH_IMPORT_MARK = '// graph';
export const REGION_START = 'graph:start';
export const REGION_END = 'graph:end';
export const REGION_NOTE = 'the Graph keeps these wires in sync. Edit them here or there.';

/** Reads every named import, including ones prettier split over several lines. */
export function readImports(source: string): ImportStmt[] {
  const lines = source.split('\n');
  const out: ImportStmt[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^import\s/.test(lines[i])) continue;
    let end = i;
    let text = lines[i];
    while (!/from\s+['"][^'"]+['"]\s*;?\s*(\/\/.*)?$/.test(text) && !/^import\s+['"]/.test(text) && end < lines.length - 1) {
      end += 1;
      text += '\n' + lines[end];
    }
    const m = text.match(/^import\s+(type\s+)?(?:(\w+)\s*,?\s*)?(?:\{([\s\S]*?)\})?\s*from\s+['"]([^'"]+)['"]/);
    if (m) {
      const allType = !!m[1];
      const bindings: ImportBinding[] = [];
      if (m[2]) bindings.push({ local: m[2], imported: 'default', typeOnly: allType });
      for (const raw of (m[3] ?? '').split(',')) {
        const part = raw.trim();
        if (!part) continue;
        const typeOnly = allType || part.startsWith('type ');
        const clean = part.replace(/^type\s+/, '');
        const [imported, local] = clean.split(/\s+as\s+/).map((s) => s.trim());
        bindings.push({ imported, local: local ?? imported, typeOnly });
      }
      out.push({ spec: m[4], bindings, start: i, end, graph: text.trimEnd().endsWith(GRAPH_IMPORT_MARK) });
    }
    i = end;
  }
  return out;
}

/** Resolves an import of one project file to the file path it points at. */
export function resolveImport(files: Record<string, string>, importer: string, spec: string): string | null {
  if (!spec.startsWith('.')) return null;
  return resolveRelative(files, importer, spec);
}

export interface Region {
  /** 0-based lines of the start and end markers. */
  start: number;
  end: number;
  indent: string;
  body: string[];
}

export function findRegion(source: string): Region | null {
  const lines = source.split('\n');
  const start = lines.findIndex((l) => l.includes(REGION_START));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.includes(REGION_END));
  if (end < 0) return null;
  return { start, end, indent: lines[start].match(/^\s*/)?.[0] ?? '  ', body: lines.slice(start + 1, end).map((l) => l.trim()).filter(Boolean) };
}

/** Line (0-based) that opens the body of the exported component, or -1. */
export function componentBodyLine(source: string, component: string): number {
  const lines = source.split('\n');
  const decl = lines.findIndex((l) => new RegExp(`^export (default )?function ${component}\\b`).test(l));
  if (decl < 0) return -1;
  for (let i = decl; i < Math.min(lines.length, decl + 30); i++) {
    if (/\)\s*(:\s*[^{]+)?\{\s*$/.test(lines[i])) return i;
  }
  return -1;
}

/** Source with the graph region and the graph's import lines taken out: what you wrote yourself. */
export function ownCode(source: string): string {
  const region = findRegion(source);
  const lines = source.split('\n');
  const graphImports = new Set<number>();
  for (const imp of readImports(source)) if (imp.graph) for (let i = imp.start; i <= imp.end; i++) graphImports.add(i);
  return lines.filter((_, i) => !graphImports.has(i) && !(region && i >= region.start && i <= region.end)).join('\n');
}

/** 1-based line of the first match of a pattern, for revealing code. */
export function lineOf(source: string, pattern: RegExp | string): number | undefined {
  const lines = source.split('\n');
  const i = lines.findIndex((l) => (typeof pattern === 'string' ? l.includes(pattern) : pattern.test(l)));
  return i < 0 ? undefined : i + 1;
}

export const usesName = (code: string, name: string) => new RegExp(`(^|[^\\w$.])${name.replace(/\$/g, '\\$')}\\b`).test(code);

/**
 * Writes the region and the graph's import lines into a component file.
 * needs maps an import specifier to the names the region uses from it.
 * With an empty region, the markers go away and the file reads as before.
 */
export function writeRegion(source: string, component: string, regionLines: string[], needs: Map<string, Set<string>>): string {
  let lines = source.split('\n');

  // 1. Region.
  const region = findRegion(source);
  if (region) lines.splice(region.start, region.end - region.start + 1);
  if (regionLines.length) {
    const at = componentBodyLine(lines.join('\n'), component);
    if (at < 0) throw new Error(`Could not find "export function ${component}" in this file, so the graph cannot add the wire.`);
    const indent = region?.indent ?? (lines[at + 1]?.match(/^\s*/)?.[0] || '  ');
    lines.splice(at + 1, 0, `${indent}// ${REGION_START} · ${REGION_NOTE}`, ...regionLines.map((l) => indent + l), `${indent}// ${REGION_END}`);
  }

  // 2. Imports: drop the graph's own lines, then add back what is still needed and not imported by you.
  const before = readImports(lines.join('\n'));
  const previouslyGraph = new Set<string>();
  for (const imp of before) if (imp.graph) imp.bindings.forEach((b) => previouslyGraph.add(`${imp.spec}\u0000${b.imported === 'default' ? `default:${b.local}` : b.imported}`));
  const drop = new Set<number>();
  for (const imp of before) if (imp.graph) for (let i = imp.start; i <= imp.end; i++) drop.add(i);
  lines = lines.filter((_, i) => !drop.has(i));
  const own = ownCode(lines.join('\n'));
  const ownImports = readImports(lines.join('\n'));
  const imported = new Set(ownImports.flatMap((imp) => imp.bindings.filter((b) => !b.typeOnly).map((b) => b.local)));

  const want = new Map<string, Set<string>>();
  // "default:useSWR" asks for a default import named useSWR.
  const localOf = (n: string) => (n.startsWith('default:') ? n.slice(8) : n);
  for (const [spec, names] of needs) for (const n of names) if (!imported.has(localOf(n))) (want.get(spec) ?? want.set(spec, new Set()).get(spec)!).add(n);
  // Keep a name the graph imported earlier if your own code now uses it, so removing a wire never breaks your code.
  for (const key of previouslyGraph) {
    const [spec, name] = key.split('\u0000');
    if (!imported.has(localOf(name)) && usesName(own.replace(/^import .*$/gm, ''), localOf(name))) (want.get(spec) ?? want.set(spec, new Set()).get(spec)!).add(name);
  }
  const added = [...want]
    .filter(([, names]) => names.size)
    .map(([spec, names]) => {
      const all = [...names];
      const def = all.find((n) => n.startsWith('default:'));
      const named = all.filter((n) => !n.startsWith('default:')).sort();
      const parts = [def ? def.slice(8) : '', named.length ? `{ ${named.join(', ')} }` : ''].filter(Boolean).join(', ');
      return `import ${parts} from '${spec}'; ${GRAPH_IMPORT_MARK}`;
    });
  if (added.length) {
    let last = -1;
    readImports(lines.join('\n')).forEach((imp) => (last = imp.end));
    lines.splice(last + 1, 0, ...added);
    if (last < 0 && lines[added.length] !== '') lines.splice(added.length, 0, '');
  } else if (!regionLines.length) {
    // Nothing of the graph's is left: take out a blank first line the graph may have added.
    if (lines[0] === '' && source.split('\n')[0] !== '') lines.shift();
  }
  return lines.join('\n');
}
