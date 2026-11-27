import { describe, expect, it } from 'vitest';
import { DEFAULT_RANGE, LESSONS, getLesson } from './lessons';
import { TRACKS, getTrack, nextLessonInTrack, trackOfLesson } from './tracks';
import { BUILTIN_SONGS } from './songs';
import { rhythmLength } from '../lessons/judge';

describe('lessons', () => {
  it('has unique ids, including the ten core lessons the songs refer to', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['find-notes', 'treble-staff', 'bass-staff', 'note-lengths', 'rests-time', 'steps-skips', 'accidentals', 'scales', 'triads', 'lead-sheets']) expect(ids).toContain(id);
    expect(LESSONS.length).toBe(30);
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

describe('learning tracks', () => {
  it('are the four separate paths, each lesson in exactly one', () => {
    expect(TRACKS.map((t) => t.id)).toEqual(['read', 'theory', 'mistakes', 'faster']);
    const seen = new Set<string>();
    for (const t of TRACKS) for (const id of t.lessons) {
      expect(getLesson(id), id).toBeDefined();
      expect(seen.has(id), `${id} appears twice`).toBe(false);
      seen.add(id);
    }
    for (const l of LESSONS) expect(seen.has(l.id), `${l.id} is in no track`).toBe(true);
  });

  it('have the right sizes', () => {
    expect(getTrack('read')!.lessons).toHaveLength(9);
    expect(getTrack('theory')!.lessons).toHaveLength(8);
    expect(getTrack('mistakes')!.lessons).toHaveLength(7);
    expect(getTrack('faster')!.lessons).toHaveLength(6);
  });

  it('start the reading track with finding notes and end with reading a real piece', () => {
    const t = getTrack('read')!;
    expect(t.lessons[0]).toBe('find-notes');
    expect(t.lessons.at(-1)).toBe('read-and-play');
    expect(t.lessons.indexOf('sheet-basics')).toBe(1);
    expect(t.lessons.indexOf('sheet-basics')).toBeLessThan(t.lessons.indexOf('treble-staff'));
    expect(t.lessons.indexOf('treble-staff')).toBeLessThan(t.lessons.indexOf('bass-staff'));
    expect(t.lessons.indexOf('bass-staff')).toBeLessThan(t.lessons.indexOf('grand-staff'));
  });

  it('teach half steps before scales, and chords before progressions', () => {
    const t = getTrack('theory')!.lessons;
    expect(t.indexOf('half-whole')).toBeLessThan(t.indexOf('scales'));
    expect(t.indexOf('intervals')).toBeLessThan(t.indexOf('triads'));
    expect(t.indexOf('triads')).toBeLessThan(t.indexOf('chord-progressions'));
  });

  it('every lesson a song recommends exists', () => {
    for (const s of BUILTIN_SONGS) for (const id of s.recommendedLessons ?? []) {
      expect(getLesson(id), `${s.id} -> ${id}`).toBeDefined();
      expect(trackOfLesson(id), id).toBeDefined();
    }
  });

  it('finds the next unfinished lesson inside the same track only', () => {
    const t = getTrack('mistakes')!.lessons;
    expect(nextLessonInTrack(t[0], () => false)).toBe(t[1]);
    expect(nextLessonInTrack(t[0], (id) => id === t[1])).toBe(t[2]);
    expect(nextLessonInTrack(t.at(-1)!, () => false)).toBeUndefined();
    expect(nextLessonInTrack('nope', () => false)).toBeUndefined();
  });
});
