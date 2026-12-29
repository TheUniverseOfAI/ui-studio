import { beforeAll, describe, expect, it } from 'vitest';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { flatBlocks, parsePageFile, previewPageFile, renderPageFile, type BlockInstance, type PageModel } from '../src/lib/page-model';
import { runtimeTarget } from '../src/lib/pinning';
import { createProject, duplicateBlock, editFile, findBlock, insertSections, moveBlock, removeBlock, setBlockProp, type Project } from '../src/lib/project';
import { defaultStack, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { dropTarget, type BlockBox } from '../src/workspace/dnd';
import { runInDom } from './helpers';

const strip = (bs: BlockInstance[]): unknown[] => bs.map((b) => ({ component: b.component, props: b.props, ...(b.children ? { children: strip(b.children) } : {}) }));

const tree: PageModel = {
  name: 'Home',
  blocks: [
    { id: 't', component: 'TopBar', props: { brand: 'Acme' } },
    {
      id: 's',
      component: 'Section',
      props: { background: 'muted' },
      children: [
        { id: 'c', component: 'Columns', props: { count: '2' }, children: [{ id: 'h', component: 'Heading', props: { text: 'Say "hi" {now}' } }, { id: 'k', component: 'Card', props: { heading: 'Empty' }, children: [] }] },
        { id: 'x', component: 'Text', props: { text: "It's \\ fine" } },
      ],
    },
  ],
};

/** A project whose Home page holds a Section with Columns inside it. */
function nested(s: Stack): Project {
  let p = insertSections(createProject('Nest', s), ['TopBar', 'Section']).project;
  const section = p.page.blocks[1].id;
  p = insertSections(p, ['Columns'], 0, 'Home', section).project;
  const cols = p.page.blocks[1].children![0].id;
  p = insertSections(p, ['Heading', 'Card'], 0, 'Home', cols).project;
  const card = p.page.blocks[1].children![0].children![1].id;
  return insertSections(p, ['Text', 'Button'], 0, 'Home', card).project;
}

describe('nested blocks', () => {
  for (const type of ['react', 'js'] as const) {
    it(`round-trips a nested page through the ${type} page file`, () => {
      const src = renderPageFile({ type }, tree);
      const parsed = parsePageFile({ type }, src);
      expect(parsed.ok).toBe(true);
      // An empty layout block is written self-closing and read back without children; the project puts them back.
      const expected = JSON.parse(JSON.stringify(strip(tree.blocks)).replace(',"children":[]', ''));
      if (parsed.ok) expect(parsed.blocks).toEqual(expected);
    });
  }

  it('reads hand-written nesting with comments, odd spacing and single quotes (JS)', () => {
    const src = [
      'export function Home() {',
      '  return [',
      '    // canvas:start · note',
      "    Section({ background: 'accent', }, [",
      '      /* a comment */ Heading({text:"Hi"}),',
      '      Text({ text: "a, b" })',
      '    ]),',
      '    Footer(),',
      '    // canvas:end',
      '  ];',
      '}',
    ].join('\n');
    const r = parsePageFile({ type: 'js' }, src);
    expect(r).toEqual({ ok: true, blocks: [{ component: 'Section', props: { background: 'accent' }, children: [{ component: 'Heading', props: { text: 'Hi' } }, { component: 'Text', props: { text: 'a, b' } }] }, { component: 'Footer', props: {} }] });
  });

  it('reads hand-written JSX over several lines', () => {
    const src = ['export function Home() {', '  return (', '    <>', '      {/* canvas:start */}', '      <Section', '        background="muted">', '        {/* inside */}', '        <Text text={"x \\"y\\""} />', '      </Section >', '      {/* canvas:end */}', '    </>', '  );', '}'].join('\n');
    const r = parsePageFile({ type: 'react' }, src);
    expect(r).toEqual({ ok: true, blocks: [{ component: 'Section', props: { background: 'muted' }, children: [{ component: 'Text', props: { text: 'x "y"' } }] }] });
  });

  it('refuses mismatched closing tags and keeps the page', () => {
    let p = nested(defaultStack('react', '19'));
    const before = p.page.blocks;
    p = editFile(p, 'src/pages/Home.tsx', p.files['src/pages/Home.tsx'].replace('</Columns>', '</Stack>'));
    expect(p.pageSyncError).toMatch(/could not read/i);
    expect(p.page.blocks).toBe(before);
  });

  it('inserts, moves, duplicates and removes blocks inside layout blocks', () => {
    let p = nested(defaultStack('react', '18'));
    const [, section] = p.page.blocks;
    const cols = section.children![0];
    const card = cols.children![1];
    expect(flatBlocks(p.page.blocks).map((b) => b.component)).toEqual(['TopBar', 'Section', 'Columns', 'Heading', 'Card', 'Text', 'Button']);

    // Out of the card to the top of the page, then back in at the start.
    const text = card.children![0].id;
    p = moveBlock(p, text, 0, null);
    expect(p.page.blocks.map((b) => b.component)).toEqual(['Text', 'TopBar', 'Section']);
    p = moveBlock(p, text, 0, card.id);
    expect(findBlock(p.page.blocks, text)!.parent!.id).toBe(card.id);

    // A layout block cannot go inside itself or inside a block it holds.
    expect(moveBlock(p, section.id, 0, card.id)).toBe(p);
    expect(moveBlock(p, section.id, 0, section.id)).toBe(p);
    // Only layout blocks take children.
    expect(moveBlock(p, text, 0, p.page.blocks[0].id)).toBe(p);

    // Duplicating a layout block copies what is inside, with new ids.
    const d = duplicateBlock(p, cols.id);
    const copy = findBlock(d.project.page.blocks, d.id!)!;
    expect(copy.index).toBe(1);
    expect(flatBlocks([copy.block]).map((b) => b.component)).toEqual(['Columns', 'Heading', 'Card', 'Text', 'Button']);
    const ids = flatBlocks(d.project.page.blocks).map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);

    // Props deep in the tree, and the code that comes out.
    p = setBlockProp(d.project, text, 'text', 'Deep text');
    expect(p.files['src/pages/Home.tsx']).toContain('<Text text="Deep text" tone="normal" />');
    expect(p.files['src/pages/Home.tsx']).toMatch(/import \{ Card \} from '\.\.\/blocks\/Card';/);

    // Removing a layout block removes what is inside, and the imports it no longer needs.
    p = removeBlock(p, section.id);
    expect(flatBlocks(p.page.blocks).map((b) => b.component)).toEqual(['TopBar']);
    expect(p.files['src/pages/Home.tsx']).not.toContain("from '../blocks/Card'");
  });

  it('reads a code edit deep in the tree back and keeps every id', () => {
    for (const s of [defaultStack('react', '19'), defaultStack('js'), { ...defaultStack('react', '17'), lang: 'js' as const }]) {
      let p = nested(s);
      const file = Object.keys(p.files).find((f) => /^src\/pages\/Home\./.test(f))!;
      const ids = flatBlocks(p.page.blocks).map((b) => b.id);
      const edited = p.files[file].replace(/Get started/, 'Go now');
      expect(edited).not.toBe(p.files[file]);
      p = editFile(p, file, edited);
      expect(p.pageSyncError).toBeNull();
      expect(flatBlocks(p.page.blocks).map((b) => b.id)).toEqual(ids);
      expect(flatBlocks(p.page.blocks).find((b) => b.component === 'Button')!.props.label).toBe('Go now');
      // The Canvas writes the same file back: nothing is lost in the round trip.
      expect(setBlockProp(p, ids[0], 'brand', 'Acme').files[file]).toBe(p.files[file]);
    }
  });

  it('keeps an emptied layout block as a layout block after a code edit', () => {
    let p = insertSections(createProject('E', defaultStack('react', '18')), ['Columns']).project;
    p = editFile(p, 'src/pages/Home.tsx', p.files['src/pages/Home.tsx']);
    expect(p.page.blocks[0].children).toEqual([]);
  });
});

describe('the Canvas preview of nested pages', () => {
  let esbuild: Bundler;
  beforeAll(() => {
    esbuild = createEsbuildBundler();
  });

  const stacks: Stack[] = [defaultStack('react', '19'), defaultStack('react', '18'), { ...defaultStack('react', '17'), lang: 'js' }, defaultStack('js')];
  for (const s of stacks) {
    it(`marks every block, nested ones too, and leaves the project files clean: ${s.type} ${s.react ?? ''} ${s.lang ?? ''}`, async () => {
      let p = nested(s);
      p = insertSections(p, ['Stack'], 3, 'Home', p.page.blocks[1].children![0].id).project; // an empty layout block
      const file = Object.keys(p.files).find((f) => /^src\/pages\/Home\./.test(f))!;
      expect(p.files[file]).not.toMatch(/UsBlock|__usBlock|data-us/);
      const files = { ...p.files, [file]: previewPageFile(s, p.files[file], p.page) };
      const r = await esbuild.bundle(files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 600);
      expect(out.errors).toEqual([]);
      const doc = out.window.document;
      for (const b of flatBlocks(p.page.blocks)) {
        const el = doc.querySelector(`[data-us-block="${b.id}"]`);
        expect(el, b.component).not.toBeNull();
        const parent = findBlock(p.page.blocks, b.id)!.parent;
        const host = el!.parentElement!.closest('[data-us-block]');
        expect(host?.getAttribute('data-us-block') ?? null, b.component).toBe(parent?.id ?? null);
      }
      expect(doc.querySelectorAll('[data-us-empty]').length).toBe(1);
      expect(doc.querySelector('.ui-cols.ui-cols-2')).not.toBeNull();
      expect(out.text).toContain('Get started');
    });
  }
});

describe('drop targets', () => {
  // A page: a top bar, then a section holding two columns side by side, and an empty card.
  const boxes: BlockBox[] = [
    { id: 'top', parent: null, top: 0, left: 0, width: 800, height: 60 },
    { id: 'sec', parent: null, top: 60, left: 0, width: 800, height: 400 },
    { id: 'cols', parent: 'sec', top: 80, left: 20, width: 760, height: 200 },
    { id: 'a', parent: 'cols', top: 80, left: 20, width: 370, height: 200 },
    { id: 'b', parent: 'cols', top: 80, left: 410, width: 370, height: 200 },
    { id: 'card', parent: 'sec', top: 300, left: 20, width: 760, height: 120 },
  ];
  const containers = new Set(['sec', 'cols', 'card']);

  it('drops between blocks at the top of the page', () => {
    expect(dropTarget(boxes, containers, 400, 10)).toMatchObject({ parent: null, index: 0 });
    expect(dropTarget(boxes, containers, 400, 50)).toMatchObject({ parent: null, index: 1 });
    expect(dropTarget(boxes, containers, 400, 600)).toMatchObject({ parent: null, index: 2 });
  });

  it('reads blocks in a row left to right', () => {
    expect(dropTarget(boxes, containers, 100, 150)).toMatchObject({ parent: 'cols', index: 0 });
    expect(dropTarget(boxes, containers, 300, 150)).toMatchObject({ parent: 'cols', index: 1 });
    const t = dropTarget(boxes, containers, 700, 150);
    expect(t).toMatchObject({ parent: 'cols', index: 2 });
    expect(t.mark.kind).toBe('line');
    expect(t.mark.height).toBe(200);
  });

  it('drops into an empty layout block and marks the whole box', () => {
    const t = dropTarget(boxes, containers, 400, 350);
    expect(t).toMatchObject({ parent: 'card', index: 0 });
    expect(t.mark.kind).toBe('box');
  });

  it('never drops a layout block inside itself', () => {
    expect(dropTarget(boxes, containers, 100, 150, 'sec')).toMatchObject({ parent: null });
    expect(dropTarget(boxes, containers, 100, 150, 'cols')).toMatchObject({ parent: 'sec', index: 0 });
  });
});
