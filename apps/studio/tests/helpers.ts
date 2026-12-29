import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import type { RuntimeTarget } from '../src/lib/pinning';

const runtimeCache = new Map<string, string>();
export function runtimeSource(target: RuntimeTarget): string {
  if (!runtimeCache.has(target)) runtimeCache.set(target, readFileSync(join(__dirname, '../public/runtime', `${target}.js`), 'utf8'));
  return runtimeCache.get(target)!;
}

export interface RunOutcome {
  text: string;
  html: string;
  errors: string[];
  window: JSDOM['window'];
  dom: JSDOM;
}

/** Runs a bundle the way the preview does: load the runtime, then the code, in a fresh DOM. */
export async function runInDom(code: string, css: string, target: RuntimeTarget, waitMs = 900, before?: (win: any) => void): Promise<RunOutcome> {
  const dom = new JSDOM('<!doctype html><html lang="en"><head><title>t</title></head><body><div id="root"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/' });
  const { window } = dom;
  // jsdom has no Fetch API classes; data routers (React Router 6.4 and later) need Request.
  for (const k of ['Request', 'Response', 'Headers', 'FormData'] as const) if (!(k in window)) (window as any)[k] = (globalThis as any)[k];
  window.scrollTo = () => {};
  const errors: string[] = [];
  window.addEventListener('error', (e) => errors.push(String(e.error?.message ?? e.message)));
  window.addEventListener('unhandledrejection', (e: any) => errors.push(String(e.reason?.message ?? e.reason)));
  const origError = window.console.error;
  window.console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(' '));
    void origError;
  };
  const style = window.document.createElement('style');
  style.textContent = css;
  window.document.head.appendChild(style);
  window.eval(runtimeSource(target));
  (window as any).__usRequire = (spec: string) => {
    const m = (window as any).__US_MODULES[spec];
    if (!m) throw new Error(`missing module ${spec}`);
    return m;
  };
  before?.(window);
  try {
    window.eval(code);
  } catch (err) {
    errors.push(String((err as Error).message));
  }
  await new Promise((r) => setTimeout(r, waitMs));
  const root = window.document.getElementById('root')!;
  return { text: root.textContent ?? '', html: root.innerHTML, errors, window, dom };
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The blocks milestone 1 shipped. Older tests check the graph and types on these. */
export const M1_BLOCKS = ['TopBar', 'Hero', 'FeatureCards', 'Footer', 'ContactForm', 'SignIn'];
