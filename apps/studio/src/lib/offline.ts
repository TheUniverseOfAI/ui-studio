/**
 * Offline use: registers the service worker that the build writes (sw.js),
 * and tells the page when a new version is ready or the network is gone.
 * Only built copies register it; the dev server and tests never do.
 */
type State = { updateReady: boolean; online: boolean; offlineReady: boolean };
let state: State = { updateReady: false, online: typeof navigator === 'undefined' ? true : navigator.onLine !== false, offlineReady: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};
let waiting: ServiceWorker | null = null;

export const offlineState = () => state;
export function onOfflineState(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** Moves to the new version: the waiting service worker takes over, then the page reloads once. */
export function applyUpdate() {
  if (!waiting) return location.reload();
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

export function registerOffline() {
  window.addEventListener('online', () => set({ online: true }));
  window.addEventListener('offline', () => set({ online: false }));
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const start = async () => {
    try {
      const base = import.meta.env.BASE_URL;
      const reg = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
      const ready = (w: ServiceWorker | null) => {
        // A waiting worker with a page already under control is a new version; the first one just makes the studio work offline.
        if (w && navigator.serviceWorker.controller) {
          waiting = w;
          set({ updateReady: true });
        }
      };
      ready(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed') ready(w);
        });
      });
      await navigator.serviceWorker.ready;
      set({ offlineReady: true });
      // Look for a new version now and then while the studio stays open.
      setInterval(() => void reg.update().catch(() => undefined), 60 * 60 * 1000);
    } catch {
      // Private modes, sandboxed frames and file:// pages refuse service workers; the studio still works online.
    }
  };
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => void start(), { once: true });
}
