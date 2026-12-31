/**
 * Milestone 4 editing: undo and redo across Canvas, Graph and code edits,
 * duplicate and delete, insert before or after, and pages you add, rename,
 * reorder and delete, each tied to a route the router and the Graph pick up.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { analyzeProject } from '../src/lib/graph/analyze';
import { addRoute } from '../src/lib/graph/wiring';
import { runtimeTarget } from '../src/lib/pinning';
import { addPage, allPages, createProject, deletePage, duplicateBlock, enableRouter, getPage, insertSections, movePage, renamePage, type Project } from '../src/lib/project';
import { parseRouteLines } from '../src/lib/setup/router';
import { defaultSetup, defaultStack, srcPath, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { history, projectActions, useProjects } from '../src/store/projects';
import { runInDom, sleep } from './helpers';
import { typecheck } from './typecheck-helper';

let esbuild: Bundler;
beforeAll(() => {
  esbuild = createEsbuildBundler();
});

function ok(r: { project: Project; error?: string }): Project {
  expect(r.error).toBeUndefined();
  return r.project;
}

const open = (p: Project) => {
  useProjects.getState().add(p);
  history.reset(p.id);
  return p.id;
};
const current = (id: string) => useProjects.getState().projects.find((p) => p.id === id)!;

describe('undo and redo', () => {
  it('steps back and forward through Canvas, Graph and code edits', () => {
    const id = open(createProject('Acme', defaultSetup('react', '19')));
    const start = current(id);
    expect(history.canUndo(id)).toBe(false);
    const [heroId] = projectActions.insert(id, ['Hero']);
    projectActions.insert(id, ['Footer']);
    expect(getPage(current(id)).blocks.map((b) => b.component)).toEqual(['Hero', 'Footer']);
    expect(projectActions.graph(id, (p) => addRoute(p, 'dashboard', '/dashboard')).error).toBeUndefined();
    // Typing in the code editor is one step, however many keystrokes.
    const file = 'src/blocks/Hero.tsx';
    for (const n of [1, 2, 3]) projectActions.editFile(id, file, current(id).files[file] + `\n// note ${n}`);
    expect(current(id).files[file]).toMatch(/note 3$/);

    expect(history.undo(id)).toBe(true);
    expect(current(id).files[file]).not.toMatch(/note/);
    expect(history.undo(id)).toBe(true);
    expect(analyzeProject(current(id)).nodes.some((n) => n.id === 'route:dashboard')).toBe(false);
    expect(history.undo(id)).toBe(true);
    expect(getPage(current(id)).blocks.map((b) => b.component)).toEqual(['Hero']);
    expect(history.redo(id)).toBe(true);
    expect(getPage(current(id)).blocks.map((b) => b.component)).toEqual(['Hero', 'Footer']);
    // A new change clears the redo list.
    projectActions.remove(id, heroId);
    expect(history.canRedo(id)).toBe(false);
    while (history.undo(id));
    expect(current(id).files).toEqual(start.files);
    expect(getPage(current(id)).blocks).toEqual([]);
  });

  it('keeps the open view when undoing', () => {
    const id = open(createProject('Acme', defaultSetup('react', '19')));
    projectActions.insert(id, ['Hero']);
    projectActions.setView(id, 'graph');
    history.undo(id);
    expect(current(id).view).toBe('graph');
    expect(getPage(current(id)).blocks).toEqual([]);
  });
});

describe('blocks: duplicate, delete, insert before or after', () => {
  it('duplicates a block right after itself with the same props, and inserts at a position', () => {
    let p = insertSections(createProject('Acme', defaultSetup('react', '19')), ['Hero', 'Footer']).project;
    const hero = p.page.blocks[0];
    const dup = duplicateBlock(p, hero.id);
    expect(dup.id).not.toBeNull();
    p = dup.project;
    expect(p.page.blocks.map((b) => b.component)).toEqual(['Hero', 'Hero', 'Footer']);
    expect(p.page.blocks[1].props).toEqual(hero.props);
    p = insertSections(p, ['CtaBanner'], 0).project;
    expect(p.page.blocks.map((b) => b.component)).toEqual(['CtaBanner', 'Hero', 'Hero', 'Footer']);
    p = insertSections(p, ['Faq'], 2).project;
    expect(p.page.blocks.map((b) => b.component)).toEqual(['CtaBanner', 'Hero', 'Faq', 'Hero', 'Footer']);
  });
});

const pageStacks: [string, Stack][] = [
  ['React 19 TS', defaultSetup('react', '19')],
  ['React 17 JS', { ...defaultSetup('react', '17'), lang: 'js', state: 'context', fetching: 'fetch', forms: 'controlled' }],
  ['pure JS', defaultSetup('js')],
];

describe('pages', () => {
  for (const [label, s] of pageStacks) {
    it(`adds, renames, reorders and deletes pages, each with a route: ${label}`, async () => {
      let p = createProject('Acme', s);
      p = ok(addPage(p, 'pricing'));
      p = ok(addPage(p, 'Team', { route: 'team', path: '/team' }));
      expect(addPage(p, 'pricing').error).toBeTruthy();
      expect(allPages(p).map((x) => x.name)).toEqual(['Home', 'Pricing', 'Team']);
      const routerFile = srcPath(s, s.type === 'react' ? 'src/router.tsx' : 'src/router.js');
      expect(parseRouteLines(p.files[routerFile]).map((r) => `${r.route}:${r.page}`)).toEqual(['home:Home', 'pricing:Pricing', 'team:Team']);
      let g = analyzeProject(p);
      expect(g.edges.some((e) => e.id === 'opens:route:team->page:Team')).toBe(true);

      p = ok(renamePage(p, 'Team', 'People', '/people'));
      expect(allPages(p).map((x) => x.name)).toEqual(['Home', 'Pricing', 'People']);
      g = analyzeProject(p);
      expect(g.nodes.find((n) => n.id === 'route:team')?.detail).toEqual(['/people']);
      expect(g.edges.some((e) => e.id === 'opens:route:team->page:People')).toBe(true);
      p = ok(movePage(p, 'People', -1));
      expect(allPages(p).map((x) => x.name)).toEqual(['Home', 'People', 'Pricing']);
      expect(deletePage(p, 'Home').error).toMatch(/Home/);

      // It builds, and each page shows at its address.
      p = insertSections(p, ['Hero'], undefined, 'People').project;
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 400, (win) => win.history.replaceState(null, '', '#/people'));
      expect(out.errors).toEqual([]);
      expect(out.text).toContain('Everything for your store');
      out.window.location.hash = '#/pricing';
      await sleep(300);
      expect(out.window.document.body.textContent).toContain('Simple pricing');
      out.window.close();
      if (s.type === 'react' && s.lang !== 'js') expect(typecheck(p.files, s.react === '17', false, s.react!)).toEqual([]);

      p = ok(deletePage(p, 'People'));
      expect(allPages(p).map((x) => x.name)).toEqual(['Home', 'Pricing']);
      expect(Object.keys(p.files).some((f) => /pages\/People\./.test(f))).toBe(false);
      expect(parseRouteLines(p.files[routerFile]).map((x) => x.page)).toEqual(['Home', 'Pricing']);
      const r2 = await esbuild.bundle(p.files, entryFile(s));
      expect(r2.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    });
  }

  it('adds a router to a one-page project, then pages', async () => {
    const s = defaultStack('react', '19');
    let p = insertSections(createProject('Acme', s), ['Hero']).project;
    expect(addPage(p, 'pricing').error).toMatch(/no router/);
    p = ok(enableRouter(p));
    p = ok(addPage(p, 'pricing'));
    const r = await esbuild.bundle(p.files, entryFile(p.stack));
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    const out = await runInDom(r.code, r.css, runtimeTarget(p.stack), 400);
    expect(out.errors).toEqual([]);
    expect(out.text).toContain('Everything for your store');
    out.window.close();
    expect(typecheck(p.files, false)).toEqual([]);
  });
});

describe('block styles in older projects', () => {
  it('adds the page-type block styles when a block goes into a project made before them, and swaps rules that changed', async () => {
    const { upgradeBlockCss } = await import('../src/lib/templates');
    const fresh = createProject('Acme', defaultSetup('react', '19'));
    const css = fresh.files['src/styles.css'];
    const at = css.indexOf('/* Page-type blocks');
    expect(at).toBeGreaterThan(0);
    // A project from before milestone 4: no block styles at all.
    const old: Project = { ...fresh, files: { ...fresh.files, 'src/styles.css': css.slice(0, at).trimEnd() + '\n' } };
    const added = insertSections(old, ['Faq']).project.files['src/styles.css'];
    expect(added).toContain('.ui-faq-item summary { cursor: pointer; font-weight: 600; min-height: 44px;');
    expect(added.trimEnd()).toBe(css.trimEnd());
    // A milestone 4 project with the first FAQ rules: they are swapped in place, and the rest is kept.
    const before =
      '.ui-faq-item { background: var(--gc-surface); border: 1px solid var(--gc-border); border-radius: var(--r-md); padding: var(--sp-3) var(--sp-4); }\n.ui-faq-item summary { cursor: pointer; font-weight: 600; }\n.ui-faq-item p { margin-top: var(--sp-2); color: var(--gc-muted); font-size: var(--text-sm); }';
    const firstM4 = css.replace(/\.ui-faq-item \{[\s\S]*?(?=\.ui-quote blockquote)/, before + '\n') + '\n.mine { color: red; }\n';
    const swapped = upgradeBlockCss({ 'src/styles.css': firstM4 })['src/styles.css'];
    expect(swapped).not.toContain('padding: var(--sp-3) var(--sp-4); }\n.ui-faq-item summary { cursor: pointer; font-weight: 600; }');
    expect(swapped).toContain('min-height: 44px');
    expect(swapped).toContain('.mine { color: red; }');
    // Up to date already: nothing changes.
    expect(upgradeBlockCss(fresh.files)).toBe(fresh.files);
  });

  it('gives projects made before kit icons the icon styles and the new chart rules', async () => {
    const { upgradeBlockCss } = await import('../src/lib/templates');
    const fresh = createProject('Acme', defaultSetup('react', '19'));
    const css = fresh.files['src/styles.css'];
    const line = (sel: string) => css.split('\n').find((l) => l.startsWith(`${sel} {`))!;
    // What a project made before icons held: no icon rules, old star, old chart rules.
    const beforeIcons = css
      .split('\n')
      .filter((l) => !/\.ui-ico\b/.test(l) && !l.startsWith('.ui-chart-plot') && !l.startsWith('.ui-chart-axis'))
      .join('\n')
      .replace(line('.ui-star'), '.ui-star { font-size: 28px; line-height: 1; color: var(--gc-border-strong); cursor: pointer; padding: 2px; border-radius: var(--r-sm); }')
      .replace(line('.ui-chart-svg'), '.ui-chart-svg { width: 100%; height: auto; max-height: 260px; }\n.ui-chart-label { font-size: 12px; fill: var(--gc-muted); }');
    expect(beforeIcons).not.toContain('.ui-ico-check');
    const up = upgradeBlockCss({ 'src/styles.css': beforeIcons })['src/styles.css'];
    for (const sel of ['.ui-ico', '.ui-ico-check', '.ui-ico-chevron-right', '.ui-chart-plot', '.ui-chart-axis', '.ui-chart-axis li', '.ui-star .ui-ico']) {
      expect(up).toContain(line(sel));
    }
    expect(up).toContain(line('.ui-star'));
    expect(up).toContain(line('.ui-chart-svg'));
    expect(up).not.toContain('max-height: 260px');
    expect(up).not.toContain('var(--gc-border-strong); cursor: pointer');
    // Running it again changes nothing.
    expect(upgradeBlockCss({ 'src/styles.css': up })['src/styles.css']).toBe(up);
    // A project from the first HTML axis gets the axis moved clear of the drawing.
    const firstAxis = css.replace(line('.ui-chart-axis'), line('.ui-chart-axis').replace('margin: var(--sp-1) 0 0', 'margin: -4% 0 0'));
    expect(firstAxis).toContain('margin: -4% 0 0');
    expect(upgradeBlockCss({ 'src/styles.css': firstAxis })['src/styles.css']).toBe(css);
  });
});
