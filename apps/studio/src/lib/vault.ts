/**
 * The passcode lock: projects saved in this browser are encrypted with a key
 * that only the passcode opens. Runs entirely in the browser with WebCrypto,
 * so it works on GitHub Pages; there is no account and nothing leaves the
 * device.
 *
 * - A random data key (AES-GCM, 256 bits) encrypts every project record.
 * - The passcode, stretched with PBKDF2-SHA-256, encrypts that data key.
 *   Changing the passcode re-encrypts only the data key.
 * - Only the encrypted data key, its salt and settings are stored. A wrong
 *   passcode fails GCM's check, so nothing about the passcode is kept.
 *
 * A forgotten passcode cannot be recovered: that would need a backend.
 */
export interface LockMeta {
  v: 1;
  salt: string;
  iterations: number;
  iv: string;
  /** The data key, encrypted with the passcode's key. */
  wrapped: string;
  /** Minutes without use before the studio locks itself; 0 means only on reload. */
  autoLock: number;
}

export interface Sealed {
  id: string;
  sealed: { iv: string; data: string };
}

export const LOCK_KEY = 'ui-studio:lock';
export const ITERATIONS = 600_000;
export const MIN_PASSCODE = 8;

const enc = new TextEncoder();
const dec = new TextDecoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function passKey(passcode: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passcode.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const importData = (raw: Uint8Array) => crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);

async function wrap(raw: Uint8Array, passcode: string, autoLock: number, iterations = ITERATIONS): Promise<LockMeta> {
  const salt = random(16);
  const iv = random(12);
  const kek = await passKey(passcode, salt, iterations);
  const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, kek, raw as BufferSource);
  return { v: 1, salt: b64(salt), iterations, iv: b64(iv), wrapped: b64(wrapped), autoLock };
}

async function unwrapRaw(meta: LockMeta, passcode: string): Promise<Uint8Array> {
  const kek = await passKey(passcode, unb64(meta.salt), meta.iterations);
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(meta.iv) as BufferSource }, kek, unb64(meta.wrapped) as BufferSource));
  } catch {
    throw new Error('That passcode is not right.');
  }
}

/** A new lock: a fresh data key, encrypted with the passcode. */
export async function createLock(passcode: string, autoLock = 15, iterations = ITERATIONS): Promise<{ meta: LockMeta; key: CryptoKey }> {
  if (passcode.length < MIN_PASSCODE) throw new Error(`Use at least ${MIN_PASSCODE} characters.`);
  const raw = random(32);
  const meta = await wrap(raw, passcode, autoLock, iterations);
  const key = await importData(raw);
  raw.fill(0);
  return { meta, key };
}

/** Opens the lock; throws "That passcode is not right." for a wrong one. */
export async function unlock(meta: LockMeta, passcode: string): Promise<CryptoKey> {
  const raw = await unwrapRaw(meta, passcode);
  const key = await importData(raw);
  raw.fill(0);
  return key;
}

/** The same data key under a new passcode, so no project needs encrypting again. */
export async function changePasscode(meta: LockMeta, current: string, next: string): Promise<LockMeta> {
  if (next.length < MIN_PASSCODE) throw new Error(`Use at least ${MIN_PASSCODE} characters.`);
  const raw = await unwrapRaw(meta, current);
  const out = await wrap(raw, next, meta.autoLock, meta.iterations);
  raw.fill(0);
  return out;
}

export async function seal<T extends { id: string }>(value: T, key: CryptoKey): Promise<Sealed> {
  const iv = random(12);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource, additionalData: enc.encode(value.id) as BufferSource }, key, enc.encode(JSON.stringify(value)) as BufferSource);
  return { id: value.id, sealed: { iv: b64(iv), data: b64(data) } };
}

export const isSealed = (r: unknown): r is Sealed => !!r && typeof r === 'object' && 'sealed' in r && typeof (r as Sealed).sealed?.data === 'string';

export async function open<T>(record: Sealed, key: CryptoKey): Promise<T> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(record.sealed.iv) as BufferSource, additionalData: enc.encode(record.id) as BufferSource }, key, unb64(record.sealed.data) as BufferSource);
  return JSON.parse(dec.decode(plain)) as T;
}

export function readLock(): LockMeta | null {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    const m = raw ? (JSON.parse(raw) as LockMeta) : null;
    return m && m.v === 1 && typeof m.wrapped === 'string' ? m : null;
  } catch {
    return null;
  }
}

export function writeLock(meta: LockMeta | null) {
  if (meta) localStorage.setItem(LOCK_KEY, JSON.stringify(meta));
  else localStorage.removeItem(LOCK_KEY);
}
