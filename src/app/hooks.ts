import { useEffect, useReducer, useState } from 'react';
import { controller, mic, midi } from './runtime';
import type { MicStatus } from '../input/mic';
import type { MidiStatus } from '../input/midi';

/** Re-render whenever the practice controller says something changed (state, session swapped, ...). */
export function useControllerChange() {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => controller.subscribeChange(bump), []);
}

export function useMidiStatus(): MidiStatus {
  const [s, setS] = useState<MidiStatus>(midi.status);
  useEffect(() => midi.onStatus(setS), []);
  return s;
}

export function useMicStatus(): MicStatus {
  const [s, setS] = useState<MicStatus>(mic.status);
  useEffect(() => mic.onStatus(setS), []);
  return s;
}

export function useHashPath(): string[] {
  const read = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [p, setP] = useState(read);
  useEffect(() => {
    const on = () => setP(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return p;
}

export const go = (path: string) => { window.location.hash = path; };

/** Counts the seconds a screen is open and visible, and adds them to today's practice time. */
export function usePracticeClock(add: (seconds: number) => void) {
  useEffect(() => {
    let pending = 0;
    const tick = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      pending += 1;
      if (pending >= 10) { add(pending); pending = 0; }
    }, 1000);
    return () => { clearInterval(tick); if (pending > 0) add(pending); };
  }, [add]);
}
