/**
 * The Monaco editor in the code drawer. One model per project file, so imports
 * resolve across files and TypeScript checks the whole project. Changes made
 * elsewhere (the Canvas rewriting the page file) are pushed into the model
 * as an undoable edit.
 */
import { useEffect, useRef, useState } from 'react';
import type { Diagnostic } from '../lib/bundler';
import type * as MonacoNS from 'monaco-editor';

type MonacoModule = typeof import('../lib/monaco');

let loading: Promise<MonacoModule> | null = null;
const loadMonaco = () => (loading ??= import('../lib/monaco'));

const uriFor = (m: MonacoModule, path: string) => m.monaco.Uri.parse(`file:///${path}`);
const editable = (path: string) => /\.(tsx?|jsx?|css|json|html|md|ya?ml|tf|properties)$/.test(path);

interface Props {
  projectId: string;
  files: Record<string, string>;
  path: string;
  theme: 'light' | 'dark';
  reveal?: { path: string; line: number; nonce: number } | null;
  onChange: (path: string, value: string) => void;
  onMarkers: (diagnostics: Diagnostic[]) => void;
}

export function CodeEditor({ projectId, files, path, theme, reveal, onChange, onMarkers }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [mod, setMod] = useState<MonacoModule | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const editor = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null);
  const applying = useRef(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const cb = useRef({ onChange, onMarkers });
  cb.current = { onChange, onMarkers };

  useEffect(() => {
    loadMonaco()
      .then((m) => {
        m.defineThemes();
        setMod(m);
      })
      .catch((err) => setFailed(String(err)));
  }, []);

  // Create the editor once Monaco is loaded.
  useEffect(() => {
    if (!mod || !host.current) return;
    const ed = mod.monaco.editor.create(host.current, {
      model: null,
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontSize: 13,
      lineHeight: 21,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      tabSize: 2,
      renderLineHighlight: 'line',
      padding: { top: 10 },
      fixedOverflowWidgets: true,
      ariaLabel: 'Code editor',
    });
    editor.current = ed;
    const sub = ed.onDidChangeModelContent(() => {
      if (applying.current) return;
      const model = ed.getModel();
      if (!model) return;
      const p = model.uri.path.slice(1);
      clearTimeout(timers.current.get(p));
      timers.current.set(
        p,
        setTimeout(() => {
          timers.current.delete(p);
          cb.current.onChange(p, model.getValue());
        }, 300),
      );
    });
    const markers = mod.monaco.editor.onDidChangeMarkers(() => {
      const out: Diagnostic[] = [];
      for (const m of mod.monaco.editor.getModelMarkers({})) {
        if (!m.resource.path.startsWith('/src/')) continue;
        if (m.severity < mod.monaco.MarkerSeverity.Warning) continue;
        out.push({ severity: m.severity === mod.monaco.MarkerSeverity.Error ? 'error' : 'warning', source: 'types', message: m.message, file: m.resource.path.slice(1), line: m.startLineNumber, column: m.startColumn });
      }
      cb.current.onMarkers(out);
    });
    return () => {
      // Flush pending edits so nothing typed is lost.
      for (const [p, t] of timers.current) {
        clearTimeout(t);
        const model = mod.monaco.editor.getModel(uriFor(mod, p));
        if (model) cb.current.onChange(p, model.getValue());
      }
      timers.current.clear();
      sub.dispose();
      markers.dispose();
      ed.dispose();
      editor.current = null;
    };
  }, [mod]);

  // Keep one model per file, in step with the project.
  useEffect(() => {
    if (!mod) return;
    const { monaco } = mod;
    let created = 0;
    for (const [p, content] of Object.entries(files)) {
      if (!editable(p)) continue;
      const uri = uriFor(mod, p);
      const model = monaco.editor.getModel(uri);
      if (!model) {
        monaco.editor.createModel(content, mod.languageFor(p), uri);
        created++;
      }
      else if (model.getValue() !== content && !timers.current.has(p)) {
        applying.current = true;
        // Replace only the part that changed, so the cursor and scroll stay where they were when the Canvas or the graph edits the file.
        const old = model.getValue();
        let start = 0;
        while (start < old.length && start < content.length && old[start] === content[start]) start++;
        let endOld = old.length;
        let endNew = content.length;
        while (endOld > start && endNew > start && old[endOld - 1] === content[endNew - 1]) {
          endOld--;
          endNew--;
        }
        const from = model.getPositionAt(start);
        const to = model.getPositionAt(endOld);
        model.pushEditOperations([], [{ range: new monaco.Range(from.lineNumber, from.column, to.lineNumber, to.column), text: content.slice(start, endNew) }], () => null);
        applying.current = false;
      }
    }
    let removed = 0;
    for (const model of monaco.editor.getModels()) {
      const p = model.uri.path.slice(1);
      if (model.uri.scheme === 'file' && !p.startsWith('node_modules') && !(p in files)) {
        model.dispose();
        removed++;
      }
    }
    // New or removed files change what other files can import: check them all again.
    if (created || removed) mod.recheckAll();
  }, [mod, files]);

  // Dispose all models when the project changes or the editor goes away.
  useEffect(() => {
    return () => {
      if (!mod) return;
      for (const model of mod.monaco.editor.getModels()) if (model.uri.scheme === 'file' && !model.uri.path.startsWith('/node_modules')) model.dispose();
    };
  }, [mod, projectId]);

  useEffect(() => {
    if (!mod || !editor.current) return;
    const model = mod.monaco.editor.getModel(uriFor(mod, path));
    if (model && editor.current.getModel() !== model) editor.current.setModel(model);
    editor.current.updateOptions({ readOnly: !model });
  }, [mod, path, files]);

  useEffect(() => {
    if (mod) mod.monaco.editor.setTheme(theme === 'dark' ? 'us-dark' : 'us-light');
  }, [mod, theme]);

  useEffect(() => {
    if (!mod || !editor.current || !reveal || reveal.path !== path) return;
    editor.current.revealLineInCenter(reveal.line);
    editor.current.setPosition({ lineNumber: reveal.line, column: 1 });
    editor.current.focus();
  }, [mod, reveal, path]);

  if (failed) return <div className="editor-msg text-bad">The code editor could not load: {failed}</div>;
  return (
    <div className="editor-host" ref={host}>
      {!mod && <div className="editor-msg text-muted">Loading the code editor…</div>}
    </div>
  );
}
