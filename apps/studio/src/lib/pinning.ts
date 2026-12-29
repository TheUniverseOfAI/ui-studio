/**
 * Version pinning. Each React version gets exact versions of every package the
 * project uses. Several current majors need React 18 or newer (Zustand 5,
 * TanStack Query 5), so a React 17 project gets the last major that supports it.
 * The preview runtime is built from these same versions (see runtime-versions.json),
 * and a test keeps the two in step.
 */
import { connectorPackages } from './connectors/catalog';
import { featuresOf, isTs, routingOf, type ReactVersion, type Stack } from './stack';

export type RuntimeTarget = 'react17' | 'react18' | 'react19' | 'js';

export interface PinnedPackage {
  name: string;
  version: string;
  dev?: boolean;
  /** Why this version, when it is not simply the newest. */
  note?: string;
}

const COMMON = { axios: '1.23.0', 'react-hook-form': '7.94.0', '@hookform/resolvers': '7.0.29', zod: '4.6.7', '@reduxjs/toolkit': '2.17.0', swr: '2.5.1', '@testing-library/dom': '10.4.2', jsdom: '31.3.0' } as const;

export const REACT_PINS: Record<ReactVersion, Record<string, string>> = {
  '19': { react: '19.3.1', 'react-dom': '19.3.1', zustand: '5.1.1', '@tanstack/react-query': '5.108.10', 'react-redux': '9.3.3', 'react-router': '8.5.5', '@testing-library/react': '16.3.3', '@types/react': '19.3.4', '@types/react-dom': '19.3.0', ...COMMON },
  '18': { react: '18.3.1', 'react-dom': '18.3.1', zustand: '5.1.1', '@tanstack/react-query': '5.108.10', 'react-redux': '9.3.3', 'react-router': '7.18.8', '@testing-library/react': '16.3.3', '@types/react': '18.3.33', '@types/react-dom': '18.3.7', ...COMMON },
  '17': { react: '17.0.2', 'react-dom': '17.0.2', zustand: '4.5.7', '@tanstack/react-query': '4.44.0', 'react-redux': '8.1.3', 'react-router-dom': '6.30.6', '@testing-library/react': '12.1.5', '@types/react': '17.0.95', '@types/react-dom': '17.0.26', ...COMMON },
};

export const JS_PINS: Record<string, string> = { zustand: '5.1.1', axios: COMMON.axios, zod: COMMON.zod, '@testing-library/dom': COMMON['@testing-library/dom'], jsdom: COMMON.jsdom };

export const TOOL_PINS = { vite: '8.4.6', vitest: '5.1.2', typescript: '5.9.3', '@vitejs/plugin-react': '6.4.0' } as const;

const NOTES: Record<string, Partial<Record<ReactVersion, string>>> = {
  zustand: { '17': 'Zustand 5 needs React 18 or newer, so React 17 gets 4.5' },
  '@tanstack/react-query': { '17': 'TanStack Query 5 needs React 18 or newer, so React 17 gets 4.x' },
  'react-redux': { '17': 'React Redux 9 needs React 18 or newer, so React 17 gets 8.1' },
  'react-router': { '19': 'React Router 8 needs React 19.2 or newer and Node 22.22 or newer to build', '18': 'React Router 8 needs React 19, so React 18 gets 7.x' },
  'react-router-dom': { '17': 'React Router 7 and 8 need React 18 or newer, so React 17 gets react-router-dom 6.30' },
  '@testing-library/react': { '17': 'Testing Library for React 16 needs React 18 or newer, so React 17 gets 12.1' },
};

/** The router package a React project imports: react-router from 7 on, react-router-dom on React 17. */
export const routerPackage = (react: ReactVersion | null) => (react === '17' ? 'react-router-dom' : 'react-router');

export function runtimeTarget(stack: Pick<Stack, 'type' | 'react'>): RuntimeTarget {
  return stack.type === 'js' ? 'js' : (`react${stack.react ?? '19'}` as RuntimeTarget);
}

/** Every package the project installs, with exact versions, in install order. */
export function pinnedPackages(stack: Stack): PinnedPackage[] {
  const out: PinnedPackage[] = [];
  if (stack.type === 'react') {
    const v = stack.react ?? '19';
    const pins = REACT_PINS[v];
    const add = (name: string, dev = false) => out.push({ name, version: pins[name], dev, note: NOTES[name]?.[v] });
    add('react');
    add('react-dom');
    if (stack.state === 'zustand') add('zustand');
    if (stack.state === 'redux') {
      add('@reduxjs/toolkit');
      add('react-redux');
    }
    if (stack.fetching === 'tanstack-query') add('@tanstack/react-query');
    if (stack.fetching === 'swr') add('swr');
    if (stack.fetching === 'axios' || ((stack.fetching === 'tanstack-query' || stack.fetching === 'swr') && stack.http === 'axios')) add('axios');
    if (routingOf(stack) === 'react-router') add(routerPackage(v));
    if (stack.forms === 'rhf-zod') {
      add('react-hook-form');
      add('@hookform/resolvers');
      add('zod');
    }
    for (const c of connectorPackages(stack)) out.push(c);
    if (featuresOf(stack).tests) {
      add('@testing-library/react', true);
      if (v !== '17') add('@testing-library/dom', true);
      add('jsdom', true);
    }
    add('@types/react', true);
    add('@types/react-dom', true);
    out.push({ name: '@vitejs/plugin-react', version: TOOL_PINS['@vitejs/plugin-react'], dev: true });
    out.push({ name: 'typescript', version: TOOL_PINS.typescript, dev: true });
  } else {
    if (stack.state === 'zustand-vanilla') out.push({ name: 'zustand', version: JS_PINS.zustand });
    if (stack.fetching === 'axios') out.push({ name: 'axios', version: JS_PINS.axios });
    if (stack.forms === 'zod') out.push({ name: 'zod', version: JS_PINS.zod });
    for (const c of connectorPackages(stack)) out.push(c);
    if (featuresOf(stack).tests) {
      out.push({ name: '@testing-library/dom', version: JS_PINS['@testing-library/dom'], dev: true });
      out.push({ name: 'jsdom', version: JS_PINS.jsdom, dev: true });
    }
  }
  out.push({ name: 'vite', version: TOOL_PINS.vite, dev: true });
  out.push({ name: 'vitest', version: TOOL_PINS.vitest, dev: true });
  return out;
}

/** The short "18.x" style label the New project dialog shows. */
export function majorLabel(version: string): string {
  const [major, minor] = version.split('.');
  return major === '0' ? `0.${minor}` : `${major}.x`;
}

/** Package manager versions written to package.json "packageManager", which Corepack reads. */
export const PM_PINS = { npm: '12.2.3', pnpm: '12.31.0', yarn: '4.19.0' } as const;

export function packageJson(name: string, stack: Stack): string {
  const deps: Record<string, string> = {};
  const dev: Record<string, string> = {};
  for (const p of pinnedPackages(stack)) (p.dev ? dev : deps)[p.name] = p.version;
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-app';
  return (
    JSON.stringify(
      {
        name: slug,
        private: true,
        version: '0.1.0',
        type: 'module',
        scripts: { dev: 'vite', build: isTs(stack) ? 'tsc --noEmit && vite build' : 'vite build', preview: 'vite preview', test: 'vitest run --passWithNoTests' },
        ...(stack.pm ? { packageManager: `${stack.pm}@${PM_PINS[stack.pm]}` } : {}),
        dependencies: deps,
        devDependencies: dev,
      },
      null,
      2,
    ) + '\n'
  );
}
