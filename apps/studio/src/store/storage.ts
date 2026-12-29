/**
 * Where projects are saved in this browser. IndexedDB first: it holds far more
 * than localStorage and each project is its own record, so saving one never
 * rewrites the others. localStorage is the fallback where IndexedDB is blocked,
 * and memory the last resort (some private modes and sandboxed frames).
 */
import type { Project } from '../lib/project';
import { isSealed, open, seal } from '../lib/vault';

export type Backend = 'indexeddb' | 'localStorage' | 'memory';

export interface ProjectStorage {
  backend: Backend;
  loadAll(): Promise<Project[]>;
  get(id: string): Promise<Project | undefined>;
  put(p: Project): Promise<void>;
  remove(id: string): Promise<void>;
}

const DB = 'ui-studio';
const STORE = 'projects';
/** The single key milestones 1 to 4 kept every project under (zustand's persist format). */
export const LEGACY_KEY = 'ui-studio:projects:v1';
const MIGRATED_KEY = 'ui-studio:projects:moved-to-indexeddb';
const LS_PREFIX = 'ui-studio:project:';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed.'));
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let r: IDBOpenDBRequest;
    try {
      r = indexedDB.open(DB, 1);
    } catch (err) {
      reject(err);
      return;
    }
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB did not open.'));
    r.onblocked = () => reject(new Error('IndexedDB is blocked by another tab.'));
  });
}

async function idbStorage(): Promise<ProjectStorage> {
  const db = await openDb();
  const tx = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  const done = (t: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error ?? new Error('Saving failed.'));
      t.onabort = () => reject(t.error ?? new Error('Saving was stopped, most likely because the browser storage is full.'));
    });
  // A quick write proves the database really works (some browsers open it and then refuse writes).
  await req(tx('readonly').count());
  return {
    backend: 'indexeddb',
    loadAll: () => req(tx('readonly').getAll() as IDBRequest<Project[]>),
    get: (id) => req(tx('readonly').get(id) as IDBRequest<Project | undefined>),
    async put(p) {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).put(p);
      await done(t);
    },
    async remove(id) {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).delete(id);
      await done(t);
    },
  };
}

function lsStorage(): ProjectStorage {
  localStorage.setItem('ui-studio:probe', '1');
  localStorage.removeItem('ui-studio:probe');
  return {
    backend: 'localStorage',
    async loadAll() {
      const out: Project[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith(LS_PREFIX)) continue;
        try {
          out.push(JSON.parse(localStorage.getItem(k)!) as Project);
        } catch {
          // A damaged record is skipped, never deleted.
        }
      }
      return out;
    },
    async get(id) {
      const raw = localStorage.getItem(LS_PREFIX + id);
      return raw ? (JSON.parse(raw) as Project) : undefined;
    },
    async put(p) {
      localStorage.setItem(LS_PREFIX + p.id, JSON.stringify(p));
    },
    async remove(id) {
      localStorage.removeItem(LS_PREFIX + id);
    },
  };
}

export function memoryStorage(): ProjectStorage {
  const m = new Map<string, Project>();
  return {
    backend: 'memory',
    loadAll: async () => [...m.values()],
    get: async (id) => m.get(id),
    put: async (p) => void m.set(p.id, p),
    remove: async (id) => void m.delete(id),
  };
}

/** Projects saved by milestones 1 to 4, under one localStorage key. */
export function readLegacy(): { projects: Project[]; version: number } | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { projects?: Project[] }; version?: number };
    return Array.isArray(parsed?.state?.projects) ? { projects: parsed.state!.projects!, version: parsed.version ?? 0 } : null;
  } catch {
    return null;
  }
}

/**
 * Opens the best storage this browser allows, and moves projects saved by
 * earlier versions into it once. The old copy stays under its key, untouched.
 */
export async function openStorage(): Promise<{ storage: ProjectStorage; projects: Project[]; legacyVersion: number | null }> {
  let storage: ProjectStorage | null = null;
  if (typeof indexedDB !== 'undefined') {
    try {
      storage = await idbStorage();
    } catch {
      storage = null;
    }
  }
  if (!storage) {
    try {
      storage = typeof localStorage !== 'undefined' ? lsStorage() : null;
    } catch {
      storage = null;
    }
  }
  storage ??= memoryStorage();
  let projects = await storage.loadAll();
  let legacyVersion: number | null = null;
  let moved = false;
  try {
    moved = typeof localStorage !== 'undefined' && localStorage.getItem(MIGRATED_KEY) === '1';
  } catch {
    moved = true;
  }
  if (!moved && storage.backend !== 'memory') {
    const legacy = readLegacy();
    if (legacy) {
      const have = new Set(projects.map((p) => p.id));
      const incoming = legacy.projects.filter((p) => p && typeof p.id === 'string' && !have.has(p.id));
      for (const p of incoming) await storage.put(p);
      projects = [...projects, ...incoming];
      legacyVersion = legacy.version;
    }
    try {
      localStorage.setItem(MIGRATED_KEY, '1');
    } catch {
      // Without localStorage there was nothing to move.
    }
  }
  return { storage, projects, legacyVersion };
}

/** Asks the browser to keep this site's storage when space runs low. Returns whether it will. */
export async function askPersistent(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number; persisted: boolean | null } | null> {
  try {
    if (!navigator.storage?.estimate) return null;
    const e = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : null;
    return { usage: e.usage ?? 0, quota: e.quota ?? 0, persisted };
  } catch {
    return null;
  }
}

/**
 * The same storage with every record encrypted by the passcode lock's key.
 * Records saved before the lock was turned on still read, and are encrypted
 * the next time they are saved. A record the key cannot open is skipped,
 * never deleted.
 */
export function sealedStorage(inner: ProjectStorage, key: CryptoKey): ProjectStorage {
  const read = async (r: unknown): Promise<Project> => (isSealed(r) ? open<Project>(r, key) : (r as Project));
  return {
    backend: inner.backend,
    async loadAll() {
      const out: Project[] = [];
      for (const r of await inner.loadAll()) {
        try {
          out.push(await read(r));
        } catch {
          // Not readable with this key: left as it is.
        }
      }
      return out;
    },
    async get(id) {
      const r = await inner.get(id);
      return r ? read(r) : undefined;
    },
    async put(p) {
      await inner.put((await seal(p, key)) as unknown as Project);
    },
    remove: (id) => inner.remove(id),
  };
}
