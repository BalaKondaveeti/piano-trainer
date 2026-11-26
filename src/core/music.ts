// Pitch helpers. MIDI note 60 = C4 = "middle C". Everything in the app speaks MIDI numbers.

export const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

export const MIDDLE_C = 60;
export const PIANO_LOW = 21; // A0
export const PIANO_HIGH = 108; // C8

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;
export const octaveOf = (midi: number) => Math.floor(midi / 12) - 1;
export const isBlackKey = (midi: number) => BLACK_PCS.has(pitchClass(midi));
export const midiToFreq = (midi: number, a4 = 440) => a4 * Math.pow(2, (midi - 69) / 12);
export const freqToMidiFloat = (f: number, a4 = 440) => 69 + 12 * Math.log2(f / a4);

/** "C4", "F#3", "Bb2" -> MIDI number. Throws on garbage so authoring mistakes surface in tests. */
export function nameToMidi(name: string): number {
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name.trim());
  if (!m) throw new Error(`Bad note name: "${name}"`);
  const letter = m[1].toUpperCase();
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (parseInt(m[3], 10) + 1) * 12 + LETTER_PC[letter] + acc;
}

export function midiToName(midi: number, prefer: 'sharp' | 'flat' = 'sharp'): string {
  const pc = pitchClass(midi);
  return (prefer === 'sharp' ? SHARP_NAMES[pc] : FLAT_NAMES[pc]) + octaveOf(midi);
}

/** Note name without octave, e.g. "F#". */
export function pcName(midi: number, prefer: 'sharp' | 'flat' = 'sharp'): string {
  const pc = pitchClass(midi);
  return prefer === 'sharp' ? SHARP_NAMES[pc] : FLAT_NAMES[pc];
}

// ---- Key signatures ----------------------------------------------------------------------

/** Number of sharps (+) or flats (-) for the keys the app uses. Minor keys end in "m". */
const KEY_ACCIDENTALS: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
  Am: 0, Em: 1, Bm: 2, 'F#m': 3, 'C#m': 4, 'G#m': 5, 'D#m': 6,
  Dm: -1, Gm: -2, Cm: -3, Fm: -4, Bbm: -5, Ebm: -6,
};
export const isKnownKey = (key: string) => key in KEY_ACCIDENTALS;
export const keyAccidentals = (key: string): number => {
  const n = KEY_ACCIDENTALS[key];
  if (n === undefined) throw new Error(`Unknown key signature "${key}"`);
  return n;
};

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'];

/** letter -> accidental (+1/-1/0) the key signature applies to it. */
export function keyLetterAlterations(key: string): Record<string, number> {
  const n = keyAccidentals(key);
  const out: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (n > 0) SHARP_ORDER.slice(0, n).forEach((l) => (out[l] = 1));
  if (n < 0) FLAT_ORDER.slice(0, -n).forEach((l) => (out[l] = -1));
  return out;
}

export interface Spelled {
  letter: string; // 'C'..'B'
  accidental: '#' | 'b' | ''; // actual accidental of the sounding note ('' = natural)
  octave: number;
}

/**
 * Spell a MIDI note in a key. Notes inside the key's scale use the key's own spelling (Bb in F major).
 * Notes outside it use sharps in sharp keys and in C/Am, flats in flat keys.
 */
export function spell(midi: number, key: string): Spelled {
  const alt = keyLetterAlterations(key);
  const pc = pitchClass(midi);
  const oct = octaveOf(midi);
  // Diatonic spelling first.
  for (const letter of LETTERS) {
    const sounding = (LETTER_PC[letter] + alt[letter] + 12) % 12;
    if (sounding === pc) {
      // The octave belongs to the letter (matters for Cb / B# in far-out keys).
      const octave = (midi - alt[letter] - LETTER_PC[letter]) / 12 - 1;
      return { letter, accidental: alt[letter] === 1 ? '#' : alt[letter] === -1 ? 'b' : '', octave };
    }
  }
  // Chromatic note outside the key.
  const useFlats = keyAccidentals(key) < 0;
  const name = (useFlats ? FLAT_NAMES : SHARP_NAMES)[pc];
  return { letter: name[0], accidental: (name[1] as '#' | 'b' | undefined) ?? '', octave: oct };
}

/** "F#4" style name for a note spelled in a key, for the optional on-screen note names. */
export function spelledName(midi: number, key: string, withOctave = false): string {
  const s = spell(midi, key);
  return s.letter + s.accidental + (withOctave ? s.octave : '');
}

/** Which of the 12 major keys is the best fit for a set of notes (fewest out-of-key notes). */
export function guessKey(midis: number[]): string {
  const candidates = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab'];
  let best = 'C';
  let bestScore = -1;
  for (const key of candidates) {
    const alt = keyLetterAlterations(key);
    const scale = new Set(LETTERS.map((l) => (LETTER_PC[l] + alt[l] + 12) % 12));
    let inKey = 0;
    for (const m of midis) if (scale.has(pitchClass(m))) inKey++;
    // Tiny bias toward simpler keys on ties.
    const score = inKey - Math.abs(keyAccidentals(key)) * 0.001;
    if (score > bestScore) {
      bestScore = score;
      best = key;
    }
  }
  return best;
}
