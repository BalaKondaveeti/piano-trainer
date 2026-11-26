import { describe, expect, it } from 'vitest';
import { MicNoteTracker, type MicNoteEvent } from './micTracker';
import { midiToFreq } from '../core/music';

const SR = 48000;
const FRAME = 2048;
const HOP = 512; // ~10.7 ms, like polling the microphone every ~10 ms

/** A piano-ish note: a few harmonics, a 5 ms attack and an exponential decay. */
function addNote(sig: Float32Array, midi: number, startMs: number, durMs: number, amp = 0.25, tau = 0.6, phase = 0) {
  const f = midiToFreq(midi);
  const s0 = Math.round((startMs / 1000) * SR);
  const n = Math.round((durMs / 1000) * SR);
  const harm = [1, 0.5, 0.3, 0.15];
  for (let i = 0; i < n && s0 + i < sig.length; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.005) * Math.exp(-t / tau) * Math.min(1, (n - i) / (0.02 * SR)); // 20 ms release
    let v = 0;
    harm.forEach((a, k) => { v += a * Math.sin(2 * Math.PI * f * (k + 1) * t + phase * (k + 1)); });
    sig[s0 + i] += amp * env * v;
  }
}
const silence = (ms: number) => new Float32Array(Math.round((ms / 1000) * SR));

let seed = 12345;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
function addNoise(sig: Float32Array, rms: number) {
  const k = rms * Math.sqrt(12);
  for (let i = 0; i < sig.length; i++) sig[i] += rand() * k;
}

function run(sig: Float32Array, opts: Partial<ConstructorParameters<typeof MicNoteTracker>[0]> = {}): MicNoteEvent[] {
  const events: MicNoteEvent[] = [];
  const tr = new MicNoteTracker({ sampleRate: SR, frameSize: FRAME, onNote: (e) => events.push(e), ...opts });
  for (let end = FRAME; end <= sig.length; end += HOP) tr.process(sig.subarray(end - FRAME, end), (end / SR) * 1000);
  return events;
}
const ons = (e: MicNoteEvent[]) => e.filter((x) => x.type === 'on');

describe('MicNoteTracker', () => {
  it('hears a single note, close to when it started, and its release', () => {
    const sig = silence(2000);
    addNote(sig, 60, 500, 800);
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual([60]);
    const delay = ons(ev)[0].time - 500;
    expect(delay).toBeGreaterThanOrEqual(0);
    expect(delay).toBeLessThan(80);
    const off = ev.find((e) => e.type === 'off')!;
    expect(off.midi).toBe(60);
    expect(off.time).toBeGreaterThan(1200);
    expect(off.time).toBeLessThan(1500);
  });

  it.each([43, 45, 48, 52, 55, 60, 64, 67, 69, 72, 76, 79, 84, 88, 93])('identifies MIDI note %i exactly', (midi) => {
    const sig = silence(1600);
    addNote(sig, midi, 300, 900);
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual([midi]);
  });

  it('tolerates a piano that is a little out of tune', () => {
    const sig = silence(1500);
    const f = midiToFreq(64) * Math.pow(2, 25 / 1200); // 25 cents sharp
    for (let i = 0; i < 0.9 * SR; i++) { const t = i / SR; sig[Math.round(0.3 * SR) + i] = 0.25 * Math.exp(-t / 0.6) * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t)); }
    expect(ons(run(sig)).map((e) => e.midi)).toEqual([64]);
  });

  it('plays a melody: each note once, in order, with gaps', () => {
    const melody = [64, 62, 60, 62, 64, 64, 64];
    const sig = silence(500 + melody.length * 600 + 500);
    melody.forEach((m, i) => addNote(sig, m, 500 + i * 600, 450));
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual(melody);
    ons(ev).forEach((e, i) => {
      const d = e.time - (500 + i * 600);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(90);
    });
  });

  it('hears the same key struck again while the first is still ringing', () => {
    const sig = silence(2000);
    addNote(sig, 60, 400, 1200, 0.25, 0.5);
    addNote(sig, 60, 800, 800, 0.25, 0.5, 1.3);
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual([60, 60]);
    expect(ons(ev)[1].time - 800).toBeLessThan(120);
  });

  it('follows legato changes from one note to the next', () => {
    const sig = silence(2200);
    addNote(sig, 62, 400, 900);
    addNote(sig, 64, 900, 900);
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual([62, 64]);
  });

  it('ignores silence and quiet rooms', () => {
    expect(run(silence(2000))).toEqual([]);
    const quiet = silence(2000); addNoise(quiet, 0.004);
    expect(run(quiet)).toEqual([]);
  });

  it('ignores steady background noise, mains hum and a short click', () => {
    const noisy = silence(3000);
    addNoise(noisy, 0.03);
    expect(run(noisy)).toEqual([]);
    const hum = silence(2000);
    for (let i = 0; i < hum.length; i++) hum[i] = 0.1 * Math.sin((2 * Math.PI * 50 * i) / SR);
    expect(run(hum)).toEqual([]);
    const click = silence(1500);
    for (let i = 0; i < 0.012 * SR; i++) click[Math.round(0.5 * SR) + i] = 0.5 * Math.sin((2 * Math.PI * 1000 * i) / SR) * Math.exp(-i / (0.004 * SR));
    expect(ons(run(click))).toEqual([]);
  });

  it('still finds notes over a noisy room', () => {
    const sig = silence(3000);
    addNoise(sig, 0.015);
    addNote(sig, 67, 1200, 900);
    const ev = run(sig);
    expect(ons(ev).map((e) => e.midi)).toEqual([67]);
  });

  it('with a chord it hears one pitch (possibly a low "ghost" root), which is why chord matching is lenient', () => {
    const sig = silence(2000);
    [60, 64, 67].forEach((m) => addNote(sig, m, 500, 1000, 0.12));
    const heard = ons(run(sig)).map((e) => e.midi);
    expect(heard.length).toBeGreaterThanOrEqual(1);
    // A C-E-G chord can be heard as one of its notes or as the low C they imply; either way the pitch class
    // belongs to the chord. Judging a whole chord from one pitch is why the app treats chords leniently on the mic.
    for (const m of heard) expect([0, 4, 7]).toContain(m % 12);
  });

  it('reset() ends a sounding note', () => {
    const events: MicNoteEvent[] = [];
    const tr = new MicNoteTracker({ sampleRate: SR, frameSize: FRAME, onNote: (e) => events.push(e) });
    const sig = silence(1500); addNote(sig, 60, 100, 1000);
    for (let end = FRAME; end <= 0.6 * SR; end += HOP) tr.process(sig.subarray(end - FRAME, end), (end / SR) * 1000);
    expect(tr.activeMidi).toBe(60);
    tr.reset(700);
    expect(events.at(-1)).toEqual({ type: 'off', midi: 60, time: 700 });
    expect(tr.activeMidi).toBeNull();
  });
});
