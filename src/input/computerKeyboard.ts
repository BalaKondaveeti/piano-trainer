// The computer keyboard as a two-row piano (the layout most DAWs use). Uses KeyboardEvent.code, so it is
// the physical key position that matters, whatever your keyboard layout says on the keycaps.
//
//   top row    Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P   -> C4 .. E5 (right hand)
//   bottom row Z S X D C V G B H N J M , L . ; /   -> C3 .. E4 (left hand)
//   "-" / "="  shift everything down / up an octave

import { InputBus } from './bus';

const BOTTOM = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma', 'KeyL', 'Period', 'Semicolon', 'Slash'];
const TOP = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU', 'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP'];

const CODE_TO_OFFSET = new Map<string, number>();
BOTTOM.forEach((c, i) => CODE_TO_OFFSET.set(c, 48 + i)); // C3 = 48
TOP.forEach((c, i) => CODE_TO_OFFSET.set(c, 60 + i)); // C4 = 60

export function keyCodeToMidi(code: string, octaveShift = 0): number | undefined {
  const base = CODE_TO_OFFSET.get(code);
  return base === undefined ? undefined : base + octaveShift * 12;
}

/** Which physical key plays this MIDI note (for hints on the on-screen keyboard), as a printable label. */
export function midiToKeyLabel(midi: number, octaveShift = 0): string | undefined {
  const target = midi - octaveShift * 12;
  let found: string | undefined;
  // Both rows overlap from C4 to E4; the later (top-row) match wins so the right hand sees Q W E ...
  for (const [code, m] of CODE_TO_OFFSET) if (m === target) found = code;
  if (!found) return undefined;
  if (found.startsWith('Key')) return found.slice(3);
  if (found.startsWith('Digit')) return found.slice(5);
  return { Comma: ',', Period: '.', Semicolon: ';', Slash: '/' }[found];
}

export interface KeyboardController {
  getOctaveShift(): number;
  setOctaveShift(n: number): void;
  dispose(): void;
}

export function attachComputerKeyboard(
  bus: InputBus,
  target: Window = window,
  initialShift = 0,
  onShiftChange?: (shift: number) => void,
): KeyboardController {
  let shift = initialShift;
  const down = new Map<string, number>(); // code -> midi that is sounding

  const typing = (t: EventTarget | null) => {
    const el = t as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  };

  const onDown = (e: KeyboardEvent) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Minus' || e.code === 'Equal') {
      if (!e.repeat) {
        shift = Math.max(-3, Math.min(3, shift + (e.code === 'Equal' ? 1 : -1)));
        onShiftChange?.(shift);
      }
      e.preventDefault();
      return;
    }
    const midi = keyCodeToMidi(e.code, shift);
    if (midi === undefined) return;
    e.preventDefault();
    if (e.repeat || down.has(e.code)) return;
    down.set(e.code, midi);
    bus.noteOn(midi, 'keyboard', 0.8, e.timeStamp || performance.now());
  };
  const onUp = (e: KeyboardEvent) => {
    const midi = down.get(e.code);
    if (midi === undefined) return;
    down.delete(e.code);
    bus.noteOff(midi, 'keyboard', e.timeStamp || performance.now());
  };
  const onBlur = () => {
    for (const midi of down.values()) bus.noteOff(midi, 'keyboard');
    down.clear();
  };

  target.addEventListener('keydown', onDown);
  target.addEventListener('keyup', onUp);
  target.addEventListener('blur', onBlur);
  return {
    getOctaveShift: () => shift,
    setOctaveShift: (n) => { shift = n; },
    dispose() {
      target.removeEventListener('keydown', onDown);
      target.removeEventListener('keyup', onUp);
      target.removeEventListener('blur', onBlur);
    },
  };
}
