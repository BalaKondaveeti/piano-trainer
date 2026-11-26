// Everything lives on this device in IndexedDB. No accounts, no server. If IndexedDB is unavailable
// (private mode in some browsers) it quietly falls back to memory so the app still works for the session.

import { openDB, type IDBPDatabase } from 'idb';
import type { Song } from '../core/song';

const DB_NAME = 'piano-practice';
const VERSION = 1;

export interface KV {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  getSongs(): Promise<Song[]>;
  putSong(song: Song): Promise<void>;
  deleteSong(id: string): Promise<void>;
  readonly persistent: boolean;
}

class MemoryDB implements KV {
  persistent = false;
  private kv = new Map<string, unknown>();
  private songs = new Map<string, Song>();
  async get<T>(key: string) { return this.kv.get(key) as T | undefined; }
  async set<T>(key: string, value: T) { this.kv.set(key, structuredClone(value)); }
  async getSongs() { return [...this.songs.values()]; }
  async putSong(song: Song) { this.songs.set(song.id, structuredClone(song)); }
  async deleteSong(id: string) { this.songs.delete(id); }
}

class IdbDB implements KV {
  persistent = true;
  constructor(private db: IDBPDatabase) {}
  async get<T>(key: string) { return (await this.db.get('kv', key)) as T | undefined; }
  async set<T>(key: string, value: T) { await this.db.put('kv', value, key); }
  async getSongs() { return (await this.db.getAll('songs')) as Song[]; }
  async putSong(song: Song) { await this.db.put('songs', song); }
  async deleteSong(id: string) { await this.db.delete('songs', id); }
}

export async function openStorage(name = DB_NAME): Promise<KV> {
  try {
    if (typeof indexedDB === 'undefined') return new MemoryDB();
    const db = await openDB(name, VERSION, {
      upgrade(d) {
        d.createObjectStore('kv');
        d.createObjectStore('songs', { keyPath: 'id' });
      },
    });
    // Ask the browser not to evict our data under storage pressure (best effort).
    void navigator.storage?.persist?.().catch(() => undefined);
    return new IdbDB(db);
  } catch {
    return new MemoryDB();
  }
}
