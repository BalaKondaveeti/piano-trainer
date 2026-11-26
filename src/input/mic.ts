// Microphone input: for an acoustic piano, or any time there is no MIDI cable. Samples the microphone,
// runs MicNoteTracker and puts the notes it hears on the same input bus as everything else.
// Echo cancellation, noise suppression and auto gain are switched OFF: they are made for speech and
// would smear or swallow piano notes.

import type { InputBus } from './bus';
import { MicNoteTracker } from './micTracker';

export type MicState = 'off' | 'starting' | 'on' | 'denied' | 'unsupported' | 'error';

export interface MicStatus {
  state: MicState;
  message?: string;
  level: number; // 0..1 input meter (square-root scaled so quiet rooms still show movement)
  midi: number | null; // the note currently being heard
}

const POLL_MS = 10;

export class MicInput {
  status: MicStatus = { state: 'off', level: 0, midi: null };
  private listeners = new Set<(s: MicStatus) => void>();
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tracker: MicNoteTracker | null = null;
  private buf: Float32Array<ArrayBuffer> | null = null;
  private lastNotify = 0;

  constructor(private bus: InputBus) {}

  get supported() {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined';
  }

  get active() {
    return this.status.state === 'on';
  }

  onStatus(fn: (s: MicStatus) => void): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => { this.listeners.delete(fn); };
  }

  private set(patch: Partial<MicStatus>) {
    this.status = { ...this.status, ...patch };
    this.lastNotify = performance.now();
    for (const fn of this.listeners) fn(this.status);
  }

  async start(): Promise<void> {
    if (this.status.state === 'on' || this.status.state === 'starting') return;
    if (!this.supported) {
      this.set({ state: 'unsupported', message: 'This browser cannot use the microphone here. (Phones and other devices need a secure https:// address.)' });
      return;
    }
    this.set({ state: 'starting', message: undefined, level: 0, midi: null });
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
      });
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      if (ctx.state === 'suspended') await ctx.resume();
      const src = ctx.createMediaStreamSource(this.stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0;
      src.connect(analyser);
      // Some browsers only pull audio through a node that reaches the destination; this path is silent.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      analyser.connect(mute).connect(ctx.destination);

      this.tracker = new MicNoteTracker({
        sampleRate: ctx.sampleRate,
        frameSize: analyser.fftSize,
        onNote: (e) => (e.type === 'on' ? this.bus.noteOn(e.midi, 'mic', 0.7, e.time) : this.bus.noteOff(e.midi, 'mic', e.time)),
      });
      this.buf = new Float32Array(analyser.fftSize);
      const buf = this.buf;
      this.timer = setInterval(() => {
        if (!this.tracker) return;
        analyser.getFloatTimeDomainData(buf);
        const info = this.tracker.process(buf, performance.now());
        const level = Math.min(1, Math.sqrt(info.rms) * 1.6);
        const midi = this.tracker.activeMidi;
        const now = performance.now();
        if (midi !== this.status.midi || (now - this.lastNotify > 90 && Math.abs(level - this.status.level) > 0.04)) this.set({ level, midi });
      }, POLL_MS);
      // The browser may stop the track (e.g. the user revokes permission).
      this.stream.getAudioTracks()[0]?.addEventListener('ended', () => this.stop());
      this.set({ state: 'on' });
    } catch (err) {
      this.teardown();
      const name = (err as { name?: string })?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') this.set({ state: 'denied', message: 'The browser did not allow microphone access. Allow it in the address bar (the lock or camera icon) and try again.', level: 0, midi: null });
      else if (name === 'NotFoundError') this.set({ state: 'error', message: 'No microphone was found.', level: 0, midi: null });
      else this.set({ state: 'error', message: 'The microphone could not be started.', level: 0, midi: null });
    }
  }

  stop() {
    if (this.status.state === 'off') return;
    this.tracker?.reset(performance.now());
    this.teardown();
    this.set({ state: 'off', level: 0, midi: null, message: undefined });
  }

  private teardown() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.tracker = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
