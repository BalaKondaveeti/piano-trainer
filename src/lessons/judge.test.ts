import { describe, expect, it } from 'vitest';
import { ChordTracker, judgeNote, judgeRhythm, rhythmLength, rhythmOnsets, SequenceTracker } from './judge';

describe('judgeNote', () => {
  it('accepts exact pitches or any octave', () => {
    expect(judgeNote([60], 60)).toBe('done');
    expect(judgeNote([60], 72)).toBe('wrong');
    expect(judgeNote([60], 72, true)).toBe('done');
    expect(judgeNote([60], 62, true)).toBe('wrong');
    expect(judgeNote([60, 72], 72)).toBe('done');
  });
});

describe('SequenceTracker', () => {
  it('walks through a sequence and reports done', () => {
    const t = new SequenceTracker([60, 62, 64]);
    expect(t.press(60)).toBe('ok');
    expect(t.press(62)).toBe('ok');
    expect(t.press(64)).toBe('done');
    expect(t.complete).toBe(true);
    expect(t.mistakes).toBe(0);
  });
  it('counts wrong keys without resetting progress', () => {
    const t = new SequenceTracker([60, 62, 64]);
    t.press(60);
    expect(t.press(61)).toBe('wrong');
    expect(t.expected).toBe(62);
    expect(t.press(62)).toBe('ok');
    expect(t.mistakes).toBe(1);
  });
  it('can ignore octaves', () => {
    const t = new SequenceTracker([60, 64], true);
    expect(t.press(48)).toBe('ok');
    expect(t.press(76)).toBe('done');
  });
});

describe('ChordTracker', () => {
  it('needs every note held at once', () => {
    const c = new ChordTracker([48, 52, 55]);
    expect(c.down(48)).toBe('ok');
    expect(c.down(52)).toBe('ok');
    c.up(48);
    expect(c.down(55)).toBe('ok'); // 48 was released: not complete
    expect(c.complete).toBe(false);
    expect(c.down(48)).toBe('done');
    expect(c.complete).toBe(true);
  });
  it('flags notes that are not in the chord', () => {
    const c = new ChordTracker([48, 52, 55]);
    expect(c.down(49)).toBe('wrong');
    expect(c.mistakes).toBe(1);
  });
});

describe('judgeRhythm', () => {
  const quarters = [0, 1, 2, 3];
  it('passes accurate taps', () => {
    const r = judgeRhythm(quarters, [0.02, 1.05, 1.97, 3.1]);
    expect(r).toMatchObject({ hits: 4, extras: 0, passed: true });
  });
  it('fails when taps are far off or missing', () => {
    expect(judgeRhythm(quarters, [0, 1]).passed).toBe(false);
    expect(judgeRhythm(quarters, [0.5, 1.5, 2.5, 3.5]).hits).toBe(0);
  });
  it('tolerates one miss out of four? no: 75% needs three of four', () => {
    expect(judgeRhythm(quarters, [0, 1, 2]).passed).toBe(true);
    expect(judgeRhythm(quarters, [0, 1]).passed).toBe(false);
  });
  it('penalises button mashing', () => {
    const r = judgeRhythm(quarters, [0, 0.2, 0.4, 0.6, 1, 2, 3]);
    expect(r.extras).toBeGreaterThan(2);
    expect(r.passed).toBe(false);
  });
  it('does not let one tap satisfy two notes', () => {
    expect(judgeRhythm([0, 0.25], [0.1]).hits).toBe(1);
  });
  it('reports early and late taps', () => {
    const r = judgeRhythm(quarters, [-0.2, 1.2, 2, 3]);
    expect(r.early).toBe(1);
    expect(r.late).toBe(1);
  });
});

describe('rhythm patterns', () => {
  it('turns rests into silent gaps', () => {
    const p = [{ dur: 1 }, { dur: 1 }, { dur: 1, rest: true }, { dur: 1 }];
    expect(rhythmOnsets(p)).toEqual([0, 1, 3]);
    expect(rhythmLength(p)).toBe(4);
  });
});
