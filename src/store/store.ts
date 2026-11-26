import { create } from 'zustand';
import type { Song, HandSel } from '../core/song';
import type { Mode, SessionResult } from '../engine/session';
import { openStorage, type KV } from './db';
import {
  addPractice, applyLessonResult, applyResult, dayKey,
  type LessonProgress, type PracticeLog, type SongProgress, emptyProgress } from './progress';

export interface Settings {
  // views
  viewMode: 'game' | 'sheet' | 'both';
  gameNoteNames: boolean;
  sheetNoteNames: boolean;
  fingers: boolean;
  chordSymbols: boolean;
  colorHands: boolean;
  keyRange: 'auto' | '61' | '88';
  // practice defaults (remembered between sessions)
  mode: Mode;
  hearNotes: boolean; // Follow mode: also play your own hand out loud
  showComputerKeys: boolean; // label the on-screen keys with computer-keyboard letters
  uiVersion: number;
  hand: HandSel;
  speed: number;
  metronome: boolean;
  countIn: boolean;
  backing: boolean;
  // sound & input
  appSoundForMidi: boolean; // your digital piano already makes its own sound; leave off unless it is silent
  volume: number;
  keyboardShift: number;
  midiDeviceId: string; // 'all' or a device id
  inputOffsetMs: number;
  micLatencyMs: number;
  micHeadphones: boolean; // wearing headphones: the app may play the backing hand and clicks without the mic hearing them
  // goals
  dailyGoalMin: number;
}

export const DEFAULT_SETTINGS: Settings = {
  viewMode: 'both',
  gameNoteNames: true,
  sheetNoteNames: true,
  fingers: true,
  chordSymbols: true,
  colorHands: false,
  keyRange: 'auto',
  mode: 'follow',
  hearNotes: false,
  showComputerKeys: false,
  uiVersion: 2,
  hand: 'both',
  speed: 1,
  metronome: false,
  countIn: true,
  backing: false,
  appSoundForMidi: false,
  volume: 0.9,
  keyboardShift: 0,
  midiDeviceId: 'all',
  inputOffsetMs: 0,
  micLatencyMs: 60,
  micHeadphones: false,
  dailyGoalMin: 10,
};

interface AppState {
  ready: boolean;
  persistent: boolean;
  settings: Settings;
  songProgress: Record<string, SongProgress>;
  lessonProgress: Record<string, LessonProgress>;
  practiceLog: PracticeLog;
  importedSongs: Song[];
  hydrate: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => void;
  recordSongResult: (r: SessionResult) => void;
  setSongLearned: (songId: string, learned: boolean) => void;
  recordLesson: (lessonId: string, score: number) => void;
  addPracticeSeconds: (seconds: number, now?: Date) => void;
  addImportedSong: (song: Song) => Promise<void>;
  removeImportedSong: (id: string) => Promise<void>;
}

// Older saves had the scored 'wait' mode as the default and the app backing the other hand.
// The new default is Follow along, which needs no input, so move old saves over once.
export function migrateSettings(stored: Partial<Settings> | undefined): Settings {
  const merged: Settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  if (!stored || (stored.uiVersion ?? 1) < DEFAULT_SETTINGS.uiVersion) {
    merged.mode = DEFAULT_SETTINGS.mode;
    merged.backing = DEFAULT_SETTINGS.backing;
    merged.uiVersion = DEFAULT_SETTINGS.uiVersion;
  }
  return merged;
}

let kv: KV | null = null;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
function persist(key: string, get: () => unknown) {
  clearTimeout(timers.get(key));
  timers.set(key, setTimeout(() => void kv?.set(key, get()), 250));
}

export const useApp = create<AppState>()((set, get) => ({
  ready: false,
  persistent: false,
  settings: DEFAULT_SETTINGS,
  songProgress: {},
  lessonProgress: {},
  practiceLog: {},
  importedSongs: [],

  async hydrate() {
    kv = await openStorage();
    const [settings, songProgress, lessonProgress, practiceLog, importedSongs] = await Promise.all([
      kv.get<Settings>('settings'),
      kv.get<Record<string, SongProgress>>('songProgress'),
      kv.get<Record<string, LessonProgress>>('lessonProgress'),
      kv.get<PracticeLog>('practiceLog'),
      kv.getSongs(),
    ]);
    set({
      ready: true,
      persistent: kv.persistent,
      settings: migrateSettings(settings),
      songProgress: songProgress ?? {},
      lessonProgress: lessonProgress ?? {},
      practiceLog: practiceLog ?? {},
      importedSongs: importedSongs.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    });
  },

  updateSettings(patch) {
    set((s) => ({ settings: { ...s.settings, ...patch } }));
    persist('settings', () => get().settings);
  },

  setSongLearned(songId, learned) {
    set((s) => ({ songProgress: { ...s.songProgress, [songId]: { ...(s.songProgress[songId] ?? emptyProgress()), learned } } }));
    persist('songProgress', () => get().songProgress);
  },

  recordSongResult(r) {
    set((s) => ({ songProgress: { ...s.songProgress, [r.songId]: applyResult(s.songProgress[r.songId], r, Date.now()) } }));
    persist('songProgress', () => get().songProgress);
  },

  // Finishing a lesson means every step was answered correctly (wrong tries just lower the score), so it counts as done.
  recordLesson(lessonId, score) {
    set((s) => ({ lessonProgress: { ...s.lessonProgress, [lessonId]: applyLessonResult(s.lessonProgress[lessonId], score, Date.now(), 0) } }));
    persist('lessonProgress', () => get().lessonProgress);
  },

  addPracticeSeconds(seconds, now = new Date()) {
    if (seconds <= 0) return;
    set((s) => ({ practiceLog: addPractice(s.practiceLog, dayKey(now), seconds) }));
    persist('practiceLog', () => get().practiceLog);
  },

  async addImportedSong(song) {
    await kv?.putSong(song);
    set((s) => ({ importedSongs: [song, ...s.importedSongs.filter((x) => x.id !== song.id)] }));
  },

  async removeImportedSong(id) {
    await kv?.deleteSong(id);
    set((s) => ({ importedSongs: s.importedSongs.filter((x) => x.id !== id) }));
  },
}));

export function getAllSongs(builtin: Song[]): Song[] {
  return [...builtin, ...useApp.getState().importedSongs];
}
