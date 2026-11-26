// PracticeSession: the heart of the app. Pure logic, no DOM and no audio - it is driven by `tick(now)`
// and `press(midi, timestamp)` with timestamps in milliseconds, so every behaviour is unit-testable
// with a fake clock. The audio layer asks it what to schedule via `drainScheduled`.

import type { Hand, HandSel, NoteGroup, Song, SongNote } from '../core/song';
import {
  beatsPerMeasure, clickInterval, lengthBeats, msToBeats, noteGroups, requiredNotes,
} from '../core/song';
import { PlayAlongScorer, type Judgement, type ScoreConfig, type ScoreSummary, type ExpectedNote } from './scorer';
import { WaitTracker } from './waitTracker';

// follow: the song scrolls and lights the keys at your pace, nothing is judged (needs no input at all)
export type Mode = 'follow' | 'wait' | 'play' | 'listen';
export type SessionState = 'ready' | 'running' | 'paused' | 'finished';
export type NoteStatus = 'pending' | 'right' | 'early' | 'late' | 'missed' | 'backing';

export interface LoopRange {
  from: number; // 1-based measure, inclusive
  to: number; // 1-based measure, inclusive
}

export interface SessionConfig {
  song: Song;
  mode: Mode;
  hand: HandSel; // which hand(s) the learner plays (in listen mode: which hand(s) you hear)
  speed: number; // 0.5 .. 1
  loop?: LoopRange | null;
  metronome: boolean;
  countIn: boolean;
  backing: boolean; // the app plays the hand the learner is not practising
  hearNotes?: boolean; // follow mode: also play the learner's own hand(s) out loud
  waitLookaheadBeats?: number;
  inputOffsetMs?: number; // subtract from key-press timestamps (Bluetooth / USB delay compensation)
  score?: Partial<ScoreConfig>;
  pitchMatch?: 'exact' | 'pitchClass';
}

export interface ScheduledEvent {
  kind: 'note' | 'click';
  midi?: number;
  velocity?: number;
  hand?: Hand;
  delayMs: number;
  durMs?: number;
  accent?: boolean;
}

export interface PressOutcome {
  status: 'good' | 'bad' | 'neutral';
  judgement?: Judgement;
  deltaMs?: number;
  noteIndex?: number;
  completedGroup?: boolean;
}

export interface SessionResult {
  songId: string;
  mode: Mode;
  hand: HandSel;
  speed: number;
  loop: boolean;
  total: number;
  right: number;
  early: number;
  late: number;
  missed: number;
  wrong: number;
  accuracy: number; // 0..1
  stars: 0 | 1 | 2 | 3;
  activeMs: number;
}

export interface SessionHooks {
  onJudge?: (noteIndex: number | undefined, judgement: Judgement, deltaMs?: number) => void;
  onFinish?: (result: SessionResult) => void;
  onLoop?: (passSummary: SessionResult) => void;
}

const MAX_DT_MS = 100; // a stalled tab must not teleport the song forward
const END_TAIL_BEATS = 0.75;

export class PracticeSession {
  readonly song: Song;
  state: SessionState = 'ready';
  pos = 0; // beats
  activeMs = 0;
  waiting = false;
  passes: SessionResult[] = [];

  private cfg: SessionConfig;
  private bpm: number;
  private rate: number; // beats per ms
  private barBeats: number;
  private songEnd: number;
  private startBeat = 0;
  private loopStart = 0;
  private loopEnd = Infinity;
  private lastTick = 0;
  private interval: number;

  private required: { note: SongNote; index: number }[] = [];
  private indexOf = new Map<SongNote, number>();
  private groupOfIndex = new Map<number, number>();
  private wait?: WaitTracker;
  private scorer?: PlayAlongScorer;
  private expectedByIndex = new Map<number, ExpectedNote>();

  private soundNotes: SongNote[] = [];
  private soundIdx = 0;
  private clickNext = 0;
  private soundHands = new Set<Hand>();
  private hooks: SessionHooks;

  constructor(cfg: SessionConfig, hooks: SessionHooks = {}) {
    this.cfg = { inputOffsetMs: 0, waitLookaheadBeats: 0.6, ...cfg };
    this.song = cfg.song;
    this.hooks = hooks;
    this.bpm = cfg.song.tempo;
    this.rate = (this.bpm * cfg.speed) / 60000;
    this.barBeats = beatsPerMeasure(cfg.song);
    this.songEnd = lengthBeats(cfg.song);
    this.interval = clickInterval(cfg.song);
    cfg.song.notes.forEach((n, i) => this.indexOf.set(n, i));

    if (cfg.loop) {
      const from = Math.max(1, Math.min(cfg.loop.from, cfg.song.measures));
      const to = Math.max(from, Math.min(cfg.loop.to, cfg.song.measures));
      this.loopStart = (from - 1) * this.barBeats;
      this.loopEnd = to * this.barBeats;
      this.startBeat = this.loopStart;
    }

    // Which notes does the learner play, which does the app play?
    const inRange = (n: SongNote) => n.start >= this.startBeat - 1e-9 && n.start < this.loopEnd - 1e-9;
    if (cfg.mode === 'listen') {
      for (const h of cfg.hand === 'both' ? (['R', 'L'] as Hand[]) : [cfg.hand]) this.soundHands.add(h);
    } else if (cfg.mode === 'follow') {
      // Nothing to judge. The app may play the other hand, and optionally the learner's own hand too.
      if (cfg.hearNotes) for (const h of cfg.hand === 'both' ? (['R', 'L'] as Hand[]) : [cfg.hand]) this.soundHands.add(h);
      if (cfg.backing && cfg.hand !== 'both') this.soundHands.add(cfg.hand === 'R' ? 'L' : 'R');
    } else {
      this.required = requiredNotes(cfg.song, cfg.hand)
        .filter(inRange)
        .map((note) => ({ note, index: this.indexOf.get(note)! }));
      if (cfg.backing && cfg.hand !== 'both') this.soundHands.add(cfg.hand === 'R' ? 'L' : 'R');
    }
    this.soundNotes = cfg.song.notes.filter((n) => this.soundHands.has(n.hand));

    this.buildTrackers();
    this.pos = this.startBeat - this.leadIn();
  }

  // ---- setup ----------------------------------------------------------------------------

  private leadIn() {
    return this.cfg.countIn ? this.barBeats : 2;
  }

  private buildTrackers() {
    this.expectedByIndex.clear();
    this.groupOfIndex.clear();
    if (this.cfg.mode === 'wait') {
      const groups = noteGroups(this.required.map((r) => r.note));
      this.wait = new WaitTracker(groups, this.cfg.waitLookaheadBeats, this.cfg.pitchMatch ?? 'exact', !!this.cfg.score?.chordLeniency);
      this.wait.seek(this.startBeat, this.loopEnd);
      groups.forEach((g, gi) => g.notes.forEach((n) => this.groupOfIndex.set(this.indexOf.get(n)!, gi)));
    } else if (this.cfg.mode === 'play') {
      this.scorer = new PlayAlongScorer(this.required, this.bpm, this.cfg.speed, {
        pitchMatch: this.cfg.pitchMatch ?? 'exact',
        ...this.cfg.score,
      });
      for (const e of this.scorer.expected) this.expectedByIndex.set(e.index, e);
    }
  }

  private resetPointers(fromBeat: number) {
    this.soundIdx = this.soundNotes.findIndex((n) => n.start >= fromBeat - 1e-6);
    if (this.soundIdx < 0) this.soundIdx = this.soundNotes.length;
    this.clickNext = Math.ceil(fromBeat / this.interval - 1e-9);
  }

  // ---- transport ------------------------------------------------------------------------

  start(now: number) {
    this.state = 'running';
    this.lastTick = now;
    this.activeMs = 0;
    this.pos = this.startBeat - this.leadIn();
    this.passes = [];
    this.buildTrackers();
    this.resetPointers(this.pos);
  }

  pause(now: number) {
    if (this.state !== 'running') return;
    this.tick(now);
    this.state = 'paused';
    this.resetPointers(this.pos); // the audio layer cancels anything already scheduled
  }

  resume(now: number) {
    if (this.state !== 'paused') return;
    this.state = 'running';
    this.lastTick = now;
  }

  /** Restart from the beginning (or the loop start). */
  restart(now: number) {
    this.start(now);
  }

  private positionLimit(): number {
    return this.cfg.mode === 'wait' && this.wait ? this.wait.limit() : Infinity;
  }

  tick(now: number) {
    if (this.state !== 'running') return;
    const dt = Math.min(Math.max(now - this.lastTick, 0), MAX_DT_MS);
    this.lastTick = now;
    this.activeMs += dt;

    let np = this.pos + dt * this.rate;
    const lim = this.positionLimit();
    if (np > lim) np = Math.max(this.pos, lim);
    this.waiting = this.cfg.mode === 'wait' && !!this.wait && this.wait.isWaiting(np) && np >= lim - 1e-9;

    if (this.loopEnd !== Infinity && np >= this.loopEnd) {
      this.pos = np;
      this.wrapLoop(np - this.loopEnd);
      return;
    }
    this.pos = np;

    if (this.scorer) {
      for (const e of this.scorer.advance(this.pos)) this.hooks.onJudge?.(e.index, 'missed', undefined);
    }

    const finished =
      this.loopEnd === Infinity &&
      this.pos >= this.songEnd + END_TAIL_BEATS &&
      (this.cfg.mode !== 'wait' || (this.wait?.done ?? true));
    if (finished) this.finish();
  }

  private wrapLoop(overshoot: number) {
    if (this.scorer) {
      this.scorer.finish();
    }
    const pass = this.buildResult(true);
    this.passes.push(pass);
    this.hooks.onLoop?.(pass);
    this.buildTrackers();
    this.pos = this.loopStart + overshoot;
    this.resetPointers(this.loopStart);
  }

  private finish() {
    if (this.scorer) {
      for (const e of this.scorer.finish()) this.hooks.onJudge?.(e.index, 'missed', undefined);
    }
    this.state = 'finished';
    this.hooks.onFinish?.(this.buildResult(false));
  }

  /** Song position (beats) at a given timestamp, assuming steady motion since the last tick. */
  positionAt(ts: number): number {
    if (this.state !== 'running') return this.pos;
    const p = this.pos + (ts - this.lastTick) * this.rate;
    return Math.min(p, this.positionLimit());
  }

  // ---- input ----------------------------------------------------------------------------

  press(midi: number, ts: number): PressOutcome {
    if (this.state !== 'running' || this.cfg.mode === 'listen' || this.cfg.mode === 'follow') return { status: 'neutral' };
    const t = ts - (this.cfg.inputOffsetMs ?? 0);
    const p = this.positionAt(t);

    if (this.cfg.mode === 'wait' && this.wait) {
      const r = this.wait.press(midi, p);
      if (r.result === 'correct') {
        const idx = this.indexOf.get(r.group.notes.find((n) => n.midi === midi) ?? r.group.notes[0])!;
        this.hooks.onJudge?.(idx, 'right', undefined);
        return { status: 'good', judgement: 'right', noteIndex: idx, completedGroup: r.completed };
      }
      if (r.result === 'wrong') {
        this.hooks.onJudge?.(undefined, 'wrong', undefined);
        return { status: 'bad', judgement: 'wrong' };
      }
      return { status: 'neutral' };
    }

    if (this.scorer) {
      const r = this.scorer.press(midi, p);
      this.hooks.onJudge?.(r.note?.index, r.judgement, r.deltaMs);
      return {
        status: r.judgement === 'wrong' ? 'bad' : 'good',
        judgement: r.judgement,
        deltaMs: r.deltaMs,
        noteIndex: r.note?.index,
      };
    }
    return { status: 'neutral' };
  }

  // ---- what to play / draw ---------------------------------------------------------------

  /** Notes and clicks that should sound within the next `lookaheadMs`, each with a delay from `now`. */
  drainScheduled(now: number, lookaheadMs: number): ScheduledEvent[] {
    if (this.state !== 'running') return [];
    const p0 = this.positionAt(now);
    let horizon = p0 + this.rate * lookaheadMs;
    horizon = Math.min(horizon, this.positionLimit(), this.loopEnd - 1e-6);
    const events: ScheduledEvent[] = [];

    while (this.soundIdx < this.soundNotes.length && this.soundNotes[this.soundIdx].start <= horizon + 1e-9) {
      const n = this.soundNotes[this.soundIdx++];
      events.push({
        kind: 'note',
        midi: n.midi,
        hand: n.hand,
        velocity: 0.7,
        delayMs: Math.max(0, (n.start - p0) / this.rate),
        durMs: (n.dur / this.rate) * 0.97,
      });
    }
    const clickEnd = Math.min(horizon, this.songEnd - 1e-6, this.loopEnd - 1e-6);
    while (this.clickNext * this.interval <= clickEnd + 1e-9) {
      const beat = this.clickNext * this.interval;
      this.clickNext++;
      const inCountIn = beat < this.startBeat - 1e-9;
      if (inCountIn ? !this.cfg.countIn : !this.cfg.metronome) continue;
      const barPos = beat / this.barBeats;
      events.push({
        kind: 'click',
        accent: Math.abs(barPos - Math.round(barPos)) < 1e-6,
        delayMs: Math.max(0, (beat - p0) / this.rate),
      });
    }
    return events;
  }

  status(noteIndex: number): NoteStatus {
    if (this.cfg.mode === 'follow' || this.cfg.mode === 'listen') {
      // The hand being practised (or heard) is drawn in full colour, the other one dimmed.
      const n = this.song.notes[noteIndex];
      return this.cfg.hand === 'both' || n.hand === this.cfg.hand ? 'pending' : 'backing';
    }
    if (this.cfg.mode === 'wait' && this.wait) {
      const gi = this.groupOfIndex.get(noteIndex);
      if (gi === undefined) return this.cfg.mode === 'wait' ? 'backing' : 'pending';
      const groupBeat = this.wait.groups[gi]?.beat ?? 0;
      return gi < this.wait.idx && groupBeat >= this.startBeat - 1e-9 ? 'right' : 'pending';
    }
    const e = this.expectedByIndex.get(noteIndex);
    if (!e) return 'backing';
    return e.state;
  }

  /** Pitches the learner must still play right now (wait mode), for hints. */
  waitingFor(): number[] {
    return this.wait && this.waiting ? this.wait.remaining() : [];
  }

  /** Keys to highlight as "play me next" (wait mode): the pending notes once they are about to arrive. */
  hintPitches(windowBeats = 1): number[] {
    const g = this.wait?.current;
    if (!g || this.state !== 'running') return [];
    return g.beat - this.pos <= windowBeats ? this.wait!.remaining() : [];
  }

  /** The group the song is currently holding for (wait mode). */
  currentGroup(): NoteGroup | undefined {
    return this.wait?.current;
  }

  summary(): ScoreSummary | undefined {
    return this.scorer?.summary();
  }

  private buildResult(isLoopPass: boolean): SessionResult {
    const base = {
      songId: this.song.id,
      mode: this.cfg.mode,
      hand: this.cfg.hand,
      speed: this.cfg.speed,
      loop: !!this.cfg.loop,
      activeMs: this.activeMs,
    };
    if (this.cfg.mode === 'wait' && this.wait) {
      const s = this.wait.summary();
      return {
        ...base, total: s.total, right: s.clean, early: 0, late: 0, missed: s.total - s.clean, wrong: s.wrong,
        accuracy: s.accuracy, stars: s.stars,
      };
    }
    if (this.scorer) {
      if (isLoopPass) this.scorer.finish();
      const s = this.scorer.summary();
      return { ...base, total: s.total, right: s.right, early: s.early, late: s.late, missed: s.missed, wrong: s.wrong, accuracy: s.accuracy, stars: s.stars };
    }
    return { ...base, total: 0, right: 0, early: 0, late: 0, missed: 0, wrong: 0, accuracy: 0, stars: 0 };
  }

  result(): SessionResult {
    return this.buildResult(false);
  }

  get config(): Readonly<SessionConfig> {
    return this.cfg;
  }

  get loopBeats(): { start: number; end: number } | null {
    return this.cfg.loop ? { start: this.loopStart, end: this.loopEnd } : null;
  }

  get beatMs() {
    return 1 / this.rate;
  }

  /** Convenience for the UI: milliseconds of song-time for a beat distance. */
  beatsToRealMs(beats: number) {
    return beats / this.rate;
  }

  realMsToBeats(ms: number) {
    return msToBeats(ms, this.bpm, this.cfg.speed);
  }
}
