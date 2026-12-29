import { describe, expect, it } from 'vitest';
import { changePasscode, createLock, isSealed, open, seal, unlock } from '../src/lib/vault';
import { memoryStorage, sealedStorage } from '../src/store/storage';
import type { Project } from '../src/lib/project';

// Fewer passcode rounds than the studio's 600,000, so the tests stay quick.
const ROUNDS = 1000;
const project = (id: string) => ({ id, name: `Project ${id}`, files: { 'src/App.tsx': 'secret code' }, page: {} }) as unknown as Project;

describe('passcode lock', () => {
  it('opens with the right passcode only', async () => {
    const { meta } = await createLock('correct horse', 15, ROUNDS);
    await expect(unlock(meta, 'correct horse')).resolves.toBeTruthy();
    await expect(unlock(meta, 'wrong horse!')).rejects.toThrow('That passcode is not right.');
    expect(JSON.stringify(meta)).not.toContain('correct horse');
  });

  it('refuses short passcodes', async () => {
    await expect(createLock('short', 15, ROUNDS)).rejects.toThrow('at least 8');
  });

  it('encrypts records so nothing readable is stored, and ties each to its id', async () => {
    const { key } = await createLock('correct horse', 15, ROUNDS);
    const sealed = await seal(project('a'), key);
    expect(isSealed(sealed)).toBe(true);
    expect(JSON.stringify(sealed)).not.toContain('secret code');
    expect((await open<Project>(sealed, key)).name).toBe('Project a');
    // A record moved under another id does not open.
    await expect(open({ ...sealed, id: 'b' }, key)).rejects.toBeTruthy();
  });

  it('keeps the same data key when the passcode changes', async () => {
    const { meta, key } = await createLock('correct horse', 15, ROUNDS);
    const sealed = await seal(project('a'), key);
    const next = await changePasscode(meta, 'correct horse', 'battery staple');
    await expect(unlock(next, 'correct horse')).rejects.toThrow();
    expect((await open<Project>(sealed, await unlock(next, 'battery staple'))).name).toBe('Project a');
    await expect(changePasscode(meta, 'not the one', 'battery staple')).rejects.toThrow();
  });

  it('sealed storage writes encrypted records and still reads plain ones saved before the lock', async () => {
    const inner = memoryStorage();
    await inner.put(project('old'));
    const { key } = await createLock('correct horse', 15, ROUNDS);
    const store = sealedStorage(inner, key);
    await store.put(project('new'));
    expect(isSealed(await inner.get('new'))).toBe(true);
    expect((await store.loadAll()).map((p) => p.id).sort()).toEqual(['new', 'old']);
    expect((await store.get('new'))!.files['src/App.tsx']).toBe('secret code');
    // A different key cannot read the encrypted one, and skips it instead of failing.
    const other = sealedStorage(inner, (await createLock('another one', 15, ROUNDS)).key);
    expect((await other.loadAll()).map((p) => p.id)).toEqual(['old']);
  });
});
