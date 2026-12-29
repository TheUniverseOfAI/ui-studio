/**
 * The blocks library. A library block (what you pick) inserts one or more
 * sections (what lands on the page). Each section writes its component file
 * plus any API files it needs, all wired to the project's stack.
 */
import { gen, lines, type GenContext } from '../codegen';
import type { Stack } from '../stack';
import type { Files } from '../templates';
import { blockFilePath } from '../page-model';
import * as R from './sections-react';
import * as J from './sections-js';

export type Category = 'Pages' | 'Forms' | 'Auth' | 'Layout' | 'Data' | 'Feedback';

export interface PropDef {
  name: string;
  label: string;
  kind: 'text' | 'choice';
  default: string;
  options?: { value: string; label: string }[];
}

export interface Wiring {
  code: string;
  text: string;
}

export interface SectionDef {
  component: string;
  title: string;
  icon: string;
  props: PropDef[];
  /** Default prop values for JS, where they differ from React. */
  jsDefaults?: Record<string, string>;
  source: (g: GenContext) => string;
  support: (g: GenContext) => Files;
  wiring: (g: GenContext) => Wiring[];
}

export interface LibraryBlock {
  id: string;
  title: string;
  category: Category;
  description: string;
  sections: string[];
}

const ext = (g: GenContext) => g.mod;
const transport = (g: GenContext) => (g.s.fetching === 'axios' || (g.tq && g.s.http === 'axios') ? 'Axios' : 'fetch');

function featuresApi(g: GenContext): Files {
  const ts = g.react;
  return {
    [`src/api/features.${ext(g)}`]: lines(
      `import { request, USE_MOCKS } from './client${ts ? '' : '.js'}';`,
      `import { wait } from './mock${ts ? '' : '.js'}';`,
      '',
      ts ? 'export type Feature = { id: string; title: string; text: string };' : '/** @typedef {{ id: string, title: string, text: string }} Feature */',
      '',
      `const MOCK_FEATURES${ts ? ': Feature[]' : ''} = [`,
      "  { id: 'fast', title: 'Fast', text: 'Pages load in about a second.' },",
      "  { id: 'safe', title: 'Safe', text: 'Checks run on every change.' },",
      `  { id: 'yours', title: 'Yours', text: '${g.react ? 'Plain React code you own.' : 'Plain JavaScript you own.'}' },`,
      '];',
      '',
      ts ? 'export async function getFeatures(): Promise<Feature[]> {' : '/** @returns {Promise<Feature[]>} */\nexport async function getFeatures() {',
      '  if (USE_MOCKS) {',
      '    await wait(300);',
      '    return MOCK_FEATURES;',
      '  }',
      `  return request${ts ? '<Feature[]>' : ''}('/features');`,
      '}',
      '',
    ),
  };
}

function authApi(g: GenContext): Files {
  const ts = g.react;
  const sessionModule = g.s.state === 'context' ? '../store/SessionContext' : '../store/session';
  return {
    [`src/api/auth.${ext(g)}`]: lines(
      `import { request, USE_MOCKS } from './client${ts ? '' : '.js'}';`,
      `import { wait } from './mock${ts ? '' : '.js'}';`,
      ts && `import type { Session } from '${sessionModule}';`,
      '',
      ts ? 'export type SignInInput = { email: string; password: string };' : '/** @typedef {{ email: string, password: string }} SignInInput */',
      '',
      '/**',
      ' * Signs in with email and password. Connect it to your backend by setting',
      ` * USE_MOCKS to false in client.${ext(g)}. In the preview, any password of 8 or`,
      ' * more characters works, and "wrongpassword" shows the error state.',
      ' */',
      ts ? 'export async function signIn(input: SignInInput): Promise<Session> {' : 'export async function signIn(input) {',
      '  if (USE_MOCKS) {',
      '    await wait(500);',
      "    if (input.password === 'wrongpassword') throw new Error('That email and password do not match.');",
      "    return { user: { email: input.email, name: input.email.split('@')[0] }, token: 'preview-token' };",
      '  }',
      `  return request${ts ? '<Session>' : ''}('/auth/sign-in', { method: 'POST', body: input });`,
      '}',
      '',
    ),
  };
}

function contactApi(g: GenContext): Files {
  const ts = g.react;
  return {
    [`src/api/contact.${ext(g)}`]: lines(
      `import { request, USE_MOCKS } from './client${ts ? '' : '.js'}';`,
      `import { wait } from './mock${ts ? '' : '.js'}';`,
      '',
      ts ? 'export type ContactInput = { name: string; email: string; message: string };' : '/** @typedef {{ name: string, email: string, message: string }} ContactInput */',
      ts ? 'export type ContactReceipt = { id: string; name: string; email: string };' : '/** @typedef {{ id: string, name: string, email: string }} ContactReceipt */',
      '',
      '/** Sends a contact message. In the preview it is answered by a stand-in. */',
      ts ? 'export async function sendMessage(input: ContactInput): Promise<ContactReceipt> {' : 'export async function sendMessage(input) {',
      '  if (USE_MOCKS) {',
      '    await wait(500);',
      '    return { id: String(Date.now()), name: input.name, email: input.email };',
      '  }',
      `  return request${ts ? '<ContactReceipt>' : ''}('/contact', { method: 'POST', body: input });`,
      '}',
      '',
    ),
  };
}

const none = () => ({});

export const SECTIONS: Record<string, SectionDef> = {
  TopBar: {
    component: 'TopBar',
    title: 'Top bar',
    icon: 'T',
    props: [
      { name: 'brand', label: 'Brand', kind: 'text', default: 'Acme' },
      { name: 'links', label: 'Links (comma separated)', kind: 'text', default: 'Shop, Pricing, About' },
      { name: 'ctaLabel', label: 'Button', kind: 'text', default: 'Sign in' },
    ],
    source: (g) => (g.react ? R.topBar() : J.topBar()),
    support: none,
    wiring: () => [{ code: 'links', text: 'one comma separated prop, easy to edit in the inspector' }],
  },
  Hero: {
    component: 'Hero',
    title: 'Hero',
    icon: 'H',
    props: [
      { name: 'heading', label: 'Heading', kind: 'text', default: 'Everything for your store' },
      { name: 'subtext', label: 'Subtext', kind: 'text', default: 'Launch in a weekend. Grow for years.' },
      { name: 'primaryLabel', label: 'Main button', kind: 'text', default: 'Start free' },
      { name: 'secondaryLabel', label: 'Second button', kind: 'text', default: 'See pricing' },
      { name: 'layout', label: 'Layout', kind: 'choice', default: 'center', options: [{ value: 'center', label: 'Center' }, { value: 'left', label: 'Left' }] },
    ],
    source: (g) => (g.react ? R.hero() : J.hero()),
    support: none,
    wiring: () => [{ code: 'layout', text: 'center or left, set in the inspector' }],
  },
  FeatureCards: {
    component: 'FeatureCards',
    title: 'Feature cards',
    icon: 'F',
    props: [{ name: 'heading', label: 'Heading', kind: 'text', default: 'Why teams pick Acme' }],
    source: (g) => (g.react ? R.featureCards(g) : J.featureCards(g)),
    support: featuresApi,
    wiring: (g) => [
      g.tq ? { code: "useQuery(['features'])", text: `TanStack Query on ${transport(g)}` } : { code: 'getFeatures()', text: g.react ? `${transport(g)} in useEffect` : `${transport(g)}, filled in when it resolves` },
      { code: `src/api/features.${g.mod}`, text: 'stand-in data until your API is ready' },
    ],
  },
  Footer: {
    component: 'Footer',
    title: 'Footer',
    icon: 'F',
    props: [
      { name: 'brand', label: 'Brand', kind: 'text', default: 'Acme' },
      { name: 'note', label: 'Note', kind: 'text', default: 'Built with plain React code.' },
    ],
    jsDefaults: { note: 'Built with plain JavaScript.' },
    source: (g) => (g.react ? R.footer() : J.footer()),
    support: none,
    wiring: () => [],
  },
  ContactForm: {
    component: 'ContactForm',
    title: 'Contact form',
    icon: 'C',
    props: [
      { name: 'title', label: 'Title', kind: 'text', default: 'Contact us' },
      { name: 'lead', label: 'Lead', kind: 'text', default: 'We reply within one working day.' },
      { name: 'submitLabel', label: 'Button', kind: 'text', default: 'Send message' },
    ],
    source: (g) => (g.react ? R.contactForm(g) : J.contactForm(g)),
    support: contactApi,
    wiring: (g) => formWiring(g, 'contactFormSchema', 'sendMessage()', 'contact'),
  },
  SignIn: {
    component: 'SignIn',
    title: 'Email and password sign-in',
    icon: 'S',
    props: [
      { name: 'title', label: 'Title', kind: 'text', default: 'Sign in to Acme' },
      { name: 'submitLabel', label: 'Button', kind: 'text', default: 'Sign in' },
    ],
    source: (g) => (g.react ? R.signIn(g) : J.signIn(g)),
    support: authApi,
    wiring: (g) => {
      const w = formWiring(g, 'signInSchema', 'signIn()', 'auth');
      const store =
        g.s.state === 'zustand'
          ? { code: 'useSession', text: 'Zustand store' }
          : g.s.state === 'context'
            ? { code: 'useSession', text: 'React context' }
            : g.s.state === 'zustand-vanilla'
              ? { code: 'sessionStore', text: 'Zustand vanilla store' }
              : g.s.state === 'store'
                ? { code: 'sessionStore', text: 'small built-in store' }
                : { code: 'session', text: 'kept inside the block' };
      return [w[0], store, ...w.slice(1)];
    },
  },
};

function formWiring(g: GenContext, schema: string, fn: string, api: string): Wiring[] {
  const out: Wiring[] = [];
  out.push(g.tq ? { code: `useMutation(${fn.replace('()', '')})`, text: `TanStack Query mutation on ${transport(g)}` } : { code: fn, text: transport(g) });
  if (g.s.forms === 'rhf-zod') out.push({ code: schema, text: 'React Hook Form with Zod' });
  else if (g.s.forms === 'zod') out.push({ code: schema, text: 'Zod' });
  else if (g.s.forms === 'native') out.push({ code: 'checkValidity()', text: 'native form validation' });
  else out.push({ code: 'validate()', text: 'controlled inputs' });
  out.push({ code: `src/api/${api}.${g.mod}`, text: 'stand-in answers until your API is ready' });
  return out;
}

export const LIBRARY: LibraryBlock[] = [
  { id: 'home-page', title: 'Home page', category: 'Pages', description: 'Top bar, hero, feature cards that load data, and footer', sections: ['TopBar', 'Hero', 'FeatureCards', 'Footer'] },
  { id: 'contact-form', title: 'Contact form', category: 'Forms', description: 'Name, email and message with validation and a sent state', sections: ['ContactForm'] },
  { id: 'sign-in', title: 'Email and password', category: 'Auth', description: 'Sign in with error, loading and signed-in states', sections: ['SignIn'] },
];

/** Blocks planned for later milestones, shown in the library so the shape is clear. */
export const LATER: Record<Category, string[]> = {
  Pages: ['Dashboard', 'Settings page', 'Pricing page', '404 and error page'],
  Forms: ['Multi-step form', 'Search and filter bar', 'File upload'],
  Auth: ['Sign up', 'Magic link', 'One-time code', 'Google and GitHub', 'Passkey', 'Two-step code', 'Password reset'],
  Layout: ['App shell with side menu', 'Tabs', 'Breadcrumbs'],
  Data: ['Table with sort and paging', 'Card grid', 'Stats row', 'Empty states'],
  Feedback: ['Toast', 'Modal and confirm', 'Loading skeletons', 'Alerts'],
};

export const CATEGORIES: Category[] = ['Pages', 'Forms', 'Auth', 'Layout', 'Data', 'Feedback'];

export function defaultProps(component: string, s: Stack): Record<string, string> {
  const def = SECTIONS[component];
  if (!def) return {};
  const out: Record<string, string> = {};
  for (const p of def.props) out[p.name] = (s.type === 'js' ? def.jsDefaults?.[p.name] : undefined) ?? p.default;
  return out;
}

/** Files a section adds. Existing files are kept, so your edits to a block survive inserting it again. */
export function sectionFiles(component: string, s: Stack): Files {
  const def = SECTIONS[component];
  if (!def) return {};
  const g = gen(s);
  return { [blockFilePath(s, component)]: def.source(g), ...def.support(g) };
}

export function libraryFiles(block: LibraryBlock, s: Stack): Files {
  return Object.assign({}, ...block.sections.map((c) => sectionFiles(c, s)));
}

export function libraryWiring(block: LibraryBlock, s: Stack): Wiring[] {
  const g = gen(s);
  const seen = new Set<string>();
  return block.sections.flatMap((c) => SECTIONS[c].wiring(g)).filter((w) => (seen.has(w.code) ? false : (seen.add(w.code), true)));
}

export function findLibraryBlock(id: string): LibraryBlock | undefined {
  return LIBRARY.find((b) => b.id === id);
}
