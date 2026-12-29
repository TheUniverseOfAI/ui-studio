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
  /** Blocks inside a layout block (Section, Columns, Stack, Card). Missing on blocks that take no children. */
  children?: BlockInstance[];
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

export interface RegionOptions {
  /**
   * Preview only: wraps every block in a marker element (display: contents)
   * so the preview can tell which block a click or drag is on, and puts a drop
   * area in empty layout blocks. Never written into the project's files.
   */
  wrap?: boolean;
}

/** Every block on a page, parents before their children, in page order. */
export function flatBlocks(blocks: BlockInstance[]): BlockInstance[] {
  return blocks.flatMap((b) => [b, ...flatBlocks(b.children ?? [])]);
}

function reactLines(b: BlockInstance, indent: string, o: RegionOptions): string[] {
  const attrs = Object.entries(b.props).map(([k, v]) => jsxAttr(k, v));
  const open = `<${b.component}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
  let out: string[];
  if (!b.children) out = [`${indent}${open} />`];
  else if (!b.children.length) out = o.wrap ? [`${indent}${open}>`, `${indent}  <UsEmpty />`, `${indent}</${b.component}>`] : [`${indent}${open} />`];
  else out = [`${indent}${open}>`, ...b.children.flatMap((c) => reactLines(c, indent + '  ', o)), `${indent}</${b.component}>`];
  if (!o.wrap) return out;
  return [`${indent}<UsBlock id=${JSON.stringify(b.id)}>`, ...out.map((l) => '  ' + l), `${indent}</UsBlock>`];
}

function jsLines(b: BlockInstance, indent: string, o: RegionOptions): string[] {
  const props = Object.entries(b.props).map(([k, v]) => `${k}: ${JSON.stringify(v)}`);
  const args = `{ ${props.join(', ')} }`.replace('{  }', '{}');
  const pre = o.wrap ? `__usBlock(${JSON.stringify(b.id)}, ` : '';
  const post = o.wrap ? ')' : '';
  if (!b.children || (!b.children.length && !o.wrap)) return [`${indent}${pre}${b.component}(${args})${post},`];
  const kids = b.children.length ? b.children.flatMap((c) => jsLines(c, indent + '  ', o)) : [`${indent}  __usEmpty(),`];
  return [`${indent}${pre}${b.component}(${args}, [`, ...kids, `${indent}])${post},`];
}

export function renderRegion(s: Lang, page: PageModel, indent: string, o: RegionOptions = {}): string[] {
  return page.blocks.flatMap((b) => (s.type === 'react' ? reactLines(b, indent, o) : jsLines(b, indent, o)));
}

function importLine(s: Lang, component: string, pageFile: string): string {
  const target = blockFilePath(s, component);
  return `import { ${component} } from '${rel(pageFile, target, s.type === 'js')}';`;
}

/** Writes a fresh page file for the model. */
export function renderPageFile(s: Lang, page: PageModel): string {
  const file = pageFilePath(s, page.name);
  const components = [...new Set(flatBlocks(page.blocks).map((b) => b.component))];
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

  const used = new Set(flatBlocks(page.blocks).map((b) => b.component));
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

export type ParsedBlock = { component: string; props: Record<string, string>; children?: ParsedBlock[] };
export type ParseResult = { ok: true; blocks: ParsedBlock[] } | { ok: false; reason: string };

class Fail extends Error {}

/**
 * A small reader for the canvas region. It understands exactly what the Canvas
 * writes, plus the usual hand edits: blocks with text props, nested inside
 * layout blocks, comments, single or double quotes in JS, any spacing.
 */
class Reader {
  i = 0;
  constructor(
    readonly src: string,
    readonly react: boolean,
  ) {}

  fail(what: string): never {
    const rest = this.src.slice(this.i).trim().slice(0, 80);
    throw new Fail(this.react ? `The Canvas can only read self-closing blocks with text props here. It could not read: ${rest || what}` : `The Canvas can only read block calls with text props here. It could not read: ${rest || what}`);
  }

  skip() {
    for (;;) {
      const before = this.i;
      while (this.i < this.src.length && /\s/.test(this.src[this.i])) this.i++;
      if (this.react && this.src.startsWith('{/*', this.i)) {
        const end = this.src.indexOf('*/}', this.i);
        if (end < 0) this.fail('an unfinished comment');
        this.i = end + 3;
      } else if (!this.react && this.src.startsWith('//', this.i)) {
        const end = this.src.indexOf('\n', this.i);
        this.i = end < 0 ? this.src.length : end + 1;
      } else if (!this.react && this.src.startsWith('/*', this.i)) {
        const end = this.src.indexOf('*/', this.i);
        if (end < 0) this.fail('an unfinished comment');
        this.i = end + 2;
      }
      if (this.i === before) return;
    }
  }

  done() {
    this.skip();
    return this.i >= this.src.length;
  }

  peek(s: string) {
    this.skip();
    return this.src.startsWith(s, this.i);
  }

  eat(s: string) {
    if (!this.peek(s)) this.fail(`"${s}"`);
    this.i += s.length;
  }

  name(re = /^[A-Z][A-Za-z0-9_]*/): string {
    this.skip();
    const m = this.src.slice(this.i).match(re);
    if (!m) this.fail('a block name');
    this.i += m[0].length;
    return m[0];
  }

  /** A string literal: "json", or 'single' in JS. */
  str(): string {
    this.skip();
    const q = this.src[this.i];
    if (q !== '"' && !(q === "'" && !this.react)) this.fail('a text value');
    let j = this.i + 1;
    while (j < this.src.length && this.src[j] !== q) j += this.src[j] === '\\' ? 2 : 1;
    if (j >= this.src.length) this.fail('an unfinished text value');
    const raw = this.src.slice(this.i, j + 1);
    this.i = j + 1;
    try {
      if (q === '"') return JSON.parse(raw) as string;
      return JSON.parse('"' + raw.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"') + '"') as string;
    } catch {
      throw new Fail('A prop value in the canvas region is not a valid string.');
    }
  }

  // JSX: <Name a="x" b={"y"} /> or <Name ...> children </Name>
  element(): ParsedBlock {
    this.eat('<');
    const component = this.name();
    const props: Record<string, string> = {};
    for (;;) {
      if (this.peek('/>')) {
        this.i += 2;
        return { component, props };
      }
      if (this.peek('>')) {
        this.i += 1;
        const children: ParsedBlock[] = [];
        while (!this.peek('</')) {
          if (this.done()) this.fail(`the closing </${component}>`);
          if (!this.peek('<')) this.fail('a block');
          children.push(this.element());
        }
        this.i += 2;
        if (this.name() !== component) this.fail(`the closing </${component}>`);
        this.eat('>');
        return { component, props, children };
      }
      const key = this.name(/^[A-Za-z_][\w-]*/);
      this.eat('=');
      this.skip();
      if (this.src[this.i] === '"') {
        const end = this.src.indexOf('"', this.i + 1);
        if (end < 0) this.fail('an unfinished text value');
        props[key] = this.src.slice(this.i + 1, end);
        this.i = end + 1;
      } else {
        this.eat('{');
        props[key] = this.str();
        this.eat('}');
      }
    }
  }

  // JS: Name({ a: "x" }) or Name({ ... }, [ Child(), ... ])
  call(): ParsedBlock {
    const component = this.name();
    const props: Record<string, string> = {};
    this.eat('(');
    if (this.peek('{')) {
      this.i += 1;
      while (!this.peek('}')) {
        const key = this.peek('"') || this.peek("'") ? this.str() : this.name(/^[A-Za-z_$][\w$]*/);
        this.eat(':');
        props[key] = this.str();
        if (!this.peek('}')) this.eat(',');
      }
      this.i += 1;
    }
    let children: ParsedBlock[] | undefined;
    if (this.peek(',')) {
      this.i += 1;
      if (this.peek('[')) {
        this.i += 1;
        children = [];
        while (!this.peek(']')) {
          children.push(this.call());
          if (!this.peek(']')) this.eat(',');
        }
        this.i += 1;
        if (this.peek(',')) this.i += 1;
      }
    }
    this.eat(')');
    return children ? { component, props, children } : { component, props };
  }
}

/** Reads the block list back out of a page file. */
export function parsePageFile(s: Lang, source: string): ParseResult {
  const all = source.split('\n');
  const start = all.findIndex((l) => l.includes(START));
  const end = all.findIndex((l, i) => i > start && l.includes(END));
  if (start < 0 || end < 0) return { ok: false, reason: 'The canvas:start and canvas:end comments are missing, so the Canvas cannot read this page.' };
  const region = all.slice(start + 1, end).join('\n');
  const r = new Reader(region, s.type === 'react');
  const blocks: ParsedBlock[] = [];
  try {
    while (!r.done()) {
      if (s.type === 'react') blocks.push(r.element());
      else {
        blocks.push(r.call());
        if (r.peek(',')) r.i += 1;
      }
    }
  } catch (err) {
    if (err instanceof Fail) return { ok: false, reason: err.message };
    throw err;
  }
  return { ok: true, blocks };
}

/** Keeps instance ids stable when the list is read back from code, level by level. */
export function reconcile(prev: BlockInstance[], parsed: ParsedBlock[], newId: () => string): BlockInstance[] {
  const pool = [...prev];
  return parsed.map((p, i) => {
    const sameSlot = pool[i] && pool[i].component === p.component ? pool[i] : undefined;
    const match = sameSlot ?? pool.find((b) => b.component === p.component);
    if (match) pool.splice(pool.indexOf(match), 1, { ...match, component: '\u0000' });
    const out: BlockInstance = { id: match?.id ?? newId(), component: p.component, props: p.props };
    if (p.children) out.children = reconcile(match?.children ?? [], p.children, newId);
    return out;
  });
}

const REACT_HELPERS = (ts: boolean) => [
  '',
  '// Added by UI Studio for the Canvas preview only; your files do not have this.',
  `function UsBlock({ id, children }${ts ? ': { id: string; children?: any }' : ''}) {`,
  "  return <div data-us-block={id} style={{ display: 'contents' }}>{children}</div>;",
  '}',
  'function UsEmpty() {',
  '  return <div data-us-empty="" aria-hidden="true">Drop blocks here</div>;',
  '}',
  '',
];

const JS_HELPERS = [
  '',
  '// Added by UI Studio for the Canvas preview only; your files do not have this.',
  'function __usBlock(id, el) {',
  "  const w = document.createElement('div');",
  "  w.setAttribute('data-us-block', id);",
  "  w.style.display = 'contents';",
  '  w.append(...[el].flat().filter((c) => c != null && c !== false));',
  '  return w;',
  '}',
  'function __usEmpty() {',
  "  const d = document.createElement('div');",
  "  d.setAttribute('data-us-empty', '');",
  "  d.setAttribute('aria-hidden', 'true');",
  "  d.textContent = 'Drop blocks here';",
  '  return d;',
  '}',
  '',
];

/**
 * The page file as the Canvas preview runs it: the same code, with each block
 * wrapped in a marker so clicks, drags and text edits map to the block. Returns
 * the source unchanged when the region cannot be found.
 */
export function previewPageFile(s: Lang & { lang?: 'ts' | 'js' }, source: string, page: PageModel): string {
  const all = source.split('\n');
  const start = all.findIndex((l) => l.includes(START));
  const end = all.findIndex((l, i) => i > start && l.includes(END));
  if (start < 0 || end < 0) return source;
  const indent = all[start].match(/^\s*/)?.[0] ?? '';
  const next = [...all.slice(0, start + 1), ...renderRegion(s, page, indent, { wrap: true }), ...all.slice(end)];
  const helpers = s.type === 'react' ? REACT_HELPERS(s.lang !== 'js') : JS_HELPERS;
  return [...next, ...helpers].join('\n');
}
