import { describe, expect, it } from 'vitest';
import { createProject, insertSections } from '../src/lib/project';
import { defaultStack } from '../src/lib/stack';
import { flushSaves, hydrate, useProjects, useSaveStatus } from '../src/store/projects';
import { memoryStorage } from '../src/store/storage';
import { sleep } from './helpers';

describe('saving projects', () => {
  it('loads saved projects, keeps ones added before, and saves only what changed', async () => {
    const storage = memoryStorage();
    const saved = createProject('Saved earlier', defaultStack('react', '18'));
    await storage.put(saved);
    const puts: string[] = [];
    const put = storage.put;
    storage.put = async (p) => {
      puts.push(p.id);
      return put(p);
    };
    const early = createProject('Made before loading', defaultStack('js'));
    useProjects.getState().add(early);
    await hydrate(async () => ({ storage, projects: await storage.loadAll() }));
    expect(useProjects.getState().hydrated).toBe(true);
    expect(useProjects.getState().projects.map((p) => p.name).sort()).toEqual(['Made before loading', 'Saved earlier']);
    await sleep(400);
    // The early project is saved; the loaded one was not changed, so it is not written again.
    expect(puts).toEqual([early.id]);
    expect(useSaveStatus.getState().state).toBe('saved');

    useProjects.getState().update(saved.id, (p) => insertSections(p, ['Hero']).project);
    expect(useSaveStatus.getState().state).toBe('saving');
    flushSaves();
    await sleep(20);
    expect((await storage.get(saved.id))!.page.blocks.map((b) => b.component)).toEqual(['Hero']);

    useProjects.getState().remove(early.id);
    await sleep(20);
    expect(await storage.get(early.id)).toBeUndefined();
  });

  it('clears an earlier save error once a save works again', async () => {
    const p = useProjects.getState().projects[0];
    useSaveStatus.setState({ state: 'error', message: 'Saving failed' });
    useProjects.getState().update(p.id, (x) => ({ ...x, name: 'Renamed' }));
    flushSaves();
    await sleep(20);
    expect(useSaveStatus.getState()).toMatchObject({ state: 'saved', message: null });
  });
});
