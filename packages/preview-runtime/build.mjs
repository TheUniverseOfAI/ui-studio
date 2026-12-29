// Builds one module registry per preview target into apps/studio/public/runtime/.
// The sandboxed preview loads one of these as a classic script, then runs the
// bundled project code with a require() that reads from window.__US_MODULES.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, 'package.json'));
const outDir = join(here, '../../apps/studio/public/runtime');
const versionsFile = join(here, '../../apps/studio/src/generated/runtime-versions.json');
mkdirSync(outDir, { recursive: true });
mkdirSync(dirname(versionsFile), { recursive: true });

const version = (pkg) => JSON.parse(readFileSync(require.resolve(`${pkg}/package.json`), 'utf8')).version;

const shared = ['axios', 'react-hook-form', '@hookform/resolvers/zod', 'zod'];
const reactShared = ['@reduxjs/toolkit', 'react-redux', 'swr', 'swr/mutation'];
const targets = {
  react17: {
    alias: { react: 'react17', 'react-dom': 'react-dom17', zustand: 'zustand4', '@tanstack/react-query': 'tanstack-query4', 'react-redux': 'react-redux8', 'react-router-dom': 'react-router-dom6' },
    modules: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'zustand', 'zustand/vanilla', 'zustand/middleware', '@tanstack/react-query', 'react-router-dom', ...reactShared, ...shared],
    packages: { react: 'react17', 'react-dom': 'react-dom17', zustand: 'zustand4', '@tanstack/react-query': 'tanstack-query4', 'react-redux': 'react-redux8', 'react-router-dom': 'react-router-dom6' },
  },
  react18: {
    alias: { react: 'react18', 'react-dom': 'react-dom18', zustand: 'zustand5', '@tanstack/react-query': 'tanstack-query5', 'react-redux': 'react-redux9', 'react-router': 'react-router7' },
    modules: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'zustand', 'zustand/vanilla', 'zustand/middleware', '@tanstack/react-query', 'react-router', ...reactShared, ...shared],
    packages: { react: 'react18', 'react-dom': 'react-dom18', zustand: 'zustand5', '@tanstack/react-query': 'tanstack-query5', 'react-redux': 'react-redux9', 'react-router': 'react-router7' },
  },
  react19: {
    alias: { react: 'react19', 'react-dom': 'react-dom19', zustand: 'zustand5', '@tanstack/react-query': 'tanstack-query5', 'react-redux': 'react-redux9', 'react-router': 'react-router8' },
    modules: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'zustand', 'zustand/vanilla', 'zustand/middleware', '@tanstack/react-query', 'react-router', ...reactShared, ...shared],
    packages: { react: 'react19', 'react-dom': 'react-dom19', zustand: 'zustand5', '@tanstack/react-query': 'tanstack-query5', 'react-redux': 'react-redux9', 'react-router': 'react-router8' },
  },
  js: {
    alias: { zustand: 'zustand5' },
    modules: ['zustand/vanilla', 'axios', 'zod'],
    packages: { zustand: 'zustand5' },
  },
};

const versions = {};
for (const [name, t] of Object.entries(targets)) {
  const lines = t.modules.map((m, i) => `import * as m${i} from ${JSON.stringify(m)};`);
  lines.push('const reg = {};');
  lines.push('const wrap = (ns) => { const o = Object.assign({ __esModule: true }, ns); if (!("default" in o)) o.default = ns; return o; };');
  t.modules.forEach((m, i) => lines.push(`reg[${JSON.stringify(m)}] = wrap(m${i});`));
  const v = {};
  for (const [pkg, real] of Object.entries(t.packages)) v[pkg] = version(real);
  for (const pkg of ['axios', 'react-hook-form', '@hookform/resolvers', 'zod', '@reduxjs/toolkit', 'swr']) if (t.modules.some((m) => m === pkg || m.startsWith(pkg + '/'))) v[pkg] = version(pkg);
  versions[name] = v;
  lines.push(`window.__US_MODULES = reg; window.__US_RUNTIME = { target: ${JSON.stringify(name)}, versions: ${JSON.stringify(v)} };`);
  await build({
    stdin: { contents: lines.join('\n'), resolveDir: here, loader: 'js' },
    bundle: true,
    format: 'iife',
    minify: true,
    target: 'es2020',
    alias: t.alias,
    // Development builds keep React's readable error messages, which matter in an editor.
    define: { 'process.env.NODE_ENV': '"development"' },
    outfile: join(outDir, `${name}.js`),
    legalComments: 'none',
    logLevel: 'warning',
  });
  console.log(`runtime ${name}:`, JSON.stringify(v));
}
writeFileSync(versionsFile, JSON.stringify(versions, null, 2) + '\n');
