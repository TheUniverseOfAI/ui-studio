import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { AXE_RUN_OPTIONS, CheckRunner, buildReport, mergeThemes, normalizeAxe, type AxeResultsLike, type CheckReport } from '../src/lib/checks/a11y';
import { createEsbuildBundler } from '../src/lib/bundler';
import { createProject, insertSections } from '../src/lib/project';
import { defaultStack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { runInDom } from './helpers';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

async function axeOn(window: any, theme: 'light' | 'dark'): Promise<AxeResultsLike> {
  window.eval(axeSource);
  window.document.documentElement.setAttribute('data-theme', theme);
  // jsdom cannot compute colours, so the contrast rule is left to the real browser preview.
  return window.axe.run(window.document, { ...AXE_RUN_OPTIONS, rules: { 'color-contrast': { enabled: false } } });
}

const rule = (id: string, impact: any, targets: string[]) => ({ id, impact, help: `${id} help`, tags: ['wcag2aa', 'wcag143'], nodes: targets.map((t) => ({ target: [t], html: `<x ${t}>` })) });

describe('accessibility check runner', () => {
  it('finds real problems with axe-core', async () => {
    const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body><main><img src="x.png"><button></button><input type="email"></main></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true });
    const report = buildReport({ light: await axeOn(dom.window, 'light') });
    const failing = report.items.filter((i) => i.status === 'fail').map((i) => i.rule);
    expect(failing).toEqual(expect.arrayContaining(['image-alt', 'button-name', 'label']));
    expect(report.counts.fail).toBe(failing.length);
    dom.window.close();
  });

  it('passes the starter blocks in both themes', async () => {
    const s = defaultStack('react', '18');
    const p = insertSections(createProject('Acme', s), ['TopBar', 'Hero', 'FeatureCards', 'ContactForm', 'SignIn', 'Footer']).project;
    const bundle = await createEsbuildBundler().bundle(p.files, entryFile(s));
    const out = await runInDom(bundle.code, bundle.css, 'react18', 700);
    const light = await axeOn(out.window, 'light');
    const dark = await axeOn(out.window, 'dark');
    const report = buildReport({ light, dark });
    expect(report.items.filter((i) => i.status === 'fail')).toEqual([]);
    expect(report.counts.pass).toBeGreaterThan(5);
    expect(report.themes).toEqual(['light', 'dark']);
    out.window.close();
  });

  it('ignores whole-document rules a block cannot control', () => {
    const items = normalizeAxe({ violations: [rule('landmark-one-main', 'moderate', ['html']), rule('image-alt', 'critical', ['img'])], incomplete: [], passes: [] }, 'light');
    expect(items.map((i) => i.rule)).toEqual(['image-alt']);
    expect(items[0].wcag).toEqual(['1.4.3']);
  });

  it('merges light and dark into one row per rule, with the themes it fails in', () => {
    const light = normalizeAxe({ violations: [rule('color-contrast', 'serious', ['.a'])], incomplete: [], passes: [rule('label', null, ['input'])] }, 'light');
    const dark = normalizeAxe({ violations: [rule('color-contrast', 'serious', ['.a', '.b'])], incomplete: [], passes: [rule('label', null, ['input']), rule('color-contrast', null, ['.c'])] }, 'dark');
    const merged = mergeThemes([light, dark]);
    const contrast = merged.find((i) => i.rule === 'color-contrast' && i.status === 'fail')!;
    expect(contrast.themes).toEqual(['light', 'dark']);
    expect(contrast.nodes.find((n) => n.target === '.a')!.themes).toEqual(['light', 'dark']);
    expect(contrast.nodes.find((n) => n.target === '.b')!.themes).toEqual(['dark']);
    // A rule that fails somewhere is not also listed as a pass.
    expect(merged.filter((i) => i.rule === 'color-contrast')).toHaveLength(1);
    expect(merged.find((i) => i.rule === 'label')!.status).toBe('pass');
    expect(merged[0].status).toBe('fail');
  });

  it('waits for every theme and drops results from an older build', () => {
    const reports: CheckReport[] = [];
    const runner = new CheckRunner((r) => reports.push(r));
    const empty: AxeResultsLike = { violations: [], incomplete: [], passes: [] };
    const first = runner.start(['light', 'dark']);
    expect(runner.receive(first, 'light', empty)).toBe(false);
    const second = runner.start(['light', 'dark']);
    expect(runner.receive(first, 'dark', empty)).toBe(false);
    expect(reports).toHaveLength(0);
    runner.receive(second, 'light', { ...empty, violations: [rule('image-alt', 'critical', ['img'])] });
    expect(runner.receive(second, 'dark', empty)).toBe(true);
    expect(reports).toHaveLength(1);
    expect(reports[0].counts.fail).toBe(1);
    expect(reports[0].items[0].themes).toEqual(['light']);
  });
});
