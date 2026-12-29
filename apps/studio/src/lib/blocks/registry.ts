/**
 * The blocks library. A library block (what you pick) inserts one or more
 * sections (what lands on the page). Each section writes its component file
 * plus any API files it needs, all wired to the project's stack.
 */
import { gen, lines, type GenContext } from '../codegen';
import { activeConnectors, providerDef } from '../connectors/catalog';
import { connectorsOf, type Stack } from '../stack';
import type { Files } from '../templates';
import { blockFilePath } from '../page-model';
import { adaptFiles } from '../to-js';
import * as A from './app-blocks';
import { jsStatic, reactStatic } from './dsl';
import * as R from './sections-react';
import * as J from './sections-js';
import { STATIC_BLOCKS } from './static-blocks';
import { LAYOUT_BLOCKS, layoutJs, layoutReact } from './layout-blocks';
import { kitProps, kitSource } from './kit';
import { KIT } from './kit/catalog';

export type Category = 'Pages' | 'Marketing' | 'Forms' | 'Auth' | 'Layout' | 'Navigation' | 'Controls' | 'Overlays' | 'Records' | 'Workflow' | 'Account' | 'Admin' | 'Charts' | 'Data' | 'Shop' | 'Content' | 'Feedback' | 'Connectors';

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
  /** Why the block cannot go in this project (a missing connector or feature), or null. */
  requires?: (s: Stack) => string | null;
  /** Layout blocks take other blocks inside them. */
  container?: boolean;
}

export interface LibraryBlock {
  id: string;
  title: string;
  category: Category;
  description: string;
  sections: string[];
}

const ext = (g: GenContext) => g.mod;
const transport = (g: GenContext) => (g.s.fetching === 'axios' || ((g.tq || g.swr) && g.s.http === 'axios') ? 'Axios' : 'fetch');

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
  const provider = providerDef('auth', connectorsOf(g.s).auth);
  if (provider)
    return {
      [`src/api/auth.${ext(g)}`]: lines(
        `import { getAccessToken, signInWithPassword } from '../connectors/auth${ts ? '' : '.js'}';`,
        ts && `import type { Session } from '${sessionModule}';`,
        '',
        ts ? 'export type SignInInput = { email: string; password: string };' : '/** @typedef {{ email: string, password: string }} SignInInput */',
        '',
        `/** Signs in with ${provider.label} (src/connectors/auth) and turns the user into the app's session. */`,
        ts ? 'export async function signIn(input: SignInInput): Promise<Session> {' : 'export async function signIn(input) {',
        '  const user = await signInWithPassword(input.email, input.password);',
        "  return { user: { email: user.email, name: user.name }, token: (await getAccessToken()) ?? '' };",
        '}',
        '',
      ),
    };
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
    source: (g) => (g.react ? R.topBar(g) : J.topBar(g)),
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
    source: (g) => (g.react ? R.hero(g) : J.hero(g)),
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
      g.tq ? { code: "useQuery(['features'])", text: `TanStack Query on ${transport(g)}` } : g.swr ? { code: "useSWR('features')", text: `SWR on ${transport(g)}` } : { code: 'getFeatures()', text: g.react ? `${transport(g)} in useEffect` : `${transport(g)}, filled in when it resolves` },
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
        g.s.state === 'redux'
          ? { code: 'useAppSelector', text: 'Redux Toolkit slice' }
          : g.s.state === 'zustand'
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

const fetchText = (g: GenContext, what: string): Wiring => (g.tq ? { code: `useQuery(['${what}'])`, text: `TanStack Query on ${transport(g)}` } : g.swr ? { code: `useSWR('${what}')`, text: `SWR on ${transport(g)}` } : { code: `src/api/${what}`, text: g.react ? `${transport(g)} in useEffect` : `${transport(g)}, filled in when it resolves` });

// Presentational blocks, from the block language.
for (const b of STATIC_BLOCKS)
  SECTIONS[b.component] = {
    component: b.component,
    title: b.title,
    icon: b.title[0],
    props: b.props,
    source: (g) => (g.react ? reactStatic(b, g) : jsStatic(b, g)),
    support: none,
    wiring: () => [{ code: 'props', text: 'text props, set in the inspector' }],
  };

// Layout blocks that hold other blocks, and small content blocks to put in them.
for (const d of LAYOUT_BLOCKS)
  SECTIONS[d.component] = {
    component: d.component,
    title: d.title,
    icon: d.icon,
    props: d.props,
    source: (g) => (g.react ? layoutReact(d, g) : layoutJs(d, g)),
    support: none,
    wiring: () => [{ code: d.container ? 'children' : 'props', text: d.container ? 'drop blocks inside it on the Canvas' : 'text props, edit them on the page or here' }],
    container: d.container,
  };

// The UI kit: controls, overlays, navigation, records and app screens, written from templates.
for (const d of KIT)
  SECTIONS[d.component] = {
    component: d.component,
    title: d.title,
    icon: d.title[0],
    props: kitProps(d),
    source: (g) => kitSource(d, g),
    support: (g) => Object.assign({}, ...(d.data ?? []).map((k) => A.dataApiFile(g, k))),
    wiring: (g) => [
      ...(d.container ? [{ code: 'children', text: 'drop blocks inside it on the Canvas' }] : []),
      ...(d.data ?? []).map((k) => ({ code: `src/api/${k}.${g.mod}`, text: 'stand-in data until your API is ready' })),
      ...(d.wiring ? [{ code: d.component, text: d.wiring }] : []),
      ...(!d.container && !d.data ? [{ code: 'props', text: 'set in the inspector' }] : []),
    ],
    container: d.container,
  };

const DATA: [string, string, string, string, (g: GenContext) => string][] = [
  ['ProductGrid', 'Product grid', 'products', 'Shop', A.productGrid],
  ['BlogList', 'Blog posts', 'posts', 'From the blog', A.blogList],
  ['StatsCards', 'Key numbers', 'stats', 'This week', A.statsCards],
  ['DataTable', 'Table with sort and paging', 'orders', 'Orders', A.dataTable],
  ['SearchResults', 'Search', 'products', 'Search', A.searchResults],
];
for (const [component, title, api, heading, source] of DATA)
  SECTIONS[component] = {
    component,
    title,
    icon: title[0],
    props: [{ name: 'heading', label: 'Heading', kind: 'text', default: heading }],
    source,
    support: (g) => A.dataApiFile(g, api),
    wiring: (g) => [fetchText(g, api), { code: `src/api/${api}.${g.mod}`, text: 'stand-in data until your API is ready' }],
  };

for (const f of Object.values(A.ACCOUNT_FORMS))
  SECTIONS[f.component] = {
    component: f.component,
    title: f.title,
    icon: f.title[0],
    props: [
      { name: 'title', label: 'Title', kind: 'text', default: f.title },
      { name: 'lead', label: 'Lead', kind: 'text', default: f.lead },
      { name: 'submitLabel', label: 'Button', kind: 'text', default: f.submit },
    ],
    source: (g) => (g.react ? A.accountFormReact(g, f.component) : A.accountFormJs(g, f.component)),
    support: (g) => A.accountApiFile(g, f.component),
    wiring: (g) => formWiring(g, `${f.component[0].toLowerCase()}${f.component.slice(1)}Schema`, `${f.fn}()`, f.file),
  };

const connectorBlock = (component: string, title: string, props: PropDef[], source: (g: GenContext) => string, requires: (s: Stack) => string | null, wiring: (g: GenContext) => Wiring[]): SectionDef => ({ component, title, icon: title[0], props, source, support: none, wiring, requires });
const t = (name: string, label: string, def: string): PropDef => ({ name, label, kind: 'text', default: def });
const via = (g: GenContext, cat: 'payments' | 'uploads' | 'realtime' | 'auth' | 'flags' | 'data') => {
  const c = activeConnectors(g.s).find((x) => x.cat.id === cat);
  return [{ code: `src/connectors/${cat}.${g.mod}`, text: c ? `${c.provider.label}, a stand-in until its keys are set` : 'the connector' }];
};
Object.assign(SECTIONS, {
  BuyButton: connectorBlock('BuyButton', 'Buy button', [t('heading', 'Heading', 'Pro plan'), t('text', 'Text', '$24 per month, cancel any time.'), t('label', 'Button', 'Buy now'), t('priceId', 'Stripe price id', 'price_pro_monthly')], A.buyButton, A.needsConnector('payments', 'payments'), (g) => via(g, 'payments')),
  FileUpload: connectorBlock('FileUpload', 'File upload', [t('heading', 'Heading', 'Upload a file'), t('hint', 'Hint', 'Images or PDF, up to 10 MB.')], A.fileUpload, A.needsConnector('uploads', 'file uploads'), (g) => via(g, 'uploads')),
  RecordList: connectorBlock('RecordList', 'Database records', [t('heading', 'Heading', 'Records'), t('collection', 'Collection', 'items')], A.recordList, A.needsConnector('data', 'database'), (g) => via(g, 'data')),
  LiveFeed: connectorBlock('LiveFeed', 'Live activity feed', [t('heading', 'Heading', 'Live activity'), t('channel', 'Channel', 'activity')], A.liveFeed, A.needsConnector('realtime', 'live updates'), (g) => via(g, 'realtime')),
  SocialSignIn: connectorBlock('SocialSignIn', 'Google and GitHub sign-in', [t('heading', 'Heading', 'Or continue with')], A.socialSignIn, A.needsConnector('auth', 'sign-in provider'), (g) => via(g, 'auth')),
  FlagBanner: connectorBlock('FlagBanner', 'Feature flag banner', [t('flag', 'Flag', 'beta-banner'), t('text', 'Text', 'You are trying the new store editor.')], A.flagBanner, A.needsConnector('flags', 'feature flags'), (g) => via(g, 'flags')),
  ThemeSwitch: connectorBlock('ThemeSwitch', 'Theme switch', [t('label', 'Label', 'Theme')], A.themeSwitch, A.needsTheme, (g) => [{ code: `src/lib/theme.${g.mod}`, text: 'saved in the browser' }]),
  AccountCard: connectorBlock('AccountCard', 'Account summary', [t('heading', 'Heading', 'Your account')], A.accountCard, A.needsStore, () => [{ code: 'session', text: 'reads the session store' }]),
});


function formWiring(g: GenContext, schema: string, fn: string, api: string): Wiring[] {
  const out: Wiring[] = [];
  out.push(g.tq ? { code: `useMutation(${fn.replace('()', '')})`, text: `TanStack Query mutation on ${transport(g)}` } : g.swr ? { code: `useSWRMutation(${fn.replace('()', '')})`, text: `SWR mutation on ${transport(g)}` } : { code: fn, text: transport(g) });
  if (g.s.forms === 'rhf-zod') out.push({ code: schema, text: 'React Hook Form with Zod' });
  else if (g.s.forms === 'zod') out.push({ code: schema, text: 'Zod' });
  else if (g.s.forms === 'native') out.push({ code: 'checkValidity()', text: 'native form validation' });
  else out.push({ code: 'validate()', text: 'controlled inputs' });
  out.push({ code: `src/api/${api}.${g.mod}`, text: 'stand-in answers until your API is ready' });
  return out;
}

export const LIBRARY: LibraryBlock[] = [
  { id: 'home-page', title: 'Home page', category: 'Pages', description: 'Top bar, hero, feature cards that load data, and footer', sections: ['TopBar', 'Hero', 'FeatureCards', 'Footer'] },
  { id: 'section', title: 'Section', category: 'Layout', description: 'A band that holds other blocks, with a background', sections: ['Section'] },
  { id: 'columns', title: 'Columns', category: 'Layout', description: '2, 3 or 4 columns that hold blocks side by side', sections: ['Columns'] },
  { id: 'stack', title: 'Stack', category: 'Layout', description: 'Blocks one under the other, or in a row', sections: ['Stack'] },
  { id: 'card', title: 'Card', category: 'Layout', description: 'A box with a heading that holds blocks', sections: ['Card'] },
  { id: 'heading', title: 'Heading', category: 'Content', description: 'A heading, level 1 to 3', sections: ['Heading'] },
  { id: 'text', title: 'Text', category: 'Content', description: 'A paragraph', sections: ['Text'] },
  { id: 'button', title: 'Button', category: 'Content', description: 'A link styled as a button', sections: ['Button'] },
  { id: 'top-bar', title: 'Top bar', category: 'Layout', description: 'Brand, links and one button', sections: ['TopBar'] },
  { id: 'page-header', title: 'Page header', category: 'Layout', description: 'Breadcrumbs, title, help line and an action', sections: ['PageHeader'] },
  { id: 'footer', title: 'Footer', category: 'Layout', description: 'Year, brand and a note', sections: ['Footer'] },
  { id: 'theme-switch', title: 'Theme switch', category: 'Layout', description: 'Light, dark or system, saved in the browser', sections: ['ThemeSwitch'] },
  { id: 'hero', title: 'Hero', category: 'Marketing', description: 'Heading, one line and two actions', sections: ['Hero'] },
  { id: 'feature-cards', title: 'Feature cards', category: 'Marketing', description: 'Cards that load their items from the API', sections: ['FeatureCards'] },
  { id: 'pricing', title: 'Pricing plans', category: 'Marketing', description: 'Plans side by side with what each includes', sections: ['PricingTable'] },
  { id: 'faq', title: 'Questions and answers', category: 'Marketing', description: 'Questions that open to their answer', sections: ['Faq'] },
  { id: 'testimonials', title: 'Testimonials', category: 'Marketing', description: 'Customer quotes', sections: ['Testimonials'] },
  { id: 'logos', title: 'Logo strip', category: 'Marketing', description: 'Customer and partner names', sections: ['LogoCloud'] },
  { id: 'stats-band', title: 'Numbers band', category: 'Marketing', description: 'Headline numbers in a row', sections: ['StatsBand'] },
  { id: 'cta', title: 'Call to action', category: 'Marketing', description: 'A closing banner with one button', sections: ['CtaBanner'] },
  { id: 'story', title: 'Text section', category: 'Content', description: 'Heading and two paragraphs', sections: ['StorySection'] },
  { id: 'team', title: 'Team', category: 'Content', description: 'People and their roles', sections: ['TeamGrid'] },
  { id: 'blog-list', title: 'Blog posts', category: 'Content', description: 'Latest posts, loaded from the API', sections: ['BlogList'] },
  { id: 'blog-post', title: 'Blog post', category: 'Content', description: 'One article with author and date', sections: ['BlogPost'] },
  { id: 'changelog', title: 'Changelog', category: 'Content', description: 'Release notes, newest first', sections: ['Changelog'] },
  { id: 'docs', title: 'Docs page', category: 'Content', description: 'Section list and article', sections: ['DocsArticle'] },
  { id: 'contact-form', title: 'Contact form', category: 'Forms', description: 'Name, email and message with validation and a sent state', sections: ['ContactForm'] },
  { id: 'settings-form', title: 'Account settings', category: 'Forms', description: 'Name and email, saved with PUT', sections: ['AccountSettings'] },
  { id: 'record-form', title: 'Create or edit form', category: 'Forms', description: 'Saves one record, for CRUD pages', sections: ['RecordForm'] },
  { id: 'invite-team', title: 'Invite team', category: 'Forms', description: 'Invite people by name and email', sections: ['InviteTeam'] },
  { id: 'search', title: 'Search', category: 'Forms', description: 'Search box with results as you type', sections: ['SearchResults'] },
  { id: 'sign-in', title: 'Email and password', category: 'Auth', description: 'Sign in with error, loading and signed-in states', sections: ['SignIn'] },
  { id: 'sign-up', title: 'Sign up', category: 'Auth', description: 'Name, email and password, then check your email', sections: ['SignUp'] },
  { id: 'forgot-password', title: 'Forgot password', category: 'Auth', description: 'Email a reset link', sections: ['ForgotPassword'] },
  { id: 'reset-password', title: 'Reset password', category: 'Auth', description: 'Code from the email and a new password', sections: ['ResetPassword'] },
  { id: 'magic-link', title: 'Magic link', category: 'Auth', description: 'Sign in with a link by email', sections: ['MagicLink'] },
  { id: 'passkey', title: 'Passkey', category: 'Auth', description: 'Sign in with a passkey, checked by your server', sections: ['PasskeySignIn'] },
  { id: 'check-email', title: 'Check your email', category: 'Auth', description: 'After sign up, open the link in your email', sections: ['CheckEmail'] },
  { id: 'verify-code', title: 'One-time code', category: 'Auth', description: 'Two-step or texted 6-digit code', sections: ['VerifyCode'] },
  { id: 'social-sign-in', title: 'Google and GitHub', category: 'Auth', description: 'Social sign-in through your sign-in provider', sections: ['SocialSignIn'] },
  { id: 'account', title: 'Account summary', category: 'Auth', description: 'Who is signed in, and sign out', sections: ['AccountCard'] },
  { id: 'stats-cards', title: 'Key numbers', category: 'Data', description: 'Dashboard numbers from the API', sections: ['StatsCards'] },
  { id: 'data-table', title: 'Table with sort and paging', category: 'Data', description: 'Filter, sortable columns and pages of 5', sections: ['DataTable'] },
  { id: 'detail', title: 'Record details', category: 'Data', description: 'One record’s fields, for a detail page', sections: ['DetailCard'] },
  { id: 'profile', title: 'Profile', category: 'Data', description: 'Name, email, role and bio', sections: ['ProfileCard'] },
  { id: 'notifications', title: 'Notifications', category: 'Feedback', description: 'Recent notices with when they happened', sections: ['NotificationList'] },
  { id: 'empty', title: 'Empty state', category: 'Feedback', description: 'What to show before there is any data', sections: ['EmptyState'] },
  { id: 'error-screen', title: 'Error or status screen', category: 'Feedback', description: '404, 500, maintenance or access denied', sections: ['ErrorMessage'] },
  { id: 'onboarding', title: 'Onboarding steps', category: 'Feedback', description: 'Setup steps with progress', sections: ['OnboardingSteps'] },
  { id: 'flag-banner', title: 'Feature flag banner', category: 'Feedback', description: 'Shown while a flag is on', sections: ['FlagBanner'] },
  { id: 'product-grid', title: 'Product grid', category: 'Shop', description: 'Products from the API as cards', sections: ['ProductGrid'] },
  { id: 'product', title: 'Product details', category: 'Shop', description: 'Name, price, description and what is included', sections: ['ProductDetail'] },
  { id: 'order-confirmation', title: 'Order confirmation', category: 'Shop', description: 'Thanks, order number and what happens next', sections: ['OrderConfirmation'] },
  { id: 'cart', title: 'Cart', category: 'Shop', description: 'Items, prices and total', sections: ['CartSummary'] },
  { id: 'buy-button', title: 'Buy button', category: 'Connectors', description: 'Opens Stripe Checkout', sections: ['BuyButton'] },
  { id: 'file-upload', title: 'File upload', category: 'Connectors', description: 'Sends files with your uploads connector', sections: ['FileUpload'] },
  { id: 'record-list', title: 'Database records', category: 'Connectors', description: 'List and add records in your database', sections: ['RecordList'] },
  { id: 'live-feed', title: 'Live activity feed', category: 'Connectors', description: 'Messages pushed as they happen', sections: ['LiveFeed'] },
];

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
for (const d of KIT) LIBRARY.push({ id: d.id ?? kebab(d.component), title: d.title, category: d.category as Category, description: d.description, sections: [d.component] });

/** Blocks planned for later milestones, shown in the library so the shape is clear. */
export const LATER: Partial<Record<Category, string[]>> = {
  Forms: ['Multi-step form', 'Date and time pickers'],
};

export const CATEGORIES: Category[] = ['Pages', 'Marketing', 'Layout', 'Navigation', 'Content', 'Controls', 'Forms', 'Overlays', 'Feedback', 'Records', 'Data', 'Workflow', 'Auth', 'Account', 'Admin', 'Charts', 'Shop', 'Connectors'];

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
  return adaptFiles(s, { [blockFilePath({ type: s.type }, component)]: def.source(g), ...def.support(g) });
}

/** Why a library block cannot go in this project, or null. */
export function blockProblem(component: string, s: Stack): string | null {
  return SECTIONS[component]?.requires?.(s) ?? null;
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
