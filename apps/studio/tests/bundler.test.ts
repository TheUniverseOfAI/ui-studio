import { describe, expect, it, beforeAll } from 'vitest';
import { LIBRARY, blockProblem } from '../src/lib/blocks/registry';
import { createEsbuildBundler, createSucraseBundler, type Bundler } from '../src/lib/bundler';
import { runtimeTarget } from '../src/lib/pinning';
import { createProject, editFile, insertSections, type Project } from '../src/lib/project';
import { allStacks, describeStack, defaultStack, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { runInDom, sleep } from './helpers';

const everyBlock = (s: Stack) => [...new Set(LIBRARY.flatMap((b) => b.sections))].filter((c) => !blockProblem(c, s));
const projectWithAll = (s: Stack): Project => insertSections(createProject('Acme', s), everyBlock(s)).project;

let esbuild: Bundler;
const sucrase = createSucraseBundler();
beforeAll(() => {
  esbuild = createEsbuildBundler();
});

function setValue(win: any, el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el.tagName === 'TEXTAREA' ? win.HTMLTextAreaElement.prototype : win.HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new win.Event('input', { bubbles: true }));
  el.dispatchEvent(new win.Event('change', { bubbles: true }));
}

describe('bundler', () => {
  it('reports a type-free syntax error with file and line', async () => {
    const p = createProject('Broken', defaultStack('react', '18'));
    const files = { ...p.files, 'src/App.tsx': 'export function App() {\n  return <div>\n}\n' };
    for (const b of [esbuild, sucrase]) {
      const r = await b.bundle(files, 'src/main.tsx');
      expect(r.ok, b.engine).toBe(false);
      expect(r.diagnostics[0].file, b.engine).toBe('src/App.tsx');
      expect(r.diagnostics[0].line, b.engine).toBeGreaterThan(0);
    }
  });

  it('reports a missing relative import', async () => {
    const p = createProject('Broken', defaultStack('react', '19'));
    const files = { ...p.files, 'src/App.tsx': "import { X } from './nope';\nexport function App() { return <X />; }\n" };
    const r = await esbuild.bundle(files, 'src/main.tsx');
    expect(r.ok).toBe(false);
    expect(r.diagnostics[0].message).toMatch(/nope/);
  });

  it('bundles CSS imports into a stylesheet', async () => {
    const p = createProject('Styles', defaultStack('react', '18'));
    const r = await esbuild.bundle(p.files, 'src/main.tsx');
    expect(r.ok).toBe(true);
    expect(r.css).toContain('--gc-primary');
    expect(r.packages).toEqual(expect.arrayContaining(['react', 'react-dom']));
  });

  // Every block, in every stack variant, bundles and renders without errors.
  for (const s of allStacks()) {
    it(`renders every block: ${describeStack(s)}, ${s.forms}`, async () => {
      const p = projectWithAll(s);
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 1500);
      expect(out.errors).toEqual([]);
      expect(out.text).toContain('Everything for your store');
      expect(out.text).toContain('Sign in to Acme');
      expect(out.text).toContain('Contact us');
      expect(out.text).toContain('Pages load in about a second.');
      out.window.close();
    });
  }

  for (const target of [defaultStack('react', '17'), defaultStack('react', '18'), defaultStack('react', '19'), defaultStack('js')]) {
    it(`the Sucrase fallback renders the same page: ${describeStack(target)}`, async () => {
      const p = projectWithAll(target);
      const r = await sucrase.bundle(p.files, entryFile(target));
      expect(r.ok).toBe(true);
      const out = await runInDom(r.code, r.css, runtimeTarget(target), 1500);
      expect(out.errors).toEqual([]);
      expect(out.text).toContain('Sign in to Acme');
      expect(r.css).toContain('--gc-primary');
      out.window.close();
    });
  }

  it('done-when flow: React 18, Zustand, TanStack Query, sign-in inserted, code changed, signs in', async () => {
    const s: Stack = { type: 'react', react: '18', state: 'zustand', fetching: 'tanstack-query', http: 'fetch', forms: 'rhf-zod' };
    let p = insertSections(createProject('Acme storefront', s), ['SignIn']).project;
    p = editFile(p, 'src/blocks/SignIn.tsx', p.files['src/blocks/SignIn.tsx'].replace('<h2>Welcome back</h2>', '<h2>Welcome to Acme</h2>'));
    const r = await esbuild.bundle(p.files, entryFile(s));
    const out = await runInDom(r.code, r.css, 'react18', 300);
    const doc = out.window.document;
    const [email, password] = Array.from(doc.querySelectorAll('input')) as HTMLInputElement[];
    // Validation first: a short password shows the field error.
    setValue(out.window, email, 'sam@example.com');
    setValue(out.window, password, 'short');
    (doc.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await sleep(200);
    expect(doc.body.textContent).toContain('Use at least 8 characters.');
    expect(password.getAttribute('aria-invalid')).toBe('true');
    // Then a real sign-in through the mutation and the Zustand store.
    setValue(out.window, password, 'longenough');
    (doc.querySelector('button[type=submit]') as HTMLButtonElement).click();
    await sleep(900);
    expect(doc.body.textContent).toContain('Welcome to Acme');
    expect(doc.body.textContent).toContain('Signed in as sam@example.com');
    expect(out.errors).toEqual([]);
    out.window.close();
  });

  it('shows the error state from the stand-in API in pure JS with Zod', async () => {
    const s = { ...defaultStack('js'), forms: 'zod' as const, state: 'zustand-vanilla' as const };
    const p = insertSections(createProject('Acme', s), ['SignIn']).project;
    const r = await esbuild.bundle(p.files, entryFile(s));
    const out = await runInDom(r.code, r.css, 'js', 100);
    const doc = out.window.document;
    const [email, password] = Array.from(doc.querySelectorAll('input')) as HTMLInputElement[];
    email.value = 'sam@example.com';
    password.value = 'wrongpassword';
    (doc.querySelector('form') as HTMLFormElement).dispatchEvent(new out.window.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(800);
    expect(doc.querySelector('[role=alert]:not([hidden])')?.textContent).toContain('do not match');
    password.value = 'rightpassword';
    (doc.querySelector('form') as HTMLFormElement).dispatchEvent(new out.window.Event('submit', { bubbles: true, cancelable: true }));
    await sleep(800);
    expect(doc.body.textContent).toContain('Signed in as sam@example.com');
    out.window.close();
  });
});
