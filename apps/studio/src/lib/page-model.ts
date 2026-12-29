/**
 * The page model behind the Canvas: an ordered list of block instances with
 * their props. It is saved as a normal page file. The region between the
 * canvas:start and canvas:end markers is written by the Canvas and read back
 * when you edit the code, so both stay in sync. Code outside the region is left alone.
 */
import { rel } from './codegen';
import { compExt, type Stack } from './stack';

export interface BlockInstance {
  id: string;
  /** Component name, e.g. Hero. Matches a section in the blocks registry or a component you wrote. */
  component: string;
  props: Record<string, string>;
}

export interface PageModel {
  name: string;
  blocks: BlockInstance[];
}

export const emptyPage = (): PageModel => ({ name: 'Home', blocks: [] });

type Lang = Pick<Stack, 'type' | 'lang'>;

export function pageFilePath(s: Lang, name = 'Home'): string {
  return `src/pages/${name}.${compExt(s)}`;
}

/** The page a page file belongs to, e.g. src/pages/About.tsx -> About. */
export function pageNameOf(path: string): string | null {
  return path.match(/^src\/pages\/([A-Z]\w*)\.(tsx|jsx|js)$/)?.[1] ?? null;
}

export function blockFilePath(s: Lang, component: string): string {
  return `src/blocks/${component}.${compExt(s)}`;
}

const START = 'canvas:start';
const END = 'canvas:end';
const NOTE = 'the Canvas keeps this list in sync. Edit it here or there.';

const SAFE_ATTR = /^[^"{}\\\n\r]*$/;

function jsxAttr(key: string, value: string): string {
  return SAFE_ATTR.test(value) ? `${key}="${value}"` : `${key}={${JSON.stringify(value)}}`;
}

export function renderRegion(s: Lang, page: PageModel, indent: string): string[] {
  if (s.type === 'react')
    return page.blocks.map((b) => {
      const attrs = Object.entries(b.props).map(([k, v]) => jsxAttr(k, v));
      return `${indent}<${b.component}${attrs.length ? ' ' + attrs.join(' ') : ''} />`;
    });
  return page.blocks.map((b) => {
    const props = Object.entries(b.props).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
    return `${indent}${b.component}({ ${props.join(', ')} }),`;
  });
}

function importLine(s: Lang, component: string, pageFile: string): string {
  const target = blockFilePath(s, component);
  return `import { ${component} } from '${rel(pageFile, target, s.type === 'js')}';`;
}

/** Writes a fresh page file for the model. */
export function renderPageFile(s: Lang, page: PageModel): string {
  const file = pageFilePath(s, page.name);
  const components = [...new Set(page.blocks.map((b) => b.component))];
  const imports = components.map((c) => importLine(s, c, file));
  if (s.type === 'react') {
    return [
      ...imports,
      ...(imports.length ? [''] : []),
      `export function ${page.name}() {`,
      '  return (',
      '    <>',
      `      {/* ${START} · ${NOTE} */}`,
      ...renderRegion(s, page, '      '),
      `      {/* ${END} */}`,
      '    </>',
      '  );',
      '}',
      '',
    ].join('\n');
  }
  return [
    ...imports,
    ...(imports.length ? [''] : []),
    '/** Returns the page as a list of elements, top to bottom. */',
    `export function ${page.name}() {`,
    '  return [',
    `    // ${START} · ${NOTE}`,
    ...renderRegion(s, page, '    '),
    `    // ${END}`,
    '  ];',
    '}',
    '',
  ].join('\n');
}

/**
 * Updates an existing page file for a changed model: rewrites only the canvas
 * region and adds or removes the import lines UI Studio wrote. Anything else
 * you added stays. Falls back to a fresh file when the markers are gone.
 */
export function updatePageFile(s: Lang, source: string, page: PageModel, knownComponents: string[]): string {
  const file = pageFilePath(s, page.name);
  const all = source.split('\n');
  const start = all.findIndex((l) => l.includes(START));
  const end = all.findIndex((l, i) => i > start && l.includes(END));
  if (start < 0 || end < 0) return renderPageFile(s, page);
  const indent = all[start].match(/^\s*/)?.[0] ?? '';
  const next = [...all.slice(0, start + 1), ...renderRegion(s, page, indent), ...all.slice(end)];

  const used = new Set(page.blocks.map((b) => b.component));
  const generated = new Map(knownComponents.map((c) => [importLine(s, c, file), c]));
  // Drop UI Studio's own import lines for blocks no longer on the page.
  const kept = next.filter((l) => !(generated.has(l.trim()) && !used.has(generated.get(l.trim())!)));
  const present = new Set(kept.map((l) => l.trim()));
  const missing = [...used].filter((c) => knownComponents.includes(c)).map((c) => importLine(s, c, file)).filter((l) => !present.has(l));
  if (missing.length) {
    let lastImport = -1;
    kept.forEach((l, i) => {
      if (/^import\s/.test(l)) lastImport = i;
    });
    const at = lastImport + 1;
    const insert = lastImport < 0 ? [...missing, ''] : missing;
    kept.splice(at, 0, ...insert);
  }
  return kept.join('\n');
}

export type ParseResult = { ok: true; blocks: Omit<BlockInstance, 'id'>[] } | { ok: false; reason: string };

const unescapeJson = (raw: string) => JSON.parse(raw) as string;

/** Reads the block list back out of a page file. */
export function parsePageFile(s: Lang, source: string): ParseResult {
  const all = source.split('\n');
  const start = all.findIndex((l) => l.includes(START));
  const end = all.findIndex((l, i) => i > start && l.includes(END));
  if (start < 0 || end < 0) return { ok: false, reason: 'The canvas:start and canvas:end comments are missing, so the Canvas cannot read this page.' };
  const region = all.slice(start + 1, end).join('\n');
  const blocks: Omit<BlockInstance, 'id'>[] = [];
  try {
    if (s.type === 'react') {
      const tag = /<([A-Z][A-Za-z0-9_]*)((?:\s+[A-Za-z_][\w-]*=(?:"[^"]*"|\{"(?:[^"\\]|\\.)*"\}))*)\s*\/>/g;
      let consumed = region;
      for (const m of region.matchAll(tag)) {
        const props: Record<string, string> = {};
        for (const a of m[2].matchAll(/([A-Za-z_][\w-]*)=(?:"([^"]*)"|\{("(?:[^"\\]|\\.)*")\})/g)) props[a[1]] = a[2] ?? unescapeJson(a[3]);
        blocks.push({ component: m[1], props });
        consumed = consumed.replace(m[0], '');
      }
      const rest = consumed.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').trim();
      if (rest) return { ok: false, reason: `The Canvas can only read self-closing blocks with text props here. It could not read: ${rest.slice(0, 80)}` };
    } else {
      const call = /([A-Z][A-Za-z0-9_]*)\(\{([^\n]*)\}\),?/g;
      let consumed = region;
      for (const m of region.matchAll(call)) {
        const props: Record<string, string> = {};
        for (const a of m[2].matchAll(/([A-Za-z_]\w*)\s*:\s*("(?:[^"\\]|\\.)*")/g)) props[a[1]] = unescapeJson(a[2]);
        blocks.push({ component: m[1], props });
        consumed = consumed.replace(m[0], '');
      }
      const rest = consumed.replace(/\/\/[^\n]*/g, '').trim();
      if (rest) return { ok: false, reason: `The Canvas can only read block calls with text props here. It could not read: ${rest.slice(0, 80)}` };
    }
  } catch {
    return { ok: false, reason: 'A prop value in the canvas region is not a valid string.' };
  }
  return { ok: true, blocks };
}

/** Keeps instance ids stable when the list is read back from code. */
export function reconcile(prev: BlockInstance[], parsed: Omit<BlockInstance, 'id'>[], newId: () => string): BlockInstance[] {
  const pool = [...prev];
  return parsed.map((p, i) => {
    const sameSlot = pool[i] && pool[i].component === p.component ? pool[i] : undefined;
    const match = sameSlot ?? pool.find((b) => b.component === p.component);
    if (match) pool.splice(pool.indexOf(match), 1, { ...match, component: '\u0000' });
    return { id: match?.id ?? newId(), component: p.component, props: p.props };
  });
}
