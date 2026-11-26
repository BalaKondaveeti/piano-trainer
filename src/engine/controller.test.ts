// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { PracticeController, type AudioLike } from './controller';
import { InputBus } from '../input/bus';
import { PracticeSession } from './session';
import { BUILTIN_SONGS } from '../content/songs';

function fakeAudio() {
  const calls: string[] = [];
  const audio: AudioLike = {
    unlock: () => calls.push('unlock'),
    noteOn: (m) => calls.push(`on:${m}`),
    noteOff: (m) => calls.push(`off:${m}`),
    setSustain: (d) => calls.push(`sustain:${d}`),
    playScheduled: (m) => calls.push(`sched:${m}`),
    click: () => calls.push('click'),
    cancelScheduled: () => calls.push('cancel'),
  };
  return { audio, calls };
}

const mary = BUILTIN_SONGS.find((s) => s.id === 'mary-rh')!;

beforeEach(() => {
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

describe('PracticeController input path', () => {
  it('plays the sound synchronously inside the event handler, before scoring', () => {
    const { audio, calls } = fakeAudio();
    const bus = new InputBus();
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: true, micLatencyMs: 0 }));
    const session = new PracticeSession({ song: mary, mode: 'wait', hand: 'R', speed: 1, metronome: false, countIn: false, backing: false });
    const pressSpy = vi.spyOn(session, 'press').mockImplementation(() => {
      calls.push('score');
      return { status: 'neutral' };
    });
    c.session = session;
    c.attach();
    bus.noteOn(64, 'keyboard');
    expect(calls).toEqual(['on:64', 'score']);
    c.detach();
    pressSpy.mockRestore();
  });

  it('the whole handler runs well inside the ~20 ms budget (it is synchronous JS)', () => {
    const { audio } = fakeAudio();
    const bus = new InputBus();
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: true, micLatencyMs: 0 }));
    c.session = new PracticeSession({ song: mary, mode: 'play', hand: 'R', speed: 1, metronome: false, countIn: false, backing: false });
    c.session.start(0);
    c.attach();
    const start = performance.now();
    for (let i = 0; i < 1000; i++) bus.noteOn(60 + (i % 12), 'midi');
    const perEvent = (performance.now() - start) / 1000;
    expect(perEvent).toBeLessThan(0.5); // far below one millisecond in practice
    c.detach();
  });

  it('does not make the app sound for MIDI input unless asked (the piano has its own speakers)', () => {
    const { audio, calls } = fakeAudio();
    const bus = new InputBus();
    let appSound = false;
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: appSound, micLatencyMs: 0 }));
    c.attach();
    bus.noteOn(60, 'midi');
    expect(calls.filter((x) => x.startsWith('on:'))).toHaveLength(0);
    appSound = true;
    bus.noteOn(62, 'midi');
    expect(calls).toContain('on:62');
    // Computer keyboard and screen always sound; the microphone never does (it would feed back).
    bus.noteOn(64, 'keyboard');
    bus.noteOn(65, 'screen');
    bus.noteOn(67, 'mic');
    expect(calls).toContain('on:64');
    expect(calls).toContain('on:65');
    expect(calls).not.toContain('on:67');
    c.detach();
  });

  it('tracks held keys for the on-screen keyboard and clears them on release', () => {
    const { audio, calls } = fakeAudio();
    const bus = new InputBus();
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: true, micLatencyMs: 0 }));
    c.attach();
    bus.noteOn(60, 'keyboard');
    expect(c.live.has(60)).toBe(true);
    bus.noteOff(60, 'keyboard');
    expect(c.live.has(60)).toBe(false);
    expect(calls).toContain('off:60');
    c.detach();
  });

  it('compensates microphone latency when judging', () => {
    const { audio } = fakeAudio();
    const bus = new InputBus();
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: false, micLatencyMs: 70 }));
    const session = new PracticeSession({ song: mary, mode: 'play', hand: 'R', speed: 1, metronome: false, countIn: false, backing: false });
    const spy = vi.spyOn(session, 'press');
    c.session = session;
    c.attach();
    bus.noteOn(64, 'mic', 0.8, 1000);
    expect(spy).toHaveBeenCalledWith(64, 930);
    c.detach();
  });

  it('turns the sustain pedal into audio sustain for monitored sources only', () => {
    const { audio, calls } = fakeAudio();
    const bus = new InputBus();
    const c = new PracticeController(audio, bus, () => ({ appSoundForMidi: false, micLatencyMs: 0 }));
    c.attach();
    bus.emit({ type: 'sustain', down: true, time: 0, source: 'midi' });
    expect(calls).not.toContain('sustain:true');
    bus.emit({ type: 'sustain', down: true, time: 0, source: 'keyboard' });
    expect(calls).toContain('sustain:true');
    c.detach();
  });
});
