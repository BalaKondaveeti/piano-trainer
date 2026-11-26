// Wait mode: the song scrolls at tempo until the next required note arrives, then holds there until
// the learner plays it. A press counts once the note is within `lookaheadBeats` of arriving.

import type { NoteGroup } from '../core/song';
import { pitchClass } from '../core/music';
import { starsFor } from './scorer';

export type WaitPressResult =
  | { result: 'correct'; completed: boolean; group: NoteGroup }
  | { result: 'wrong' }
  | { result: 'early' } // right note, but far too soon: ignored without penalty
  | { result: 'ignored' }; // repeated press of a note already satisfied, or nothing left to play

export interface WaitSummary {
  total: number; // notes
  clean: number; // notes in groups completed without any wrong press first
  wrong: number; // wrong presses
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
}

export class WaitTracker {
  idx = 0;
  private firstIdx = 0;
  private satisfied = new Set<number>(); // pitches satisfied in the current group
  private dirty = false;
  private clean = 0;
  private wrong = 0;
  private completedGroups = 0;
  private rangeEnd = Infinity;

  constructor(
    readonly groups: NoteGroup[],
    readonly lookaheadBeats = 0.6,
    private pitchMatch: 'exact' | 'pitchClass' = 'exact',
    /** Microphone mode: it hears one note of a chord, so any note of the group completes the group. */
    private chordLeniency = false,
  ) {}

  /** Number of notes the learner has to play (within the current loop range, if any). */
  get total(): number {
    let n = 0;
    for (let i = this.firstIdx; i < this.groups.length && this.groups[i].beat < this.rangeEnd - 1e-9; i++) n += this.groups[i].notes.length;
    return n;
  }

  get current(): NoteGroup | undefined {
    return this.groups[this.idx];
  }

  get done() {
    return this.idx >= this.groups.length;
  }

  /** Pitches of the current group the learner has not played yet. */
  remaining(): number[] {
    const g = this.current;
    if (!g) return [];
    return g.pitches.filter((p) => !this.satisfied.has(p));
  }

  /** The song position may not move past this beat until the current group is played. */
  limit(): number {
    return this.current ? this.current.beat : Infinity;
  }

  isWaiting(pos: number): boolean {
    return !!this.current && pos >= this.current.beat - 1e-9;
  }

  private matchIn(g: NoteGroup, midi: number): number | undefined {
    if (this.pitchMatch === 'exact') return g.pitches.includes(midi) ? midi : undefined;
    return g.pitches.find((p) => pitchClass(p) === pitchClass(midi) && !this.satisfied.has(p));
  }

  press(midi: number, pos: number): WaitPressResult {
    const g = this.current;
    if (!g) return { result: 'ignored' };
    const hit = this.matchIn(g, midi);
    if (hit === undefined) {
      this.wrong++;
      this.dirty = true;
      return { result: 'wrong' };
    }
    if (pos < g.beat - this.lookaheadBeats) return { result: 'early' };
    if (this.satisfied.has(hit)) return { result: 'ignored' };
    this.satisfied.add(hit);
    if (this.satisfied.size >= g.pitches.length || this.chordLeniency) {
      if (!this.dirty) this.clean += g.notes.length;
      this.completedGroups++;
      this.idx++;
      this.satisfied = new Set();
      this.dirty = false;
      return { result: 'correct', completed: true, group: g };
    }
    return { result: 'correct', completed: false, group: g };
  }

  /** Jump to the first group at or after `beat` and start counting afresh (used when looping). */
  seek(beat: number, endBeat = Infinity) {
    this.idx = this.groups.findIndex((g) => g.beat >= beat - 1e-9);
    if (this.idx < 0) this.idx = this.groups.length;
    this.firstIdx = this.idx;
    this.rangeEnd = endBeat;
    this.satisfied = new Set();
    this.dirty = false;
    this.clean = 0;
    this.wrong = 0;
    this.completedGroups = 0;
  }

  summary(): WaitSummary {
    const accuracy = this.total === 0 ? 0 : this.clean / this.total;
    return { total: this.total, clean: this.clean, wrong: this.wrong, accuracy, stars: starsFor(accuracy) };
  }

  /** Index of the group at position `idx`, and how many are finished - for progress display. */
  progress() {
    return { done: this.completedGroups, of: this.groups.length - this.firstIdx };
  }
}
