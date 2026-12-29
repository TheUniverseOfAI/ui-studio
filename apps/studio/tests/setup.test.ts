/**
 * Milestone 4: the fuller setup. Projects with a router, every page type, the
 * app features and every connector build, render in the preview runtime,
 * navigate between pages, and type-check with the real packages.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { createEsbuildBundler, type Bundler } from '../src/lib/bundler';
import { runtimeTarget } from '../src/lib/pinning';
import { allPages, createProject } from '../src/lib/project';
import { PAGE_TYPES } from '../src/lib/setup/pages';
import { defaultSetup, type Stack } from '../src/lib/stack';
import { entryFile } from '../src/lib/templates';
import { runInDom, sleep } from './helpers';
import { typecheck } from './typecheck-helper';

const ALL_CONNECTORS = { auth: 'supabase', data: 'supabase', email: 'resend', payments: 'stripe', analytics: 'posthog', monitoring: 'sentry', flags: 'launchdarkly', uploads: 'cloudinary', realtime: 'pusher' };
const full = (s: Stack, connectors: Record<string, string> = ALL_CONNECTORS): Stack => ({ ...s, features: { errorBoundary: true, toasts: true, theme: true, authGuard: true, tests: true }, connectors });
const allTypes = PAGE_TYPES.map((t) => t.id);

let esbuild: Bundler;
beforeAll(() => {
  esbuild = createEsbuildBundler();
});

const stacks: [string, Stack][] = [
  ['React 19 TS, Zustand, TanStack Query', full(defaultSetup('react', '19'))],
  ['React 18 TS, Redux, SWR on Axios', full({ ...defaultSetup('react', '18'), state: 'redux', fetching: 'swr', http: 'axios' }, { auth: 'firebase', data: 'firebase', email: 'sendgrid', payments: 'stripe', analytics: 'ga4', monitoring: 'sentry', flags: 'posthog', uploads: 'supabase', realtime: 'supabase' })],
  ['React 17 TS, Context, fetch, controlled', full({ ...defaultSetup('react', '17'), state: 'context', fetching: 'fetch', forms: 'controlled' }, { auth: 'auth0', data: 'rest', email: 'resend', payments: 'stripe', analytics: 'plausible', monitoring: 'sentry', flags: 'posthog', uploads: 'api', realtime: 'websocket' })],
  ['React 19 JS, Redux, TanStack Query', full({ ...defaultSetup('react', '19'), lang: 'js', state: 'redux' }, { auth: 'clerk', data: 'graphql', email: 'sendgrid', payments: 'stripe', analytics: 'posthog', monitoring: 'sentry', flags: 'launchdarkly', uploads: 'cloudinary', realtime: 'pusher' })],
  ['pure JS, built-in store, zod', full({ ...defaultSetup('js'), forms: 'zod' })],
  ['pure JS, Zustand vanilla, Axios', full({ ...defaultSetup('js'), state: 'zustand-vanilla', fetching: 'axios', http: 'axios' }, { auth: 'firebase', data: 'firebase', email: 'resend', payments: 'stripe', analytics: 'ga4', monitoring: 'sentry', flags: 'posthog', uploads: 'api', realtime: 'websocket' })],
];

describe('the fuller setup', () => {
  for (const [label, s] of stacks) {
    it(`every page type builds, renders and routes: ${label}`, async () => {
      const p = createProject('Acme', s, 'canvas', allTypes);
      expect(allPages(p).length).toBe(allTypes.length + 1);
      const r = await esbuild.bundle(p.files, entryFile(s));
      expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
      const out = await runInDom(r.code, r.css, runtimeTarget(s), 600);
      expect(out.errors).toEqual([]);
      const win = out.window as any;
      for (const t of PAGE_TYPES) {
        win.location.hash = t.signedIn ? '#/sign-in' : `#${t.path}`;
        await sleep(t.sections.some((c) => /Grid|List|Table|Stats|Search/.test(c)) ? 450 : 60);
        const text = win.document.getElementById('root').textContent;
        expect(text.length, t.id).toBeGreaterThan(10);
        expect(text, t.id).not.toMatch(/The problem was logged|Reload the page to try again|Unexpected Application Error/);
      }
      expect(out.errors).toEqual([]);
      out.window.close();
      if (s.type === 'react' && s.lang !== 'js') {
        expect(typecheck(p.files, s.react === '17', false, s.react!)).toEqual([]);
        expect(typecheck(p.files, s.react === '17', true)).toEqual([]);
      }
    }, 60000);
  }
});
