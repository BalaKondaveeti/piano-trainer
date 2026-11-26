// Web MIDI input (USB or Bluetooth MIDI). Works in Chrome / Edge / Firefox on desktop and Chrome on
// Android. It does NOT exist in Safari or any iPhone/iPad browser - the UI says so instead of failing.
// Timestamps come straight from the MIDI message (same timebase as performance.now()), so the OS/driver
// queueing delay between the key hitting the bottom and our handler running does not hurt scoring.

import { InputBus } from './bus';

export interface MidiDevice {
  id: string;
  name: string;
  manufacturer?: string;
  state: 'connected' | 'disconnected';
}

export type MidiStatus =
  | { kind: 'unsupported' }
  | { kind: 'pending' }
  | { kind: 'denied'; message: string }
  | { kind: 'ready'; devices: MidiDevice[] };

export function parseMidiMessage(data: Uint8Array): { type: 'on' | 'off'; midi: number; velocity: number } | { type: 'sustain'; down: boolean } | null {
  if (data.length < 2) return null;
  const status = data[0] & 0xf0;
  if (status === 0x90 && data.length >= 3) {
    return data[2] > 0 ? { type: 'on', midi: data[1], velocity: data[2] / 127 } : { type: 'off', midi: data[1], velocity: 0 };
  }
  if (status === 0x80 && data.length >= 3) return { type: 'off', midi: data[1], velocity: 0 };
  if (status === 0xb0 && data.length >= 3 && data[1] === 64) return { type: 'sustain', down: data[2] >= 64 };
  return null;
}

export class MidiInput {
  status: MidiStatus = { kind: 'pending' };
  private access: MIDIAccess | null = null;
  private selected: string | 'all' = 'all';
  private listeners = new Set<(s: MidiStatus) => void>();

  constructor(private bus: InputBus) {}

  onStatus(fn: (s: MidiStatus) => void): () => void {
    this.listeners.add(fn);
    fn(this.status);
    return () => this.listeners.delete(fn);
  }

  private set(s: MidiStatus) {
    this.status = s;
    for (const fn of this.listeners) fn(s);
  }

  get supported() {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  select(id: string | 'all') {
    this.selected = id;
  }

  async init(): Promise<void> {
    if (!this.supported) {
      this.set({ kind: 'unsupported' });
      return;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (err) {
      this.set({ kind: 'denied', message: err instanceof Error ? err.message : String(err) });
      return;
    }
    this.access.onstatechange = () => this.refresh();
    this.refresh();
  }

  private refresh() {
    if (!this.access) return;
    const devices: MidiDevice[] = [];
    for (const input of this.access.inputs.values()) {
      devices.push({ id: input.id, name: input.name ?? 'MIDI device', manufacturer: input.manufacturer ?? undefined, state: input.state });
      input.onmidimessage = input.state === 'connected' ? (e) => this.onMessage(input.id, e) : null;
    }
    this.set({ kind: 'ready', devices });
  }

  private onMessage(id: string, e: MIDIMessageEvent) {
    if (this.selected !== 'all' && this.selected !== id) return;
    if (!e.data) return;
    const m = parseMidiMessage(e.data);
    if (!m) return;
    const time = e.timeStamp || performance.now();
    if (m.type === 'sustain') this.bus.emit({ type: 'sustain', down: m.down, time, source: 'midi' });
    else this.bus.emit({ type: m.type, midi: m.midi, velocity: m.velocity, time, source: 'midi' });
  }
}
