// Pure answer-checking for the lesson steps (no DOM, no audio), so it is unit-testable.

import { pitchClass } from '../core/music';

export type Verdict = 'ok' | 'wrong' | 'done';

/** One note, any of several accepted pitches (optionally in any octave). */
export function judgeNote(accept: number[], midi: number, pitchClassOnly = false): 'done' | 'wrong' {
  const hit = pitchClassOnly ? accept.some((a) => pitchClass(a) === pitchClass(midi)) : accept.includes(midi);
  return hit ? 'done' : 'wrong';
}

/** Notes played one after another. A wrong key does not reset progress; it is just counted. */
export class SequenceTracker {
  index = 0;
  mistakes = 0;
  constructor(private notes: number[], private pitchClassOnly = false) {}
  get expected(): number | undefined { return this.notes[this.index]; }
  get complete() { return this.index >= this.notes.length; }
  press(midi: number): Verdict {
    if (this.complete) return 'done';
    const want = this.notes[this.index];
    const hit = this.pitchClassOnly ? pitchClass(want) === pitchClass(midi) : want === midi;
    if (!hit) { this.mistakes++; return 'wrong'; }
    this.index++;
    return this.complete ? 'done' : 'ok';
  }
}

/** A chord counts when every one of its notes is held down at the same moment. */
export class ChordTracker {
  held = new Set<number>();
  mistakes = 0;
  private done = false;
  constructor(private notes: number[]) {}
  down(midi: number): Verdict {
    this.held.add(midi);
    if (!this.notes.includes(midi)) { this.mistakes++; return 'wrong'; }
    if (this.notes.every((n) => this.held.has(n))) { this.done = true; return 'done'; }
    return 'ok';
  }
  up(midi: number) { this.held.delete(midi); }
  get complete() { return this.done; }
}

export interface RhythmResult {
  hits: number;
  expected: number;
  extras: number;
  early: number; // taps before the note
  late: number;
  passed: boolean;
}

/**
 * Match taps to the notes of a rhythm. Both lists are in beats from the first beat of the pattern.
 * Each expected onset takes the nearest unused tap within `tol` beats.
 */
export function judgeRhythm(expected: number[], taps: number[], tol = 0.3, passRatio = 0.75, maxExtras = 2): RhythmResult {
  const used = new Set<number>();
  let hits = 0, early = 0, late = 0;
  for (const e of expected) {
    let best = -1;
    let bestD = Infinity;
    taps.forEach((t, i) => {
      if (used.has(i)) return;
      const d = Math.abs(t - e);
      if (d <= tol && d < bestD) { best = i; bestD = d; }
    });
    if (best >= 0) {
      used.add(best);
      hits++;
      if (taps[best] < e - 0.1) early++;
      else if (taps[best] > e + 0.1) late++;
    }
  }
  const extras = taps.length - used.size;
  return { hits, expected: expected.length, extras, early, late, passed: expected.length > 0 && hits / expected.length >= passRatio && extras <= maxExtras };
}

/** Onsets (in beats) of a pattern of notes and rests. */
export function rhythmOnsets(pattern: { dur: number; rest?: boolean }[]): number[] {
  const out: number[] = [];
  let t = 0;
  for (const p of pattern) { if (!p.rest) out.push(t); t += p.dur; }
  return out;
}

export const rhythmLength = (pattern: { dur: number }[]) => pattern.reduce((a, p) => a + p.dur, 0);
