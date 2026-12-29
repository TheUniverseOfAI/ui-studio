/** Type-checks project files with the real TypeScript compiler against the pinned packages. Shared by the tests. */
import { join, resolve } from 'node:path';
import ts from 'typescript';
import { EDITOR_SHIMS } from '../src/lib/monaco-shims';

const repo = resolve(__dirname, '../../..');
const nm = (p: string) => join(repo, 'node_modules', p);

export function typecheck(files: Record<string, string>, react17: boolean, editorMode = false, version?: '17' | '18' | '19'): string[] {
  const v = version ?? (react17 ? '17' : '19');
  const root = join(repo, '.virtual-typecheck');
  const virtual = new Map(Object.entries(files).filter(([p]) => /\.(tsx?|css)$/.test(p)).map(([p, c]) => [join(root, p), c]));
  const paths: Record<string, string[]> = editorMode ? {} : {
    zustand: [nm(react17 ? 'zustand4' : 'zustand5')],
    'zustand/*': [nm(react17 ? 'zustand4/*' : 'zustand5/*')],
    '@tanstack/react-query': [nm(react17 ? 'tanstack-query4' : 'tanstack-query5')],
    'react-redux': [nm(v === '17' ? 'react-redux8' : 'react-redux9')],
    // React 17 uses react-router-dom 6, whose own react-router 6 is the one at the top of node_modules.
    ...(v === '17' ? {} : { 'react-router': [nm(v === '18' ? 'react-router7' : 'react-router8/dist/production/index.d.ts')] }),
    'react-router-dom': [nm('react-router-dom6')],
    '@testing-library/react': [nm(v === '17' ? 'testing-library-react12' : '@testing-library/react')],
  };
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    noEmit: true,
    skipLibCheck: true,
    isolatedModules: true,
    types: [],
    baseUrl: repo,
    paths,
  };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  host.readFile = (f) => virtual.get(f) ?? readFile(f);
  // In editor mode only React's types and csstype exist, as in the browser.
  const visible = (f: string) => !editorMode || !f.includes('/node_modules/') || /\/node_modules\/(@types\/react|csstype)\//.test(f);
  host.fileExists = (f) => virtual.has(f) || (visible(f) && fileExists(f));
  const dirExists = host.directoryExists?.bind(host);
  host.directoryExists = (d) => [...virtual.keys()].some((f) => f.startsWith(d.replace(/\/$/, '') + '/')) || (dirExists ? dirExists(d) : false);
  host.realpath = (f) => f;
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (f, lang, onError, create) => (virtual.has(f) ? ts.createSourceFile(f, virtual.get(f)!, lang, true) : getSourceFile(f, lang, onError, create));
  const declarations = join(root, 'src/env.d.ts');
  virtual.set(declarations, editorMode ? EDITOR_SHIMS : "declare module '*.css';\n");
  const program = ts.createProgram([...virtual.keys()].filter((f) => /\.tsx?$/.test(f)), options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && virtual.has(d.file.fileName))
    // @types/react-dom 19 no longer has ReactDOM.render; a React 17 project installs @types/react-dom 17.
    .filter((d) => editorMode || !(react17 && d.file!.fileName.endsWith('src/main.tsx')))
    .map((d) => `${d.file!.fileName.replace(root + '/', '')}:${d.file!.getLineAndCharacterOfPosition(d.start ?? 0).line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`);
}

