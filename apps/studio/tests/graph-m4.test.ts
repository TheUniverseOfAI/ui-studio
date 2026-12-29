/**
 * Milestone 4 in the Graph view: every page is a node with the route that
 * opens it, connectors are nodes you can wire, click events are made by hand
 * on a button or link, and a success step can pick its store setter. Wired
 * code builds, runs and type-checks in TypeScript React, JavaScript React and
 * pure JS, and removing the wires puts the component back as it was.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { analyzeProject, clickTargets } from '../src/lib/graph/analyze';
import { addEvent, addStore, connect, disconnect, setStepSetter } from '../src/lib/graph/wiring';
import { runtimeTarget } from '../src/lib/pinning';
import { createProject, editFile, insertSections, type Project } from '../src/lib/project';
import { compExt, defaultSetup, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { runInDom, sleep } from './helpers';
import { typecheck } from './typecheck-helper';

let esbuild: Bundler;
beforeAll(() => {
  esbuild = createEsbuildBundler();
});

function ok(r: ReturnType<typeof connect>): Project {
  expect(r.error).toBeUndefined();
  return r.project;
}

const withConnectors = (s: Stack): Stack => ({ ...s, connectors: { analytics: 'posthog', payments: 'stripe' } });

const stacks: [string, Stack][] = [
  ['React 19 TS, Zustand, TanStack Query', withConnectors(defaultSetup('react', '19'))],
  ['React 18 TS, Redux, SWR', withConnectors({ ...defaultSetup('react', '18'), state: 'redux', fetching: 'swr' })],
  ['React 17 TS, Context, fetch', withConnectors({ ...defaultSetup('react', '17'), state: 'context', fetching: 'fetch', forms: 'controlled' })],
  ['React 19 JS, Zustand, TanStack Query', withConnectors({ ...defaultSetup('react', '19'), lang: 'js' })],
  ['pure JS, built-in store', withConnectors(defaultSetup('js'))],
];

describe('pages, connectors and events in the graph', () => {
  for (const [label, s] of stacks) {
    it(`reads pages and routes, wires a click event, builds and runs: ${label}`, async () => {
      const start = createProject('Acme', s, 'canvas', ['pricing', 'sign-in']);
      const heroFile = `src/blocks/Hero.${compExt(s)}`;
      let p = insertSections(start, ['Hero']).project;
      const heroBefore = p.files[heroFile];
      let g = analyzeProject(p);
      const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
      // Every page is a node, and the router's routes open them.
      for (const page of ['Home', 'Pricing', 'SignInPage']) expect(byId[`page:${page}`], page).toBeDefined();
      const e = new Set(g.edges.map((x) => x.id));
      expect(e.has('opens:route:home->page:Home')).toBe(true);
      expect(e.has('opens:route:pricing->page:Pricing')).toBe(true);
      expect(e.has('renders:page:Pricing->comp:PricingTable')).toBe(true);
      // Connectors and toasts are nodes.
      expect(byId['conn:analytics'].badge).toBe('PostHog');
      expect(byId['conn:payments'].badge).toBe('Stripe Checkout');
      expect(byId['conn:toast']).toBeDefined();
      expect(g.problems).toEqual([]);

      // A click event on Hero's first link: track it, show a toast and go to pricing.
      const targets = clickTargets(p.files[heroFile], s.type === 'js');
      expect(targets.map((t) => t.tag)).toEqual(['a', 'a']);
      p = ok(addEvent(p, 'Hero', 0, 'startClick'));
      expect(addEvent(p, 'Hero', 0, 'again').error).toMatch(/already runs onStartClick/);
      g = analyzeProject(p);
      expect(g.nodes.find((n) => n.id === 'event:Hero:onStartClick')?.detail[0]).toMatch(/^link: /);
      expect(connect(p, 'event:Hero:onStartClick', 'api:signIn').error).toMatch(/needs input/);
      p = ok(connect(p, 'event:Hero:onStartClick', 'conn:analytics'));
      p = ok(connect(p, 'event:Hero:onStartClick', 'conn:toast'));
      p = ok(connect(p, 'event:Hero:onStartClick', 'route:pricing'));
      p = ok(connect(p, 'comp:Hero', 'conn:payments'));
      g = analyzeProject(p);
      expect(g.problems).toEqual([]);
      const region = g.edges.filter((x) => x.origin === 'region').map((x) => x.id).sort();
      expect(region).toEqual(
        [
          'click:comp:Hero->event:Hero:onStartClick',
          'onSuccess:event:Hero:onStartClick->conn:analytics',
          'onSuccess:event:Hero:onStartClick->conn:toast',
          'onSuccess:event:Hero:onStartClick->route:pricing',
          'uses:comp:Hero->conn:analytics',
          'uses:comp:Hero->conn:toast',
          'uses:comp:Hero->conn:payments',
        ].sort(),
      );

      // It builds, and a click runs every step.
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const logged: string[] = [];
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 600, (win) => {
        win.console.info = (...args: unknown[]) => logged.push(args.map(String).join(' '));
      });
      expect(out.errors).toEqual([]);
      const link = [...out.window.document.querySelectorAll('a')].find((a) => a.textContent?.includes('Start free')) as HTMLAnchorElement;
      expect(link).toBeDefined();
      link.click();
      await sleep(500);
      expect(out.window.location.hash).toBe('#/pricing');
      expect(logged.some((l) => l.includes('track onStartClick'))).toBe(true);
      expect(out.window.document.body.textContent).toContain('Done');
      out.window.close();
      if (s.type === 'react' && s.lang !== 'js') {
        expect(typecheck(p.files, s.react === '17', false, s.react!)).toEqual([]);
        expect(typecheck(p.files, s.react === '17', true, s.react!)).toEqual([]);
      }

      // Removing the wires puts Hero back exactly as it was.
      for (const id of ['uses:comp:Hero->conn:payments', 'onSuccess:event:Hero:onStartClick->route:pricing', 'onSuccess:event:Hero:onStartClick->conn:toast', 'onSuccess:event:Hero:onStartClick->conn:analytics', 'click:comp:Hero->event:Hero:onStartClick', 'uses:comp:Hero->conn:toast', 'uses:comp:Hero->conn:analytics']) {
        const edge = analyzeProject(p).edges.find((x) => x.id === id);
        expect(edge, id).toBeDefined();
        const res = disconnect(p, edge!);
        expect(res.error, id).toBeUndefined();
        p = res.project;
      }
      expect(p.files[heroFile]).toBe(heroBefore);
    });
  }

  it('lets a success step pick which setter it calls', async () => {
    const s = defaultSetup('react', '19');
    let p = insertSections(createProject('Acme', s), ['Hero', 'SignIn']).project;
    p = ok(addStore(p, 'cart'));
    const file = 'src/store/cart.ts';
    p = editFile(p, file, p.files[file].replace('  clear: () => void;', '  clear: () => void;\n  setCartLater: (data: unknown) => void;').replace('  clear: () => set({ data: null }),', '  clear: () => set({ data: null }),\n  setCartLater: (data) => set({ data }),'));
    p = ok(connect(p, 'comp:Hero', 'api:signIn'));
    p = ok(connect(p, 'api:signIn', 'store:cart'));
    let edge = analyzeProject(p).edges.find((x) => x.id === 'onSuccess:api:signIn->store:cart')!;
    expect(edge.label).toBe('then setCart');
    expect(setStepSetter(p, edge, 'nope').error).toMatch(/no setter named nope/);
    p = ok(setStepSetter(p, edge, 'setCartLater'));
    edge = analyzeProject(p).edges.find((x) => x.id === 'onSuccess:api:signIn->store:cart')!;
    expect(edge.label).toBe('then setCartLater');
    expect(p.files['src/blocks/Hero.tsx']).toContain('cartState.setCartLater(data)');
    expect(typecheck(p.files, false)).toEqual([]);
  });

  it('adds a Redux slice and registers it in the store', () => {
    const s: Stack = { ...defaultSetup('react', '19'), state: 'redux' };
    const p = ok(addStore(insertSections(createProject('Acme', s), ['Hero']).project, 'cart'));
    expect(p.files['src/store/index.ts']).toMatch(/cart: cartReducer,/);
    expect(p.files['src/store/index.ts']).toMatch(/import cartReducer from '.\/cart';/);
    const store = analyzeProject(p).nodes.find((n) => n.id === 'store:cart')!;
    expect(store.badge).toBe('Redux');
    expect(store.label).toBe('useCart');
    const q = ok(connect(p, 'comp:Hero', 'store:cart'));
    expect(typecheck(q.files, false)).toEqual([]);
  });

  it('writes JavaScript when the React project is in JavaScript', () => {
    const s: Stack = { ...defaultSetup('react', '19'), lang: 'js', state: 'context', fetching: 'fetch' };
    let p = insertSections(createProject('Acme', s), ['Hero', 'FeatureCards']).project;
    p = ok(addStore(p, 'cart'));
    expect(Object.keys(p.files).filter((f) => /\.tsx?$/.test(f))).toEqual([]);
    expect(p.files['src/store/CartContext.jsx']).toContain('export function CartProvider');
    expect(p.files['src/App.jsx']).toContain('<CartProvider>');
    p = ok(connect(p, 'comp:Hero', 'api:getFeatures'));
    expect(p.files['src/lib/graph-hooks.js']).toContain('export function useLoad(load)');
    expect(Object.keys(p.files).filter((f) => /\.tsx?$/.test(f))).toEqual([]);
  });
});
