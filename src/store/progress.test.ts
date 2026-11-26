import { describe, expect, it } from 'vitest';
import { addPractice, applyLessonResult, applyResult, computeStreak, dayKey, emptyProgress } from './progress';
import type { SessionResult } from '../engine/session';

const result = (over: Partial<SessionResult>): SessionResult => ({
  songId: 's', mode: 'play', hand: 'both', speed: 1, loop: false, total: 10, right: 9, early: 0, late: 0,
  missed: 1, wrong: 0, accuracy: 0.9, stars: 3, activeMs: 1000, ...over,
});

describe('song progress', () => {
  it('records the first run, marks it completed, and keeps the best per mode', () => {
    let p = applyResult(undefined, result({ accuracy: 0.7, stars: 1 }), 1000);
    expect(p.completed).toBe(true);
    expect(p.best.play?.accuracy).toBe(0.7);
    expect(p.plays).toBe(1);
    p = applyResult(p, result({ accuracy: 0.5, stars: 0 }), 2000);
    expect(p.best.play?.accuracy).toBe(0.7); // a worse run never replaces the best
    expect(p.plays).toBe(2);
    p = applyResult(p, result({ accuracy: 0.95, stars: 3 }), 3000);
    expect(p.best.play?.accuracy).toBe(0.95);
    expect(p.bestStars).toBe(3);
  });

  it('keeps wait-mode and play-along bests separately', () => {
    let p = applyResult(undefined, result({ mode: 'wait', accuracy: 1, stars: 3 }), 1);
    p = applyResult(p, result({ mode: 'play', accuracy: 0.8, stars: 2 }), 2);
    expect(p.best.wait?.accuracy).toBe(1);
    expect(p.best.play?.accuracy).toBe(0.8);
    expect(p.bestStars).toBe(3);
  });

  it('on an accuracy tie, the faster run is the best', () => {
    let p = applyResult(undefined, result({ accuracy: 0.9, speed: 0.6 }), 1);
    p = applyResult(p, result({ accuracy: 0.9, speed: 0.9 }), 2);
    expect(p.best.play?.speed).toBe(0.9);
  });

  it('listen mode, loops and empty runs are not scores', () => {
    const base = emptyProgress();
    expect(applyResult(base, result({ mode: 'listen' }), 1)).toEqual(base);
    expect(applyResult(base, result({ loop: true }), 1)).toEqual(base);
    expect(applyResult(base, result({ total: 0 }), 1)).toEqual(base);
  });

  it('a run under 60% earns no stars and does not complete the song', () => {
    const p = applyResult(undefined, result({ accuracy: 0.4, stars: 0 }), 1);
    expect(p.completed).toBe(false);
  });
});

describe('lessons', () => {
  it('passes at 60% and remembers the best score', () => {
    let p = applyLessonResult(undefined, 0.4, 1);
    expect(p.completed).toBe(false);
    p = applyLessonResult(p, 0.8, 2);
    expect(p.completed).toBe(true);
    expect(p.attempts).toBe(2);
    p = applyLessonResult(p, 0.5, 3);
    expect(p.completed).toBe(true);
    expect(p.bestScore).toBe(0.8);
  });
});

describe('streak and practice time', () => {
  const D = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };

  it('formats local date keys', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('accumulates seconds per day', () => {
    let log = addPractice({}, '2026-03-01', 30);
    log = addPractice(log, '2026-03-01', 45);
    expect(log['2026-03-01']).toBe(75);
    expect(addPractice(log, '2026-03-02', 0)).toBe(log);
  });

  it('counts consecutive days ending today', () => {
    const log = { '2026-03-01': 120, '2026-03-02': 600, '2026-03-03': 90 };
    expect(computeStreak(log, D('2026-03-03')).current).toBe(3);
  });

  it('keeps the streak alive until the end of today if you practised yesterday', () => {
    const log = { '2026-03-01': 120, '2026-03-02': 600 };
    expect(computeStreak(log, D('2026-03-03')).current).toBe(2);
  });

  it('a missed day resets the current streak but not the best', () => {
    const log = { '2026-03-01': 120, '2026-03-02': 120, '2026-03-03': 120, '2026-03-05': 120 };
    const s = computeStreak(log, D('2026-03-05'));
    expect(s.current).toBe(1);
    expect(s.best).toBe(3);
  });

  it('days under a minute do not count', () => {
    const log = { '2026-03-02': 59, '2026-03-03': 120 };
    expect(computeStreak(log, D('2026-03-03')).current).toBe(1);
  });

  it('works across month and year boundaries', () => {
    const log = { '2025-12-30': 120, '2025-12-31': 120, '2026-01-01': 120 };
    expect(computeStreak(log, D('2026-01-01')).current).toBe(3);
  });

  it('is zero with no practice', () => {
    expect(computeStreak({}, D('2026-03-03'))).toEqual({ current: 0, best: 0 });
  });
});
