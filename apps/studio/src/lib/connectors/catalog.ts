/**
 * Connectors: the outside services a real web app wires in, such as sign-in,
 * payments, analytics, error monitoring, feature flags, file uploads and live
 * updates. Each category has a few providers. Picking one at setup writes one
 * file in src/connectors with the same small API whatever the provider, so
 * blocks and graph wires do not change when you switch providers.
 *
 * A connector runs for real only when its keys are set in .env.local (Vite
 * reads VITE_ variables). Until then, and always in the preview, it answers
 * with stand-ins and logs what it would have sent. Only public client keys
 * belong in the front end; secret keys stay on your server.
 */
import type { ConnectorCategory, Stack } from '../stack';
import { connectorsOf, modExt } from '../stack';

export interface EnvKey {
  name: string;
  hint: string;
  /** Shown in .env.example. Never a real key. */
  example?: string;
}

export interface Provider {
  id: string;
  label: string;
  hint: string;
  /** npm packages, pinned. React projects may need a different one (Sentry). */
  packages: (react: boolean) => { name: string; version: string }[];
  env: EnvKey[];
  /** Works on the project's own API (through src/api/client), not a vendor key. */
  ownApi?: boolean;
  docs: string;
}

export interface CategoryDef {
  id: ConnectorCategory;
  title: string;
  /** What it gives the app, one line. */
  text: string;
  /** Hook in React projects and the getter in pure JS. */
  hook: string;
  getter: string;
  /** Variable the graph writes, e.g. const analytics = useAnalytics('Hero'). */
  varName: string;
  /** What the hook takes: the component's name, a channel, a collection, or nothing. */
  arg: 'component' | 'channel' | 'collection' | 'none';
  providers: Provider[];
}

const pkg = (name: string, version: string) => () => [{ name, version }];
const none = () => [];

export const SDK_PINS = {
  '@supabase/supabase-js': '2.121.0',
  firebase: '13.5.1',
  '@auth0/auth0-spa-js': '2.32.0',
  '@clerk/clerk-js': '6.50.6',
  'posthog-js': '1.467.14',
  '@sentry/react': '11.29.0',
  '@sentry/browser': '11.29.0',
  '@launchdarkly/js-client-sdk': '4.14.8',
  'pusher-js': '8.6.0',
} as const;

const SUPABASE_ENV: EnvKey[] = [
  { name: 'VITE_SUPABASE_URL', hint: 'Project URL, from Project Settings > API', example: 'https://your-project.supabase.co' },
  { name: 'VITE_SUPABASE_PUBLISHABLE_KEY', hint: 'The publishable (anon) key. Row level security protects your data, not this key.' },
];

export const CATEGORIES: CategoryDef[] = [
  {
    id: 'auth',
    title: 'Sign-in provider',
    text: 'Who the user is. The sign-in blocks and the session store use it.',
    hook: 'useAuth',
    getter: 'getAuth',
    varName: 'auth',
    arg: 'none',
    providers: [
      { id: 'supabase', label: 'Supabase Auth', hint: 'Email and password, magic links and Google or GitHub, with your Supabase project.', packages: pkg('@supabase/supabase-js', SDK_PINS['@supabase/supabase-js']), env: SUPABASE_ENV, docs: 'https://supabase.com/docs/guides/auth' },
      {
        id: 'firebase',
        label: 'Firebase Authentication',
        hint: 'Email and password and Google or GitHub pop-ups, with your Firebase project.',
        packages: pkg('firebase', SDK_PINS.firebase),
        env: [
          { name: 'VITE_FIREBASE_API_KEY', hint: 'Web app config, from Project settings > General' },
          { name: 'VITE_FIREBASE_AUTH_DOMAIN', hint: 'Usually your-project.firebaseapp.com', example: 'your-project.firebaseapp.com' },
          { name: 'VITE_FIREBASE_PROJECT_ID', hint: 'The project id' },
          { name: 'VITE_FIREBASE_APP_ID', hint: 'The web app id' },
        ],
        docs: 'https://firebase.google.com/docs/auth/web/start',
      },
      {
        id: 'auth0',
        label: 'Auth0',
        hint: 'Universal Login: sign-in happens on the Auth0 page, then comes back to your app.',
        packages: pkg('@auth0/auth0-spa-js', SDK_PINS['@auth0/auth0-spa-js']),
        env: [
          { name: 'VITE_AUTH0_DOMAIN', hint: 'Tenant domain, from Applications > your SPA', example: 'your-tenant.us.auth0.com' },
          { name: 'VITE_AUTH0_CLIENT_ID', hint: 'Client ID of the single page application' },
        ],
        docs: 'https://auth0.com/docs/quickstart/spa',
      },
      { id: 'clerk', label: 'Clerk', hint: 'Email and password, social sign-in and Clerk’s own sign-in screens.', packages: pkg('@clerk/clerk-js', SDK_PINS['@clerk/clerk-js']), env: [{ name: 'VITE_CLERK_PUBLISHABLE_KEY', hint: 'Publishable key, from API keys', example: 'pk_test_...' }], docs: 'https://clerk.com/docs/quickstarts/javascript' },
    ],
  },
  {
    id: 'data',
    title: 'Database',
    text: 'Lists of records: read them and add to them, from a hosted database or your own API.',
    hook: 'useCollection',
    getter: 'getCollection',
    varName: 'records',
    arg: 'collection',
    providers: [
      { id: 'supabase', label: 'Supabase', hint: 'Postgres tables through supabase-js. Row level security decides who can read and write.', packages: pkg('@supabase/supabase-js', SDK_PINS['@supabase/supabase-js']), env: SUPABASE_ENV, docs: 'https://supabase.com/docs/reference/javascript/select' },
      {
        id: 'firebase',
        label: 'Firebase Firestore',
        hint: 'Collections of documents in your Firebase project. Security rules decide access.',
        packages: pkg('firebase', SDK_PINS.firebase),
        env: [
          { name: 'VITE_FIREBASE_API_KEY', hint: 'Web app config, from Project settings > General' },
          { name: 'VITE_FIREBASE_AUTH_DOMAIN', hint: 'Usually your-project.firebaseapp.com', example: 'your-project.firebaseapp.com' },
          { name: 'VITE_FIREBASE_PROJECT_ID', hint: 'The project id' },
          { name: 'VITE_FIREBASE_APP_ID', hint: 'The web app id' },
        ],
        docs: 'https://firebase.google.com/docs/firestore/quickstart',
      },
      { id: 'rest', label: 'Your REST API', hint: 'GET and POST /{collection} on your API, through src/api/client.', packages: none, env: [], ownApi: true, docs: 'https://developer.mozilla.org/docs/Web/API/Fetch_API' },
      { id: 'graphql', label: 'Your GraphQL API', hint: 'One POST /graphql on your API. Change the two queries to fit your schema.', packages: none, env: [], ownApi: true, docs: 'https://graphql.org/learn/serving-over-http/' },
    ],
  },
  {
    id: 'payments',
    title: 'Payments',
    text: 'Take a payment. Your server makes the checkout; the app sends the buyer there.',
    hook: 'useCheckout',
    getter: 'getCheckout',
    varName: 'checkout',
    arg: 'none',
    providers: [
      {
        id: 'stripe',
        label: 'Stripe Checkout',
        hint: 'Your API creates a Checkout Session with the secret key and returns its URL. No Stripe key in the front end.',
        packages: none,
        env: [],
        ownApi: true,
        docs: 'https://docs.stripe.com/checkout/quickstart',
      },
    ],
  },
  {
    id: 'email',
    title: 'Email',
    text: 'Send an email, such as a receipt or an invite. Your server holds the email key.',
    hook: 'useEmail',
    getter: 'getEmail',
    varName: 'email',
    arg: 'none',
    providers: [
      { id: 'resend', label: 'Resend', hint: 'Your API sends with the Resend secret key (POST /email/send). No key in the front end.', packages: none, env: [], ownApi: true, docs: 'https://resend.com/docs/send-with-nodejs' },
      { id: 'sendgrid', label: 'SendGrid', hint: 'Your API sends with the SendGrid secret key (POST /email/send). No key in the front end.', packages: none, env: [], ownApi: true, docs: 'https://www.twilio.com/docs/sendgrid/for-developers/sending-email/quickstart-nodejs' },
    ],
  },
  {
    id: 'analytics',
    title: 'Product analytics',
    text: 'Page views and events, to see what people use.',
    hook: 'useAnalytics',
    getter: 'getAnalytics',
    varName: 'analytics',
    arg: 'component',
    providers: [
      {
        id: 'posthog',
        label: 'PostHog',
        hint: 'Events, funnels and session replays. Also does feature flags.',
        packages: pkg('posthog-js', SDK_PINS['posthog-js']),
        env: [
          { name: 'VITE_POSTHOG_KEY', hint: 'Project API key (public), from Project settings', example: 'phc_...' },
          { name: 'VITE_POSTHOG_HOST', hint: 'https://us.i.posthog.com or https://eu.i.posthog.com', example: 'https://us.i.posthog.com' },
        ],
        docs: 'https://posthog.com/docs/libraries/js',
      },
      { id: 'ga4', label: 'Google Analytics 4', hint: 'gtag.js, loaded on first use. No package.', packages: none, env: [{ name: 'VITE_GA_MEASUREMENT_ID', hint: 'Measurement ID of the web stream', example: 'G-XXXXXXXXXX' }], docs: 'https://developers.google.com/analytics/devguides/collection/ga4' },
      { id: 'plausible', label: 'Plausible', hint: 'Privacy-friendly page views and goals, without cookies. No package.', packages: none, env: [{ name: 'VITE_PLAUSIBLE_DOMAIN', hint: 'The site domain as set up in Plausible', example: 'example.com' }], docs: 'https://plausible.io/docs/custom-event-goals' },
    ],
  },
  {
    id: 'monitoring',
    title: 'Error monitoring',
    text: 'Errors from real users, with the screen they happened on.',
    hook: 'useMonitoring',
    getter: 'getMonitoring',
    varName: 'monitoring',
    arg: 'component',
    providers: [
      {
        id: 'sentry',
        label: 'Sentry',
        hint: 'Errors, stack traces and the release they came from.',
        packages: (react) => [{ name: react ? '@sentry/react' : '@sentry/browser', version: SDK_PINS['@sentry/react'] }],
        env: [{ name: 'VITE_SENTRY_DSN', hint: 'Client key (DSN), from Project settings > Client Keys', example: 'https://examplePublicKey@o0.ingest.sentry.io/0' }],
        docs: 'https://docs.sentry.io/platforms/javascript/',
      },
    ],
  },
  {
    id: 'flags',
    title: 'Feature flags',
    text: 'Turn features on for some people, without a deploy.',
    hook: 'useFlags',
    getter: 'getFlags',
    varName: 'flags',
    arg: 'none',
    providers: [
      {
        id: 'posthog',
        label: 'PostHog flags',
        hint: 'Flags from the same PostHog project as analytics.',
        packages: pkg('posthog-js', SDK_PINS['posthog-js']),
        env: [
          { name: 'VITE_POSTHOG_KEY', hint: 'Project API key (public)', example: 'phc_...' },
          { name: 'VITE_POSTHOG_HOST', hint: 'https://us.i.posthog.com or https://eu.i.posthog.com', example: 'https://us.i.posthog.com' },
        ], docs: 'https://posthog.com/docs/feature-flags' },
      { id: 'launchdarkly', label: 'LaunchDarkly', hint: 'Flags with targeting rules and gradual rollouts.', packages: pkg('@launchdarkly/js-client-sdk', SDK_PINS['@launchdarkly/js-client-sdk']), env: [{ name: 'VITE_LAUNCHDARKLY_CLIENT_ID', hint: 'Client-side ID of the environment' }], docs: 'https://launchdarkly.com/docs/sdk/client-side/javascript' },
    ],
  },
  {
    id: 'uploads',
    title: 'File uploads',
    text: 'Files and images people send you.',
    hook: 'useUpload',
    getter: 'getUpload',
    varName: 'upload',
    arg: 'none',
    providers: [
      { id: 'api', label: 'Your API and S3', hint: 'Your API returns a presigned S3 URL; the browser uploads straight to it.', packages: none, env: [], ownApi: true, docs: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html' },
      { id: 'supabase', label: 'Supabase Storage', hint: 'Buckets in your Supabase project, with access rules.', packages: pkg('@supabase/supabase-js', SDK_PINS['@supabase/supabase-js']), env: [...SUPABASE_ENV, { name: 'VITE_SUPABASE_BUCKET', hint: 'Bucket name', example: 'uploads' }], docs: 'https://supabase.com/docs/guides/storage/uploads/standard-uploads' },
      {
        id: 'cloudinary',
        label: 'Cloudinary',
        hint: 'Unsigned uploads with an upload preset, for images and video. No package.',
        packages: none,
        env: [
          { name: 'VITE_CLOUDINARY_CLOUD_NAME', hint: 'Cloud name, from the dashboard' },
          { name: 'VITE_CLOUDINARY_UPLOAD_PRESET', hint: 'An unsigned upload preset' },
        ],
        docs: 'https://cloudinary.com/documentation/upload_images#unsigned_upload',
      },
    ],
  },
  {
    id: 'realtime',
    title: 'Live updates',
    text: 'Messages pushed to the page as they happen.',
    hook: 'useChannel',
    getter: 'getChannel',
    varName: 'live',
    arg: 'channel',
    providers: [
      { id: 'websocket', label: 'WebSocket', hint: 'Your own WebSocket server. Messages are JSON: { channel, event, data }.', packages: none, env: [{ name: 'VITE_WS_URL', hint: 'wss:// address of your server', example: 'wss://api.example.com/live' }], docs: 'https://developer.mozilla.org/docs/Web/API/WebSocket' },
      {
        id: 'pusher',
        label: 'Pusher Channels',
        hint: 'Hosted channels. Your server publishes with the secret; the app listens.',
        packages: pkg('pusher-js', SDK_PINS['pusher-js']),
        env: [
          { name: 'VITE_PUSHER_KEY', hint: 'App key (public)' },
          { name: 'VITE_PUSHER_CLUSTER', hint: 'Cluster, for example eu or mt1', example: 'eu' },
        ],
        docs: 'https://pusher.com/docs/channels/getting_started/javascript/',
      },
      { id: 'supabase', label: 'Supabase Realtime', hint: 'Broadcast channels in your Supabase project.', packages: pkg('@supabase/supabase-js', SDK_PINS['@supabase/supabase-js']), env: SUPABASE_ENV, docs: 'https://supabase.com/docs/guides/realtime/broadcast' },
    ],
  },
];

export const categoryDef = (id: ConnectorCategory): CategoryDef => CATEGORIES.find((c) => c.id === id)!;
export const providerDef = (cat: ConnectorCategory, id: string | undefined): Provider | undefined => (id ? categoryDef(cat).providers.find((p) => p.id === id) : undefined);

/** The connectors a stack has, with their definitions, in catalog order. */
export function activeConnectors(s: Pick<Stack, 'connectors'>): { cat: CategoryDef; provider: Provider }[] {
  const chosen = connectorsOf(s);
  return CATEGORIES.flatMap((cat) => {
    const provider = providerDef(cat.id, chosen[cat.id]);
    return provider ? [{ cat, provider }] : [];
  });
}

/** Packages the connectors add, without duplicates (Supabase serves several categories). */
export function connectorPackages(s: Pick<Stack, 'connectors' | 'type'>): { name: string; version: string }[] {
  const seen = new Map<string, string>();
  for (const { provider } of activeConnectors(s)) for (const p of provider.packages(s.type === 'react')) seen.set(p.name, p.version);
  return [...seen].map(([name, version]) => ({ name, version }));
}

/** Every VITE_ key the project reads, without duplicates, with what it is for. */
export function connectorEnv(s: Pick<Stack, 'connectors'>): (EnvKey & { usedBy: string[] })[] {
  const out = new Map<string, EnvKey & { usedBy: string[] }>();
  for (const { cat, provider } of activeConnectors(s))
    for (const k of provider.env) {
      const prev = out.get(k.name);
      if (prev) prev.usedBy.push(`${provider.label} (${cat.title.toLowerCase()})`);
      else out.set(k.name, { ...k, usedBy: [`${provider.label} (${cat.title.toLowerCase()})`] });
    }
  return [...out.values()];
}

export const connectorFile = (s: Pick<Stack, 'type' | 'lang'>, cat: ConnectorCategory) => `src/connectors/${cat}.${modExt(s)}`;
