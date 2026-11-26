// Pure helpers for progress, practice minutes and streaks, so they can be tested without a browser.

import type { SessionResult } from '../engine/session';

export interface BestRun {
  accuracy: number; // 0..1
  stars: 0 | 1 | 2 | 3;
  speed: number;
  at: number;
}

export interface SongProgress {
  plays: number; // completed full runs (wait or play-along)
  bestStars: 0 | 1 | 2 | 3;
  completed: boolean; // at least one star in some mode
  learned?: boolean; // the learner marked it as one they can play (Follow mode has no score to earn)
  lastPlayed: number;
  best: { wait?: BestRun; play?: BestRun };
}

export const emptyProgress = (): SongProgress => ({ plays: 0, bestStars: 0, completed: false, lastPlayed: 0, best: {} });

const better = (a: BestRun | undefined, b: BestRun) =>
  !a || b.accuracy > a.accuracy + 1e-9 || (Math.abs(b.accuracy - a.accuracy) < 1e-9 && b.speed > a.speed) ? b : a;

/** Fold a finished run into the song's progress. Listen mode and loop practice never count as scores. */
export function applyResult(prev: SongProgress | undefined, r: SessionResult, now: number): SongProgress {
  const p: SongProgress = prev ? { ...prev, best: { ...prev.best } } : emptyProgress();
  if (r.mode === 'listen' || r.mode === 'follow' || r.loop || r.total === 0) return p;
  const run: BestRun = { accuracy: r.accuracy, stars: r.stars, speed: r.speed, at: now };
  const key = r.mode === 'wait' ? 'wait' : 'play';
  p.best[key] = better(p.best[key], run);
  p.plays += 1;
  p.lastPlayed = now;
  p.bestStars = Math.max(p.best.wait?.stars ?? 0, p.best.play?.stars ?? 0) as 0 | 1 | 2 | 3;
  p.completed = p.bestStars >= 1;
  return p;
}

export interface LessonProgress {
  completed: boolean;
  bestScore: number; // 0..1 fraction of first-try-correct answers
  attempts: number;
  completedAt?: number;
}

export function applyLessonResult(prev: LessonProgress | undefined, score: number, now: number, passMark = 0.6): LessonProgress {
  const attempts = (prev?.attempts ?? 0) + 1;
  const bestScore = Math.max(prev?.bestScore ?? 0, score);
  const completed = (prev?.completed ?? false) || score >= passMark;
  return { completed, bestScore, attempts, completedAt: completed ? prev?.completedAt ?? now : undefined };
}

// ---- practice time & streak -----------------------------------------------------------------

export type PracticeLog = Record<string, number>; // 'YYYY-MM-DD' (local) -> seconds practised

export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addPractice(log: PracticeLog, key: string, seconds: number): PracticeLog {
  if (seconds <= 0) return log;
  return { ...log, [key]: (log[key] ?? 0) + seconds };
}

const MIN_STREAK_SECONDS = 60; // a day counts once you have practised for a minute

export function computeStreak(log: PracticeLog, today: Date, minSeconds = MIN_STREAK_SECONDS): { current: number; best: number } {
  const active = (d: Date) => (log[dayKey(d)] ?? 0) >= minSeconds;
  const step = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };
  // Current streak: count back from today, or from yesterday if you have not practised yet today.
  let cursor = active(today) ? today : step(today, -1);
  let current = 0;
  while (active(cursor)) {
    current++;
    cursor = step(cursor, -1);
  }
  // Best streak ever.
  const days = Object.keys(log).filter((k) => log[k] >= minSeconds).sort();
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of days) {
    const [y, m, d] = k.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    run = prev && dayKey(step(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = date;
  }
  return { current, best: Math.max(best, current) };
}

export const minutesOn = (log: PracticeLog, key: string) => Math.floor((log[key] ?? 0) / 60);

export const isSongDone = (p: SongProgress | undefined): boolean => !!p && (p.completed || !!p.learned);
