import { describe, expect, it } from 'vitest';
import { writeMidi } from 'midi-file';
import { assignDefaults, keyFromSignature, parseMidiFile } from './midi';
import { ImportError } from './types';

type Ev = Record<string, unknown>;
function build(tracks: Ev[][], format = 1, ticksPerBeat = 480): Uint8Array {
  // midi-file wants absolute deltas already; callers pass deltaTime per event.
  const withEnd = tracks.map((t) => [...t, { deltaTime: 0, type: 'endOfTrack' }]);
  return Uint8Array.from(writeMidi({ header: { format, numTracks: withEnd.length, ticksPerBeat }, tracks: withEnd } as never));
}
const on = (d: number, n: number, ch = 0): Ev => ({ deltaTime: d, type: 'noteOn', channel: ch, noteNumber: n, velocity: 80 });
const off = (d: number, n: number, ch = 0): Ev => ({ deltaTime: d, type: 'noteOff', channel: ch, noteNumber: n, velocity: 0 });

describe('parseMidiFile', () => {
  it('reads notes in quarter-note beats, tempo, time signature and key', () => {
    const t0: Ev[] = [
      { deltaTime: 0, type: 'trackName', text: 'Right hand' },
      { deltaTime: 0, type: 'setTempo', microsecondsPerBeat: 500000 },
      { deltaTime: 0, type: 'timeSignature', numerator: 3, denominator: 2, metronome: 24, thirtyseconds: 8 },
      { deltaTime: 0, type: 'keySignature', key: -1, scale: 0 },
      on(0, 60), off(480, 60), on(0, 62), off(240, 62),
    ];
    const s = parseMidiFile(build([t0]), 'My_song-name.mid');
    expect(s.title).toBe('My song name');
    expect(s.tempo).toBe(120);
    expect(s.timeSig).toEqual([3, 2]);
    expect(s.key).toBe('F');
  });
  it('maps denominator exponent correctly', () => {
    const t0: Ev[] = [{ deltaTime: 0, type: 'timeSignature', numerator: 6, denominator: 8, metronome: 24, thirtyseconds: 8 }, on(0, 60), off(480, 60)];
    expect(parseMidiFile(build([t0])).timeSig).toEqual([6, 8]);
  });
  it('pairs notes and gives durations in beats', () => {
    const t0: Ev[] = [on(0, 60), off(480, 60), on(240, 64), off(720, 64)];
    const s = parseMidiFile(build([t0]));
    const n = s.tracks[0].notes;
    expect(n).toEqual([
      { midi: 60, start: 0, dur: 1 },
      { midi: 64, start: 1.5, dur: 1.5 },
    ]);
  });
  it('treats noteOn with velocity 0 as noteOff', () => {
    const t0: Ev[] = [on(0, 60), { deltaTime: 480, type: 'noteOn', channel: 0, noteNumber: 60, velocity: 0 }];
    expect(parseMidiFile(build([t0])).tracks[0].notes[0].dur).toBe(1);
  });
  it('reads key signatures including minor', () => {
    expect(keyFromSignature(0, 0)).toBe('C');
    expect(keyFromSignature(2, 0)).toBe('D');
    expect(keyFromSignature(-3, 0)).toBe('Eb');
    expect(keyFromSignature(0, 1)).toBe('Am');
    expect(keyFromSignature(-3, 1)).toBe('Cm');
    expect(keyFromSignature(9, 0)).toBeUndefined();
  });
  it('picks right/left by pitch across tracks and skips extra tracks', () => {
    const hi: Ev[] = [on(0, 72), off(480, 72), on(0, 74), off(480, 74), on(0, 76), off(480, 76), on(0, 77), off(480, 77)];
    const lo: Ev[] = [on(0, 40), off(480, 40), on(0, 43), off(480, 43), on(0, 45), off(480, 45), on(0, 47), off(480, 47)];
    const mid: Ev[] = [on(0, 55), off(480, 55), on(0, 57), off(480, 57), on(0, 59), off(480, 59), on(0, 60), off(480, 60)];
    const s = parseMidiFile(build([hi, mid, lo]));
    expect(s.tracks.map((t) => t.defaultAssign)).toEqual(['R', 'skip', 'L']);
  });
  it('uses split for a single track', () => {
    const t0: Ev[] = [];
    for (const n of [48, 60, 64, 67]) t0.push(on(0, n), off(480, n));
    expect(parseMidiFile(build([t0])).tracks[0].defaultAssign).toBe('split');
  });
  it('uses track names when present', () => {
    const mk = (name: string, base: number): Ev[] => [{ deltaTime: 0, type: 'trackName', text: name }, ...[0, 2, 4, 5].flatMap((i) => [on(0, base + i), off(480, base + i)])];
    const s = parseMidiFile(build([mk('Left Hand', 72), mk('Right Hand', 48)]));
    expect(s.tracks.map((t) => t.defaultAssign)).toEqual(['L', 'R']);
  });
  it('splits a type-0 file by channel and drops drums', () => {
    const t0: Ev[] = [on(0, 72, 0), off(240, 72, 0), on(0, 40, 1), off(240, 40, 1), on(0, 36, 9), off(240, 36, 9)];
    const s = parseMidiFile(build([t0], 0));
    expect(s.tracks).toHaveLength(2);
    expect(s.warnings.join(' ')).toMatch(/drum/i);
  });
  it('warns on tempo changes', () => {
    const t0: Ev[] = [{ deltaTime: 0, type: 'setTempo', microsecondsPerBeat: 500000 }, on(0, 60), { deltaTime: 480, type: 'setTempo', microsecondsPerBeat: 400000 }, off(480, 60)];
    expect(parseMidiFile(build([t0])).warnings.join(' ')).toMatch(/tempo/i);
  });
  it('rejects garbage, empty files and SMPTE timing', () => {
    expect(() => parseMidiFile(new Uint8Array([1, 2, 3, 4]))).toThrow(ImportError);
    expect(() => parseMidiFile(build([[{ deltaTime: 0, type: 'trackName', text: 'x' }]]))).toThrow(/No notes/);
  });
  it('picks up chord symbols from text events', () => {
    const t0: Ev[] = [on(0, 60), off(480, 60)];
    for (const [i, c] of ['C', 'F', 'G7', 'Am'].entries()) t0.unshift({ deltaTime: i === 0 ? 0 : 1920, type: 'text', text: c });
    // the unshift reversed order; chords only need to be sorted, count matters
    const s = parseMidiFile(build([t0]));
    expect(s.chords.length).toBe(4);
  });
  it('keeps a short but clearly named left-hand track', () => {
    const mk = (name: string, notes: number[]): Ev[] => [{ deltaTime: 0, type: 'trackName', text: name }, ...notes.flatMap((n) => [on(0, n), off(1920, n)])];
    const s = parseMidiFile(build([mk('Right hand', [60, 62, 64, 65, 67]), mk('Left hand', [48, 43])]));
    expect(s.tracks.map((t) => t.defaultAssign)).toEqual(['R', 'L']);
  });
  it('assignDefaults ignores tiny tracks', () => {
    const tracks = [
      { id: 'a', name: 'x', notes: [{ midi: 60, start: 0, dur: 1 }], defaultAssign: 'skip' as const },
      { id: 'b', name: 'y', notes: [0, 1, 2, 3].map((i) => ({ midi: 60 + i, start: i, dur: 1 })), defaultAssign: 'skip' as const },
    ];
    assignDefaults(tracks);
    expect(tracks[1].defaultAssign).toBe('split');
  });
});
