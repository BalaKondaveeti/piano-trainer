// Turns a stream of short audio windows into note on/off events (monophonic).
//
// This is deliberately simple and honest about its limits: it follows ONE pitch at a time (the McLeod
// pitch detector from `pitchy`), so a single melody line works well and chords do not. For chords the
// practice session is switched to a lenient mode where hearing any one note of the chord counts.
// Pure logic, no browser APIs: the unit tests feed it synthetic signals.

import { PitchDetector } from 'pitchy';
import { freqToMidiFloat, pitchClass } from '../core/music';

export interface MicNoteEvent {
  type: 'on' | 'off';
  midi: number;
  time: number; // ms, same timebase as the `time` passed to process()
}

export interface MicTrackerOptions {
  sampleRate: number;
  frameSize?: number; // samples per analysis window
  onNote: (e: MicNoteEvent) => void;
  minClarity?: number; // 0..1, how periodic the sound must be to count as a pitched note
  minGate?: number; // absolute RMS below which nothing counts
  stableMs?: number; // a pitch must persist this long before it becomes a note
  releaseMs?: number; // silence/unpitched sound this long ends a note
}

export interface MicFrameInfo {
  rms: number;
  midi: number | null; // the pitch heard in this window, if any
  clarity: number;
}

const LOW_HZ = 60; // a bit below B1: the tracker is meant for the middle of the piano
const HIGH_HZ = 2100; // about C7
const REATTACK_RATIO = 1.6;

export class MicNoteTracker {
  readonly frameSize: number;
  private det: PitchDetector<Float32Array>;
  private minClarity: number;
  private minGate: number;
  private stableMs: number;
  private releaseMs: number;

  private floor = 0.002; // adaptive estimate of the room's noise level (RMS)
  private active: { midi: number; peak: number; trough: number; since: number } | null = null;
  private candidate: { midi: number; first: number; count: number } | null = null;
  private missingSince: number | null = null;

  constructor(private opts: MicTrackerOptions) {
    this.frameSize = opts.frameSize ?? 2048;
    this.det = PitchDetector.forFloat32Array(this.frameSize);
    this.minClarity = opts.minClarity ?? 0.9;
    this.minGate = opts.minGate ?? 0.01;
    this.stableMs = opts.stableMs ?? 25;
    this.releaseMs = opts.releaseMs ?? 90;
  }

  get gate() {
    return Math.max(this.minGate, this.floor * 3);
  }

  get activeMidi() {
    return this.active?.midi ?? null;
  }

  /** Feed the most recent `frameSize` samples; `time` is when the newest sample was captured. */
  process(frame: Float32Array, time: number): MicFrameInfo {
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);

    let midi: number | null = null;
    let clarity = 0;
    const loud = rms >= this.gate;
    if (loud) {
      const [hz, c] = this.det.findPitch(frame, this.opts.sampleRate);
      clarity = c;
      if (c >= this.minClarity && hz >= LOW_HZ && hz <= HIGH_HZ) {
        const mf = freqToMidiFloat(hz);
        const m = Math.round(mf);
        if (Math.abs(mf - m) <= 0.4) midi = m;
      }
    }

    // Learn the background level while nothing is being played.
    if (!this.active && midi === null) this.floor = Math.min(0.05, this.floor + (rms - this.floor) * 0.03);

    if (midi !== null) {
      this.missingSince = null;
      const a = this.active;
      if (a && (midi === a.midi || pitchClass(midi) === pitchClass(a.midi))) {
        // Same note (an octave slip counts as the same note). A sharp rise after the decay means "struck again".
        this.candidate = null;
        if (rms > a.peak) { a.peak = rms; a.trough = rms; }
        else a.trough = Math.min(a.trough, rms);
        if (rms > a.trough * REATTACK_RATIO && rms > this.gate * 2 && time - a.since > 60) {
          this.emit('off', a.midi, time);
          this.emit('on', a.midi, time);
          this.active = { midi: a.midi, peak: rms, trough: rms, since: time };
        }
      } else {
        // A different pitch: it must hold steady before we believe it.
        const c = this.candidate;
        if (c && c.midi === midi) c.count++;
        else this.candidate = { midi, first: time, count: 1 };
        const cc = this.candidate!;
        if (cc.count >= 2 && time - cc.first >= this.stableMs) {
          if (a) this.emit('off', a.midi, cc.first);
          this.emit('on', cc.midi, cc.first);
          this.active = { midi: cc.midi, peak: rms, trough: rms, since: cc.first };
          this.candidate = null;
        }
      }
    } else {
      this.candidate = null;
      if (this.active) {
        if (this.missingSince === null) this.missingSince = time;
        // Falling well below the gate means the string was damped: end the note sooner.
        const quiet = rms < this.gate * 0.8;
        if (time - this.missingSince >= (quiet ? this.releaseMs / 2 : this.releaseMs)) this.release(this.missingSince);
      }
    }
    return { rms, midi, clarity };
  }

  /** Ends any note that is sounding (call when the microphone is switched off). */
  reset(time = 0) {
    if (this.active) this.release(time);
    this.candidate = null;
    this.missingSince = null;
  }

  private release(time: number) {
    if (this.active) this.emit('off', this.active.midi, time);
    this.active = null;
    this.missingSince = null;
  }

  private emit(type: 'on' | 'off', midi: number, time: number) {
    this.opts.onNote({ type, midi, time });
  }
}
