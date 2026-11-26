// PracticeController glues the pure session to the outside world: it owns the animation-frame loop, the
// audio look-ahead scheduler and the input subscription. The key-to-sound path (handleInput) is
// deliberately synchronous: nothing awaits between a key event and AudioEngine.noteOn().

import type { InputBus, InputEvent, NoteEvent } from '../input/bus';
import type { PressStatus } from '../views/keyboard';
import { PracticeSession, type PressOutcome } from './session';

export interface AudioLike {
  unlock(): unknown;
  noteOn(midi: number, velocity: number): void;
  noteOff(midi: number): void;
  setSustain(down: boolean): void;
  playScheduled(midi: number, velocity: number, delayMs: number, durMs: number): void;
  click(accent: boolean, delayMs: number): void;
  cancelScheduled(): void;
}

export interface ControllerSettings {
  appSoundForMidi: boolean;
  micLatencyMs: number;
}

export interface Toast {
  text: string;
  status: 'good' | 'bad' | 'neutral' | 'early';
  at: number;
}

const SCHEDULER_MS = 25;
const LOOKAHEAD_MS = 130;

export class PracticeController {
  session: PracticeSession | null = null;
  readonly live = new Map<number, PressStatus>(); // keys currently held by the learner
  toast: Toast | null = null;
  lastInput: { source: NoteEvent['source']; at: number } | null = null;

  private frameSubs = new Set<(now: number) => void>();
  private changeSubs = new Set<() => void>();
  private unsubBus: (() => void) | null = null;
  private raf = 0;
  private schedTimer: ReturnType<typeof setInterval> | null = null;
  private reportedMs = 0;
  private visHandler = () => {
    if (document.hidden) this.pause();
  };

  constructor(
    private audio: AudioLike,
    private bus: InputBus,
    private getSettings: () => ControllerSettings,
    private onPracticeSeconds: (s: number) => void = () => {},
    private nowFn: () => number = () => performance.now(),
  ) {}

  // ---- lifecycle ------------------------------------------------------------------------

  attach() {
    this.unsubBus = this.bus.subscribe((e) => this.handleInput(e));
    document.addEventListener('visibilitychange', this.visHandler);
    const frame = () => {
      const t = this.nowFn();
      this.session?.tick(t);
      this.flushPractice(false);
      for (const fn of this.frameSubs) fn(t);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
    this.schedTimer = setInterval(() => this.schedule(), SCHEDULER_MS);
  }

  detach() {
    this.unsubBus?.();
    this.unsubBus = null;
    document.removeEventListener('visibilitychange', this.visHandler);
    cancelAnimationFrame(this.raf);
    if (this.schedTimer) clearInterval(this.schedTimer);
    this.schedTimer = null;
    this.flushPractice(true);
    this.audio.cancelScheduled();
    this.live.clear();
  }

  setSession(s: PracticeSession | null) {
    this.flushPractice(true);
    this.audio.cancelScheduled();
    this.session = s;
    this.reportedMs = 0;
    this.live.clear();
    this.toast = null;
    this.emitChange();
  }

  subscribeFrames(fn: (now: number) => void) {
    this.frameSubs.add(fn);
    return () => { this.frameSubs.delete(fn); };
  }

  subscribeChange(fn: () => void) {
    this.changeSubs.add(fn);
    return () => { this.changeSubs.delete(fn); };
  }

  emitChange() {
    for (const fn of this.changeSubs) fn();
  }

  // ---- transport ------------------------------------------------------------------------

  begin() {
    if (!this.session) return;
    this.audio.unlock();
    this.audio.cancelScheduled();
    this.reportedMs = 0;
    this.session.start(this.nowFn());
    this.emitChange();
  }

  pause() {
    const s = this.session;
    if (!s || s.state !== 'running') return;
    s.pause(this.nowFn());
    this.audio.cancelScheduled();
    this.flushPractice(true);
    this.emitChange();
  }

  resume() {
    const s = this.session;
    if (!s || s.state !== 'paused') return;
    this.audio.unlock();
    s.resume(this.nowFn());
    this.emitChange();
  }

  /** Called by the session's onFinish hook. */
  notifyFinished() {
    this.audio.cancelScheduled();
    this.flushPractice(true);
    this.emitChange();
  }

  private flushPractice(force: boolean) {
    const s = this.session;
    if (!s) return;
    const delta = s.activeMs - this.reportedMs;
    if (delta >= 5000 || (force && delta > 0)) {
      this.onPracticeSeconds(delta / 1000);
      this.reportedMs = s.activeMs;
    }
  }

  // ---- audio scheduling -----------------------------------------------------------------

  private schedule() {
    const s = this.session;
    if (!s || s.state !== 'running') return;
    for (const e of s.drainScheduled(this.nowFn(), LOOKAHEAD_MS)) {
      if (e.kind === 'note') this.audio.playScheduled(e.midi!, e.velocity ?? 0.7, e.delayMs, e.durMs ?? 400);
      else this.audio.click(!!e.accent, e.delayMs);
    }
  }

  // ---- input ----------------------------------------------------------------------------

  /** Should the app itself make a sound when this source plays a note? */
  private monitors(source: NoteEvent['source']) {
    if (source === 'mic') return false; // would feed back into the microphone
    if (source === 'midi') return this.getSettings().appSoundForMidi;
    return true;
  }

  handleInput(e: InputEvent) {
    if (e.type === 'sustain') {
      if (this.monitors(e.source)) this.audio.setSustain(e.down);
      return;
    }
    this.lastInput = { source: e.source, at: e.time };
    if (e.type === 'off') {
      if (this.monitors(e.source)) this.audio.noteOff(e.midi);
      this.live.delete(e.midi);
      return;
    }
    // 1. Sound first - this is the latency-critical line.
    if (this.monitors(e.source)) this.audio.noteOn(e.midi, e.velocity);
    // 2. Then score it.
    const t = e.source === 'mic' ? e.time - this.getSettings().micLatencyMs : e.time;
    const out: PressOutcome = this.session?.press(e.midi, t) ?? { status: 'neutral' };
    this.live.set(e.midi, out.status);
    this.setToast(out);
  }

  private setToast(out: PressOutcome) {
    const now = this.nowFn();
    if (out.judgement === 'early') this.toast = { text: 'Early', status: 'early', at: now };
    else if (out.judgement === 'late') this.toast = { text: 'Late', status: 'early', at: now };
    else if (out.judgement === 'right') this.toast = { text: 'Right', status: 'good', at: now };
    else if (out.judgement === 'wrong') this.toast = { text: 'Wrong note', status: 'bad', at: now };
  }
}
