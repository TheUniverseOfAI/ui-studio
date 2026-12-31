/**
 * The UI kit: every block has a React and a pure JS template with the same
 * defaults, type-checks in each React version, renders with blocks nested in
 * its containers, and its controls work with the mouse and keyboard.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { jsTemplate, templateDefaults, tsxTemplate } from '../src/lib/blocks/kit';
import { KIT } from '../src/lib/blocks/kit/catalog';
import { LIBRARY, SECTIONS, sectionFiles } from '../src/lib/blocks/registry';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { flatBlocks, parsePageFile } from '../src/lib/page-model';
import { runtimeTarget } from '../src/lib/pinning';
import { createProject, insertSections, type Project } from '../src/lib/project';
import { defaultStack, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { runInDom, sleep } from './helpers';
import { typecheck } from './typecheck-helper';

const components = KIT.map((d) => d.component);
const containers = KIT.filter((d) => d.container).map((d) => d.component);

/** Every kit block on one page, with a Text block inside each container. */
function kitProject(s: Stack): Project {
  let p = insertSections(createProject('Kit', s), components).project;
  for (const c of containers) {
    const host = p.page.blocks.find((b) => b.component === c)!;
    p = insertSections(p, ['Text', 'Heading'], 0, 'Home', host.id).project;
  }
  return p;
}

describe('kit templates', () => {
  it('every block has both templates, in the library and the sections list', () => {
    for (const d of KIT) {
      expect(tsxTemplate(d.component), d.component).toBeTruthy();
      expect(jsTemplate(d.component), d.component).toBeTruthy();
      expect(SECTIONS[d.component]?.container ?? false, d.component).toBe(!!d.container);
      expect(LIBRARY.some((b) => b.sections.includes(d.component)), d.component).toBe(true);
    }
  });

  it('library ids are unique', () => {
    const ids = LIBRARY.map((b) => b.id);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('React and JS share the same props and defaults, and the inspector lists them all', () => {
    for (const d of KIT) {
      const react = templateDefaults(tsxTemplate(d.component));
      const js = templateDefaults(jsTemplate(d.component));
      expect(js, d.component).toEqual(react);
      expect(d.props.map(([n]) => n).sort(), d.component).toEqual(Object.keys(react).sort());
    }
  });

  it('choice props default to one of their choices', () => {
    for (const d of KIT)
      for (const p of SECTIONS[d.component].props) if (p.kind === 'choice') expect(p.options!.map((o) => o.value), `${d.component}.${p.name}`).toContain(p.default);
  });

  it('fills in the router and React 17 stand-ins', () => {
    const withRouter = sectionFiles('Breadcrumbs', defaultStack('react', '19'));
    expect(Object.values(withRouter).join('')).not.toMatch(/__ROUTER__|__HREF/);
    const r17 = sectionFiles('Tabs', defaultStack('react', '17'))['src/blocks/Tabs.tsx'];
    expect(r17).not.toMatch(/useId/);
    expect(r17).toMatch(/useRef\(`ui-/);
    expect(r17).toMatch(/^import \{ Children, type KeyboardEvent, type ReactNode, useRef, useState \} from 'react';$/m);
    expect(sectionFiles('CollectionView', defaultStack('js'))['src/blocks/CollectionView.js']).toContain("href: '#product'");
  });
});

describe('kit blocks type-check', () => {
  for (const v of ['19', '18', '17'] as const) {
    it(`React ${v}`, () => {
      const p = kitProject(defaultStack('react', v));
      expect(typecheck(p.files, v === '17', false, v)).toEqual([]);
    });
    it(`React ${v} in the editor`, () => {
      const p = kitProject(defaultStack('react', v));
      expect(typecheck(p.files, v === '17', true, v)).toEqual([]);
    });
  }
});

describe('kit icons', () => {
  const files = import.meta.glob('../src/lib/blocks/kit/*.tpl', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  const css = readFileSync(join(__dirname, '../../../packages/tokens/src/starter.css'), 'utf8');

  it('draws icons as decorative masks, not symbol characters a checker cannot read', () => {
    for (const [path, src] of Object.entries(files)) {
      const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      expect(code.match(/[←→↑↓★✓▾▸×−☰»«♥♡▦‹›○⋮]/g), path).toBeNull();
    }
  });

  it('defines every icon a block uses', () => {
    const used = new Set(Object.values(files).flatMap((src) => [...src.matchAll(/ui-ico-([a-z-]+)(?![a-z-]*\$)/g)].map((m) => m[1])));
    for (const name of ['plus', 'minus', 'check', 'chevron-right', 'chevron-down', 'heart', 'heart-outline', 'circle', 'alert', 'dot', 'chevrons-left', 'chevrons-right']) used.add(name);
    for (const name of used) expect(css, name).toContain(`.ui-ico-${name} {`);
  });
});

describe('kit blocks on a page', () => {
  let esbuild: Bundler;
  beforeAll(() => {
    esbuild = createEsbuildBundler();
  });

  const stacks: Stack[] = [defaultStack('react', '19'), defaultStack('react', '18'), { ...defaultStack('react', '17'), lang: 'js' }, defaultStack('js')];
  for (const s of stacks) {
    const name = `${s.type} ${s.react ?? ''} ${s.lang ?? ''}`;
    it(`renders every block with blocks nested in its containers: ${name}`, async () => {
      const p = kitProject(s);
      const file = Object.keys(p.files).find((f) => /^src\/pages\/Home\./.test(f))!;
      const read = parsePageFile(s, p.files[file]);
      expect(read.ok).toBe(true);
      expect(flatBlocks(p.page.blocks).length).toBe(components.length + containers.length * 2);
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      // The Canvas preview is sandboxed and refuses storage; blocks must still work there.
      const refuse = (win: any) => Object.defineProperty(win, 'localStorage', { get: () => { throw new win.DOMException('The document is sandboxed.', 'SecurityError'); } });
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 1600, refuse);
      expect(out.errors).toEqual([]);
      const doc = out.window.document;
      // Text inside the app shell's main area, the first tab and the first accordion section.
      expect(doc.querySelector('.ui-shell-main .ui-text')).not.toBeNull();
      expect(doc.querySelector('.ui-tabpanel:not([hidden]) .ui-text')).not.toBeNull();
      expect(doc.querySelector('.ui-accordion-part:not([hidden]) .ui-text')).not.toBeNull();
      expect(doc.querySelector('dialog.ui-dialog .ui-text')).not.toBeNull();
      expect(out.text).toContain('Stoneware mug');
      expect(out.text).toContain('Maya Chen');
      out.window.close();
    });

    it(`controls work: ${name}`, async () => {
      const p = insertSections(createProject('Kit', s), ['Tabs', 'Accordion', 'MultiSelect', 'UndoList', 'SelectTable', 'Switch']).project;
      const r = await esbuild.bundle(p.files, entryFile(s));
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 900);
      expect(out.errors).toEqual([]);
      const win = out.window as any;
      const doc = win.document as Document;
      const key = (el: Element, k: string) => el.dispatchEvent(new win.KeyboardEvent('keydown', { key: k, bubbles: true }));
      const click = (el: Element) => (el as HTMLElement).click();
      const tick = () => sleep(30);

      // Tabs: the arrow key moves to the next tab and shows its panel.
      const tabs = [...doc.querySelectorAll('[role="tab"]')];
      key(tabs[0], 'ArrowRight');
      await tick();
      expect(tabs[1].getAttribute('aria-selected')).toBe('true');
      expect(doc.querySelectorAll('.ui-tabpanel:not([hidden])').length).toBe(1);
      expect(doc.querySelector('.ui-tabpanel:not([hidden])')!.textContent).toContain('Activity');

      // Accordion: the second section opens.
      const heads = doc.querySelectorAll('.ui-accordion button');
      click(heads[1]);
      await tick();
      expect(heads[1].getAttribute('aria-expanded')).toBe('true');

      // Multi-select: Backspace removes the last chip, picking an option adds it.
      const input = doc.querySelector('.ui-multi-input') as HTMLInputElement;
      expect(doc.querySelectorAll('.ui-chip').length).toBe(2);
      key(input, 'Backspace');
      await tick();
      expect(doc.querySelectorAll('.ui-chip').length).toBe(1);
      input.dispatchEvent(new win.FocusEvent('focus'));
      input.dispatchEvent(new win.FocusEvent('focusin', { bubbles: true }));
      await tick();
      const option = doc.querySelector('[role="option"]')!;
      option.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
      await tick();
      expect(doc.querySelectorAll('.ui-chip').length).toBe(2);

      // Switch flips.
      const sw = doc.querySelector('[role="switch"]')!;
      const before = sw.getAttribute('aria-checked');
      click(sw);
      await tick();
      expect(sw.getAttribute('aria-checked')).not.toBe(before);

      // Remove with undo: confirm, the row goes, Undo brings it back in place.
      const rows = () => [...doc.querySelectorAll('.ui-section .ui-rows')[0].querySelectorAll('.ui-row > span')].map((e) => e.textContent);
      expect(rows()[1]).toBe('Team photo.jpg');
      click([...doc.querySelectorAll('.ui-row button')][1]);
      await tick();
      click([...doc.querySelectorAll('dialog[role="alertdialog"] button')].find((b) => b.textContent === 'Remove')!);
      await tick();
      expect(rows()).not.toContain('Team photo.jpg');
      expect(doc.querySelector('.ui-snackbar')!.textContent).toContain('Team photo.jpg removed');
      click([...doc.querySelectorAll('.ui-snackbar button')][0]);
      await tick();
      expect(rows()[1]).toBe('Team photo.jpg');

      // Table with selection: tick the page, then select all 7 across pages.
      await sleep(400);
      click(doc.querySelector('input[aria-label="Select this page"]')!);
      await tick();
      expect(doc.querySelector('.ui-bulkbar')!.textContent).toContain('5 selected');
      click([...doc.querySelectorAll('.ui-bulkbar button')].find((b) => /Select all/.test(b.textContent!))!);
      await tick();
      expect(doc.querySelector('.ui-bulkbar')!.textContent).toContain('7 selected');
      out.window.close();
    });

    it(`more controls work: ${name}`, async () => {
      const p = insertSections(createProject('Kit', s), ['Wizard', 'Pagination', 'ThemePicker', 'DatePicker', 'Chart', 'DeleteAccount']).project;
      const r = await esbuild.bundle(p.files, entryFile(s));
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 900);
      expect(out.errors).toEqual([]);
      const win = out.window as any;
      const doc = win.document as Document;
      const click = (el: Element) => (el as HTMLElement).click();
      const type = (el: HTMLInputElement, v: string) => {
        Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(el, v);
        el.dispatchEvent(new win.Event('input', { bubbles: true }));
      };
      const tick = () => sleep(40);

      // Multi-step form: Next with empty fields shows errors and stays on step 1; filled, it moves on.
      const next = () => [...doc.querySelectorAll('.ui-wizard button[type="submit"]')][0] as HTMLButtonElement;
      click(next());
      await tick();
      expect(doc.querySelectorAll('.ui-wizard .ui-field-error').length).toBe(2);
      const inputs = doc.querySelectorAll<HTMLInputElement>('.ui-wizard input');
      type(inputs[0], 'Maya');
      type(inputs[1], 'maya@fernway.com');
      await tick();
      click(next());
      await tick();
      expect(doc.querySelector('.ui-wizard [aria-current="step"]')!.textContent).toContain('Your team');

      // Pager: page 2 becomes current.
      click(doc.querySelector('.ui-pagination [aria-label="Page 2"]')!);
      await tick();
      expect(doc.querySelector('.ui-pagination [aria-current="page"]')!.textContent).toBe('2');

      // Display settings: more contrast marks the page.
      click(doc.querySelector('.ui-prefs input[type="checkbox"]')!);
      await tick();
      expect(doc.documentElement.getAttribute('data-contrast')).toBe('more');

      // Date picker: opens on a month grid, and picking a day fills the field.
      click(doc.querySelector('.ui-date-button')!);
      await tick();
      expect((doc.querySelector('.ui-calendar') as HTMLElement).hidden).toBe(false);
      click(doc.querySelector('.ui-day:not(.ui-day-out)')!);
      await tick();
      expect(doc.querySelector('.ui-date-button')!.textContent).not.toContain('Pick a date');

      // Chart: an SVG with a summary, and the numbers behind a button.
      expect(doc.querySelector('.ui-chart svg[role="img"]')!.getAttribute('aria-label')).toContain('Fri 27');
      click(doc.querySelector('.ui-chart .ui-link-btn')!);
      await tick();
      expect((doc.querySelector('.ui-chart table') as HTMLElement).hidden).toBe(false);

      // Close account: the button waits for the typed name.
      const confirm = doc.querySelector<HTMLInputElement>('.ui-danger-zone input')!;
      const close = doc.querySelector<HTMLButtonElement>('.ui-danger-zone button[type="submit"]')!;
      expect(close.disabled).toBe(true);
      type(confirm, 'fernway');
      await tick();
      expect(doc.querySelector<HTMLButtonElement>('.ui-danger-zone button[type="submit"]')!.disabled).toBe(false);
      out.window.close();
    });

    it(`P3 controls work: ${name}`, async () => {
      const p = insertSections(createProject('Kit', s), ['KanbanBoard', 'SortableList', 'CookieConsent', 'TreeView', 'TaskList']).project;
      const r = await esbuild.bundle(p.files, entryFile(s));
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 900);
      expect(out.errors).toEqual([]);
      const win = out.window as any;
      const doc = win.document as Document;
      const click = (el: Element) => (el as HTMLElement).click();
      const tick = () => sleep(40);

      // Board: the arrow button moves a card to the next column.
      const card = doc.querySelector('.ui-board-card')!;
      const title = card.textContent!.trim().split('\n')[0];
      const right = card.querySelectorAll('button')[1];
      const to = right.getAttribute('aria-label')!.split(' to ').pop()!;
      click(right);
      await tick();
      const target = [...doc.querySelectorAll('.ui-board-col')].find((c) => c.querySelector('h3')!.textContent!.includes(to))!;
      expect(target.textContent).toContain(title.slice(0, 8));

      // Sortable list: Move down swaps the first two and says so.
      const first = doc.querySelector('.ui-sortable li')!.textContent!;
      click(doc.querySelector('.ui-sortable li [aria-label$=" down"]')!);
      await tick();
      expect(doc.querySelectorAll('.ui-sortable li')[1].textContent).toBe(first);
      expect(doc.querySelector('.ui-sortable')!.parentElement!.querySelector('[role="status"]')!.textContent).toContain('position 2');

      // Cookie choices: Reject all closes the banner, with nothing turned on.
      const reject = [...doc.querySelectorAll('.ui-cookies button')].find((b) => b.textContent === 'Reject all')!;
      click(reject);
      await tick();
      expect(doc.querySelector('.ui-cookies button')).toBeNull();

      // Tree: clicking a folder opens it.
      const folder = doc.querySelector('.ui-tree [aria-expanded="false"]')!;
      click(folder);
      await tick();
      expect(doc.querySelector('.ui-tree [aria-expanded="true"]')).not.toBeNull();

      // Tasks: ticking a task marks it done, which takes it off the Open list and onto Done.
      const box = doc.querySelector<HTMLInputElement>('.ui-tasks input[type="checkbox"]:not(:checked)')!;
      const task = box.nextElementSibling!.textContent!;
      click(box);
      await tick();
      expect(doc.querySelector('.ui-tasks')!.textContent).not.toContain(task);
      click([...doc.querySelectorAll('.ui-seg-btn')].find((b) => b.textContent === 'Done')!);
      await tick();
      expect([...doc.querySelectorAll('.ui-task-done')].some((li) => li.textContent!.includes(task))).toBe(true);
      out.window.close();
    });
  }
});
