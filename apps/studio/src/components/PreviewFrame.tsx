/**
 * One sandboxed preview. The iframe has scripts but no same-origin access, so
 * project code cannot touch the studio. It talks only through postMessage.
 */
import { useEffect, useRef, useState } from 'react';
import type { RuntimeTarget } from '../lib/pinning';
import { AXE_RUN_OPTIONS, type AxeResultsLike, type Theme } from '../lib/checks/a11y';

export interface RunPayload {
  id: number;
  code: string;
  css: string;
}

export interface FrameLayout {
  height: number;
  width?: number;
  /** Every block's box, by instance id, with the layout block it is inside. */
  blocks: { id: string; parent: string | null; top: number; left: number; width: number; height: number }[];
}

export interface FrameDrag {
  phase: 'start' | 'move' | 'end' | 'cancel';
  id: string;
  x: number;
  y: number;
}

export interface FrameMark {
  top: number;
  left: number;
  width: number;
  height: number;
  kind: 'line' | 'box';
}

export interface PreviewEvents {
  onReady?: (versions: Record<string, string>) => void;
  onRendered?: (runId: number, ms: number) => void;
  onError?: (e: { runId: number; message: string; stack?: string; kind: string }) => void;
  onConsole?: (e: { level: string; text: string }) => void;
  onLayout?: (l: FrameLayout) => void;
  onSelect?: (id: string | null) => void;
  onDrag?: (d: FrameDrag) => void;
  /** A text edit made on the page: null value means it was cancelled. */
  onEditText?: (e: { id: string; prop: string; value: string | null }) => void;
  onEditing?: (e: { id: string; prop: string }) => void;
  /** Double-click (or Edit text) found no text prop to edit there. */
  onNoText?: (id: string) => void;
  onAxe?: (runId: number, theme: Theme, results: AxeResultsLike) => void;
}

interface Props extends PreviewEvents {
  target: RuntimeTarget;
  run: RunPayload | null;
  theme: Theme;
  checkId?: number | null;
  /** Block labels by instance id, shown on the selection box. */
  labels?: Record<string, string>;
  /** Text props by instance id, so text on the page can be edited in place. */
  blockProps?: Record<string, Record<string, string>>;
  selectable?: boolean;
  selectedId?: string | null;
  /** The drop mark to draw while something is dragged over the page. */
  mark?: FrameMark | null;
  /** Asks the page to start editing a block's text prop in place. */
  editRequest?: { id: string; prop: string; nonce: number } | null;
  autoHeight?: boolean;
  minHeight?: number;
  title: string;
  /** Run the accessibility check after each build (the Canvas does; node previews do not). */
  check?: boolean;
  /** Renders one component instead of the page, for graph node previews. */
  gallery?: string;
  /** Address hash to open the preview at, e.g. #/pricing, so the Canvas shows the page being edited. */
  hash?: string;
  className?: string;
}

/**
 * Files the preview frame needs, fetched here by the studio page and sent in as text.
 * The frame is sandboxed without same-origin access, and claude.ai's hosting
 * refuses file requests from such a frame, so it cannot load them itself.
 */
const assets = new Map<string, Promise<string>>();
export function assetText(path: string): Promise<string> {
  let p = assets.get(path);
  if (!p) {
    p = fetch(path, { credentials: 'same-origin' }).then((r) => {
      if (!r.ok) throw new Error(`${path} answered ${r.status}.`);
      return r.text();
    });
    p.catch(() => assets.delete(path));
    assets.set(path, p);
  }
  return p;
}

const NO_LABELS: Record<string, string> = {};
const NO_PROPS: Record<string, Record<string, string>> = {};

export function PreviewFrame(props: Props) {
  const { target, run, theme, checkId, labels = NO_LABELS, blockProps = NO_PROPS, selectable = false, selectedId = null, mark = null, editRequest = null, autoHeight = false, minHeight = 360, title, check = true, gallery, className, hash } = props;
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState(minHeight);
  const events = useRef<PreviewEvents>(props);
  events.current = props;
  const sentKey = useRef('');
  const sentRun = useRef(0);
  const sentCheck = useRef(0);

  const post = (msg: Record<string, unknown>) => ref.current?.contentWindow?.postMessage({ __uiStudio: true, ...msg }, '*');

  const sendRuntime = () =>
    assetText(`runtime/${target}.js`).then(
      (code) => post({ type: 'runtime', target, code }),
      (err) => post({ type: 'runtime-error', target, message: err instanceof Error ? err.message : String(err) }),
    );

  useEffect(() => {
    setReady(false);
    sentRun.current = 0;
    void assetText(`runtime/${target}.js`).catch(() => undefined);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      const m = e.data as { __uiStudio?: boolean; type: string; [k: string]: any };
      if (!m || !m.__uiStudio) return;
      const ev = events.current;
      switch (m.type) {
        case 'boot':
          if (m.target === target) void sendRuntime();
          break;
        case 'need-axe':
          assetText('axe.min.js').then(
            (code) => post({ type: 'axe-code', code }),
            (err) => post({ type: 'axe-code-error', message: err instanceof Error ? err.message : String(err) }),
          );
          break;
        case 'ready':
          setReady(true);
          ev.onReady?.(m.versions);
          break;
        case 'rendered':
          ev.onRendered?.(m.runId, m.ms);
          break;
        case 'error':
          ev.onError?.({ runId: m.runId, message: m.message, stack: m.stack, kind: m.kind });
          break;
        case 'console':
          ev.onConsole?.({ level: m.level, text: m.text });
          break;
        case 'layout':
          setHeight(m.height);
          ev.onLayout?.({ height: m.height, blocks: m.blocks });
          break;
        case 'select':
          ev.onSelect?.(m.id ?? null);
          break;
        case 'drag':
          ev.onDrag?.({ phase: m.phase, id: m.id, x: m.x, y: m.y });
          break;
        case 'edit-text':
          ev.onEditText?.({ id: m.id, prop: m.prop, value: m.value });
          break;
        case 'editing':
          ev.onEditing?.({ id: m.id, prop: m.prop });
          break;
        case 'no-text':
          ev.onNoText?.(m.id);
          break;
        case 'axe':
          ev.onAxe?.(m.runId, m.theme, m.results);
          break;
        case 'axe-error':
          ev.onError?.({ runId: m.runId, message: `Accessibility check failed: ${m.message}`, kind: 'checks' });
          break;
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [target]);

  // Send a new build once the frame is ready.
  useEffect(() => {
    const key = `${run?.id}:${hash ?? ''}`;
    if (!ready || !run || sentKey.current === key) return;
    sentKey.current = key;
    sentRun.current = run.id;
    sentCheck.current = run.id;
    post({ type: 'run', runId: run.id, code: run.code, css: run.css, theme, labels, props: blockProps, selectable, check, gallery: gallery ?? null, hash: hash ?? null, axeOptions: AXE_RUN_OPTIONS });
    if (selectedId != null) post({ type: 'select', id: selectedId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, run, hash]);

  useEffect(() => {
    if (ready) post({ type: 'theme', theme });
  }, [theme, ready]);

  useEffect(() => {
    if (!ready || checkId == null || sentCheck.current === checkId) return;
    sentCheck.current = checkId;
    post({ type: 'check', runId: checkId, axeOptions: AXE_RUN_OPTIONS });
  }, [checkId, ready]);

  useEffect(() => {
    if (ready) post({ type: 'select', id: selectedId });
  }, [selectedId, ready]);

  const labelsKey = JSON.stringify([labels, blockProps]);
  useEffect(() => {
    if (ready) post({ type: 'labels', labels, props: blockProps });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [labelsKey, ready]);

  useEffect(() => {
    if (ready) post({ type: 'mark', mark });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark?.top, mark?.left, mark?.width, mark?.height, mark?.kind, ready]);

  useEffect(() => {
    if (ready && editRequest) post({ type: 'edit', id: editRequest.id, prop: editRequest.prop });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editRequest?.nonce, ready]);

  useEffect(() => {
    if (ready) post({ type: 'mode', selectable });
  }, [selectable, ready]);

  return (
    <iframe
      ref={ref}
      key={target}
      className={`preview-frame${className ? ` ${className}` : ''}`}
      title={title}
      src={`preview.html#${target}`}
      onLoad={() => void sendRuntime()}
      sandbox="allow-scripts allow-forms"
      tabIndex={gallery ? -1 : undefined}
      aria-hidden={gallery ? true : undefined}
      style={autoHeight ? { height: Math.max(minHeight, height) } : undefined}
    />
  );
}
