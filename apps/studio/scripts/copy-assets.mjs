// Copies the files the preview loads at runtime into public/: the esbuild
// WebAssembly binary and axe-core. They come from node_modules so versions
// always match package.json.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, '../package.json'));
const pub = join(here, '../public');
mkdirSync(pub, { recursive: true });
copyFileSync(require.resolve('esbuild-wasm/esbuild.wasm'), join(pub, 'esbuild.wasm'));
copyFileSync(require.resolve('axe-core/axe.min.js'), join(pub, 'axe.min.js'));
console.log('copied esbuild.wasm and axe.min.js into public/');
