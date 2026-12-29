/**
 * Monaco setup, loaded on demand when the code drawer first opens. Workers are
 * bundled with the app (no CDN), and React's types are added so TSX gets real
 * checking and completions. Other packages get loose declarations for now.
 */
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import CssWorker from 'monaco-editor/language/css/css.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker';
import reactIndex from '../../../../node_modules/@types/react/index.d.ts?raw';
import reactGlobal from '../../../../node_modules/@types/react/global.d.ts?raw';
import reactJsxRuntime from '../../../../node_modules/@types/react/jsx-runtime.d.ts?raw';
import reactJsxDevRuntime from '../../../../node_modules/@types/react/jsx-dev-runtime.d.ts?raw';
import csstype from '../../../../node_modules/csstype/index.d.ts?raw';
import { EDITOR_SHIMS as shims } from './monaco-shims';

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
  getWorker(_id: string, label: string) {
    if (label === 'typescript' || label === 'javascript') return new TsWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker();
    if (label === 'json') return new JsonWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker();
    return new EditorWorker();
  },
};

const ts = monaco.typescript;



ts.typescriptDefaults.setCompilerOptions({
  target: ts.ScriptTarget.ES2020,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  noEmit: true,
  esModuleInterop: true,
  allowNonTsExtensions: true,
  skipLibCheck: true,
  isolatedModules: true,
  lib: ['es2022', 'dom', 'dom.iterable'],
});
ts.typescriptDefaults.setEagerModelSync(true);
ts.javascriptDefaults.setCompilerOptions({ target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, allowJs: true, checkJs: false, allowNonTsExtensions: true, lib: ['es2022', 'dom', 'dom.iterable'] });
ts.javascriptDefaults.setEagerModelSync(true);
ts.javascriptDefaults.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false });

for (const d of [ts.typescriptDefaults, ts.javascriptDefaults]) {
  d.addExtraLib(reactIndex, 'file:///node_modules/@types/react/index.d.ts');
  d.addExtraLib(reactGlobal, 'file:///node_modules/@types/react/global.d.ts');
  d.addExtraLib(reactJsxRuntime, 'file:///node_modules/@types/react/jsx-runtime.d.ts');
  d.addExtraLib(reactJsxDevRuntime, 'file:///node_modules/@types/react/jsx-dev-runtime.d.ts');
  d.addExtraLib(csstype, 'file:///node_modules/csstype/index.d.ts');
  d.addExtraLib(shims, 'file:///node_modules/@types/ui-studio-shims/index.d.ts');
}

export function defineThemes() {
  monaco.editor.defineTheme('us-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#ffffff', 'editorLineNumber.foreground': '#8a8990', 'editor.lineHighlightBackground': '#f6f5f1', 'editorGutter.background': '#ffffff' },
  });
  monaco.editor.defineTheme('us-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: { 'editor.background': '#18181b', 'editorLineNumber.foreground': '#6a6970', 'editor.lineHighlightBackground': '#1e1e22', 'editorGutter.background': '#18181b' },
  });
}

export function languageFor(path: string): string {
  if (/\.tsx?$/.test(path)) return 'typescript';
  if (/\.jsx?$/.test(path)) return 'javascript';
  if (path.endsWith('.css')) return 'css';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.html')) return 'html';
  if (path.endsWith('.md')) return 'markdown';
  if (/\.ya?ml$/.test(path)) return 'yaml';
  if (path.endsWith('.tf')) return 'hcl';
  if (path.endsWith('.properties')) return 'ini';
  return 'plaintext';
}

export const typescriptVersion = ts.typescriptVersion;
export { monaco };

/**
 * Checks every file again. Monaco checks a file when it changes, not when a
 * file it imports appears, so after opening a project (many files at once) a
 * file can keep errors about imports that now exist.
 */
export function recheckAll() {
  for (const d of [ts.typescriptDefaults, ts.javascriptDefaults]) d.setCompilerOptions({ ...d.getCompilerOptions() });
}
