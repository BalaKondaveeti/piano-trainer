import { describe, expect, it } from 'vitest';
import { PlayAlongScorer, starsFor } from './scorer';
import type { SongNote } from '../core/song';

const note = (midi: number, start: number, hand: 'R' | 'L' = 'R'): SongNote => ({ midi, start, dur: 1, hand });
// bpm 120 at speed 1 -> one beat is exactly 500 ms, so "beats * 500" is the note time in ms.
const ms = (m: number) => m / 500; // ms -> beats
const make = (notes: SongNote[], speed = 1, cfg = {}) =>
  new PlayAlongScorer(notes.map((n, index) => ({ note: n, index })), 120, speed, cfg);

describe('PlayAlongScorer timing windows', () => {
  it('scores a perfect run as 100% and 3 stars', () => {
    const s = make([note(60, 0), note(62, 1), note(64, 2)]);
    expect(s.press(60, 0).judgement).toBe('right');
    expect(s.press(62, 1).judgement).toBe('right');
    expect(s.press(64, 2).judgement).toBe('right');
    const sum = s.summary();
    expect(sum.right).toBe(3);
    expect(sum.accuracy).toBe(1);
    expect(sum.stars).toBe(3);
  });

  it('labels early and late presses and gives partial credit', () => {
    const s = make([note(60, 0), note(62, 1)]);
    const early = s.press(60, ms(-150));
    expect(early.judgement).toBe('early');
    expect(early.deltaMs).toBeCloseTo(-150);
    const late = s.press(62, 1 + ms(150));
    expect(late.judgement).toBe('late');
    const sum = s.summary();
    expect(sum.credit).toBeCloseTo(1.2);
    expect(sum.accuracy).toBeCloseTo(0.6);
  });

  it('has exact window boundaries: 100 ms is right, 101 ms is late, 250 ms still counts, 251 ms is wrong', () => {
    expect(make([note(60, 0)]).press(60, ms(100)).judgement).toBe('right');
    expect(make([note(60, 0)]).press(60, ms(-100)).judgement).toBe('right');
    expect(make([note(60, 0)]).press(60, ms(101)).judgement).toBe('late');
    expect(make([note(60, 0)]).press(60, ms(-101)).judgement).toBe('early');
    expect(make([note(60, 0)]).press(60, ms(250)).judgement).toBe('late');
    expect(make([note(60, 0)]).press(60, ms(251)).judgement).toBe('wrong');
    expect(make([note(60, 0)]).press(60, ms(-251)).judgement).toBe('wrong');
  });

  it('judges in real milliseconds, so slower speeds have wider beat windows', () => {
    // speed 0.5 -> one beat is 1000 ms; 150 ms late is 0.15 beats.
    const s = make([note(60, 0)], 0.5);
    const r = s.press(60, 0.15);
    expect(r.judgement).toBe('late');
    expect(r.deltaMs).toBeCloseTo(150);
  });
});

describe('PlayAlongScorer wrong notes and misses', () => {
  it('counts a wrong pitch against accuracy', () => {
    const s = make([note(60, 0), note(62, 1)]);
    s.press(60, 0);
    expect(s.press(61, 0.5).judgement).toBe('wrong');
    s.press(62, 1);
    const sum = s.summary();
    expect(sum.wrong).toBe(1);
    expect(sum.accuracy).toBeCloseTo(2 / 3);
  });

  it('treats a second press of an already-played note as an extra (wrong) note', () => {
    const s = make([note(60, 0)]);
    s.press(60, 0);
    expect(s.press(60, ms(40)).judgement).toBe('wrong');
  });

  it('marks notes missed once they are more than the hit window behind, and reports them once', () => {
    const s = make([note(60, 0), note(62, 1)]);
    expect(s.advance(ms(250))).toHaveLength(0);
    const m = s.advance(ms(260));
    expect(m.map((e) => e.midi)).toEqual([60]);
    expect(s.advance(ms(300))).toHaveLength(0);
    s.finish();
    expect(s.summary().missed).toBe(2);
    expect(s.summary().accuracy).toBe(0);
  });

  it('cannot hit a note that has already been marked missed', () => {
    const s = make([note(60, 0)]);
    s.advance(1);
    expect(s.press(60, 1).judgement).toBe('wrong');
  });

  it('matches repeated pitches to the nearest unplayed note', () => {
    const s = make([note(60, 0), note(60, 1)]);
    // 480 ms: the second note (500 ms) is the only one in range.
    const r = s.press(60, ms(480));
    expect(r.note?.beat).toBe(1);
    expect(r.judgement).toBe('right');
    // The first note can still be played afterwards.
    expect(s.press(60, ms(10)).note?.beat).toBe(0);
  });
});

describe('PlayAlongScorer chords and leniency', () => {
  it('needs every chord note, each judged separately', () => {
    const s = make([note(60, 0), note(64, 0), note(67, 0)]);
    expect(s.press(60, ms(-20)).judgement).toBe('right');
    expect(s.press(64, ms(10)).judgement).toBe('right');
    expect(s.press(67, ms(40)).judgement).toBe('right');
    expect(s.summary().accuracy).toBe(1);
  });

  it('with chord leniency (microphone), one chord note is enough', () => {
    const s = make([note(60, 0), note(64, 0), note(67, 0)], 1, { chordLeniency: true });
    expect(s.press(64, 0).judgement).toBe('right');
    const sum = s.summary();
    expect(sum.right).toBe(3);
    expect(sum.accuracy).toBe(1);
  });

  it('with pitch-class matching, the wrong octave still counts', () => {
    const s = make([note(60, 0)], 1, { pitchMatch: 'pitchClass' });
    expect(s.press(72, 0).judgement).toBe('right');
    const t = make([note(60, 0)]);
    expect(t.press(72, 0).judgement).toBe('wrong');
  });
});

describe('stars', () => {
  it('uses 90 / 75 / 60 percent thresholds', () => {
    expect(starsFor(1)).toBe(3);
    expect(starsFor(0.9)).toBe(3);
    expect(starsFor(0.899)).toBe(2);
    expect(starsFor(0.75)).toBe(2);
    expect(starsFor(0.7499)).toBe(1);
    expect(starsFor(0.6)).toBe(1);
    expect(starsFor(0.5999)).toBe(0);
    expect(starsFor(0)).toBe(0);
  });
});
