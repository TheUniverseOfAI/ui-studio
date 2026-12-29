/**
 * Security headers and a Content Security Policy for the app a project
 * builds. security.config.js lists what the app may load and talk to, from
 * the connectors it uses; at build time it puts the policy in index.html and
 * writes dist/_headers for hosts that read that file (Netlify, Cloudflare
 * Pages). The dev server is left alone, since Vite's hot reload needs inline
 * scripts.
 */
import { lines } from '../codegen';
import { activeConnectors } from '../connectors/catalog';
import type { Stack } from '../stack';
import type { Files } from '../templates';

type Directive = 'script-src' | 'connect-src' | 'img-src' | 'frame-src' | 'style-src' | 'font-src';

const SUPABASE = { 'connect-src': ['https://*.supabase.co', 'wss://*.supabase.co'] };
const POSTHOG = { 'connect-src': ['https://*.posthog.com'], 'script-src': ['https://*.posthog.com'] };
const FIREBASE = { 'connect-src': ['https://*.googleapis.com', 'https://*.firebaseio.com', 'wss://*.firebaseio.com'], 'frame-src': ['https://*.firebaseapp.com'] };

/** What each connector's SDK loads or talks to, by category:provider. */
const SOURCES: Record<string, Partial<Record<Directive, string[]>>> = {
  'auth:supabase': SUPABASE,
  'data:supabase': SUPABASE,
  'uploads:supabase': SUPABASE,
  'realtime:supabase': SUPABASE,
  'auth:firebase': FIREBASE,
  'data:firebase': FIREBASE,
  'auth:auth0': { 'connect-src': ['https://*.auth0.com'], 'frame-src': ['https://*.auth0.com'] },
  'auth:clerk': { 'script-src': ['https://*.clerk.accounts.dev', 'https://*.clerk.com'], 'connect-src': ['https://*.clerk.accounts.dev', 'https://*.clerk.com'], 'frame-src': ['https://*.clerk.accounts.dev', 'https://challenges.cloudflare.com'], 'img-src': ['https://img.clerk.com'] },
  'payments:stripe': { 'script-src': ['https://js.stripe.com'], 'connect-src': ['https://api.stripe.com'], 'frame-src': ['https://js.stripe.com', 'https://hooks.stripe.com'] },
  'analytics:posthog': POSTHOG,
  'flags:posthog': POSTHOG,
  'analytics:ga4': { 'script-src': ['https://www.googletagmanager.com'], 'connect-src': ['https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://www.googletagmanager.com'], 'img-src': ['https://*.google-analytics.com', 'https://www.googletagmanager.com'] },
  'analytics:plausible': { 'script-src': ['https://plausible.io'], 'connect-src': ['https://plausible.io'] },
  'monitoring:sentry': { 'connect-src': ['https://*.ingest.sentry.io', 'https://*.ingest.us.sentry.io', 'https://*.ingest.de.sentry.io'] },
  'flags:launchdarkly': { 'connect-src': ['https://*.launchdarkly.com'] },
  'uploads:api': { 'connect-src': ['https://*.amazonaws.com'] },
  'uploads:cloudinary': { 'connect-src': ['https://api.cloudinary.com'], 'img-src': ['https://res.cloudinary.com'] },
  'realtime:pusher': { 'connect-src': ['wss://*.pusher.com', 'https://*.pusher.com', 'https://sockjs.pusher.com'] },
};

/** The policy as directive → sources, before the build adds the origins of VITE_ addresses. */
export function cspSources(s: Stack): Record<string, string[]> {
  const csp: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    // React and the blocks set style attributes, which need 'unsafe-inline' for styles (never for scripts).
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'media-src': ["'self'", 'blob:', 'https:'],
    'connect-src': ["'self'"],
    'frame-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
  };
  for (const { cat, provider } of activeConnectors(s)) {
    for (const [d, list] of Object.entries(SOURCES[`${cat.id}:${provider.id}`] ?? {})) {
      for (const src of list) if (!csp[d].includes(src) && !(src.startsWith('https://') && csp[d].includes('https:'))) csp[d].push(src);
    }
  }
  if (csp['frame-src'].length === 1) csp['frame-src'] = ["'none'"];
  return csp;
}

export function securityConfig(s: Stack): string {
  const ts = s.type === 'react';
  const csp = cspSources(s);
  const stripe = activeConnectors(s).some((c) => c.provider.id === 'stripe');
  return lines(
    '/**',
    ' * Security for the built app: a Content Security Policy and response headers.',
    ' *',
    ' * The build puts the policy in index.html (a <meta> tag, which works on any host,',
    ' * GitHub Pages included) and writes dist/_headers, which Netlify and Cloudflare',
    ' * Pages send as real headers. Real headers are stronger: only they can stop other',
    ' * sites framing the app (frame-ancestors). On other hosts, set the same headers',
    ' * in their config; `npm run build` prints them into dist/_headers to copy.',
    ' *',
    ' * The origins of VITE_ addresses in your .env files (an API or WebSocket URL, a',
    ' * Supabase project) are added to connect-src when you build. Add other services',
    ' * you call to the lists below. The dev server gets no policy, because Vite\'s hot',
    ' * reload runs inline scripts.',
    ' */',
    ts ? "import { loadEnv, type Plugin } from 'vite';" : "import { loadEnv } from 'vite';",
    '',
    `export const csp${ts ? ': Record<string, string[]>' : ''} = {`,
    ...Object.entries(csp).map(([d, v]) => `  '${d}': [${v.map((x) => JSON.stringify(x)).join(', ')}],`),
    '};',
    '',
    `export const headers${ts ? ': Record<string, string>' : ''} = {`,
    "  'X-Content-Type-Options': 'nosniff',",
    "  'Referrer-Policy': 'strict-origin-when-cross-origin',",
    `  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=${stripe ? '(self "https://js.stripe.com")' : '()'}',`,
    "  'X-Frame-Options': 'DENY',",
    "  'Cross-Origin-Opener-Policy': 'same-origin',",
    "  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',",
    '};',
    '',
    `const policy = (list${ts ? ': Record<string, string[]>' : ''}, forHeader${ts ? ': boolean' : ''}) =>`,
    '  [...Object.entries(list).map(([d, v]) => `${d} ${v.join(\' \')}`), ...(forHeader ? ["frame-ancestors \'none\'", \'upgrade-insecure-requests\'] : [])].join(\'; \');',
    '',
    '/** The Vite plugin: adds the policy to index.html and writes dist/_headers, on build only. */',
    `export function security()${ts ? ': Plugin' : ''} {`,
    '  let list = csp;',
    '  return {',
    "    name: 'security-headers',",
    "    apply: 'build',",
    '    configResolved(config) {',
    "      const env = loadEnv(config.mode, config.envDir || config.root, 'VITE_');",
    '      const origins = Object.values(env).flatMap((value) => {',
    '        try {',
    '          const url = new URL(value);',
    "          return /^(https|wss?):$/.test(url.protocol) ? [url.origin] : [];",
    '        } catch {',
    '          return [];',
    '        }',
    '      });',
    "      list = { ...csp, 'connect-src': [...new Set([...csp['connect-src'], ...origins])] };",
    '    },',
    '    transformIndexHtml() {',
    '      return [',
    "        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy(list, false) }, injectTo: 'head-prepend' },",
    "        { tag: 'meta', attrs: { name: 'referrer', content: headers['Referrer-Policy'] }, injectTo: 'head-prepend' },",
    '      ];',
    '    },',
    '    generateBundle() {',
    "      const all = { 'Content-Security-Policy': policy(list, true), ...headers };",
    "      const source = ['/*', ...Object.entries(all).map(([k, v]) => `  ${k}: ${v}`), ''].join('\\n');",
    "      this.emitFile({ type: 'asset', fileName: '_headers', source });",
    '    },',
    '  };',
    '}',
    '',
  );
}

/** The project's own Vite config, with the security plugin. */
export function viteConfig(s: Stack): string {
  const react = s.type === 'react';
  return lines(
    "import { defineConfig } from 'vite';",
    react && "import react from '@vitejs/plugin-react';",
    react ? "import { security } from './security.config';" : "import { security } from './security.config.js';",
    '',
    `export default defineConfig({ plugins: [${react ? 'react(), ' : ''}security()] });`,
    '',
  );
}

export function securityFiles(s: Stack): Files {
  const react = s.type === 'react';
  return { [react ? 'security.config.ts' : 'security.config.js']: securityConfig(s), [react ? 'vite.config.ts' : 'vite.config.js']: viteConfig(s) };
}
