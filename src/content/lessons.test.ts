import { describe, expect, it } from 'vitest';
import { DEFAULT_RANGE, LESSONS, getLesson } from './lessons';
import { LEARNING_PATH } from './path';
import { BUILTIN_SONGS, getBuiltinSong } from './songs';
import { rhythmLength } from '../lessons/judge';

describe('lessons', () => {
  it('has the ten lessons the songs refer to, with unique ids', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(['find-notes', 'treble-staff', 'bass-staff', 'note-lengths', 'rests-time', 'steps-skips', 'accidentals', 'scales', 'triads', 'lead-sheets']);
  });

  it('every lesson is short, has steps, and ends having asked something', () => {
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(4);
      expect(l.minutes).toBeLessThanOrEqual(6);
      expect(l.steps.some((s) => s.kind !== 'info')).toBe(true);
    }
  });

  it('keys asked for are on the lesson keyboard', () => {
    for (const l of LESSONS) {
      for (const s of l.steps) {
        const [lo, hi] = s.range ?? DEFAULT_RANGE;
        const midis: number[] = s.kind === 'note' ? s.accept : s.kind === 'sequence' ? s.notes : s.kind === 'chord' ? s.chords.flatMap((c) => c.notes) : [];
        for (const m of midis) {
          expect(m, `${l.id}: ${s.title}`).toBeGreaterThanOrEqual(lo);
          expect(m, `${l.id}: ${s.title}`).toBeLessThanOrEqual(hi);
        }
      }
    }
  });

  it('steps are well formed', () => {
    for (const l of LESSONS) {
      for (const s of l.steps) {
        const tag = `${l.id}: ${s.title}`;
        if (s.kind === 'choice') {
          expect(s.answer, tag).toBeGreaterThanOrEqual(0);
          expect(s.answer, tag).toBeLessThan(s.options.length);
          expect(s.explain.length, tag).toBeGreaterThan(10);
        }
        if (s.kind === 'sequence' && s.fingers) expect(s.fingers, tag).toHaveLength(s.notes.length);
        if (s.kind === 'sequence') expect(s.notes.length, tag).toBeGreaterThan(1);
        if (s.kind === 'chord') for (const c of s.chords) expect(c.notes.length, tag).toBe(3);
        if (s.kind === 'rhythm') {
          expect(rhythmLength(s.pattern) % s.beatsPerBar, tag).toBe(0); // whole bars only
          expect(s.pattern.some((p) => !p.rest), tag).toBe(true);
          expect(s.bpm, tag).toBeLessThanOrEqual(90);
        }
        if (s.kind === 'info') expect(s.body.length, tag).toBeGreaterThan(0);
      }
    }
  });

  it('chords are what they say they are', () => {
    const triads: Record<string, number[]> = { C: [0, 4, 7], F: [5, 9, 0], G: [7, 11, 2], Am: [9, 0, 4] };
    for (const l of LESSONS) for (const s of l.steps) if (s.kind === 'chord') for (const c of s.chords) {
      expect(c.notes.map((m) => m % 12).sort((a, b) => a - b), c.name).toEqual([...triads[c.name]].sort((a, b) => a - b));
    }
  });

  it('scale steps follow the major-scale pattern', () => {
    const scales = LESSONS.find((l) => l.id === 'scales')!.steps.filter((s) => s.kind === 'sequence' && s.notes.length === 8);
    expect(scales).toHaveLength(3);
    const W = 2, H = 1;
    for (const s of scales) {
      if (s.kind !== 'sequence') continue;
      const gaps = s.notes.slice(1).map((m, i) => m - s.notes[i]);
      expect(gaps, s.title).toEqual([W, W, H, W, W, W, H]);
    }
  });

  it('no accidental is spelled with the wrong octave: staff notes match what they ask you to play', () => {
    // "Read this note" steps show a staff note that must be the accepted pitch.
    for (const l of LESSONS) for (const s of l.steps) {
      if (s.kind === 'note' && s.visual?.type === 'staff' && s.visual.staves.length === 1 && s.visual.staves[0].notes.length === 1) {
        expect(s.accept, `${l.id}: ${s.title}`).toContain(s.visual.staves[0].notes[0].midi);
      }
      if (s.kind === 'sequence' && s.visual?.type === 'staff' && s.visual.staves.length === 1) {
        expect(s.notes, `${l.id}: ${s.title}`).toEqual(s.visual.staves[0].notes.map((n) => n.midi));
      }
    }
  });
});

describe('learning path', () => {
  it('references real lessons and songs, each once', () => {
    const seen = new Set<string>();
    for (const it of LEARNING_PATH) {
      const key = `${it.type}:${it.id}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      if (it.type === 'lesson') expect(getLesson(it.id), key).toBeDefined();
      else expect(getBuiltinSong(it.id), key).toBeDefined();
    }
  });
  it('covers every lesson and every built-in song', () => {
    for (const l of LESSONS) expect(LEARNING_PATH.some((p) => p.type === 'lesson' && p.id === l.id), l.id).toBe(true);
    for (const s of BUILTIN_SONGS) expect(LEARNING_PATH.some((p) => p.type === 'song' && p.id === s.id), s.id).toBe(true);
  });
  it('teaches a skill before the songs that need it', () => {
    const pos = (type: string, id: string) => LEARNING_PATH.findIndex((p) => p.type === type && p.id === id);
    for (const s of BUILTIN_SONGS) {
      for (const lesson of s.recommendedLessons ?? []) {
        expect(pos('lesson', lesson), `${lesson} before ${s.id}`).toBeLessThan(pos('song', s.id));
      }
    }
  });
  it('goes from find-C to Mary to rhythm to hands together to chords', () => {
    const order = ['lesson:find-notes', 'song:mary-rh', 'lesson:note-lengths', 'song:ode-rh', 'lesson:bass-staff', 'song:mary-both', 'lesson:triads'];
    const idx = order.map((k) => LEARNING_PATH.findIndex((p) => `${p.type}:${p.id}` === k));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(idx.every((i) => i >= 0)).toBe(true);
  });
});
