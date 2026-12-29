import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../src/lib/blocks/registry';
import { parsePageFile, renderPageFile, updatePageFile, type PageModel } from '../src/lib/page-model';
import { createProject, editFile, insertSections, moveBlock, removeBlock, setBlockProp } from '../src/lib/project';
import { defaultStack } from '../src/lib/stack';

const page: PageModel = {
  name: 'Home',
  blocks: [
    { id: 'a', component: 'Hero', props: { heading: 'Say "hi" {now}', layout: 'left' } },
    { id: 'b', component: 'SignIn', props: { title: 'Sign in' } },
  ],
};

describe('page model', () => {
  for (const type of ['react', 'js'] as const) {
    it(`round-trips the block list through the ${type} page file`, () => {
      const src = renderPageFile({ type }, page);
      const parsed = parsePageFile({ type }, src);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) expect(parsed.blocks).toEqual(page.blocks.map(({ component, props }) => ({ component, props })));
    });
  }

  it('keeps your own code outside the canvas region', () => {
    const src = renderPageFile({ type: 'react' }, page).replace('export function Home() {', "import { Banner } from '../Banner';\n\nexport function Home() {\n  // my note");
    const next = updatePageFile({ type: 'react' }, src, { ...page, blocks: [page.blocks[1]] }, Object.keys(SECTIONS));
    expect(next).toContain("import { Banner } from '../Banner';");
    expect(next).toContain('// my note');
    expect(next).not.toContain("from '../blocks/Hero'");
    expect(next).toContain("import { SignIn } from '../blocks/SignIn';");
  });

  it('reads a code edit back into the canvas and keeps ids', () => {
    let p = createProject('Test', defaultStack('react', '18'));
    p = insertSections(p, ['Hero', 'SignIn']).project;
    const ids = p.page.blocks.map((b) => b.id);
    const file = 'src/pages/Home.tsx';
    const edited = p.files[file].replace('heading="Everything for your store"', 'heading="Hello there"');
    p = editFile(p, file, edited);
    expect(p.pageSyncError).toBeNull();
    expect(p.page.blocks[0].props.heading).toBe('Hello there');
    expect(p.page.blocks.map((b) => b.id)).toEqual(ids);
  });

  it('reports, without losing the page, when code cannot be read', () => {
    let p = insertSections(createProject('Test', defaultStack('react', '19')), ['Hero']).project;
    p = editFile(p, 'src/pages/Home.tsx', p.files['src/pages/Home.tsx'].replace('<Hero', '{cond && <Hero'));
    expect(p.pageSyncError).toMatch(/could not read/i);
    expect(p.page.blocks).toHaveLength(1);
  });

  it('inserts, moves, edits and removes blocks', () => {
    let p = createProject('Test', defaultStack('js'));
    const r = insertSections(p, ['TopBar', 'Footer']);
    p = insertSections(r.project, ['Hero'], 1).project;
    expect(p.page.blocks.map((b) => b.component)).toEqual(['TopBar', 'Hero', 'Footer']);
    const footer = p.page.blocks[2].id;
    p = moveBlock(p, footer, 0);
    expect(p.page.blocks.map((b) => b.component)).toEqual(['Footer', 'TopBar', 'Hero']);
    p = setBlockProp(p, footer, 'note', 'Hi');
    expect(p.files['src/pages/Home.js']).toContain('note: "Hi"');
    p = removeBlock(p, footer);
    expect(p.files['src/pages/Home.js']).not.toContain('Footer');
    expect(p.files['src/blocks/Footer.js']).toBeDefined();
  });

  it('keeps an edited block file when the block is inserted again', () => {
    let p = insertSections(createProject('Test', defaultStack('react', '18')), ['SignIn']).project;
    p = editFile(p, 'src/blocks/SignIn.tsx', '// mine\n' + p.files['src/blocks/SignIn.tsx']);
    p = insertSections(p, ['SignIn']).project;
    expect(p.files['src/blocks/SignIn.tsx'].startsWith('// mine')).toBe(true);
  });
});
