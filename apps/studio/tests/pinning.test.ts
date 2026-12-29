import { describe, expect, it } from 'vitest';
import runtimeVersions from '../src/generated/runtime-versions.json';
import { JS_PINS, REACT_PINS, majorLabel, packageJson, pinnedPackages, runtimeTarget } from '../src/lib/pinning';
import { allStacks, defaultStack, type Stack } from '../src/lib/stack';

const react = (v: '17' | '18' | '19', extra: Partial<Stack> = {}): Stack => ({ ...defaultStack('react', v), ...extra });
const version = (s: Stack, name: string) => pinnedPackages(s).find((p) => p.name === name)?.version;

describe('version pinning', () => {
  it('gives React 17 the last majors that support it', () => {
    const s = react('17');
    expect(version(s, 'react')).toBe('17.0.2');
    expect(version(s, 'zustand')).toMatch(/^4\./);
    expect(version(s, '@tanstack/react-query')).toMatch(/^4\./);
    expect(pinnedPackages(s).find((p) => p.name === 'zustand')?.note).toMatch(/React 18/);
  });

  it('gives React 18 and 19 the current majors', () => {
    for (const v of ['18', '19'] as const) {
      const s = react(v);
      expect(version(s, 'react')!.startsWith(v)).toBe(true);
      expect(version(s, 'zustand')).toMatch(/^5\./);
      expect(version(s, '@tanstack/react-query')).toMatch(/^5\./);
      expect(pinnedPackages(s).find((p) => p.name === 'zustand')?.note).toBeUndefined();
    }
  });

  it('pins every version exactly, never as a range', () => {
    for (const s of allStacks()) for (const p of pinnedPackages(s)) expect(p.version, `${p.name} in ${JSON.stringify(s)}`).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('installs only what the stack uses', () => {
    const ctx = react('18', { state: 'context', fetching: 'fetch', forms: 'controlled' });
    const names = pinnedPackages(ctx).map((p) => p.name);
    expect(names).not.toContain('zustand');
    expect(names).not.toContain('@tanstack/react-query');
    expect(names).not.toContain('axios');
    expect(names).not.toContain('react-hook-form');
    expect(pinnedPackages(react('19', { fetching: 'tanstack-query', http: 'axios' })).map((p) => p.name)).toContain('axios');
    const js = pinnedPackages(defaultStack('js')).map((p) => p.name);
    expect(js).not.toContain('react');
  });

  it('matches the versions the preview runtime was built with', () => {
    const rv = runtimeVersions as Record<string, Record<string, string>>;
    for (const v of ['17', '18', '19'] as const) {
      const built = rv[`react${v}`];
      for (const [name, ver] of Object.entries(built)) expect(REACT_PINS[v][name], `${name} for React ${v}`).toBe(ver);
    }
    for (const [name, ver] of Object.entries(rv.js)) expect(JS_PINS[name]).toBe(ver);
  });

  it('maps stacks to runtime targets', () => {
    expect(runtimeTarget(react('17'))).toBe('react17');
    expect(runtimeTarget(react('18'))).toBe('react18');
    expect(runtimeTarget(defaultStack('js'))).toBe('js');
  });

  it('writes a package.json with exact versions', () => {
    const pkg = JSON.parse(packageJson('Acme storefront', react('18')));
    expect(pkg.name).toBe('acme-storefront');
    expect(pkg.dependencies.react).toBe('18.3.1');
    expect(pkg.dependencies.zustand).toBe('5.1.1');
    expect(pkg.devDependencies['@types/react']).toMatch(/^18\./);
    expect(majorLabel('18.3.1')).toBe('18.x');
  });
});
