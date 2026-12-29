/**
 * Layout blocks hold other blocks: a Section band, Columns, a Stack and a Card.
 * On the Canvas you drop blocks into them; in code they are ordinary components
 * that render their children (React) or take a list of elements (pure JS).
 * Small content blocks (Heading, Text, Button) fill them in.
 */
import { lines, type GenContext } from '../codegen';
import type { PropDef } from './registry';

const choice = (name: string, label: string, def: string, options: [string, string][]): PropDef => ({ name, label, kind: 'choice', default: def, options: options.map(([value, l]) => ({ value, label: l })) });
const text = (name: string, label: string, def: string): PropDef => ({ name, label, kind: 'text', default: def });

const GAP = choice('gap', 'Gap', 'normal', [['tight', 'Tight'], ['normal', 'Normal'], ['roomy', 'Roomy']]);
const ALIGN = choice('align', 'Align', 'stretch', [['start', 'Start'], ['center', 'Center'], ['stretch', 'Stretch']]);

export interface LayoutDef {
  component: string;
  title: string;
  icon: string;
  doc: string;
  props: PropDef[];
  container: boolean;
  /** React body (TSX) inside the function, given destructured props. */
  react: (g: GenContext) => string[];
  /** Pure JS return expression lines. */
  js: (g: GenContext) => string[];
}

export const LAYOUT_BLOCKS: LayoutDef[] = [
  {
    component: 'Section',
    title: 'Section',
    icon: 'S',
    doc: 'A band across the page that holds other blocks. Background, spacing and width are set in the inspector.',
    props: [
      choice('background', 'Background', 'plain', [['plain', 'Plain'], ['muted', 'Muted'], ['accent', 'Accent']]),
      choice('spacing', 'Spacing', 'normal', [['tight', 'Tight'], ['normal', 'Normal'], ['roomy', 'Roomy']]),
      choice('width', 'Width', 'normal', [['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']]),
    ],
    container: true,
    react: () => [
      '  return (',
      '    <section className={`ui-band ui-band-${background} ui-space-${spacing}`}>',
      '      <div className={`ui-container ui-width-${width}`}>{children}</div>',
      '    </section>',
      '  );',
    ],
    js: () => ["  return h('section', { class: `ui-band ui-band-${background} ui-space-${spacing}` }, h('div', { class: `ui-container ui-width-${width}` }, ...children));"],
  },
  {
    component: 'Columns',
    title: 'Columns',
    icon: 'C',
    doc: 'Blocks side by side in 2, 3 or 4 columns. On narrow screens they stack.',
    props: [choice('count', 'Columns', '2', [['2', '2'], ['3', '3'], ['4', '4']]), GAP, ALIGN],
    container: true,
    react: () => ['  return <div className={`ui-cols ui-cols-${count} ui-gap-${gap} ui-align-${align}`}>{children}</div>;'],
    js: () => ["  return h('div', { class: `ui-cols ui-cols-${count} ui-gap-${gap} ui-align-${align}` }, ...children);"],
  },
  {
    component: 'Stack',
    title: 'Stack',
    icon: 'K',
    doc: 'Blocks one under the other, or in a row that wraps.',
    props: [choice('direction', 'Direction', 'column', [['column', 'Down'], ['row', 'Across']]), GAP, choice('align', 'Align', 'start', [['start', 'Start'], ['center', 'Center'], ['stretch', 'Stretch']])],
    container: true,
    react: () => ['  return <div className={`ui-stack ui-stack-${direction} ui-gap-${gap} ui-align-${align}`}>{children}</div>;'],
    js: () => ["  return h('div', { class: `ui-stack ui-stack-${direction} ui-gap-${gap} ui-align-${align}` }, ...children);"],
  },
  {
    component: 'Card',
    title: 'Card',
    icon: 'D',
    doc: 'A box with an optional heading that holds other blocks.',
    props: [text('heading', 'Heading', 'Card title')],
    container: true,
    react: () => ['  return (', '    <div className="ui-box">', '      {heading ? <h3 className="ui-box-title">{heading}</h3> : null}', '      {children}', '    </div>', '  );'],
    js: () => ["  return h('div', { class: 'ui-box' }, heading ? h('h3', { class: 'ui-box-title' }, heading) : null, ...children);"],
  },
  {
    component: 'Heading',
    title: 'Heading',
    icon: 'H',
    doc: 'A heading. Level 1 is the page title; use it once per page.',
    props: [text('text', 'Text', 'A clear heading'), choice('level', 'Level', '2', [['1', '1'], ['2', '2'], ['3', '3']])],
    container: false,
    react: () => ["  const Tag = (level === '1' ? 'h1' : level === '3' ? 'h3' : 'h2') as 'h1' | 'h2' | 'h3';", '  return <Tag className={`ui-heading ui-heading-${level}`}>{text}</Tag>;'],
    js: () => ["  return h(level === '1' ? 'h1' : level === '3' ? 'h3' : 'h2', { class: `ui-heading ui-heading-${level}` }, text);"],
  },
  {
    component: 'Text',
    title: 'Text',
    icon: 'P',
    doc: 'A paragraph of text.',
    props: [text('text', 'Text', 'Say what this part of the page is for, in a sentence or two.'), choice('tone', 'Tone', 'normal', [['normal', 'Normal'], ['muted', 'Muted'], ['lead', 'Lead']])],
    container: false,
    react: () => ['  return <p className={`ui-text ui-text-${tone}`}>{text}</p>;'],
    js: () => ["  return h('p', { class: `ui-text ui-text-${tone}` }, text);"],
  },
  {
    component: 'Button',
    title: 'Button',
    icon: 'B',
    doc: 'A link styled as a button. The link is a page path like /pricing, or a full address.',
    props: [text('label', 'Label', 'Get started'), text('to', 'Link', '/'), choice('variant', 'Style', 'primary', [['primary', 'Primary'], ['outline', 'Outline']])],
    container: false,
    react: (g) => [g.router ? "  const href = to.startsWith('/') ? `#${to}` : to;" : "  const href = to.startsWith('/') ? `#${to.slice(1) || 'top'}` : to;", '  return (', '    <a className={`ui-btn ui-btn-${variant}`} href={href}>', '      {label}', '    </a>', '  );'],
    js: (g) => [g.router ? "  const href = to.startsWith('/') ? `#${to}` : to;" : "  const href = to.startsWith('/') ? `#${to.slice(1) || 'top'}` : to;", "  return h('a', { class: `ui-btn ui-btn-${variant}`, href }, label);"],
  },
];

const jsStr = (v: string) => `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function layoutReact(d: LayoutDef, g: GenContext): string {
  const params = [...d.props.map((p) => `${p.name} = ${jsStr(p.default)}`), ...(d.container ? ['children'] : [])];
  const type = `type ${d.component}Props = { ${[...d.props.map((p) => `${p.name}?: string`), ...(d.container ? ['children?: ReactNode'] : [])].join('; ')} };`;
  return lines(d.container && "import type { ReactNode } from 'react';", d.container && '', type, '', `/** ${d.doc} */`, `export function ${d.component}({ ${params.join(', ')} }: ${d.component}Props) {`, ...d.react(g), '}', '');
}

export function layoutJs(d: LayoutDef, g: GenContext): string {
  const params = d.props.map((p) => `${p.name} = ${jsStr(p.default)}`);
  return lines("import { h } from '../lib/dom.js';", '', `/** ${d.doc}${d.container ? ' The second argument is the list of blocks inside it.' : ''} */`, `export function ${d.component}({ ${params.join(', ')} } = {}${d.container ? ', children = []' : ''}) {`, ...d.js(g), '}', '');
}
