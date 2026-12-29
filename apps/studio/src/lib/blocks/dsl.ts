/**
 * A small description language for presentational blocks. One description
 * becomes both a React component (TSX) and a pure JS block (h() calls), so
 * every page type ships in every project type with the same markup and the
 * same ui- classes. Props are text, set in the inspector. List props hold
 * items separated by ";" with fields separated by "|", or plain commas.
 *
 *   ['h2', { class: 'ui-section-title' }, '$heading']       a prop
 *   { each: '$plans', fields: ['name', 'price'], node: ... }  one node per item
 *   '@name'                                                    a field of the item
 *   { each: '@features', node: ['li', {}, '@feature'] }        a comma list inside an item
 */
import { lines, link, type GenContext } from '../codegen';
import type { PropDef } from './registry';

export type Text = string;
export type El = [string, Record<string, string>, ...Child[]];
export interface Each {
  each: string;
  /** Item fields for ";" lists of "a|b|c" items. Leave out for a comma list; the item is then @item. */
  fields?: string[];
  /** Name of the single value in a comma list. Default item. */
  as?: string;
  node: El;
}
export type Child = Text | El | Each;

export interface StaticBlock {
  component: string;
  title: string;
  doc: string;
  props: PropDef[];
  root: El;
}

const jsStr = (v: string) => `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const jsxText = (v: string) => v.replace(/[{}<>]/g, (ch) => `{'${ch}'}`);

/** A value in an attribute or text: $prop, @field or plain text. Supports "text $prop more" too. */
function ref(v: string): { code: string; dynamic: boolean } {
  if (/^[$@]\w+$/.test(v)) return { code: v.slice(1), dynamic: true };
  if (/[$@]\w+/.test(v)) return { code: '`' + v.replace(/`/g, '\\`').replace(/[$@](\w+)/g, (_m, n) => '${' + n + '}') + '`', dynamic: true };
  return { code: v, dynamic: false };
}

const ATTR_JSX: Record<string, string> = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', colspan: 'colSpan', datetime: 'dateTime' };

function split(listRef: string, fields?: string[]): string {
  const src = listRef.slice(1);
  return fields ? `${src}.split(';').map((item) => item.trim()).filter(Boolean)` : `${src}.split(',').map((item) => item.trim()).filter(Boolean)`;
}

function eachVar(e: Each): string {
  return e.fields ? 'entry' : (e.as ?? 'item');
}

function jsxNode(n: El, ind: string): string[] {
  const [tag, attrs, ...kids] = n;
  const a = Object.entries(attrs).map(([k, v]) => {
    const r = ref(v);
    const key = ATTR_JSX[k] ?? k;
    return r.dynamic ? `${key}={${r.code}}` : `${key}="${v}"`;
  });
  const open = `<${tag}${a.length ? ' ' + a.join(' ') : ''}`;
  if (!kids.length) return [`${ind}${open} />`];
  const inline = kids.every((k) => typeof k === 'string');
  if (inline) return [`${ind}${open}>${kids.map((k) => (ref(k as string).dynamic ? `{${ref(k as string).code}}` : jsxText(k as string))).join('')}</${tag}>`];
  const out = [`${ind}${open}>`];
  for (const k of kids) out.push(...jsxChild(k, ind + '  '));
  out.push(`${ind}</${tag}>`);
  return out;
}

function jsxChild(k: Child, ind: string): string[] {
  if (typeof k === 'string') return [ref(k).dynamic ? `${ind}{${ref(k).code}}` : `${ind}${jsxText(k)}`];
  if (Array.isArray(k)) return jsxNode(k, ind);
  const v = eachVar(k);
  const keyField = k.fields ? k.fields[0] : v;
  const node = [k.node[0], { key: `@${keyField}`, ...k.node[1] }, ...(k.node.slice(2) as Child[])] as El;
  if (k.fields)
    return [
      `${ind}{${split(k.each, k.fields)}.map((entry) => {`,
      `${ind}  const [${k.fields.join(', ')}] = entry.split('|').map((part) => part.trim());`,
      `${ind}  return (`,
      ...jsxNode(node, ind + '    '),
      `${ind}  );`,
      `${ind}})}`,
    ];
  return [`${ind}{${split(k.each)}.map((${v}) => (`, ...jsxNode(node, ind + '  '), `${ind}))}`];
}

function hNode(n: El, ind: string): string[] {
  const [tag, attrs, ...kids] = n;
  const a = Object.entries(attrs).map(([k, v]) => {
    const r = ref(v);
    const key = /^[a-z]+$/.test(k) ? k : jsStr(k);
    return `${key}: ${r.dynamic ? r.code : jsStr(v)}`;
  });
  const head = `h('${tag}', { ${a.join(', ')} }`.replace('{  }', '{}');
  if (!kids.length) return [`${ind}${head})`];
  const simple = kids.every((k) => typeof k === 'string');
  if (simple) return [`${ind}${head}, ${kids.map((k) => (ref(k as string).dynamic ? ref(k as string).code : jsStr(k as string))).join(', ')})`];
  const out = [`${ind}${head},`];
  kids.forEach((k, i) => {
    const part = hChild(k, ind + '  ');
    part[part.length - 1] += i < kids.length - 1 ? ',' : '';
    out.push(...part);
  });
  out.push(`${ind})`);
  return out;
}

function hChild(k: Child, ind: string): string[] {
  if (typeof k === 'string') return [`${ind}${ref(k).dynamic ? ref(k).code : jsStr(k)}`];
  if (Array.isArray(k)) return hNode(k, ind);
  const v = eachVar(k);
  if (k.fields)
    return [`${ind}${split(k.each, k.fields)}.map((entry) => {`, `${ind}  const [${k.fields.join(', ')}] = entry.split('|').map((part) => part.trim());`, `${ind}  return (`, ...hNode(k.node, ind + '    '), `${ind}  );`, `${ind}})`];
  return [`${ind}${split(k.each)}.map((${v}) =>`, ...hNode(k.node, ind + '  '), `${ind})`];
}

const propType = (b: StaticBlock) => `type ${b.component}Props = { ${b.props.map((p) => `${p.name}?: string`).join('; ')} };`;
const defaults = (b: StaticBlock) => b.props.map((p) => `${p.name} = ${jsStr(p.default)}`);

/** Replaces link:slug attribute values with this project's kind of link. */
function withLinks(n: El, g: GenContext): El {
  const [tag, attrs, ...kids] = n;
  const a = Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, v.startsWith('link:') ? link(g, v.slice(5)) : v]));
  return [tag, a, ...kids.map((k) => (typeof k === 'string' ? k : Array.isArray(k) ? withLinks(k, g) : { ...k, node: withLinks(k.node, g) }))];
}

export function reactStatic(b: StaticBlock, g: GenContext): string {
  b = { ...b, root: withLinks(b.root, g) };
  const d = defaults(b);
  const sig = d.join(', ').length > 90 ? [`export function ${b.component}({`, ...d.map((x) => `  ${x},`), `}: ${b.component}Props) {`] : [`export function ${b.component}({ ${d.join(', ')} }: ${b.component}Props) {`];
  return lines(propType(b), '', `/** ${b.doc} */`, ...sig, '  return (', ...jsxNode(b.root, '    '), '  );', '}', '');
}

export function jsStatic(b: StaticBlock, g: GenContext): string {
  b = { ...b, root: withLinks(b.root, g) };
  const d = defaults(b);
  return lines("import { h } from '../lib/dom.js';", '', `/** ${b.doc} */`, `export function ${b.component}({ ${d.join(', ')} } = {}) {`, '  return (', ...hNode(b.root, '    '), '  );', '}', '');
}
