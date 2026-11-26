// Play-along scoring: match each key press to the nearest unplayed note of the same pitch.
//
//   |timing error| <= rightMs  -> "right"   (full credit)
//   <= hitMs, pressed early    -> "early"   (partial credit)
//   <= hitMs, pressed late     -> "late"    (partial credit)
//   no matching note in range  -> "wrong"   (an extra / wrong note, counts against you)
//   note never played          -> "missed"
//
// accuracy = credit earned / (notes in the song + wrong presses)

import type { Hand, SongNote } from '../core/song';
import { beatsToMs } from '../core/song';
import { pitchClass } from '../core/music';

export type Judgement = 'right' | 'early' | 'late' | 'wrong' | 'missed';

export interface ScoreConfig {
  rightMs: number;
  hitMs: number;
  partialCredit: number;
  pitchMatch: 'exact' | 'pitchClass'; // microphones sometimes land an octave off
  chordLeniency: boolean; // microphones hear one note of a chord: hitting any of them counts for all
}

export const DEFAULT_SCORE_CONFIG: ScoreConfig = {
  rightMs: 100,
  hitMs: 250,
  partialCredit: 0.6,
  pitchMatch: 'exact',
  chordLeniency: false,
};

export type ExpectedState = 'pending' | 'right' | 'early' | 'late' | 'missed';

export interface ExpectedNote {
  index: number; // index into song.notes
  midi: number;
  beat: number;
  hand: Hand;
  state: ExpectedState;
  deltaMs?: number;
}

export interface PressResult {
  judgement: Judgement;
  note?: ExpectedNote;
  deltaMs?: number;
}

export interface ScoreSummary {
  total: number;
  right: number;
  early: number;
  late: number;
  missed: number;
  wrong: number;
  credit: number;
  accuracy: number; // 0..1
  stars: 0 | 1 | 2 | 3;
}

export function starsFor(accuracy: number): 0 | 1 | 2 | 3 {
  if (accuracy >= 0.9) return 3;
  if (accuracy >= 0.75) return 2;
  if (accuracy >= 0.6) return 1;
  return 0;
}

export class PlayAlongScorer {
  readonly expected: ExpectedNote[];
  private wrong = 0;
  private firstPending = 0;
  readonly cfg: ScoreConfig;

  constructor(
    notes: { note: SongNote; index: number }[],
    private bpm: number,
    private speed: number,
    cfg: Partial<ScoreConfig> = {},
  ) {
    this.cfg = { ...DEFAULT_SCORE_CONFIG, ...cfg };
    this.expected = notes
      .map(({ note, index }) => ({ index, midi: note.midi, beat: note.start, hand: note.hand, state: 'pending' as ExpectedState }))
      .sort((a, b) => a.beat - b.beat || a.midi - b.midi);
  }

  private ms(beats: number) {
    return beatsToMs(beats, this.bpm, this.speed);
  }

  private pitchOk(pressed: number, expected: number) {
    return this.cfg.pitchMatch === 'exact' ? pressed === expected : pitchClass(pressed) === pitchClass(expected);
  }

  private judge(deltaMs: number): Judgement {
    if (Math.abs(deltaMs) <= this.cfg.rightMs) return 'right';
    return deltaMs < 0 ? 'early' : 'late';
  }

  /** A key went down while the song was at `pos` beats. */
  press(midi: number, pos: number): PressResult {
    let best: ExpectedNote | undefined;
    let bestAbs = Infinity;
    for (let i = this.firstPending; i < this.expected.length; i++) {
      const e = this.expected[i];
      const dt = this.ms(pos - e.beat);
      if (dt < -this.cfg.hitMs) break; // sorted by beat: everything after is even further in the future
      if (e.state !== 'pending' || !this.pitchOk(midi, e.midi)) continue;
      if (dt > this.cfg.hitMs) continue;
      if (Math.abs(dt) < bestAbs) {
        bestAbs = Math.abs(dt);
        best = e;
      }
    }
    if (!best) {
      this.wrong++;
      return { judgement: 'wrong' };
    }
    const deltaMs = this.ms(pos - best.beat);
    const j = this.judge(deltaMs) as 'right' | 'early' | 'late';
    this.mark(best, j, deltaMs);
    if (this.cfg.chordLeniency) {
      for (const e of this.expected) {
        if (e !== best && e.state === 'pending' && Math.abs(e.beat - best.beat) < 1e-6) this.mark(e, j, deltaMs);
      }
    }
    this.skipResolved();
    return { judgement: j, note: best, deltaMs };
  }

  private mark(e: ExpectedNote, state: 'right' | 'early' | 'late', deltaMs: number) {
    e.state = state;
    e.deltaMs = deltaMs;
  }

  private skipResolved() {
    while (this.firstPending < this.expected.length && this.expected[this.firstPending].state !== 'pending') this.firstPending++;
  }

  /** Song position moved on to `pos`: anything too far in the past is now a miss. Returns the newly missed notes. */
  advance(pos: number): ExpectedNote[] {
    const missed: ExpectedNote[] = [];
    for (let i = this.firstPending; i < this.expected.length; i++) {
      const e = this.expected[i];
      if (this.ms(pos - e.beat) <= this.cfg.hitMs) break;
      if (e.state === 'pending') {
        e.state = 'missed';
        missed.push(e);
      }
    }
    this.skipResolved();
    return missed;
  }

  /** Mark everything still pending as missed (end of the song). */
  finish(): ExpectedNote[] {
    const missed: ExpectedNote[] = [];
    for (const e of this.expected) {
      if (e.state === 'pending') {
        e.state = 'missed';
        missed.push(e);
      }
    }
    this.firstPending = this.expected.length;
    return missed;
  }

  summary(): ScoreSummary {
    let right = 0, early = 0, late = 0, missed = 0;
    for (const e of this.expected) {
      if (e.state === 'right') right++;
      else if (e.state === 'early') early++;
      else if (e.state === 'late') late++;
      else if (e.state === 'missed') missed++;
    }
    const total = this.expected.length;
    const credit = right + (early + late) * this.cfg.partialCredit;
    const denom = total + this.wrong;
    const accuracy = denom === 0 ? 0 : credit / denom;
    return { total, right, early, late, missed, wrong: this.wrong, credit, accuracy, stars: starsFor(accuracy) };
  }
}
