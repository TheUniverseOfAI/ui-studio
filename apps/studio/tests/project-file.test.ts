import { describe, expect, it } from 'vitest';
import { flatBlocks } from '../src/lib/page-model';
import { createProject, editFile, insertSections, sampleProject, addPage } from '../src/lib/project';
import { backupToJson, importProjects, projectFileName, projectToJson } from '../src/lib/project-file';
import { defaultSetup, defaultStack } from '../src/lib/stack';

describe('projects as JSON files', () => {
  it('saves a project and opens it again with everything in it, under a new id', () => {
    let p = insertSections(sampleProject(), ['Section']).project;
    p = insertSections(p, ['Columns'], 0, 'Home', p.page.blocks.at(-1)!.id).project;
    const json = projectToJson(p);
    const r = importProjects(json, []);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const q = r.projects[0];
    expect(q.id).not.toBe(p.id);
    expect(q.name).toBe(p.name);
    expect(q.files).toEqual(p.files);
    expect(q.page).toEqual(p.page);
    expect(q.stack).toEqual(p.stack);
    expect(q.pageSyncError).toBeNull();
    expect(projectFileName('Acme storefront')).toBe('acme-storefront.uistudio.json');
  });

  it('keeps several pages, the view and graph positions', () => {
    let p = createProject('Multi', { ...defaultSetup('react', '19'), routing: 'react-router' }, 'split', ['pricing']);
    p = addPage(p, 'about').project;
    p = { ...p, graphPositions: { 'comp:Hero': { x: 10, y: 20 } } };
    const r = importProjects(projectToJson(p));
    if (!r.ok) throw new Error(r.error);
    const q = r.projects[0];
    expect(q.pages?.map((x) => x.name)).toEqual(p.pages?.map((x) => x.name));
    expect(flatBlocks(q.pages![0].blocks).length).toBeGreaterThan(0);
    expect(q.view).toBe('split');
    expect(q.graphPositions).toEqual(p.graphPositions);
  });

  it('gives an imported project a different name when one with its name is here', () => {
    const p = createProject('Shop', defaultStack('js'));
    const r = importProjects(backupToJson([p, { ...p, id: 'other' }]), ['Shop']);
    if (!r.ok) throw new Error(r.error);
    expect(r.projects.map((x) => x.name)).toEqual(['Shop (imported)', 'Shop (imported) 2']);
    expect(new Set(r.projects.map((x) => x.id)).size).toBe(2);
  });

  it('reads pages back from their code, so a hand edit in the file wins', () => {
    const p = insertSections(createProject('Edit', defaultStack('react', '18')), ['Hero']).project;
    const file = 'src/pages/Home.tsx';
    const edited = { ...p, files: { ...p.files, [file]: p.files[file].replace('Everything for your store', 'Edited in the file') } };
    const r = importProjects(projectToJson(edited));
    if (!r.ok) throw new Error(r.error);
    expect(r.projects[0].page.blocks[0].props.heading).toBe('Edited in the file');
    expect(r.projects[0].page.blocks[0].id).toBe(p.page.blocks[0].id);
  });

  it('keeps code the Canvas cannot read and says so', () => {
    let p = insertSections(createProject('Broken', defaultStack('react', '18')), ['Hero']).project;
    p = editFile(p, 'src/pages/Home.tsx', p.files['src/pages/Home.tsx'].replace('<Hero', '{x && <Hero'));
    const r = importProjects(projectToJson(p));
    if (!r.ok) throw new Error(r.error);
    expect(r.projects[0].files['src/pages/Home.tsx']).toContain('{x && <Hero');
    expect(r.projects[0].pageSyncError).toMatch(/could not read/i);
    expect(r.notes[0]).toMatch(/src\/pages\/Home\.tsx/);
  });

  it('refuses files that are not UI Studio projects, with a reason', () => {
    const p = createProject('X', defaultStack('js'));
    const bad = (mut: (o: any) => void) => {
      const o = JSON.parse(projectToJson(p));
      mut(o);
      return importProjects(JSON.stringify(o));
    };
    expect(importProjects('not json')).toMatchObject({ ok: false, error: expect.stringMatching(/not valid JSON/) });
    expect(importProjects('{"hello": 1}')).toMatchObject({ ok: false, error: expect.stringMatching(/not a UI Studio project/) });
    expect(bad((o) => (o.project.files['../../etc/passwd'] = 'x'))).toMatchObject({ ok: false, error: expect.stringMatching(/not allowed/) });
    expect(bad((o) => (o.project.files['/abs.js'] = 'x'))).toMatchObject({ ok: false, error: expect.stringMatching(/not allowed/) });
    expect(bad((o) => (o.project.stack = { type: 'react', react: '16' }))).toMatchObject({ ok: false, error: expect.stringMatching(/React version/) });
    expect(bad((o) => (o.project.page.blocks = [{ id: 'a', component: 'Hero', props: { n: 1 } }]))).toMatchObject({ ok: false, error: expect.stringMatching(/not text/) });
    expect(bad((o) => (o.version = 99))).toMatchObject({ ok: false, error: expect.stringMatching(/newer UI Studio/) });
  });
});

describe('code export', () => {
  it('puts every project file in one folder, with nothing from the Canvas preview', async () => {
    const { exportFiles, runSteps } = await import('../src/lib/export');
    let p = insertSections(createProject('Acme Store!', defaultSetup('react', '18')), ['Section']).project;
    p = insertSections(p, ['Heading'], 0, 'Home', p.page.blocks[0].id).project;
    const files = exportFiles(p);
    const paths = Object.keys(files);
    expect(paths.every((x) => x.startsWith('acme-store/'))).toBe(true);
    expect(paths.length).toBe(Object.keys(p.files).length);
    for (const f of ['package.json', 'index.html', 'vite.config.ts', 'tsconfig.json', 'README.md', '.gitignore', 'src/main.tsx', 'src/pages/Home.tsx', 'src/blocks/Section.tsx']) expect(paths).toContain(`acme-store/${f}`);
    expect(Object.values(files).join('\n')).not.toMatch(/UsBlock|__usBlock|data-us-/);
    expect(JSON.parse(files['acme-store/package.json']).scripts).toMatchObject({ dev: 'vite', build: 'tsc --noEmit && vite build', preview: 'vite preview' });
    expect(runSteps(p)).toEqual(['cd acme-store', 'npm install', 'npm run dev']);
    expect(runSteps({ ...p, stack: { ...p.stack, pm: 'pnpm' } })).toEqual(['cd acme-store', 'corepack enable', 'pnpm install', 'pnpm dev']);
  });
});
