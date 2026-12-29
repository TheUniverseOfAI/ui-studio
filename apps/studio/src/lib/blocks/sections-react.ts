/** React sources for the starter sections. Each takes the stack and writes code wired to it. */
import { lines, link, type GenContext } from '../codegen';

const sessionImport = (g: GenContext) => (g.s.state === 'context' ? '../store/SessionContext' : '../store/session');
const transportName = (g: GenContext) => (g.s.fetching === 'axios' || ((g.tq || g.swr) && g.s.http === 'axios') ? 'Axios' : 'fetch');

/** An id hook: useId on React 18 and 19, a stable random id on React 17. */
export function idLine(g: GenContext, prefix: string): string {
  return g.hasUseId ? '  const id = useId();' : `  const id = useRef(\`${prefix}-\${Math.random().toString(36).slice(2, 8)}\`).current;`;
}

export function topBar(g: GenContext): string {
  return lines(
    'type TopBarProps = { brand?: string; links?: string; ctaLabel?: string };',
    '',
    '/** Site header with the brand, a few links and one call to action. */',
    "export function TopBar({ brand = 'Acme', links = 'Shop, Pricing, About', ctaLabel = 'Sign in' }: TopBarProps) {",
    "  const items = links.split(',').map((item) => item.trim()).filter(Boolean);",
    '  return (',
    '    <header className="ui-topbar">',
    `      <a className="ui-topbar-brand" href="${link(g, '')}">`,
    '        {brand}',
    '      </a>',
    '      <nav aria-label="Main">',
    '        <ul className="ui-topbar-nav">',
    '          {items.map((item) => (',
    '            <li key={item}>',
    `              <a href={\`${g.router ? '#/' : '#'}\${item.toLowerCase().replace(/\\s+/g, '-')}\`}>{item}</a>`,
    '            </li>',
    '          ))}',
    '        </ul>',
    '      </nav>',
    `      <a className="ui-btn ui-btn-primary" href="${link(g, 'sign-in')}">`,
    '        {ctaLabel}',
    '      </a>',
    '    </header>',
    '  );',
    '}',
    '',
  );
}

export function hero(g: GenContext): string {
  return lines(
    "type HeroProps = { heading?: string; subtext?: string; primaryLabel?: string; secondaryLabel?: string; layout?: 'center' | 'left' };",
    '',
    '/** The opening section: one heading, one line of support and two actions. */',
    'export function Hero({',
    "  heading = 'Everything for your store',",
    "  subtext = 'Launch in a weekend. Grow for years.',",
    "  primaryLabel = 'Start free',",
    "  secondaryLabel = 'See pricing',",
    "  layout = 'center',",
    '}: HeroProps) {',
    '  return (',
    "    <section className={layout === 'left' ? 'ui-hero ui-hero-left' : 'ui-hero'}>",
    '      <div className="ui-container">',
    '        <h1>{heading}</h1>',
    '        <p>{subtext}</p>',
    '        <div className="ui-hero-actions">',
    `          <a className="ui-btn ui-btn-primary" href="${link(g, 'sign-up')}">`,
    '            {primaryLabel}',
    '          </a>',
    `          <a className="ui-btn ui-btn-outline" href="${link(g, 'pricing')}">`,
    '            {secondaryLabel}',
    '          </a>',
    '        </div>',
    '      </div>',
    '    </section>',
    '  );',
    '}',
    '',
  );
}

export function featureCards(g: GenContext): string {
  const tq = g.tq || g.swr;
  return lines(
    g.tq && "import { useQuery } from '@tanstack/react-query';",
    g.swr && "import useSWR from 'swr';",
    !tq && `import { useEffect, useState${g.hasUseId ? ', useId' : ', useRef'} } from 'react';`,
    tq && `import { ${g.hasUseId ? 'useId' : 'useRef'} } from 'react';`,
    "import { getFeatures, type Feature } from '../api/features';",
    '',
    'type FeatureCardsProps = { heading?: string };',
    '',
    g.tq
      ? '/** Feature cards. Loads its items with a TanStack Query query, so they are cached and retried. */'
      : g.swr
        ? '/** Feature cards. Loads its items with SWR, so they are cached and revalidated. */'
        : `/** Feature cards. Loads its items with ${g.s.fetching === 'axios' ? 'Axios' : 'fetch'} in an effect. */`,
    "export function FeatureCards({ heading = 'Why teams pick Acme' }: FeatureCardsProps) {",
    idLine(g, 'features'),
    g.tq && "  const { data: features, isLoading, error } = useQuery({ queryKey: ['features'], queryFn: getFeatures });",
    g.swr && "  const { data: features, isLoading, error } = useSWR('features', getFeatures);",
    !tq && '  const [features, setFeatures] = useState<Feature[] | undefined>();',
    !tq && '  const [isLoading, setLoading] = useState(true);',
    !tq && '  const [error, setError] = useState<Error | null>(null);',
    !tq && '',
    !tq && '  useEffect(() => {',
    !tq && '    let cancelled = false;',
    !tq && '    getFeatures()',
    !tq && '      .then((items) => !cancelled && setFeatures(items))',
    !tq && '      .catch((err: Error) => !cancelled && setError(err))',
    !tq && '      .finally(() => !cancelled && setLoading(false));',
    !tq && '    return () => {',
    !tq && '      cancelled = true;',
    !tq && '    };',
    !tq && '  }, []);',
    '',
    '  return (',
    '    <section className="ui-section" aria-labelledby={`${id}-title`}>',
    '      <div className="ui-container">',
    '        <h2 id={`${id}-title`} className="ui-section-title">',
    '          {heading}',
    '        </h2>',
    '        {isLoading && <p role="status">Loading features…</p>}',
    '        {error ? (',
    '          <p className="ui-alert" role="alert">',
    '            Could not load features.',
    '          </p>',
    '        ) : null}',
    '        {features && (',
    '          <div className="ui-features">',
    '            {features.map((feature: Feature) => (',
    '              <article key={feature.id} className="ui-card">',
    '                <h3>{feature.title}</h3>',
    '                <p>{feature.text}</p>',
    '              </article>',
    '            ))}',
    '          </div>',
    '        )}',
    '      </div>',
    '    </section>',
    '  );',
    '}',
    '',
  );
}

export function footer(): string {
  return lines(
    'type FooterProps = { brand?: string; note?: string };',
    '',
    '/** Page footer with the year, the brand and a short note. */',
    "export function Footer({ brand = 'Acme', note = 'Built with plain React code.' }: FooterProps) {",
    '  return (',
    '    <footer className="ui-footer">',
    '      <span>',
    '        © {new Date().getFullYear()} {brand}',
    '      </span>',
    '      <span>{note}</span>',
    '    </footer>',
    '  );',
    '}',
    '',
  );
}

export interface FormField {
  name: string;
  label: string;
  type: 'email' | 'password' | 'text' | 'textarea';
  autoComplete?: string;
  placeholder?: string;
}

export function fieldJsx(g: GenContext, f: FormField): string[] {
  const rhf = g.s.forms === 'rhf-zod';
  const err = rhf ? `errors.${f.name}?.message` : `errors.${f.name}`;
  const tag = f.type === 'textarea' ? 'textarea' : 'input';
  const attrs = [
    `id={\`\${id}-${f.name}\`}`,
    'className="ui-input"',
    f.type !== 'textarea' && `type="${f.type}"`,
    f.autoComplete && `autoComplete="${f.autoComplete}"`,
    f.placeholder && `placeholder="${f.placeholder}"`,
    f.type === 'textarea' && 'rows={5}',
    `aria-invalid={${err} ? true : undefined}`,
    `aria-describedby={${err} ? \`\${id}-${f.name}-error\` : undefined}`,
    rhf ? `{...register('${f.name}')}` : `value={values.${f.name}}`,
    !rhf && `onChange={(event) => setValues({ ...values, ${f.name}: event.target.value })}`,
  ].filter(Boolean) as string[];
  return [
    '        <div className="ui-field">',
    `          <label htmlFor={\`\${id}-${f.name}\`}>${f.label}</label>`,
    `          <${tag}`,
    ...attrs.map((a) => `            ${a}`),
    '          />',
    `          {${err} && (`,
    `            <p id={\`\${id}-${f.name}-error\`} className="ui-error">`,
    `              {${err}}`,
    '            </p>',
    '          )}',
    '        </div>',
  ];
}

interface FormSpec {
  component: string;
  propsType: string;
  doc: string;
  defaults: string[];
  apiFn: string;
  apiInput: string;
  apiModule: string;
  schema: string[];
  validate: string[];
  fields: FormField[];
  initial: string;
  pendingText: string;
  usesSession: boolean;
  successName?: string;
}

function formComponent(g: GenContext, spec: FormSpec, body: { success: string[]; extra: string[] }): string {
  const rhf = g.s.forms === 'rhf-zod';
  const tq = g.tq || g.swr;
  const redux = spec.usesSession && g.s.state === 'redux';
  const reactImports = [g.hasUseId ? 'useId' : 'useRef'];
  if (!tq || !rhf || !spec.usesSession) reactImports.push('useState');
  if (!rhf) reactImports.push('type FormEvent');
  const sessionLines = redux
    ? ['  const session = useAppSelector((state) => state.session.session);', '  const dispatch = useAppDispatch();', `  const setSession = (value: Session) => dispatch(setSessionAction(value));`, '  const signOut = () => dispatch(signOutAction());']
    : spec.usesSession && g.s.state === 'zustand'
      ? ['  const session = useSession((state) => state.session);', '  const setSession = useSession((state) => state.setSession);', '  const signOut = useSession((state) => state.signOut);']
      : spec.usesSession
        ? ['  const { session, setSession, signOut } = useSession();']
        : [];
  const onDone = spec.usesSession ? 'setSession' : 'setSent';
  return lines(
    `import { ${[...new Set(reactImports)].join(', ')} } from 'react';`,
    g.tq && "import { useMutation } from '@tanstack/react-query';",
    g.swr && "import useSWRMutation from 'swr/mutation';",
    rhf && "import { useForm } from 'react-hook-form';",
    rhf && "import { zodResolver } from '@hookform/resolvers/zod';",
    rhf && "import { z } from 'zod';",
    `import { ${spec.apiFn}, type ${spec.apiInput} } from '${spec.apiModule}';`,
    redux && "import { useAppDispatch, useAppSelector } from '../store/hooks';",
    redux && "import { setSession as setSessionAction, signOut as signOutAction, type Session } from '../store/session';",
    spec.usesSession && !redux && `import { useSession } from '${sessionImport(g)}';`,
    !spec.usesSession && spec.successName && `import type { ${spec.successName} } from '${spec.apiModule}';`,
    '',
    ...(rhf ? spec.schema : spec.validate),
    '',
    spec.propsType,
    '',
    spec.doc,
    `export function ${spec.component}({ ${spec.defaults.join(', ')} }: ${spec.component}Props) {`,
    idLine(g, spec.component.toLowerCase()),
    ...sessionLines,
    !spec.usesSession && spec.successName && `  const [sent, setSent] = useState<${spec.successName} | null>(null);`,
    g.tq && `  const mutation = useMutation({ mutationFn: ${spec.apiFn}, onSuccess: ${onDone} });`,
    g.tq && `  const pending = mutation.${g.pendingFlag};`,
    g.tq && '  const formError = mutation.error instanceof Error ? mutation.error.message : null;',
    g.tq && `  const submit = (values: ${spec.apiInput}) => mutation.mutate(values);`,
    g.swr && `  const mutation = useSWRMutation('${spec.apiFn}', (_key: string, { arg }: { arg: ${spec.apiInput} }) => ${spec.apiFn}(arg), { onSuccess: ${onDone}, throwOnError: false });`,
    g.swr && '  const pending = mutation.isMutating;',
    g.swr && '  const formError = mutation.error instanceof Error ? mutation.error.message : null;',
    g.swr && `  const submit = (values: ${spec.apiInput}) => void mutation.trigger(values);`,
    !tq && '  const [pending, setPending] = useState(false);',
    !tq && '  const [formError, setFormError] = useState<string | null>(null);',
    !tq && '',
    !tq && `  async function submit(values: ${spec.apiInput}) {`,
    !tq && '    setPending(true);',
    !tq && '    setFormError(null);',
    !tq && '    try {',
    !tq && `      ${onDone}(await ${spec.apiFn}(values));`,
    !tq && '    } catch (err) {',
    !tq && "      setFormError(err instanceof Error ? err.message : 'Something went wrong. Try again.');",
    !tq && '    } finally {',
    !tq && '      setPending(false);',
    !tq && '    }',
    !tq && '  }',
    '',
    rhf && '  const {',
    rhf && '    register,',
    rhf && '    handleSubmit,',
    rhf && '    reset,',
    rhf && '    formState: { errors },',
    rhf && `  } = useForm<${spec.apiInput}>({ resolver: zodResolver(${spec.component[0].toLowerCase() + spec.component.slice(1)}Schema), defaultValues: ${spec.initial} });`,
    rhf && '  const onSubmit = handleSubmit(submit);',
    !rhf && `  const [values, setValues] = useState<${spec.apiInput}>(${spec.initial});`,
    !rhf && `  const [errors, setErrors] = useState<Partial<Record<keyof ${spec.apiInput}, string>>>({});`,
    !rhf && '',
    !rhf && '  function onSubmit(event: FormEvent<HTMLFormElement>) {',
    !rhf && '    event.preventDefault();',
    !rhf && '    const next = validate(values);',
    !rhf && '    setErrors(next);',
    !rhf && '    if (Object.keys(next).length === 0) submit(values);',
    !rhf && '  }',
    !rhf && `  const reset = () => setValues(${spec.initial});`,
    '',
    ...body.success,
    '',
    '  return (',
    '    <div className="ui-form-wrap">',
    `      <form className="ui-form${spec.component === 'ContactForm' ? ' ui-form-wide' : ''}" onSubmit={onSubmit} noValidate aria-labelledby={\`\${id}-title\`}>`,
    '        <h2 id={`${id}-title`}>{title}</h2>',
    ...body.extra,
    '        {formError && (',
    '          <p className="ui-alert" role="alert">',
    '            {formError}',
    '          </p>',
    '        )}',
    ...spec.fields.flatMap((f) => fieldJsx(g, f)),
    '        <button type="submit" className="ui-btn ui-btn-primary ui-btn-block" disabled={pending}>',
    `          {pending ? '${spec.pendingText}' : submitLabel}`,
    '        </button>',
    ...(spec.component === 'SignIn'
      ? ['        <p className="ui-form-links">', `          <a href="${link(g, 'forgot-password')}">Forgot password?</a>`, '          <span aria-hidden="true">·</span>', `          <a href="${link(g, 'sign-up')}">Create account</a>`, '        </p>']
      : []),
    '      </form>',
    '    </div>',
    '  );',
    '}',
    '',
  ).replace(/\n\n\n+/g, '\n\n');
}

export function signIn(g: GenContext): string {
  const store = g.s.state === 'zustand' ? 'a Zustand store' : g.s.state === 'redux' ? 'the Redux store' : 'React context';
  const submitWith = g.tq ? 'a TanStack Query mutation' : g.swr ? 'an SWR mutation' : transportName(g);
  return formComponent(
    g,
    {
      component: 'SignIn',
      propsType: 'type SignInProps = { title?: string; submitLabel?: string };',
      doc: `/** Email and password sign-in. Submits with ${submitWith} through src/api/auth and keeps the session in ${store}. */`,
      defaults: ["title = 'Sign in to Acme'", "submitLabel = 'Sign in'"],
      apiFn: 'signIn',
      apiInput: 'SignInInput',
      apiModule: '../api/auth',
      schema: [
        'const signInSchema = z.object({',
        "  email: z.email('Enter a valid email address.'),",
        "  password: z.string().min(8, 'Use at least 8 characters.'),",
        '});',
      ],
      validate: [
        'function validate(values: SignInInput) {',
        '  const errors: Partial<Record<keyof SignInInput, string>> = {};',
        "  if (!/^\\S+@\\S+\\.\\S+$/.test(values.email)) errors.email = 'Enter a valid email address.';",
        "  if (values.password.length < 8) errors.password = 'Use at least 8 characters.';",
        '  return errors;',
        '}',
      ],
      fields: [
        { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' },
        { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password', placeholder: 'At least 8 characters' },
      ],
      initial: "{ email: '', password: '' }",
      pendingText: 'Signing in…',
      usesSession: true,
    },
    {
      success: [
        '  if (session) {',
        '    return (',
        '      <div className="ui-form-wrap">',
        '        <div className="ui-form" role="status">',
        '          <h2>Welcome back</h2>',
        '          <p className="ui-form-lead">Signed in as {session.user.email}</p>',
        '          <button',
        '            type="button"',
        '            className="ui-btn ui-btn-outline"',
        '            onClick={() => {',
        '              reset();',
        '              signOut();',
        '            }}',
        '          >',
        '            Sign out',
        '          </button>',
        '        </div>',
        '      </div>',
        '    );',
        '  }',
      ],
      extra: [],
    },
  );
}

export function contactForm(g: GenContext): string {
  const submitWith = g.tq ? 'a TanStack Query mutation' : g.swr ? 'an SWR mutation' : transportName(g);
  return formComponent(
    g,
    {
      component: 'ContactForm',
      propsType: 'type ContactFormProps = { title?: string; lead?: string; submitLabel?: string };',
      doc: `/** Contact form with name, email and message. Sends with ${submitWith} through src/api/contact. */`,
      defaults: ["title = 'Contact us'", "lead = 'We reply within one working day.'", "submitLabel = 'Send message'"],
      apiFn: 'sendMessage',
      apiInput: 'ContactInput',
      apiModule: '../api/contact',
      schema: [
        'const contactFormSchema = z.object({',
        "  name: z.string().trim().min(2, 'Enter your name.'),",
        "  email: z.email('Enter a valid email address.'),",
        "  message: z.string().trim().min(10, 'Write at least 10 characters.'),",
        '});',
      ],
      validate: [
        'function validate(values: ContactInput) {',
        '  const errors: Partial<Record<keyof ContactInput, string>> = {};',
        "  if (values.name.trim().length < 2) errors.name = 'Enter your name.';",
        "  if (!/^\\S+@\\S+\\.\\S+$/.test(values.email)) errors.email = 'Enter a valid email address.';",
        "  if (values.message.trim().length < 10) errors.message = 'Write at least 10 characters.';",
        '  return errors;',
        '}',
      ],
      fields: [
        { name: 'name', label: 'Name', type: 'text', autoComplete: 'name', placeholder: 'Your name' },
        { name: 'email', label: 'Email', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' },
        { name: 'message', label: 'Message', type: 'textarea', placeholder: 'How can we help?' },
      ],
      initial: "{ name: '', email: '', message: '' }",
      pendingText: 'Sending…',
      usesSession: false,
      successName: 'ContactReceipt',
    },
    {
      success: [
        '  if (sent) {',
        '    return (',
        '      <div className="ui-form-wrap">',
        '        <div className="ui-form ui-form-wide" role="status">',
        '          <h2>Message sent</h2>',
        '          <p className="ui-form-lead">Thanks, {sent.name}. We will reply to {sent.email} soon.</p>',
        '          <button',
        '            type="button"',
        '            className="ui-btn ui-btn-outline"',
        '            onClick={() => {',
        '              reset();',
        '              setSent(null);',
        '            }}',
        '          >',
        '            Send another',
        '          </button>',
        '        </div>',
        '      </div>',
        '    );',
        '  }',
      ],
      extra: ['        <p className="ui-form-lead">{lead}</p>'],
    },
  );
}
