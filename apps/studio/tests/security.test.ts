import { describe, expect, it } from 'vitest';
import { cspSources, securityConfig } from '../src/lib/setup/security';
import { defaultStack, type Stack } from '../src/lib/stack';
import { createProjectFiles } from '../src/lib/templates';

const withConnectors = (connectors: Record<string, string>): Stack => ({ ...defaultStack('react', '19'), connectors } as Stack);

describe('security headers and CSP in exported apps', () => {
  it('starts strict: no inline scripts, no plugins, no framing of other sites', () => {
    const csp = cspSources(defaultStack('react', '19'));
    expect(csp['script-src']).toEqual(["'self'"]);
    expect(csp['object-src']).toEqual(["'none'"]);
    expect(csp['frame-src']).toEqual(["'none'"]);
    expect(csp['connect-src']).toEqual(["'self'"]);
  });

  it('lets each connector load and talk to what its SDK needs', () => {
    const csp = cspSources(withConnectors({ payments: 'stripe', analytics: 'ga4', data: 'supabase', monitoring: 'sentry' }));
    expect(csp['script-src']).toEqual(expect.arrayContaining(['https://js.stripe.com', 'https://www.googletagmanager.com']));
    expect(csp['frame-src']).toContain('https://js.stripe.com');
    expect(csp['connect-src']).toEqual(expect.arrayContaining(['https://api.stripe.com', 'https://*.supabase.co', 'wss://*.supabase.co', 'https://*.ingest.sentry.io']));
    expect(csp['script-src']).not.toContain("'unsafe-inline'");
    expect(new Set(csp['connect-src']).size).toBe(csp['connect-src'].length);
  });

  it('writes the plugin, its headers and the Vite config for React and pure JS', () => {
    for (const s of [defaultStack('react', '19'), { ...defaultStack('react', '18'), lang: 'js' } as Stack, defaultStack('react', '17'), defaultStack('js')]) {
      const files = createProjectFiles('Acme', s);
      const sec = files['security.config.ts'] ?? files['security.config.js'];
      expect(sec).toContain('export function security()');
      expect(sec).toContain("frame-ancestors 'none'");
      const config = files['vite.config.ts'] ?? files['vite.config.js'];
      expect(config).toMatch(/import \{ security \} from '\.\/security\.config(\.js)?';/);
      expect(config).toContain('security()');
    }
    expect(securityConfig(withConnectors({ payments: 'stripe' }))).toContain('payment=(self "https://js.stripe.com")');
  });
});
