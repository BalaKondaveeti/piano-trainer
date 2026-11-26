import { describe, expect, it } from 'vitest';
import { BUILTIN_SONGS, getBuiltinSong } from '../content/songs';
import { beatsPerMeasure, type Song } from '../core/song';
import { buildSheetModel, splitDuration } from './measures';

const M44 = { bar: 4, compound: false };
const M34 = { bar: 3, compound: false };

describe('splitDuration', () => {
  it('keeps simple values whole and splits un-notatable ones', () => {
    expect(splitDuration(0, 1, M44)).toEqual([1]);
    expect(splitDuration(0, 1.5, M44)).toEqual([1.5]);
    expect(splitDuration(0, 2.5, M44)).toEqual([2, 0.5]);
    expect(splitDuration(0, 5, { bar: 8, compound: false })).toEqual([4, 1]);
  });
  it('does not put a half note across the middle of 4/4', () => {
    expect(splitDuration(1, 2, M44)).toEqual([1, 1]);
    expect(splitDuration(2, 2, M44)).toEqual([2]);
  });
  it('does not put a quarter note on an off-beat', () => {
    expect(splitDuration(0.5, 1, M44)).toEqual([0.5, 0.5]);
  });
  it('allows halves on any beat in 3/4, and a dotted half for a whole bar', () => {
    expect(splitDuration(1, 2, M34)).toEqual([2]);
    expect(splitDuration(0, 3, M34)).toEqual([3]);
  });
  it('always makes progress and sums to the input', () => {
    for (let p = 0; p < 4; p += 0.25) {
      for (let d = 0.25; p + d <= 4 + 1e-9; d += 0.25) {
        const parts = splitDuration(p, d, M44);
        expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(d, 9);
      }
    }
  });
});

describe('buildSheetModel on the built-in songs', () => {
  it.each(BUILTIN_SONGS.map((s) => [s.id, s] as const))('%s: every bar of every staff is exactly full', (_id, song) => {
    const m = buildSheetModel(song);
    const bar = beatsPerMeasure(song);
    expect(m.measures).toHaveLength(song.measures);
    for (const meas of m.measures) {
      for (const staff of [meas.treble, meas.bass]) {
        if (!staff) continue;
        const sum = staff.reduce((a, e) => a + e.dur, 0);
        expect(sum).toBeCloseTo(bar, 6);
        // events are contiguous
        let p = 0;
        for (const e of staff) { expect(e.pos).toBeCloseTo(p, 6); p += e.dur; }
      }
    }
  });

  it.each(BUILTIN_SONGS.map((s) => [s.id, s] as const))('%s: every note appears, at its own beat and pitch', (_id, song) => {
    const m = buildSheetModel(song);
    const seen = new Set<number>();
    for (const meas of m.measures) {
      for (const staff of [meas.treble, meas.bass]) {
        for (const e of staff ?? []) {
          for (const i of e.noteIdx) {
            seen.add(i);
            const n = song.notes[i];
            expect(e.midis).toContain(n.midi);
            // first piece starts at the note's beat; later pieces (ties) start later
            if (!e.tieIn) expect(meas.start + e.pos).toBeCloseTo(n.start, 6);
          }
        }
      }
    }
    expect(seen.size).toBe(song.notes.length);
  });

  it('RH-only songs have no bass staff; hands-together songs do', () => {
    expect(buildSheetModel(getBuiltinSong('mary-rh')!).hasBass).toBe(false);
    expect(buildSheetModel(getBuiltinSong('mary-both')!).hasBass).toBe(true);
  });

  it('pads a silent bar with one whole-bar rest', () => {
    const song = getBuiltinSong('mary-both')!;
    const m = buildSheetModel(song);
    const restBars = m.measures.filter((x) => x.bass!.every((e) => e.midis.length === 0));
    for (const r of restBars) expect(r.bass).toHaveLength(1);
  });
});

describe('ties and simplification', () => {
  const base = getBuiltinSong('mary-rh')!;
  const make = (notes: Song['notes'], measures = 2): Song => ({ ...base, notes, measures, chords: [] });

  it('ties a note across the barline and splits it into notatable values', () => {
    const song = make([{ midi: 60, start: 2, dur: 5, hand: 'R' }]);
    const m = buildSheetModel(song);
    const a = m.measures[0].treble.filter((e) => e.midis.length);
    const b = m.measures[1].treble.filter((e) => e.midis.length);
    expect(a.map((e) => e.dur)).toEqual([2]);
    expect(b.map((e) => e.dur)).toEqual([3]);
    expect(a[0].tieOut).toBe(true);
    expect(b[0].tieIn).toBe(true);
    expect(b[0].tieOut).toBe(false);
  });

  it('rounds swung / off-grid imports to the sixteenth grid', () => {
    const song = make([{ midi: 62, start: 0.02, dur: 0.97, hand: 'R' }, { midi: 64, start: 1.01, dur: 1.02, hand: 'R' }]);
    const m = buildSheetModel(song);
    const evs = m.measures[0].treble.filter((e) => e.midis.length);
    expect(evs.map((e) => [e.pos, e.dur])).toEqual([[0, 1], [1, 1]]);
  });

  it('cuts overlapping notes at the next onset (one voice per hand)', () => {
    const song = make([{ midi: 60, start: 0, dur: 3, hand: 'R' }, { midi: 62, start: 1, dur: 1, hand: 'R' }]);
    const evs = buildSheetModel(song).measures[0].treble.filter((e) => e.midis.length);
    expect(evs[0].dur).toBe(1);
    expect(evs[1].pos).toBe(1);
  });

  it('merges simultaneous notes into one chord', () => {
    const song = make([{ midi: 64, start: 0, dur: 2, hand: 'R' }, { midi: 60, start: 0, dur: 2, hand: 'R' }, { midi: 67, start: 0, dur: 2, hand: 'R' }]);
    const e = buildSheetModel(song).measures[0].treble[0];
    expect(e.midis).toEqual([60, 64, 67]);
    expect(e.noteIdx).toHaveLength(3);
  });
});
