import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { getBuiltinSong } from '../content/songs';
import { openStorage } from './db';

describe('storage', () => {
  it('persists key/values and songs in IndexedDB', async () => {
    const kv = await openStorage();
    expect(kv.persistent).toBe(true);
    await kv.set('settings', { speed: 0.75 });
    expect(await kv.get('settings')).toEqual({ speed: 0.75 });
    expect(await kv.get('missing')).toBeUndefined();
    const song = { ...getBuiltinSong('mary-rh')!, id: 'imp-1', builtin: false };
    await kv.putSong(song);
    expect((await kv.getSongs()).map((s) => s.id)).toEqual(['imp-1']);
    // a second connection (e.g. after a page reload) sees the same data
    const again = await openStorage();
    expect(await again.get('settings')).toEqual({ speed: 0.75 });
    await again.deleteSong('imp-1');
    expect(await again.getSongs()).toEqual([]);
  });
});
