/**
 * The passcode lock for UI Studio itself. With it on, the studio opens to a
 * passcode screen, projects are encrypted in this browser's storage, and the
 * studio locks itself after a while without use. It needs no server, so it
 * works on GitHub Pages. Accounts, sign-in with GitHub or Google, sync across
 * devices and recovering a forgotten passcode all need a backend.
 */
import { create } from 'zustand';
import { changePasscode, createLock, readLock, unlock, writeLock, type LockMeta } from '../lib/vault';
import { flushSaves, hydrate, rekey } from './projects';
import { LEGACY_KEY, openStorage } from './storage';

interface LockState {
  meta: LockMeta | null;
  /** True while the passcode screen shows. */
  locked: boolean;
}
export const useLock = create<LockState>()(() => ({ meta: null, locked: false }));

const channel: BroadcastChannel | null = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ui-studio:lock') : null;
/** Another tab turned the lock on or off, or locked: this tab starts again so it never saves the old way. */
channel?.addEventListener('message', () => location.reload());

let failures = 0;
let waitUntil = 0;

/** Opens the studio: the passcode screen when the lock is on, the projects otherwise. */
export function startStudio() {
  const meta = readLock();
  if (meta) useLock.setState({ meta, locked: true });
  else void hydrate();
}

export async function unlockStudio(passcode: string): Promise<void> {
  const meta = useLock.getState().meta;
  if (!meta) return;
  const wait = waitUntil - Date.now();
  if (wait > 0) throw new Error(`Too many tries. Try again in ${Math.ceil(wait / 1000)} seconds.`);
  let key: CryptoKey;
  try {
    key = await unlock(meta, passcode);
  } catch (err) {
    failures += 1;
    // Each try already takes a moment (the passcode is stretched); after five wrong ones, a pause.
    if (failures >= 5) waitUntil = Date.now() + 30_000 * 2 ** Math.min(failures - 5, 4);
    throw err;
  }
  failures = 0;
  await hydrate(openStorage, key);
  useLock.setState({ locked: false });
  watchIdle();
}

/** Turns the lock on: every project is encrypted with a new key that the passcode opens. */
export async function turnOnLock(passcode: string, autoLock: number): Promise<void> {
  const { meta, key } = await createLock(passcode, autoLock);
  // The lock is written first: if the tab closes halfway, the next visit asks for the passcode and still reads every project.
  writeLock(meta);
  await rekey(key);
  try {
    // Earlier versions left a plain copy of old projects here; they were moved long ago.
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Nothing to remove.
  }
  useLock.setState({ meta });
  channel?.postMessage('changed');
  watchIdle();
}

export async function changeStudioPasscode(current: string, next: string): Promise<void> {
  const meta = useLock.getState().meta;
  if (!meta) return;
  const updated = await changePasscode(meta, current, next);
  writeLock(updated);
  useLock.setState({ meta: updated });
}

/** Turns the lock off after checking the passcode: projects are saved unencrypted again. */
export async function turnOffLock(passcode: string): Promise<void> {
  const meta = useLock.getState().meta;
  if (!meta) return;
  await unlock(meta, passcode);
  await rekey(null);
  writeLock(null);
  useLock.setState({ meta: null });
  channel?.postMessage('changed');
}

export function setAutoLock(minutes: number) {
  const meta = useLock.getState().meta;
  if (!meta) return;
  const updated = { ...meta, autoLock: minutes };
  writeLock(updated);
  useLock.setState({ meta: updated });
}

/** Saves what is waiting, then starts again at the passcode screen. The key lives only in this page's memory. */
export async function lockNow(): Promise<void> {
  await flushSaves();
  channel?.postMessage('locked');
  location.reload();
}

/** For a forgotten passcode: deletes every saved project and the lock, then starts empty. */
export async function eraseAndStartOver(): Promise<void> {
  const { storage } = await openStorage();
  for (const r of (await storage.loadAll()) as { id: string }[]) await storage.remove(r.id);
  writeLock(null);
  channel?.postMessage('erased');
  location.reload();
}

let idleTimer: ReturnType<typeof setInterval> | null = null;
let lastUse = Date.now();
function watchIdle() {
  if (idleTimer || typeof window === 'undefined') return;
  const used = () => {
    lastUse = Date.now();
  };
  for (const e of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(e, used, { passive: true });
  idleTimer = setInterval(() => {
    const minutes = useLock.getState().meta?.autoLock ?? 0;
    if (minutes > 0 && Date.now() - lastUse > minutes * 60_000) void lockNow();
  }, 15_000);
}
