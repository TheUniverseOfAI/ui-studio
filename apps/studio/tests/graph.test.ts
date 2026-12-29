/**
 * The Graph view's model: the graph is read from code, wiring in the graph
 * writes code, and the written code builds, runs and type-checks in every
 * stack variant. Removing a wire puts the file back exactly as it was.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { analyzeProject } from '../src/lib/graph/analyze';
import { PAGE_PREVIEW, galleryFiles } from '../src/lib/graph/gallery';
import { autoLayout, nodeHeight, NODE_WIDTH, placeNodes } from '../src/lib/graph/layout';
import { addApi, addRoute, addStore, connect, connectionProblem, disconnect } from '../src/lib/graph/wiring';
import { runtimeTarget } from '../src/lib/pinning';
import { createProject, editFile, insertSections, moveBlock, sampleProject, type Project } from '../src/lib/project';
import { allStacks, describeStack, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { M1_BLOCKS, runInDom, sleep } from './helpers';
import { typecheck } from './typecheck-helper';

const everyBlock = M1_BLOCKS;
const projectWithAll = (s: Stack): Project => insertSections(createProject('Acme', s), everyBlock).project;
const ids = (p: Project) => analyzeProject(p).nodes.map((n) => n.id);
const edge = (p: Project, id: string) => analyzeProject(p).edges.find((e) => e.id === id);
const hasStore = (s: Stack) => s.state !== 'none';
const blockFile = (s: Stack, c: string) => `src/blocks/${c}.${s.type === 'react' ? 'tsx' : 'js'}`;

function ok(r: ReturnType<typeof connect>): Project {
  expect(r.error).toBeUndefined();
  return r.project;
}

let esbuild: Bundler;
beforeAll(() => {
  esbuild = createEsbuildBundler();
});

describe('the graph is read from code', () => {
  it('shows the sample project as the mock does: page, blocks, query, mutation, store and client', () => {
    const g = analyzeProject(sampleProject());
    const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    expect(byId['page:Home'].detail).toEqual(['5 blocks']);
    expect(byId['api:getFeatures'].badge).toBe('query');
    expect(byId['api:signIn'].badge).toBe('mutation');
    expect(byId['api:signIn'].detail).toEqual(['POST /auth/sign-in · fetch']);
    expect(byId['store:session'].badge).toBe('Zustand');
    expect(byId['store:session'].label).toBe('useSession');
    expect(byId['event:SignIn:submit'].detail).toEqual(['email, password']);
    const e = new Set(g.edges.map((x) => x.id));
    for (const id of [
      'renders:page:Home->comp:SignIn',
      'loads:comp:FeatureCards->api:getFeatures',
      'submit:comp:SignIn->event:SignIn:submit',
      'calls:event:SignIn:submit->api:signIn',
      'onSuccess:api:signIn->store:session',
      'uses:comp:SignIn->store:session',
      'via:api:signIn->client',
    ])
      expect(e.has(id), id).toBe(true);
    expect(g.problems).toEqual([]);
  });

  for (const s of allStacks()) {
    it(`speaks the stack: ${describeStack(s)}, ${s.forms}`, () => {
      const g = analyzeProject(projectWithAll(s));
      const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
      const tq = s.type === 'react' && (s.fetching === 'tanstack-query' || s.fetching === 'swr');
      expect(byId['api:getFeatures'].badge).toBe(tq ? 'query' : 'GET call');
      expect(byId['api:signIn'].badge).toBe(tq ? 'mutation' : 'call');
      expect(byId['api:sendMessage'].badge).toBe(tq ? 'mutation' : 'call');
      const axios = s.fetching === 'axios' || (tq && s.http === 'axios');
      expect(byId.client.badge).toBe(axios ? 'Axios' : 'fetch');
      for (const c of ['TopBar', 'Hero', 'FeatureCards', 'Footer', 'ContactForm', 'SignIn']) expect(byId[`comp:${c}`], c).toBeDefined();
      expect(byId['event:ContactForm:submit']).toBeDefined();
      const flavor = { zustand: 'Zustand', context: 'Context', store: 'Store', 'zustand-vanilla': 'Zustand vanilla', redux: 'Redux', none: '' }[s.state];
      if (hasStore(s)) expect(byId['store:session'].badge).toBe(flavor);
      else expect(g.nodes.some((n) => n.kind === 'store')).toBe(false);
      const e = new Set(g.edges.map((x) => x.id));
      expect(e.has('loads:comp:FeatureCards->api:getFeatures')).toBe(true);
      expect(e.has('calls:event:SignIn:submit->api:signIn')).toBe(true);
      expect(e.has('calls:event:ContactForm:submit->api:sendMessage')).toBe(true);
      expect(e.has('uses:comp:SignIn->store:session')).toBe(hasStore(s));
      expect(e.has('onSuccess:api:signIn->store:session')).toBe(hasStore(s));
      expect(g.edges.every((x) => x.origin !== 'region')).toBe(true);
      expect(g.problems).toEqual([]);
    });
  }
});

describe('wiring in the graph writes code', () => {
  for (const s of allStacks()) {
    it(`round trip, builds, runs${s.type === 'react' ? ' and type-checks' : ''}: ${describeStack(s)}, ${s.forms}`, async () => {
      const start = projectWithAll(s);
      const heroBefore = start.files[blockFile(s, 'Hero')];
      let p = start;
      if (hasStore(s)) p = ok(addStore(p, 'cart'));
      p = ok(addRoute(p, 'dashboard', '/dashboard'));
      p = ok(connect(p, 'comp:Hero', 'api:getFeatures'));
      p = ok(connect(p, 'comp:Hero', 'api:signIn'));
      p = ok(connect(p, 'api:signIn', 'route:dashboard'));
      if (hasStore(s)) {
        p = ok(connect(p, 'comp:Hero', 'store:session'));
        p = ok(connect(p, 'api:signIn', 'store:cart'));
      }
      const g = analyzeProject(p);
      expect(g.problems).toEqual([]);
      const region = g.edges.filter((e) => e.origin === 'region').map((e) => e.id).sort();
      expect(region).toEqual(
        [
          'loads:comp:Hero->api:getFeatures',
          'calls:comp:Hero->api:signIn',
          'onSuccess:api:signIn->route:dashboard',
          ...(hasStore(s) ? ['uses:comp:Hero->store:session', 'onSuccess:api:signIn->store:cart'] : []),
          // React reads the store into a variable to call its setter; pure JS imports the setter itself.
          ...(hasStore(s) && s.type === 'react' ? ['uses:comp:Hero->store:cart'] : []),
        ].sort(),
      );
      // The wired code builds and the page still renders.
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 500);
      expect(out.errors).toEqual([]);
      expect(out.text).toContain('Everything for your store');
      expect(out.text).toContain('Sign in to Acme');
      out.window.close();
      if (s.type === 'react') {
        expect(typecheck(p.files, s.react === '17')).toEqual([]);
        expect(typecheck(p.files, s.react === '17', true)).toEqual([]);
      }
      // Removing every graph wire puts Hero back exactly as it was.
      for (const id of ['onSuccess:api:signIn->store:cart', 'onSuccess:api:signIn->route:dashboard', 'uses:comp:Hero->store:cart', 'calls:comp:Hero->api:signIn', 'loads:comp:Hero->api:getFeatures', 'uses:comp:Hero->store:session']) {
        const e = edge(p, id);
        if (!e) continue;
        const res = disconnect(p, e);
        expect(res.error, id).toBeUndefined();
        p = res.project;
      }
      expect(p.files[blockFile(s, 'Hero')]).toBe(heroBefore);
      expect(analyzeProject(p).edges.filter((e) => e.origin === 'region')).toEqual([]);
    });
  }

  const behaviour: [string, Stack][] = [
    ['React 18, Zustand, TanStack Query', { type: 'react', react: '18', state: 'zustand', fetching: 'tanstack-query', http: 'axios', forms: 'rhf-zod' }],
    ['React 17, Context, fetch', { type: 'react', react: '17', state: 'context', fetching: 'fetch', http: 'fetch', forms: 'controlled' }],
    ['React 19, Zustand, Axios', { type: 'react', react: '19', state: 'zustand', fetching: 'axios', http: 'axios', forms: 'rhf-zod' }],
    ['pure JS, built-in store', { type: 'js', react: null, state: 'store', fetching: 'fetch', http: 'fetch', forms: 'native' }],
    ['pure JS, Zustand vanilla, Axios', { type: 'js', react: null, state: 'zustand-vanilla', fetching: 'axios', http: 'axios', forms: 'zod' }],
  ];
  for (const [label, s] of behaviour) {
    it(`a wired call runs its success steps: ${label}`, async () => {
      let p = insertSections(createProject('Acme', s), ['Hero', 'SignIn']).project;
      p = ok(addStore(p, 'cart'));
      p = ok(addRoute(p, 'dashboard', '/dashboard'));
      p = ok(connect(p, 'comp:Hero', 'api:signIn'));
      p = ok(connect(p, 'api:signIn', 'store:cart'));
      p = ok(connect(p, 'api:signIn', 'route:dashboard'));
      const file = blockFile(s, 'Hero');
      const tq = s.type === 'react' && (s.fetching === 'tanstack-query' || s.fetching === 'swr');
      // Use the wired values the way you would: a button that calls, and a line that shows the store.
      const edited =
        s.type === 'react'
          ? p.files[file].replace(
              '<h1>{heading}</h1>',
              `<h1>{heading}</h1>\n        <p id="cart">{cartState.data ? 'stored' : 'empty'}</p>\n        <button type="button" id="go" onClick={() => signIn${tq ? 'Mutation.mutate' : 'Action.run'}({ email: 'sam@example.com', password: 'longenough' })}>Go</button>`,
            )
          : p.files[file].replace("h('h1', {}, heading),", "h('h1', {}, heading),\n      h('button', { type: 'button', id: 'go', onClick: () => signInAction({ email: 'sam@example.com', password: 'longenough' }) }, 'Go'),");
      expect(edited).not.toBe(p.files[file]);
      p = editFile(p, file, edited);
      // Your edit stays put when the graph rewrites the region.
      expect(analyzeProject(p).problems).toEqual([]);
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      if (s.type === 'react') expect(typecheck(p.files, s.react === '17')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 200);
      const doc = out.window.document;
      if (s.type === 'react') expect(doc.getElementById('cart')?.textContent).toBe('empty');
      (doc.getElementById('go') as HTMLButtonElement).click();
      await sleep(900);
      expect(out.window.location.hash).toBe('#/dashboard');
      if (s.type === 'react') expect(doc.getElementById('cart')?.textContent).toBe('stored');
      expect(out.errors).toEqual([]);
      out.window.close();
    });
  }

  it('turns a wire drawn backwards around, and explains wires it cannot make', () => {
    const p = sampleProject();
    const g = analyzeProject(p);
    const r = connect(p, 'store:session', 'comp:Hero');
    expect(r.error).toBeUndefined();
    expect(edge(r.project, 'uses:comp:Hero->store:session')?.origin).toBe('region');
    expect(connectionProblem(g, 'api:getFeatures', 'store:session')).toMatch(/only reads data/);
    expect(connectionProblem(g, 'comp:Hero', 'client')).toMatch(/client/);
    expect(connect(p, 'comp:SignIn', 'store:session').error).toMatch(/already wired .* in your code/);
    expect(connect(p, 'api:signIn', 'store:session').error).toMatch(/already wired/);
  });

  it('asks for a component first before a success step, and points to your code when the call lives there', () => {
    let p = ok(addRoute(sampleProject(), 'dashboard', '/dashboard'));
    const r = connect(p, 'api:signIn', 'route:dashboard');
    expect(r.error).toMatch(/called from your own code in blocks\/SignIn.tsx/);
    expect(r.reveal?.path).toBe('src/blocks/SignIn.tsx');
    p = ok(addApi(p, 'createOrder', 'POST', '/orders'));
    expect(connect(p, 'api:createOrder', 'route:dashboard').error).toMatch(/Wire a component to createOrder first/);
  });

  it('leaves wires from your own code alone and says where they are', () => {
    const p = sampleProject();
    const e = edge(p, 'uses:comp:SignIn->store:session')!;
    const r = disconnect(p, e);
    expect(r.error).toMatch(/your own code in blocks\/SignIn.tsx, line \d+/);
    expect(r.project).toBe(p);
  });

  it('removes a block from the page when its renders wire is removed, and adds it back by wiring', () => {
    const p = sampleProject();
    const r = disconnect(p, edge(p, 'renders:page:Home->comp:Hero')!);
    expect(r.project.page.blocks.map((b) => b.component)).not.toContain('Hero');
    expect(r.project.files['src/pages/Home.tsx']).not.toContain('<Hero');
    expect(ids(r.project)).toContain('comp:Hero');
    const back = ok(connect(r.project, 'page:Home', 'comp:Hero'));
    expect(back.page.blocks.at(-1)?.component).toBe('Hero');
  });

  it('adds stores, API calls and routes as files in the project', () => {
    let p = sampleProject();
    p = ok(addStore(p, 'cart'));
    expect(p.files['src/store/cart.ts']).toContain('export const useCart = create<CartState>()');
    p = ok(addApi(p, 'getOrders', 'GET', 'orders'));
    expect(p.files['src/api/orders.ts']).toContain("request<unknown>('/orders')");
    p = ok(addRoute(p, 'dashboard', '/dashboard'));
    p = ok(addRoute(p, 'orders', '/orders/:id'));
    const g = analyzeProject(p);
    const byId = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
    expect(byId['store:cart'].detail).toEqual(['data, setCart, clear']);
    expect(byId['api:getOrders'].detail[0]).toBe('GET /orders · fetch');
    expect(byId['route:orders'].detail).toEqual(['/orders/:id']);
    expect(addStore(p, 'cart').error).toMatch(/already a cart store/);
    expect(addApi(p, 'get orders', 'GET', '/x').error).toBeTruthy();
    expect(addRoute(p, 'dashboard', '/x').error).toMatch(/already a route/);
    expect(addStore(insertSections(createProject('x', { type: 'js', react: null, state: 'none', fetching: 'fetch', http: 'fetch', forms: 'native' }), []).project, 'cart').error).toMatch(/no state library/);
  });

  it('wraps the app in a new Context store provider', () => {
    const s: Stack = { type: 'react', react: '18', state: 'context', fetching: 'tanstack-query', http: 'fetch', forms: 'rhf-zod' };
    const p = ok(addStore(projectWithAll(s), 'cart'));
    expect(p.files['src/App.tsx']).toMatch(/<CartProvider>\s*<Home \/>\s*<\/CartProvider>/);
    expect(p.files['src/App.tsx']).toContain("import { CartProvider } from './store/CartContext';");
    expect(analyzeProject(p).nodes.find((n) => n.id === 'store:cart')?.badge).toBe('Context');
  });
});

describe('code changes update the graph', () => {
  it('follows edits inside the graph region and outside it', () => {
    let p = ok(connect(sampleProject(), 'comp:Hero', 'store:session'));
    p = ok(connect(p, 'comp:Hero', 'api:getFeatures'));
    const file = 'src/blocks/Hero.tsx';
    // Delete the query line by hand: the wire goes away.
    p = editFile(p, file, p.files[file].replace(/\n\s*const getFeaturesQuery = .*$/m, ''));
    expect(edge(p, 'loads:comp:Hero->api:getFeatures')).toBeUndefined();
    expect(edge(p, 'uses:comp:Hero->store:session')?.origin).toBe('region');
    // Type a new wire line by hand: the graph shows it as a graph wire.
    p = editFile(p, file, p.files[file].replace('const sessionState = useSession();', "const sessionState = useSession();\n  const signInMutation = useMutation({ mutationFn: signIn });"));
    expect(edge(p, 'calls:comp:Hero->api:signIn')?.origin).toBe('region');
    // A line the graph cannot read is reported, not lost.
    p = editFile(p, file, p.files[file].replace('// graph:end', 'console.log(sessionState);\n  // graph:end'));
    expect(analyzeProject(p).problems[0].message).toMatch(/could not read this line/);
    expect(connect(p, 'comp:Hero', 'api:getFeatures').error).toMatch(/Fix the lines/);
    // Your own code: stop using the store in SignIn and its wire disappears.
    const sign = 'src/blocks/SignIn.tsx';
    const src = p.files[sign].replace("import { useSession } from '../store/session';\n", '').replace(/ {2}const (session|setSession|signOut) = useSession\(.*\);\n/g, '  const $1 = null as any;\n');
    p = editFile(p, sign, src);
    expect(edge(p, 'uses:comp:SignIn->store:session')).toBeUndefined();
    expect(edge(p, 'onSuccess:api:signIn->store:session')).toBeUndefined();
  });

  it('keeps a graph import that your own code started using after the wire is removed', () => {
    let p = ok(connect(sampleProject(), 'comp:Hero', 'api:getFeatures'));
    const file = 'src/blocks/Hero.tsx';
    p = editFile(p, file, p.files[file].replace('<h1>{heading}</h1>', '<h1 onClick={() => getFeatures()}>{heading}</h1>'));
    p = disconnect(p, edge(p, 'loads:comp:Hero->api:getFeatures')!).project;
    expect(p.files[file]).toContain("import { getFeatures } from '../api/features'; // graph");
    expect(p.files[file]).not.toContain('useQuery');
  });
});

describe('live previews on component nodes', () => {
  const picks: [string, string, string[]][] = [
    ['Hero', 'Everything for your store', ['Sign in to Acme', 'Contact us']],
    ['SignIn', 'Sign in to Acme', ['Everything for your store']],
    ['ContactForm', 'Contact us', ['Sign in to Acme']],
    ['FeatureCards', 'Pages load in about a second.', ['Everything for your store']],
  ];
  for (const s of allStacks().filter((_, i) => i % 3 === 0)) {
    it(`each component renders alone inside the app's providers: ${describeStack(s)}, ${s.forms}`, async () => {
      const p = projectWithAll(s);
      const r = await esbuild.bundle(galleryFiles(p.files, p.stack, p.page), entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      for (const [name, shows, hides] of picks) {
        const out = await runInDom(r.code, r.css, runtimeTarget(s), 450, (w) => (w.__usGallery = name));
        expect(out.errors, name).toEqual([]);
        expect(out.text, name).toContain(shows);
        for (const h of hides) expect(out.text, name).not.toContain(h);
        out.window.close();
      }
      const page = await runInDom(r.code, r.css, runtimeTarget(s), 450, (w) => (w.__usGallery = PAGE_PREVIEW));
      expect(page.text).toContain('Everything for your store');
      expect(page.text).toContain('Contact us');
      page.window.close();
    });
  }

  it('uses the props set on the Canvas', async () => {
    let p = sampleProject();
    const hero = p.page.blocks.find((b) => b.component === 'Hero')!;
    p = { ...p, page: { ...p.page, blocks: p.page.blocks.map((b) => (b.id === hero.id ? { ...b, props: { ...b.props, heading: 'Graph "preview" {ok}' } } : b)) } };
    const r = await esbuild.bundle(galleryFiles(p.files, p.stack, p.page), entryFile(p.stack));
    const out = await runInDom(r.code, r.css, 'react18', 200, (w) => (w.__usGallery = 'Hero'));
    expect(out.text).toContain('Graph "preview" {ok}');
    out.window.close();
  });
});

describe('graph layout', () => {
  const overlaps = (pos: Record<string, { x: number; y: number }>, p: Project) => {
    const g = analyzeProject(p);
    const boxes = g.nodes.map((n) => ({ id: n.id, ...pos[n.id], h: nodeHeight(n) }));
    return boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => Math.abs(a.x - b.x) < NODE_WIDTH && a.y < b.y + b.h && b.y < a.y + a.h).map((b) => `${a.id}/${b.id}`));
  };

  it('reads left to right in data order and top to bottom in page order, with no overlaps', () => {
    let p = sampleProject();
    p = moveBlock(p, p.page.blocks.find((b) => b.component === 'SignIn')!.id, 0);
    const g = analyzeProject(p);
    const pos = autoLayout(g, p.page.blocks.map((b) => b.component));
    expect(pos['page:Home'].x).toBeLessThan(pos['comp:Hero'].x);
    expect(pos['comp:Hero'].x).toBeLessThan(pos['event:SignIn:submit'].x);
    expect(pos['event:SignIn:submit'].x).toBeLessThan(pos['api:signIn'].x);
    expect(pos['api:signIn'].x).toBeLessThan(pos['store:session'].x);
    expect(pos['comp:SignIn'].y).toBeLessThan(pos['comp:TopBar'].y);
    expect(overlaps(pos, p)).toEqual([]);
  });

  it('keeps positions you moved and finds a free spot for new nodes', () => {
    let p = sampleProject();
    const g = analyzeProject(p);
    const saved = { ...autoLayout(g), 'store:session': { x: 1200, y: 600 } };
    p = ok(addStore(p, 'cart'));
    const pos = placeNodes(analyzeProject(p), saved, p.page.blocks.map((b) => b.component));
    expect(pos['store:session']).toEqual({ x: 1200, y: 600 });
    expect(pos['store:cart']).toBeDefined();
    expect(overlaps(pos, p)).toEqual([]);
  });
});
