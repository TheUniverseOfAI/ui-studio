import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('offline service worker', () => {
  const source = readFileSync(join(__dirname, '../sw/sw.js'), 'utf8');

  it('has the three places the build fills in', () => {
    expect(source).toContain("'__VERSION__'");
    expect(source).toContain('__PRECACHE__');
    expect(source).toContain('__ASSETS__');
  });

  it('is valid JavaScript once filled in, and only handles GET requests', () => {
    const filled = source.replace("'__VERSION__'", '"v1"').replace('__PRECACHE__', '["index.html"]').replace('__ASSETS__', '["assets/a.js"]');
    const handlers: Record<string, (e: unknown) => void> = {};
    const self = { registration: { scope: 'https://example.test/ui-studio/' }, addEventListener: (t: string, f: (e: unknown) => void) => (handlers[t] = f), clients: {}, skipWaiting() {} };
    new Function('self', 'caches', 'fetch', filled)(self, {}, () => Promise.reject(new Error('no network')));
    expect(Object.keys(handlers).sort()).toEqual(['activate', 'fetch', 'install', 'message']);
    let responded = false;
    handlers.fetch({ request: { method: 'POST', url: 'https://example.test/ui-studio/x' }, respondWith: () => (responded = true) });
    expect(responded).toBe(false);
  });
});
