import { describe, expect, it } from 'vitest';
import { BUILTIN_SONGS } from './songs';
import { beatsPerMeasure, handsPresent, lengthBeats } from '../core/song';

describe('built-in songs', () => {
  it('has all 8 tunes in two versions each', () => {
    expect(BUILTIN_SONGS).toHaveLength(16);
    const families = new Set(BUILTIN_SONGS.map((s) => s.family));
    expect([...families].sort()).toEqual(['auclair', 'canon', 'elise', 'jingle', 'mary', 'minuet', 'ode', 'twinkle']);
    for (const f of families) {
      const versions = BUILTIN_SONGS.filter((s) => s.family === f).map((s) => s.version).sort();
      expect(versions).toEqual(['both', 'rh']);
    }
  });

  it('has unique ids and is ordered by difficulty', () => {
    expect(new Set(BUILTIN_SONGS.map((s) => s.id)).size).toBe(BUILTIN_SONGS.length);
    for (let i = 1; i < BUILTIN_SONGS.length; i++) {
      expect(BUILTIN_SONGS[i].difficulty).toBeGreaterThanOrEqual(BUILTIN_SONGS[i - 1].difficulty);
    }
  });

  it('right-hand versions have only a right hand; hands-together have both', () => {
    for (const s of BUILTIN_SONGS) {
      expect(handsPresent(s)).toEqual(s.version === 'rh' ? ['R'] : ['R', 'L']);
    }
  });

  it('hands-together versions share the exact same melody as the right-hand version', () => {
    for (const rh of BUILTIN_SONGS.filter((s) => s.version === 'rh')) {
      const both = BUILTIN_SONGS.find((s) => s.family === rh.family && s.version === 'both')!;
      const melody = (s: typeof rh) => s.notes.filter((n) => n.hand === 'R').map((n) => [n.midi, n.start, n.dur]);
      expect(melody(both)).toEqual(melody(rh));
    }
  });

  it('every note lies inside the song, on a sixteenth-note grid, and in piano range', () => {
    for (const s of BUILTIN_SONGS) {
      const end = lengthBeats(s);
      for (const n of s.notes) {
        expect(n.start).toBeGreaterThanOrEqual(0);
        expect(n.start + n.dur).toBeLessThanOrEqual(end + 1e-9);
        expect(Math.abs(n.start * 4 - Math.round(n.start * 4))).toBeLessThan(1e-9);
        expect(n.midi).toBeGreaterThanOrEqual(36);
        expect(n.midi).toBeLessThanOrEqual(96);
      }
    }
  });

  it('chord symbols line up with the number of bars', () => {
    for (const s of BUILTIN_SONGS) {
      expect(s.chords.length).toBeGreaterThan(0);
      const last = s.chords[s.chords.length - 1];
      expect(last.beat).toBeLessThan(lengthBeats(s));
      expect(s.chords[0].beat).toBe(0);
    }
  });

  it('bar counts are as written', () => {
    const bars = Object.fromEntries(BUILTIN_SONGS.map((s) => [s.id, s.measures]));
    expect(bars['mary-rh']).toBe(8);
    expect(bars['twinkle-rh']).toBe(12);
    expect(bars['ode-both']).toBe(16);
    expect(bars['jingle-rh']).toBe(16);
    expect(bars['minuet-rh']).toBe(16);
    expect(bars['elise-rh']).toBe(9);
    expect(beatsPerMeasure(BUILTIN_SONGS.find((s) => s.id === 'minuet-rh')!)).toBe(3);
  });

  it('Mary starts E D C D with the thumb on middle C', () => {
    const mary = BUILTIN_SONGS.find((s) => s.id === 'mary-rh')!;
    expect(mary.notes.slice(0, 4).map((n) => n.midi)).toEqual([64, 62, 60, 62]);
    expect(mary.notes.slice(0, 3).map((n) => n.finger)).toEqual([3, 2, 1]);
  });
});
