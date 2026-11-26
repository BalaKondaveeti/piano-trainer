import { describe, expect, it } from 'vitest';
import { BUILTIN_SONGS, getBuiltinSong } from '../content/songs';
import type { SongNote } from '../core/song';
import { buildImportedSong, defaultOptions, estimateDifficulty, MAX_NOTES } from './build';
import { inferChords } from './chords';
import { ImportError, type ParsedScore } from './types';

const score = (over: Partial<ParsedScore> = {}): ParsedScore => ({
  title: 'Test', source: 'midi', tempo: 100, timeSig: [4, 4], warnings: [], chords: [],
  tracks: [
    { id: 't1', name: 'Melody', defaultAssign: 'R', notes: [{ midi: 64, start: 0, dur: 1 }, { midi: 62, start: 1, dur: 1 }, { midi: 60, start: 2, dur: 2 }] },
    { id: 't2', name: 'Bass', defaultAssign: 'L', notes: [{ midi: 48, start: 0, dur: 4 }] },
  ], ...over,
});

describe('buildImportedSong', () => {
  it('assigns hands per track and counts bars', () => {
    const song = buildImportedSong(score(), defaultOptions(score()), 1000);
    expect(song.notes.filter((n) => n.hand === 'R').map((n) => n.midi)).toEqual([64, 62, 60]);
    expect(song.notes.filter((n) => n.hand === 'L').map((n) => n.midi)).toEqual([48]);
    expect(song.measures).toBe(1);
    expect(song.builtin).toBe(false);
    expect(song.version).toBe('custom');
    expect(song.id.startsWith('import-')).toBe(true);
    expect(song.tempo).toBe(100);
  });

  it('skips tracks and splits a single track at the split point', () => {
    const p = score({ tracks: [{ id: 'all', name: 'Piano', defaultAssign: 'split', notes: [{ midi: 72, start: 0, dur: 1 }, { midi: 48, start: 0, dur: 1 }, { midi: 59, start: 1, dur: 1 }] }] });
    const o = defaultOptions(p);
    const song = buildImportedSong(p, { ...o, splitMidi: 60 });
    expect(song.notes.map((n) => [n.midi, n.hand])).toEqual([[48, 'L'], [72, 'R'], [59, 'L']]);
    const song2 = buildImportedSong(p, { ...o, splitMidi: 55 });
    expect(song2.notes.find((n) => n.midi === 59)!.hand).toBe('R');
    expect(() => buildImportedSong(p, { ...o, assignments: { all: 'skip' } })).toThrow(ImportError);
  });

  it('snaps live-played timing to a sixteenth/triplet grid', () => {
    const p = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [{ midi: 60, start: 0.03, dur: 0.96 }, { midi: 62, start: 1.02, dur: 0.48 }, { midi: 64, start: 1.51, dur: 0.33 }] }] });
    const song = buildImportedSong(p, defaultOptions(p));
    expect(song.notes.map((n) => [n.start, n.dur])).toEqual([[0, 1], [1, 0.5], [1.5, 1 / 3]].map(([a, b]) => [expect.closeTo(a, 6), expect.closeTo(b, 6)]));
  });

  it('cuts a note short when the same key is struck again', () => {
    const p = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [{ midi: 60, start: 0, dur: 4 }, { midi: 60, start: 1, dur: 1 }] }] });
    const song = buildImportedSong(p, defaultOptions(p));
    expect(song.notes[0].dur).toBe(1);
  });

  it('merges a note duplicated at the same instant', () => {
    const p = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [{ midi: 60, start: 0, dur: 1 }, { midi: 60, start: 0, dur: 2 }] }] });
    expect(buildImportedSong(p, defaultOptions(p)).notes).toHaveLength(1);
  });

  it('uses the file key, else guesses one', () => {
    const p = score({ key: 'G' });
    expect(buildImportedSong(p, defaultOptions(p)).key).toBe('G');
    const q = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [67, 69, 71, 72, 74, 76, 78, 79].map((m, i) => ({ midi: m, start: i, dur: 1 })) }] });
    expect(buildImportedSong(q, defaultOptions(q)).key).toBe('G');
  });

  it('shifts everything for a pickup bar offset', () => {
    const p = score({ offset: 3, tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [{ midi: 60, start: 0, dur: 1 }] }] });
    const song = buildImportedSong(p, defaultOptions(p));
    expect(song.notes[0].start).toBe(3);
  });

  it('refuses absurdly large files with a clear message and truncates very long ones', () => {
    const many = Array.from({ length: MAX_NOTES + 5 }, (_, i) => ({ midi: 60 + (i % 12), start: i * 0.25, dur: 0.25 }));
    const p = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: many }] });
    expect(() => buildImportedSong(p, defaultOptions(p))).toThrow(/limit/);
    const long = score({ tracks: [{ id: 'a', name: 'a', defaultAssign: 'R', notes: [{ midi: 60, start: 0, dur: 1 }, { midi: 62, start: 4 * 450, dur: 1 }] }] });
    const song = buildImportedSong(long, defaultOptions(long));
    expect(song.measures).toBe(400);
    expect(song.notes).toHaveLength(1);
    expect(song.description).toMatch(/first 400/);
  });

  it('keeps chord symbols from the file, or guesses them, or leaves them off', () => {
    const p = score({ chords: [{ beat: 0, symbol: 'C' }, { beat: 2, symbol: 'G' }] });
    const o = defaultOptions(p);
    expect(o.chords).toBe('file');
    expect(buildImportedSong(p, o).chords.map((c) => c.symbol)).toEqual(['C', 'G']);
    expect(buildImportedSong(p, { ...o, chords: 'off' }).chords).toEqual([]);
    expect(buildImportedSong(p, { ...o, chords: 'guess' }).chords.length).toBeGreaterThan(0);
  });
});

describe('inferChords', () => {
  const triad = (root: number, minor: boolean, start: number): SongNote[] => [
    { midi: root, start, dur: 4, hand: 'L' },
    { midi: root + 12 + (minor ? 3 : 4), start, dur: 4, hand: 'R' },
    { midi: root + 12 + 7, start, dur: 4, hand: 'R' },
  ];
  it('names a I vi IV V progression', () => {
    const notes = [...triad(48, false, 0), ...triad(45, true, 4), ...triad(53, false, 8), ...triad(55, false, 12)];
    expect(inferChords(notes, 4, 4).map((c) => c.symbol)).toEqual(['C', 'Am', 'F', 'G']);
  });
  it('is not fooled by a passing note', () => {
    const notes = [...triad(48, false, 0), { midi: 62, start: 1, dur: 0.5, hand: 'R' as const }];
    expect(inferChords(notes, 4, 1)[0].symbol).toBe('C');
  });
  it('only reports changes and spells with flats in flat keys', () => {
    const notes = [...triad(46, false, 0), ...triad(46, false, 4)];
    const c = inferChords(notes, 4, 2, 'F');
    expect(c).toHaveLength(1);
    expect(c[0].symbol).toBe('Bb');
  });
  it('can hear a dominant seventh', () => {
    const notes: SongNote[] = [{ midi: 43, start: 0, dur: 4, hand: 'L' }, { midi: 59, start: 0, dur: 4, hand: 'R' }, { midi: 62, start: 0, dur: 4, hand: 'R' }, { midi: 65, start: 0, dur: 4, hand: 'R' }, { midi: 67, start: 0, dur: 4, hand: 'R' }];
    expect(inferChords(notes, 4, 1)[0].symbol).toBe('G7');
  });
});

describe('estimateDifficulty', () => {
  it('ranks the built-in songs in about the same order as their hand-set difficulty', () => {
    const rank = BUILTIN_SONGS.map((s) => ({ id: s.id, set: s.difficulty, est: estimateDifficulty(s.notes, s.tempo) }));
    const mary = rank.find((r) => r.id === 'mary-rh')!;
    const elise = rank.find((r) => r.id === 'elise-both')!;
    expect(mary.est).toBeLessThan(elise.est);
    expect(mary.est).toBeLessThanOrEqual(3);
    for (const r of rank) { expect(r.est).toBeGreaterThanOrEqual(1); expect(r.est).toBeLessThanOrEqual(10); }
  });
  it('a hands-together version is harder than right-hand only', () => {
    const a = getBuiltinSong('ode-rh')!, b = getBuiltinSong('ode-both')!;
    expect(estimateDifficulty(b.notes, b.tempo)).toBeGreaterThanOrEqual(estimateDifficulty(a.notes, a.tempo));
  });
});
