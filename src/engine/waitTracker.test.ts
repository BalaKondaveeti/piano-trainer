import { describe, expect, it } from 'vitest';
import { WaitTracker } from './waitTracker';
import { noteGroups, type SongNote } from '../core/song';

const n = (midi: number, start: number): SongNote => ({ midi, start, dur: 1, hand: 'R' });
const tracker = (notes: SongNote[], lookahead = 0.6) => new WaitTracker(noteGroups(notes), lookahead);

describe('WaitTracker', () => {
  it('advances one note at a time and holds the position limit at the next unplayed note', () => {
    const t = tracker([n(60, 0), n(62, 1), n(64, 2)]);
    expect(t.limit()).toBe(0);
    expect(t.press(60, 0).result).toBe('correct');
    expect(t.limit()).toBe(1);
    expect(t.press(62, 1).result).toBe('correct');
    expect(t.press(64, 2).result).toBe('correct');
    expect(t.done).toBe(true);
    expect(t.limit()).toBe(Infinity);
    expect(t.summary().accuracy).toBe(1);
    expect(t.summary().stars).toBe(3);
  });

  it('a wrong note does not advance, and makes the group unclean', () => {
    const t = tracker([n(60, 0), n(62, 1), n(64, 2)]);
    expect(t.press(61, 0).result).toBe('wrong');
    expect(t.idx).toBe(0);
    expect(t.press(60, 0.1).result).toBe('correct');
    t.press(62, 1);
    t.press(64, 2);
    const s = t.summary();
    expect(s.wrong).toBe(1);
    expect(s.clean).toBe(2);
    expect(s.accuracy).toBeCloseTo(2 / 3);
  });

  it('accepts the right note up to the lookahead early, and ignores it before that', () => {
    const t = tracker([n(60, 0)], 0.6);
    expect(t.press(60, -1).result).toBe('early');
    expect(t.idx).toBe(0);
    expect(t.press(60, -0.59).result).toBe('correct');
  });

  it('an early press of the right note is not a mistake', () => {
    const t = tracker([n(60, 0)]);
    t.press(60, -2);
    t.press(60, 0);
    expect(t.summary().accuracy).toBe(1);
  });

  it('needs every note of a chord, in any order, and ignores a repeat of a satisfied note', () => {
    const t = tracker([n(60, 0), n(64, 0), n(67, 0)]);
    const first = t.press(67, 0);
    expect(first).toMatchObject({ result: 'correct', completed: false });
    expect(t.remaining()).toEqual([60, 64]);
    expect(t.press(67, 0).result).toBe('ignored');
    expect(t.press(60, 0)).toMatchObject({ result: 'correct', completed: false });
    expect(t.press(64, 0)).toMatchObject({ result: 'correct', completed: true });
    expect(t.done).toBe(true);
    expect(t.summary().clean).toBe(3);
  });

  it('treats both hands striking together as one group', () => {
    const notes: SongNote[] = [
      { midi: 64, start: 0, dur: 1, hand: 'R' },
      { midi: 48, start: 0, dur: 4, hand: 'L' },
    ];
    const t = tracker(notes);
    expect(t.current?.pitches).toEqual([48, 64]);
  });

  it('isWaiting is true only once the position has reached the next note', () => {
    const t = tracker([n(60, 2)]);
    expect(t.isWaiting(1.5)).toBe(false);
    expect(t.isWaiting(2)).toBe(true);
  });

  it('pitch-class matching accepts another octave', () => {
    const t = new WaitTracker(noteGroups([n(60, 0)]), 0.6, 'pitchClass');
    expect(t.press(72, 0).result).toBe('correct');
  });

  it('seek restarts counting from a loop range', () => {
    const t = tracker([n(60, 0), n(62, 1), n(64, 2), n(65, 3)]);
    t.press(60, 0);
    t.press(62, 1);
    t.seek(2, 4);
    expect(t.idx).toBe(2);
    expect(t.total).toBe(2);
    t.press(64, 2);
    t.press(65, 3);
    expect(t.summary()).toMatchObject({ clean: 2, total: 2, accuracy: 1 });
  });
});

describe('chord leniency (microphone mode)', () => {
  const groups = [{ beat: 0, notes: [], pitches: [60, 64, 67] }] as unknown as import('../core/song').NoteGroup[];
  it('normally needs every note of a chord', () => {
    const t = new WaitTracker(groups, 0.6);
    expect(t.press(60, 0)).toMatchObject({ result: 'correct', completed: false });
    expect(t.done).toBe(false);
  });
  it('with leniency one note of the chord is enough', () => {
    const t = new WaitTracker(groups, 0.6, 'exact', true);
    expect(t.press(64, 0)).toMatchObject({ result: 'correct', completed: true });
    expect(t.done).toBe(true);
  });
  it('still rejects notes that are not in the chord', () => {
    const t = new WaitTracker(groups, 0.6, 'exact', true);
    expect(t.press(61, 0)).toEqual({ result: 'wrong' });
  });
});
