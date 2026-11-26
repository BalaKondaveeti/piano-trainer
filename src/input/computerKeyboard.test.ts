// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { InputBus, type InputEvent } from './bus';
import { attachComputerKeyboard, keyCodeToMidi, midiToKeyLabel } from './computerKeyboard';

describe('computer keyboard piano', () => {
  it('maps rows to notes', () => {
    expect(keyCodeToMidi('KeyZ')).toBe(48); // C3
    expect(keyCodeToMidi('KeyQ')).toBe(60); // C4
    expect(keyCodeToMidi('Digit2')).toBe(61); // C#4
    expect(keyCodeToMidi('KeyP')).toBe(76); // E5
    expect(keyCodeToMidi('KeyA')).toBeUndefined();
    expect(keyCodeToMidi('KeyQ', 1)).toBe(72);
  });
  it('labels middle C with the top row', () => {
    expect(midiToKeyLabel(60)).toBe('Q');
    expect(midiToKeyLabel(48)).toBe('Z');
    expect(midiToKeyLabel(80)).toBeUndefined();
  });
  it('emits note on/off, ignores key repeat, shifts octaves with - and =', () => {
    const bus = new InputBus();
    const events: InputEvent[] = [];
    bus.subscribe((e) => events.push(e));
    const shifts: number[] = [];
    const kb = attachComputerKeyboard(bus, window, 0, (n) => shifts.push(n));
    const fire = (type: string, code: string, extra: KeyboardEventInit = {}) =>
      window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...extra }));
    fire('keydown', 'KeyQ');
    fire('keydown', 'KeyQ', { repeat: true });
    fire('keyup', 'KeyQ');
    expect(events.map((e) => e.type)).toEqual(['on', 'off']);
    expect((events[0] as { midi: number }).midi).toBe(60);
    fire('keydown', 'Equal');
    expect(shifts).toEqual([1]);
    fire('keydown', 'KeyQ');
    expect((events[events.length - 1] as { midi: number }).midi).toBe(72);
    kb.dispose();
  });
  it('does not steal keys while typing in a field or with ctrl held', () => {
    const bus = new InputBus();
    const events: InputEvent[] = [];
    bus.subscribe((e) => events.push(e));
    const kb = attachComputerKeyboard(bus, window);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', ctrlKey: true }));
    expect(events).toHaveLength(0);
    kb.dispose();
  });
});
