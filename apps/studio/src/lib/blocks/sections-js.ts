/** Pure JavaScript sources for the starter sections. Blocks are functions that return a DOM element. */
import { lines, link, type GenContext } from '../codegen';

export function topBar(g: GenContext): string {
  return lines(
    "import { h } from '../lib/dom.js';",
    '',
    '/** Site header with the brand, a few links and one call to action. */',
    "export function TopBar({ brand = 'Acme', links = 'Shop, Pricing, About', ctaLabel = 'Sign in' } = {}) {",
    "  const items = links.split(',').map((item) => item.trim()).filter(Boolean);",
    '  return h(',
    "    'header',",
    "    { class: 'ui-topbar' },",
    `    h('a', { class: 'ui-topbar-brand', href: '${link(g, '')}' }, brand),`,
    `    h('nav', { 'aria-label': 'Main' }, h('ul', { class: 'ui-topbar-nav' }, items.map((item) => h('li', {}, h('a', { href: \`${g.router ? '#/' : '#'}\${item.toLowerCase().replace(/\\s+/g, '-')}\` }, item))))),`,
    `    h('a', { class: 'ui-btn ui-btn-primary', href: '${link(g, 'sign-in')}' }, ctaLabel),`,
    '  );',
    '}',
    '',
  );
}

export function hero(g: GenContext): string {
  return lines(
    "import { h } from '../lib/dom.js';",
    '',
    '/** The opening section: one heading, one line of support and two actions. */',
    'export function Hero({',
    "  heading = 'Everything for your store',",
    "  subtext = 'Launch in a weekend. Grow for years.',",
    "  primaryLabel = 'Start free',",
    "  secondaryLabel = 'See pricing',",
    "  layout = 'center',",
    '} = {}) {',
    '  return h(',
    "    'section',",
    "    { class: layout === 'left' ? 'ui-hero ui-hero-left' : 'ui-hero' },",
    '    h(',
    "      'div',",
    "      { class: 'ui-container' },",
    "      h('h1', {}, heading),",
    "      h('p', {}, subtext),",
    `      h('div', { class: 'ui-hero-actions' }, h('a', { class: 'ui-btn ui-btn-primary', href: '${link(g, 'sign-up')}' }, primaryLabel), h('a', { class: 'ui-btn ui-btn-outline', href: '${link(g, 'pricing')}' }, secondaryLabel)),`,
    '    ),',
    '  );',
    '}',
    '',
  );
}

export function featureCards(g: GenContext): string {
  return lines(
    "import { h, uid } from '../lib/dom.js';",
    "import { getFeatures } from '../api/features.js';",
    '',
    `/** Feature cards. Loads its items with ${g.s.fetching === 'axios' ? 'Axios' : 'fetch'} and fills in when they arrive. */`,
    "export function FeatureCards({ heading = 'Why teams pick Acme' } = {}) {",
    "  const id = uid('features');",
    "  const list = h('div', {}, h('p', { role: 'status' }, 'Loading features…'));",
    '  getFeatures()',
    "    .then((features) => list.replaceChildren(h('div', { class: 'ui-features' }, features.map((f) => h('article', { class: 'ui-card' }, h('h3', {}, f.title), h('p', {}, f.text))))))",
    "    .catch(() => list.replaceChildren(h('p', { class: 'ui-alert', role: 'alert' }, 'Could not load features.')));",
    "  return h('section', { class: 'ui-section', 'aria-labelledby': `${id}-title` }, h('div', { class: 'ui-container' }, h('h2', { id: `${id}-title`, class: 'ui-section-title' }, heading), list));",
    '}',
    '',
  );
}

export function footer(): string {
  return lines(
    "import { h } from '../lib/dom.js';",
    '',
    '/** Page footer with the year, the brand and a short note. */',
    "export function Footer({ brand = 'Acme', note = 'Built with plain JavaScript.' } = {}) {",
    "  return h('footer', { class: 'ui-footer' }, h('span', {}, `© ${new Date().getFullYear()} ${brand}`), h('span', {}, note));",
    '}',
    '',
  );
}

/** Shared field helper written into each form block, so the block stands alone. */
export const fieldHelpers = [
  'function field(id, name, label, attrs) {',
  "  const control = h(attrs.type === 'textarea' ? 'textarea' : 'input', { id: `${id}-${name}`, name, class: 'ui-input', ...attrs, type: attrs.type === 'textarea' ? undefined : attrs.type });",
  "  const error = h('p', { id: `${id}-${name}-error`, class: 'ui-error', hidden: true });",
  "  return { control, error, el: h('div', { class: 'ui-field' }, h('label', { for: control.id }, label), control, error) };",
  '}',
  '',
  'function showError(f, message) {',
  "  f.error.textContent = message || '';",
  '  f.error.hidden = !message;',
  "  if (message) f.control.setAttribute('aria-invalid', 'true');",
  "  else f.control.removeAttribute('aria-invalid');",
  "  if (message) f.control.setAttribute('aria-describedby', f.error.id);",
  "  else f.control.removeAttribute('aria-describedby');",
  '}',
];

interface JsFormSpec {
  component: string;
  doc: string;
  defaults: string;
  apiFn: string;
  apiModule: string;
  schema: string[];
  fields: { name: string; label: string; attrs: string; nativeMessage: string }[];
  readValues: string;
  pendingText: string;
  wide: boolean;
}

function jsForm(g: GenContext, spec: JsFormSpec, success: { usesSession: boolean; done: string[]; view: string[] }): string {
  const zod = g.s.forms === 'zod';
  const hasStore = success.usesSession && g.s.state !== 'none';
  const fieldNames = spec.fields.map((f) => f.name);
  return lines(
    "import { h, uid } from '../lib/dom.js';",
    `import { ${spec.apiFn} } from '${spec.apiModule}';`,
    hasStore && "import { sessionStore, setSession, signOut } from '../store/session.js';",
    zod && "import { z } from 'zod';",
    '',
    ...(zod ? [...spec.schema, ''] : []),
    ...fieldHelpers,
    '',
    spec.doc,
    `export function ${spec.component}({ ${spec.defaults} } = {}) {`,
    `  const id = uid('${spec.component.toLowerCase()}');`,
    "  const root = h('div', { class: 'ui-form-wrap' });",
    ...success.view,
    '',
    '  function form() {',
    ...spec.fields.map((f) => `    const ${f.name} = field(id, '${f.name}', '${f.label}', ${f.attrs});`),
    "    const alert = h('p', { class: 'ui-alert', role: 'alert', hidden: true });",
    "    const submit = h('button', { type: 'submit', class: 'ui-btn ui-btn-primary ui-btn-block' }, submitLabel);",
    '    const el = h(',
    "      'form',",
    `      { class: '${spec.wide ? 'ui-form ui-form-wide' : 'ui-form'}', novalidate: true, 'aria-labelledby': \`\${id}-title\`, onSubmit },`,
    "      h('h2', { id: `${id}-title` }, title),",
    spec.component === 'ContactForm' && "      h('p', { class: 'ui-form-lead' }, lead),",
    '      alert,',
    ...spec.fields.map((f) => `      ${f.name}.el,`),
    '      submit,',
    spec.component === 'SignIn' &&
      `      h('p', { class: 'ui-form-links' }, h('a', { href: '${link(g, 'forgot-password')}' }, 'Forgot password?'), h('span', { 'aria-hidden': 'true' }, '·'), h('a', { href: '${link(g, 'sign-up')}' }, 'Create account')),`,
    '    );',
    '',
    '    async function onSubmit(event) {',
    '      event.preventDefault();',
    `      const values = ${spec.readValues};`,
    zod && `      const parsed = ${spec.component[0].toLowerCase() + spec.component.slice(1)}Schema.safeParse(values);`,
    zod && '      const issues = parsed.success ? {} : Object.fromEntries(parsed.error.issues.map((issue) => [issue.path[0], issue.message]));',
    ...(zod ? fieldNames.map((n) => `      showError(${n}, issues.${n});`) : spec.fields.map((f) => `      showError(${f.name}, ${f.name}.control.validity.valid ? '' : '${f.nativeMessage}');`)),
    zod ? '      if (!parsed.success) return;' : '      if (!el.checkValidity()) return;',
    '      alert.hidden = true;',
    '      submit.disabled = true;',
    `      submit.textContent = '${spec.pendingText}';`,
    '      try {',
    ...success.done,
    '      } catch (err) {',
    "        alert.textContent = err instanceof Error ? err.message : 'Something went wrong. Try again.';",
    '        alert.hidden = false;',
    '        submit.disabled = false;',
    '        submit.textContent = submitLabel;',
    '      }',
    '    }',
    '    return el;',
    '  }',
    '',
    hasStore && '  sessionStore.subscribe(render);',
    '  render();',
    '  return root;',
    '}',
    '',
  );
}

export function signIn(g: GenContext): string {
  const hasStore = g.s.state !== 'none';
  const storeName = g.s.state === 'zustand-vanilla' ? 'a Zustand vanilla store' : g.s.state === 'store' ? 'the small built-in store' : 'the block itself';
  return jsForm(
    g,
    {
      component: 'SignIn',
      doc: `/** Email and password sign-in. Calls signIn() in src/api/auth.js and keeps the session in ${storeName}. */`,
      defaults: "title = 'Sign in to Acme', submitLabel = 'Sign in'",
      apiFn: 'signIn',
      apiModule: '../api/auth.js',
      schema: ['const signInSchema = z.object({', "  email: z.email('Enter a valid email address.'),", "  password: z.string().min(8, 'Use at least 8 characters.'),", '});'],
      fields: [
        { name: 'email', label: 'Email', attrs: "{ type: 'email', autocomplete: 'email', placeholder: 'you@example.com', required: true }", nativeMessage: 'Enter a valid email address.' },
        { name: 'password', label: 'Password', attrs: "{ type: 'password', autocomplete: 'current-password', placeholder: 'At least 8 characters', required: true, pattern: '.{8,}' }", nativeMessage: 'Use at least 8 characters.' },
      ],
      readValues: '{ email: email.control.value.trim(), password: password.control.value }',
      pendingText: 'Signing in…',
      wide: false,
    },
    {
      usesSession: true,
      view: [
        !hasStore ? '  let session = null;' : '',
        '',
        '  function render() {',
        `    const current = ${hasStore ? 'sessionStore.get().session' : 'session'};`,
        '    root.replaceChildren(current ? signedIn(current) : form());',
        '  }',
        '',
        '  function signedIn(current) {',
        '    return h(',
        "      'div',",
        "      { class: 'ui-form', role: 'status' },",
        "      h('h2', {}, 'Welcome back'),",
        "      h('p', { class: 'ui-form-lead' }, `Signed in as ${current.user.email}`),",
        hasStore
          ? "      h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onClick: () => signOut() }, 'Sign out'),"
          : "      h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onClick: () => { session = null; render(); } }, 'Sign out'),",
        '    );',
        '  }',
      ].filter((l, i) => l !== '' || i !== 0),
      done: hasStore ? ['        setSession(await signIn(values));'] : ['        session = await signIn(values);', '        render();'],
    },
  );
}

export function contactForm(g: GenContext): string {
  return jsForm(
    g,
    {
      component: 'ContactForm',
      doc: `/** Contact form with name, email and message. Sends with ${g.s.fetching === 'axios' ? 'Axios' : 'fetch'} through src/api/contact.js. */`,
      defaults: "title = 'Contact us', lead = 'We reply within one working day.', submitLabel = 'Send message'",
      apiFn: 'sendMessage',
      apiModule: '../api/contact.js',
      schema: [
        'const contactFormSchema = z.object({',
        "  name: z.string().trim().min(2, 'Enter your name.'),",
        "  email: z.email('Enter a valid email address.'),",
        "  message: z.string().trim().min(10, 'Write at least 10 characters.'),",
        '});',
      ],
      fields: [
        { name: 'name', label: 'Name', attrs: "{ type: 'text', autocomplete: 'name', placeholder: 'Your name', required: true, minlength: 2 }", nativeMessage: 'Enter your name.' },
        { name: 'email', label: 'Email', attrs: "{ type: 'email', autocomplete: 'email', placeholder: 'you@example.com', required: true }", nativeMessage: 'Enter a valid email address.' },
        { name: 'message', label: 'Message', attrs: "{ type: 'textarea', rows: 5, placeholder: 'How can we help?', required: true, minlength: 10 }", nativeMessage: 'Write at least 10 characters.' },
      ],
      readValues: '{ name: name.control.value.trim(), email: email.control.value.trim(), message: message.control.value.trim() }',
      pendingText: 'Sending…',
      wide: true,
    },
    {
      usesSession: false,
      view: [
        '  function render(sent) {',
        '    root.replaceChildren(sent ? done(sent) : form());',
        '  }',
        '',
        '  function done(sent) {',
        '    return h(',
        "      'div',",
        "      { class: 'ui-form ui-form-wide', role: 'status' },",
        "      h('h2', {}, 'Message sent'),",
        "      h('p', { class: 'ui-form-lead' }, `Thanks, ${sent.name}. We will reply to ${sent.email} soon.`),",
        "      h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onClick: () => render(null) }, 'Send another'),",
        '    );',
        '  }',
      ],
      done: ['        render(await sendMessage(values));'],
    },
  );
}
