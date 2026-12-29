/**
 * Saving generated files. Inside claude.ai the page asks the platform's
 * downloads capability, which only takes some file types, so other files go
 * inside a .zip. Elsewhere (local dev, your own hosting) a plain link download is used.
 */
import { zipFiles } from './zip';

type DownloadsNs = { save: (r: { filename: string; data: string | Blob | ArrayBufferView }) => Promise<unknown> };
type ClaudeWindow = { claude?: { use?: (name: string) => Promise<unknown> } };

let ns: Promise<DownloadsNs | null> | null = null;

/** Starts looking for the platform's downloads capability, so a later click does not wait for it. */
export function prepareDownloads(): Promise<DownloadsNs | null> {
  if (!ns) {
    const use = (window as unknown as ClaudeWindow).claude?.use;
    ns = use ? (use('downloads') as Promise<DownloadsNs | null>).catch(() => null) : Promise.resolve(null);
  }
  return ns;
}

const ALLOWED = /\.(txt|json|md|csv|html|svg|zip)$/i;

function linkDownload(filename: string, data: string | Uint8Array) {
  const blob = new Blob([typeof data === 'string' ? data : new Uint8Array(data)], { type: typeof data === 'string' ? 'text/plain;charset=utf-8' : 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type SaveOutcome = 'saved' | 'declined' | 'failed' | 'link';

/** Saves files: one text file as itself where allowed, otherwise everything in a zip named `zipName`. */
export async function saveFiles(files: Record<string, string>, zipName: string): Promise<SaveOutcome> {
  const entries = Object.entries(files);
  const single = entries.length === 1 ? entries[0] : null;
  const d = await Promise.race([prepareDownloads(), new Promise<null>((r) => setTimeout(() => r(null), 1500))]);
  if (!d) {
    if (single) linkDownload(single[0].split('/').pop()!, single[1]);
    else linkDownload(zipName, zipFiles(files));
    return 'link';
  }
  try {
    if (single && ALLOWED.test(single[0])) await d.save({ filename: single[0].split('/').pop()!, data: single[1] });
    else await d.save({ filename: zipName, data: zipFiles(files) });
    return 'saved';
  } catch (err) {
    return (err as { code?: string })?.code === 'declined' ? 'declined' : 'failed';
  }
}
