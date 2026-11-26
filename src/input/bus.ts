// Every way of playing (piano via MIDI, computer keyboard, on-screen keys, microphone) becomes the same
// event, so nothing downstream cares where a note came from.

export type InputSource = 'midi' | 'keyboard' | 'screen' | 'mic';

export interface NoteEvent {
  type: 'on' | 'off';
  midi: number;
  velocity: number; // 0..1
  time: number; // performance.now() timebase, in ms
  source: InputSource;
}

export interface SustainEvent {
  type: 'sustain';
  down: boolean;
  time: number;
  source: InputSource;
}

export type InputEvent = NoteEvent | SustainEvent;

export class InputBus {
  private listeners = new Set<(e: InputEvent) => void>();
  subscribe(fn: (e: InputEvent) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit(e: InputEvent) {
    for (const fn of this.listeners) fn(e);
  }
  noteOn(midi: number, source: InputSource, velocity = 0.8, time = performance.now()) {
    this.emit({ type: 'on', midi, velocity, time, source });
  }
  noteOff(midi: number, source: InputSource, time = performance.now()) {
    this.emit({ type: 'off', midi, velocity: 0, time, source });
  }
}

export const inputBus = new InputBus();
