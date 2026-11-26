// Process-wide singletons: the controller, the MIDI input and the computer-keyboard piano.

import { audio } from '../audio/engine';
import { PracticeController } from '../engine/controller';
import { inputBus } from '../input/bus';
import { attachComputerKeyboard, type KeyboardController } from '../input/computerKeyboard';
import { MicInput } from '../input/mic';
import { MidiInput } from '../input/midi';
import { useApp } from '../store/store';
import { LESSONS } from '../content/lessons';

export const midi = new MidiInput(inputBus);
export const mic = new MicInput(inputBus);

export const controller = new PracticeController(
  audio,
  inputBus,
  () => {
    const s = useApp.getState().settings;
    return { appSoundForMidi: s.appSoundForMidi, micLatencyMs: s.micLatencyMs };
  },
  (seconds) => useApp.getState().addPracticeSeconds(seconds),
);

let keyboard: KeyboardController | null = null;
let started = false;

export const getKeyboard = () => keyboard;

export async function initRuntime() {
  if (started) return;
  started = true;
  const settings = useApp.getState().settings;
  audio.setVolume(settings.volume);
  controller.attach();
  keyboard = attachComputerKeyboard(inputBus, window, settings.keyboardShift, (n) => useApp.getState().updateSettings({ keyboardShift: n }));

  // Creating the context early lets the piano samples decode while the user is still reading the page;
  // the first click or key press then resumes it (browsers only allow sound after a gesture).
  try { audio.unlock(); } catch { /* no Web Audio: the app still works silently */ }
  const resume = () => { try { audio.unlock(); } catch { /* ignore */ } };
  window.addEventListener('pointerdown', resume, { once: true });
  window.addEventListener('keydown', resume, { once: true });

  // Web MIDI asks for permission. If it was granted before, reconnect quietly; otherwise wait for a click.
  midi.select(settings.midiDeviceId);
  try {
    const perm = await navigator.permissions?.query({ name: 'midi' as PermissionName });
    if (perm?.state === 'granted') await midi.init();
  } catch { /* the permissions API does not know "midi" everywhere */ }
}

// Handy for the end-to-end tests (scripts/e2e.mjs) and for poking at the app from the browser console.
if (typeof window !== 'undefined') (window as unknown as { __piano: unknown }).__piano = { controller, audio, midi, mic, bus: inputBus, store: useApp, lessons: LESSONS };
