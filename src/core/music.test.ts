import { describe, expect, it } from 'vitest';
import { freqToMidiFloat, guessKey, isBlackKey, midiToFreq, midiToName, nameToMidi, pitchClass, spell, spelledName } from './music';

describe('note names', () => {
  it('maps names to MIDI numbers and back', () => {
    expect(nameToMidi('C4')).toBe(60);
    expect(nameToMidi('A0')).toBe(21);
    expect(nameToMidi('F#3')).toBe(54);
    expect(nameToMidi('Bb4')).toBe(70);
    expect(midiToName(60)).toBe('C4');
    expect(midiToName(61)).toBe('C#4');
    expect(midiToName(61, 'flat')).toBe('Db4');
  });
  it('knows the black keys', () => {
    expect([60, 62, 64, 65, 67, 69, 71].some(isBlackKey)).toBe(false);
    expect([61, 63, 66, 68, 70].every(isBlackKey)).toBe(true);
    expect(pitchClass(71)).toBe(11);
  });
  it('converts frequency both ways', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 6);
    expect(midiToFreq(60)).toBeCloseTo(261.626, 2);
    expect(freqToMidiFloat(440)).toBeCloseTo(69, 6);
    expect(freqToMidiFloat(466.16)).toBeCloseTo(70, 2);
  });
});

describe('spelling by key', () => {
  it('uses sharps in sharp keys and flats in flat keys', () => {
    expect(spelledName(66, 'G')).toBe('F#');
    expect(spelledName(66, 'G', true)).toBe('F#4');
    expect(spelledName(70, 'F')).toBe('Bb');
    expect(spelledName(70, 'Eb', true)).toBe('Bb4');
    expect(spelledName(70, 'C')).toMatch(/^(A#|Bb)$/);
  });
  it('keeps the octave with the letter (B#3 is C4, Cb5 is B4)', () => {
    expect(spell(60, 'C#')).toEqual({ letter: 'B', accidental: '#', octave: 3 });
    expect(spell(71, 'Gb')).toEqual({ letter: 'C', accidental: 'b', octave: 5 });
    expect(spell(60, 'C')).toEqual({ letter: 'C', accidental: '', octave: 4 });
  });
  it('guesses a key from notes', () => {
    const gMajor = [67, 69, 71, 72, 74, 76, 78, 79].map((m) => m);
    expect(guessKey(gMajor)).toBe('G');
    const cMajor = [60, 62, 64, 65, 67, 69, 71, 72];
    expect(guessKey(cMajor)).toBe('C');
  });
});
