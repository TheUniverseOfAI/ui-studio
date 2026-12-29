/**
 * A read-only Monaco view for generated files (the workflow YAML, Terraform).
 * It uses its own in-memory models, so it never clashes with the project's
 * file models in the code drawer.
 */
import { useEffect, useRef, useState } from 'react';
import type * as MonacoNS from 'monaco-editor';

type MonacoModule = typeof import('../lib/monaco');
let loading: Promise<MonacoModule> | null = null;
const loadMonaco = () => (loading ??= import('../lib/monaco'));

interface Props {
  /** A stable name for the model, such as the file path. */
  path: string;
  value: string;
  theme: 'light' | 'dark';
  /** Line to scroll to and mark, such as the selected stage's job. */
  highlight?: { from: number; to: number } | null;
  label: string;
}

export function ReadOnlyCode({ path, value, theme, highlight, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [mod, setMod] = useState<MonacoModule | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const editor = useRef<MonacoNS.editor.IStandaloneCodeEditor | null>(null);
  const decorations = useRef<MonacoNS.editor.IEditorDecorationsCollection | null>(null);

  useEffect(() => {
    loadMonaco()
      .then((m) => {
        m.defineThemes();
        setMod(m);
      })
      .catch((err) => setFailed(String(err)));
  }, []);

  useEffect(() => {
    if (!mod || !host.current) return;
    const ed = mod.monaco.editor.create(host.current, {
      model: null,
      readOnly: true,
      domReadOnly: true,
      automaticLayout: true,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontSize: 12.5,
      lineHeight: 20,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      renderLineHighlight: 'none',
      padding: { top: 8 },
      folding: true,
      ariaLabel: label,
    });
    editor.current = ed;
    decorations.current = ed.createDecorationsCollection([]);
    return () => {
      ed.dispose();
      editor.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mod]);

  useEffect(() => {
    if (!mod || !editor.current) return;
    const uri = mod.monaco.Uri.parse(`inmemory://pipeline/${path}`);
    let model = mod.monaco.editor.getModel(uri);
    if (!model) model = mod.monaco.editor.createModel(value, mod.languageFor(path), uri);
    else if (model.getValue() !== value) model.setValue(value);
    if (editor.current.getModel() !== model) editor.current.setModel(model);
  }, [mod, path, value]);

  useEffect(() => {
    if (!mod || !editor.current || !decorations.current) return;
    if (!highlight) {
      decorations.current.set([]);
      return;
    }
    decorations.current.set([{ range: new mod.monaco.Range(highlight.from, 1, highlight.to, 1), options: { isWholeLine: true, className: 'code-hl', linesDecorationsClassName: 'code-hl-gutter' } }]);
    editor.current.revealLinesNearTop(highlight.from, highlight.to);
  }, [mod, highlight, path, value]);

  useEffect(() => {
    if (mod) mod.monaco.editor.setTheme(theme === 'dark' ? 'us-dark' : 'us-light');
  }, [mod, theme]);

  if (failed) return <pre className="code-fallback">{value}</pre>;
  return (
    <div className="editor-host" ref={host}>
      {!mod && <pre className="code-fallback">{value}</pre>}
    </div>
  );
}
