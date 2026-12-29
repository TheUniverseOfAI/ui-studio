/// <reference types="vitest/config" />
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const here = dirname(fileURLToPath(import.meta.url));

/** Files at least this big are kept the first time they are used instead of on the first visit. */
const PRECACHE_LIMIT = 1_000_000;

function publicFiles(dir: string): { name: string; size: number }[] {
  const out: { name: string; size: number }[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const full = join(d, f);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else out.push({ name: relative(dir, full).split('\\').join('/'), size: st.size });
    }
  };
  walk(dir);
  return out;
}

/** Writes sw.js into the build with the list of files to keep, so the studio opens offline. */
function offline(): Plugin {
  return {
    name: 'ui-studio-offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const built = Object.values(bundle)
        .filter((f) => !f.fileName.endsWith('.map'))
        .map((f) => ({ name: f.fileName, size: f.type === 'chunk' ? f.code.length : typeof f.source === 'string' ? f.source.length : f.source.byteLength }));
      const files = [...built, ...publicFiles(join(here, 'public'))].filter((f) => f.name !== 'sw.js');
      const precache = ['index.html', ...files.filter((f) => f.size < PRECACHE_LIMIT && f.name !== 'index.html').map((f) => f.name)];
      const version = createHash('sha256')
        .update(files.map((f) => `${f.name}:${f.size}`).sort().join('\n'))
        .digest('hex')
        .slice(0, 12);
      const source = readFileSync(join(here, 'sw/sw.js'), 'utf8')
        .replace("'__VERSION__'", JSON.stringify(version))
        .replace('__PRECACHE__', JSON.stringify(precache))
        .replace('__ASSETS__', JSON.stringify(files.map((f) => f.name)));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Relative base by default, so the built app works from any folder or artifact URL.
  // The GitHub Pages workflow sets VITE_BASE to the site's path (/ui-studio/).
  base: process.env.VITE_BASE || './',
  plugins: [react(), offline()],
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  test: {
    environment: 'node',
    css: true,
    include: ['tests/**/*.test.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
