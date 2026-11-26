// A small Web Audio piano. Why not Tone.js: this app only needs "play a sample now / at time T" and a
// click, Tone's default scheduling look-ahead (100 ms) would eat the ~20 ms key-to-sound budget, and
// this is ~150 lines instead of a 300 kB dependency. Samples: Salamander Grand Piano V3 by Alexander
// Holm (CC BY 3.0), every third semitone, pitch-shifted by at most 1.5 semitones.

import { midiToFreq } from '../core/music';

const SAMPLE_NAMES: { file: string; midi: number }[] = (() => {
  const out = [{ file: 'A0', midi: 21 }];
  const names = [['C', 0], ['Ds', 3], ['Fs', 6], ['A', 9]] as const;
  for (let oct = 1; oct <= 7; oct++) for (const [n, off] of names) out.push({ file: `${n}${oct}`, midi: (oct + 1) * 12 + off });
  out.push({ file: 'C8', midi: 108 });
  return out;
})();

interface Voice {
  midi: number;
  gain: GainNode;
  stop: (when: number, releaseSec?: number) => void;
  sustained?: boolean; // key released while the pedal was down
}

const MAX_VOICES = 56;

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<number, AudioBuffer>();
  private loading: Promise<void> | null = null;
  loadState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
  private held = new Map<number, Voice[]>();
  private all = new Set<Voice>();
  private scheduled = new Set<Voice>();
  private pedal = false;
  private volume = 0.9;
  private baseUrl: string;

  constructor(baseUrl = import.meta.env?.BASE_URL ?? './') {
    this.baseUrl = baseUrl;
  }

  /** Create/resume the AudioContext. Must be called from a user gesture on iOS Safari and Chrome. */
  unlock(): AudioContext {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor(); // gentle safety net for big chords
      comp.threshold.value = -14;
      comp.ratio.value = 3;
      this.master.connect(comp).connect(this.ctx.destination);
      void this.loadSamples();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
    return this.ctx;
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  latencyMs(): number {
    if (!this.ctx) return 0;
    return Math.round(((this.ctx.baseLatency || 0) + ((this.ctx as AudioContext & { outputLatency?: number }).outputLatency || 0)) * 1000);
  }

  private loadSamples(): Promise<void> {
    if (this.loading) return this.loading;
    const ctx = this.ctx!;
    this.loadState = 'loading';
    this.loading = (async () => {
      let ok = 0;
      await Promise.all(
        SAMPLE_NAMES.map(async ({ file, midi }) => {
          try {
            const res = await fetch(`${this.baseUrl}samples/${file}.mp3`);
            if (!res.ok) throw new Error(String(res.status));
            const buf = await ctx.decodeAudioData(await res.arrayBuffer());
            this.buffers.set(midi, buf);
            ok++;
          } catch {
            /* a missing sample just means a longer pitch-shift from a neighbour */
          }
        }),
      );
      this.loadState = ok >= 8 ? 'ready' : 'failed';
    })();
    return this.loading;
  }

  private nearestSample(midi: number): { buf: AudioBuffer; rate: number } | null {
    let best: number | null = null;
    for (const m of this.buffers.keys()) if (best === null || Math.abs(m - midi) < Math.abs(best - midi)) best = m;
    if (best === null) return null;
    return { buf: this.buffers.get(best)!, rate: Math.pow(2, (midi - best) / 12) };
  }

  private makeVoice(midi: number, velocity: number, when: number): Voice | null {
    const ctx = this.ctx;
    if (!ctx || !this.master) return null;
    while (this.all.size >= MAX_VOICES) {
      const oldest = this.all.values().next().value as Voice;
      oldest.stop(ctx.currentTime, 0.03);
      this.all.delete(oldest);
    }
    const vel = Math.min(1, Math.max(0.05, velocity));
    const gain = ctx.createGain();
    gain.gain.value = 0.12 + 0.88 * Math.pow(vel, 1.3);
    gain.connect(this.master);
    const sample = this.nearestSample(midi);
    let stopSource: (t: number) => void;
    if (sample) {
      const src = ctx.createBufferSource();
      src.buffer = sample.buf;
      src.playbackRate.value = sample.rate;
      src.connect(gain);
      src.start(when);
      stopSource = (t) => { try { src.stop(t); } catch { /* already stopped */ } };
    } else {
      // Fallback while samples load (or if they never do): a plain additive tone with a piano-ish decay.
      const f = midiToFreq(midi);
      const oscs = [1, 2, 3, 4].map((h, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * h;
        g.gain.value = [0.6, 0.25, 0.1, 0.05][i];
        o.connect(g).connect(gain);
        o.start(when);
        return o;
      });
      gain.gain.setValueAtTime(gain.gain.value, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 2.5);
      stopSource = (t) => oscs.forEach((o) => { try { o.stop(t); } catch { /* */ } });
    }
    const voice: Voice = {
      midi,
      gain,
      stop: (t, rel = 0.12) => {
        const at = Math.max(t, ctx.currentTime);
        gain.gain.cancelScheduledValues(at);
        gain.gain.setValueAtTime(gain.gain.value, at);
        gain.gain.setTargetAtTime(0, at, rel / 4);
        stopSource(at + rel * 3);
        setTimeout(() => { gain.disconnect(); this.all.delete(voice); this.scheduled.delete(voice); }, (at - ctx.currentTime + rel * 3) * 1000 + 100);
      },
    };
    this.all.add(voice);
    return voice;
  }

  // ---- live playing (keys the learner presses) ------------------------------------------

  /** Start a note right now. Synchronous on purpose: this is the key-to-sound path. */
  noteOn(midi: number, velocity = 0.8) {
    const ctx = this.ctx ?? this.unlock();
    const v = this.makeVoice(midi, velocity, ctx.currentTime);
    if (!v) return;
    const list = this.held.get(midi) ?? [];
    list.push(v);
    this.held.set(midi, list);
  }

  noteOff(midi: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const list = this.held.get(midi);
    if (!list) return;
    for (const v of list) {
      if (this.pedal) v.sustained = true;
      else v.stop(ctx.currentTime);
    }
    if (!this.pedal) this.held.delete(midi);
  }

  setSustain(down: boolean) {
    this.pedal = down;
    if (down || !this.ctx) return;
    for (const [midi, list] of this.held) {
      const keep: Voice[] = [];
      for (const v of list) (v.sustained ? v.stop(this.ctx.currentTime, 0.2) : keep.push(v));
      if (keep.length) this.held.set(midi, keep);
      else this.held.delete(midi);
    }
  }

  allNotesOff() {
    if (!this.ctx) return;
    for (const v of [...this.all]) v.stop(this.ctx.currentTime, 0.05);
    this.held.clear();
  }

  // ---- scheduled playing (listen mode, backing hand, metronome) -------------------------

  playScheduled(midi: number, velocity: number, delayMs: number, durMs: number) {
    const ctx = this.ctx ?? this.unlock();
    const when = ctx.currentTime + Math.max(0, delayMs) / 1000;
    const v = this.makeVoice(midi, velocity, when);
    if (!v) return;
    this.scheduled.add(v);
    v.stop(when + Math.max(0.08, durMs / 1000), 0.25);
  }

  click(accent: boolean, delayMs: number) {
    const ctx = this.ctx ?? this.unlock();
    if (!this.master) return;
    const when = ctx.currentTime + Math.max(0, delayMs) / 1000;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.22, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    osc.connect(g).connect(this.master);
    osc.start(when);
    osc.stop(when + 0.06);
  }

  /** Drop everything that was scheduled but has not sounded yet (pause / loop / stop). */
  cancelScheduled() {
    if (!this.ctx) return;
    for (const v of [...this.scheduled]) v.stop(this.ctx.currentTime, 0.02);
    this.scheduled.clear();
  }
}

export const audio = new AudioEngine();
