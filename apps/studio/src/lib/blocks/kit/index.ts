/**
 * The UI kit: controls, overlays, navigation, records and app screens. Each
 * block is one template per language, <Name>.tsx.tpl for React and
 * <Name>.js.tpl for pure JavaScript, kept as real code so it reads and
 * diffs like the files it writes. A few tokens adapt it to the project:
 *   __ROUTER__        true when the project has a router (links are #/path)
 *   __HREF:slug__     a link to a page: #/slug with a router, #slug without
 * React 17 has no useId, so it gets a small stand-in. Prop defaults are read
 * from the template's own function signature, so there is one place to edit.
 */
import { link, type GenContext } from '../../codegen';
import type { Files } from '../../templates';
import type { PropDef } from '../registry';

const TSX = import.meta.glob('./*.tsx.tpl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const JS = import.meta.glob('./*.js.tpl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const tsxTemplate = (component: string) => TSX[`./${component}.tsx.tpl`];
export const jsTemplate = (component: string) => JS[`./${component}.js.tpl`];

/** [prop name, label] for a text prop, or [name, label, choices] where each choice is "value" or "value:Label". */
export type KitProp = [string, string] | [string, string, string[]];

export interface KitDef {
  component: string;
  title: string;
  category: string;
  description: string;
  props: KitProp[];
  /** Takes other blocks inside it. */
  container?: boolean;
  /** Stand-in API files it reads (keys of DATA_APIS). */
  data?: string[];
  /** One line for the wiring list. */
  wiring?: string;
  /** Library id, when it differs from the component name in kebab case. */
  id?: string;
}

/** Reads `name = 'value'` defaults from the template's exported function signature. */
export function templateDefaults(src: string): Record<string, string> {
  const at = src.indexOf('export function ');
  if (at < 0) return {};
  const open = src.indexOf('{', src.indexOf('(', at));
  let depth = 0;
  let end = open;
  for (; end < src.length; end++) {
    if (src[end] === '{') depth++;
    else if (src[end] === '}' && --depth === 0) break;
  }
  const out: Record<string, string> = {};
  for (const m of src.slice(open + 1, end).matchAll(/(\w+) = '((?:[^'\\]|\\.)*)'/g)) out[m[1]] = m[2].replace(/\\(.)/g, '$1');
  return out;
}

export function kitProps(d: KitDef): PropDef[] {
  const defs = templateDefaults(tsxTemplate(d.component) ?? '');
  return d.props.map(([name, label, choices]) =>
    choices
      ? { name, label, kind: 'choice' as const, default: defs[name] ?? '', options: choices.map((c) => { const [value, l] = c.split(':'); return { value, label: l ?? value }; }) }
      : { name, label, kind: 'text' as const, default: defs[name] ?? '' },
  );
}

/** React 17: useId becomes a ref holding a random id. */
function withoutUseId(src: string): string {
  if (!src.includes('useId')) return src;
  return src
    .replace(/^import \{([^}]*)\} from 'react';$/m, (_, names: string) => {
      const list = names.split(',').map((n) => n.trim()).filter(Boolean).filter((n) => n !== 'useId');
      if (!list.includes('useRef')) list.push('useRef');
      list.sort((a, b) => a.replace(/^type /, '').localeCompare(b.replace(/^type /, '')));
      return `import { ${list.join(', ')} } from 'react';`;
    })
    .replace(/useId\(\)/g, 'useRef(`ui-${Math.random().toString(36).slice(2, 8)}`).current');
}

export function kitSource(d: KitDef, g: GenContext): string {
  let src = (g.react ? tsxTemplate(d.component) : jsTemplate(d.component)) ?? '';
  src = src.replace(/__ROUTER__/g, String(g.router)).replace(/__HREF:([\w/-]*)__/g, (_, slug: string) => link(g, slug));
  if (g.react && !g.hasUseId) src = withoutUseId(src);
  return src;
}

export type KitSupport = (g: GenContext, key: string) => Files;
