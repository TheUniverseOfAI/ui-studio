/**
 * Live previews for graph nodes. The project is bundled once with its page
 * file swapped for a small switch that renders one component, picked by the
 * preview frame. Everything else stays the project's own code, so the
 * component renders inside the real App, with its providers.
 */
import { defaultProps } from '../blocks/registry';
import { flatBlocks, pageFilePath, type PageModel } from '../page-model';
import { compExt, type Stack } from '../stack';
import { adaptCode } from '../to-js';
import { componentFiles } from './analyze';

export const ORIGINAL_PAGE = (s: Pick<Stack, 'type' | 'lang'>) => `src/pages/HomeOriginal.${compExt(s)}`;

/** Name the frame uses for the whole page. */
export const PAGE_PREVIEW = '__page';

const SAFE = /^[^"{}\\\n\r]*$/;
const jsx = (k: string, v: string) => (SAFE.test(v) ? `${k}="${v}"` : `${k}={${JSON.stringify(v)}}`);

export function galleryFiles(files: Record<string, string>, stack: Stack, page: PageModel): Record<string, string> {
  const pagePath = pageFilePath(stack);
  const comps = componentFiles(files);
  const react = stack.type === 'react';
  const propsFor = (name: string) => flatBlocks(page.blocks).find((b) => b.component === name)?.props ?? defaultProps(name, stack);
  const imports = comps.map((c) => `import { ${c.name} } from '../blocks/${c.name}${react ? '' : '.js'}';`);
  let switcher: string;
  if (react) {
    switcher = [
      "import { Home as PageHome } from './HomeOriginal';",
      ...imports,
      '',
      'const previews: Record<string, () => any> = {',
      `  ${PAGE_PREVIEW}: () => <PageHome />,`,
      ...comps.map((c) => `  ${c.name}: () => <${c.name} ${Object.entries(propsFor(c.name)).map(([k, v]) => jsx(k, v)).join(' ')} />,`),
      '};',
      '',
      'export function Home() {',
      `  const pick = (window as any).__usGallery || '${PAGE_PREVIEW}';`,
      '  const render = previews[pick];',
      '  return render ? render() : null;',
      '}',
      '',
    ].join('\n');
  } else {
    switcher = [
      "import { Home as PageHome } from './HomeOriginal.js';",
      ...imports,
      '',
      'const previews = {',
      `  ${PAGE_PREVIEW}: () => PageHome(),`,
      ...comps.map((c) => `  ${c.name}: () => ${c.name}(${JSON.stringify(propsFor(c.name))}),`),
      '};',
      '',
      'export function Home() {',
      `  const render = previews[window.__usGallery || '${PAGE_PREVIEW}'];`,
      '  const out = render ? render() : [];',
      '  return Array.isArray(out) ? out : [out];',
      '}',
      '',
    ].join('\n');
  }
  return { ...files, [ORIGINAL_PAGE(stack)]: files[pagePath] ?? '', [pagePath]: react ? adaptCode(stack, switcher) : switcher };
}
