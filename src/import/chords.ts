// Guess chord symbols from the notes of a song (used for imported MIDI files that carry no chord text).
// It is a heuristic: weigh the pitch classes in each half bar (bass notes count double), compare with
// major / minor / dominant-seventh triads, and keep the best match. The UI labels the result as a guess.

import { keyAccidentals, pitchClass } from '../core/music';
import type { ChordSymbol, SongNote } from '../core/song';

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const TEMPLATES: { suffix: string; tones: number[]; bias: number }[] = [
  { suffix: '', tones: [0, 4, 7], bias: 0.15 },
  { suffix: 'm', tones: [0, 3, 7], bias: 0.1 },
  { suffix: '7', tones: [0, 4, 7, 10], bias: 0 },
];

export function inferChords(notes: SongNote[], barBeats: number, measures: number, key = 'C'): ChordSymbol[] {
  const names = keyAccidentals(key) < 0 ? FLAT : SHARP;
  const segLen = barBeats >= 4 ? barBeats / 2 : barBeats;
  const out: ChordSymbol[] = [];
  let prev = '';
  const segCount = Math.round((measures * barBeats) / segLen);
  for (let s = 0; s < segCount; s++) {
    const t0 = s * segLen;
    const t1 = t0 + segLen;
    const w = new Array<number>(12).fill(0);
    let bassMidi = Infinity;
    for (const n of notes) {
      const a = Math.max(n.start, t0);
      const b = Math.min(n.start + n.dur, t1);
      if (b - a <= 1e-6) continue;
      w[pitchClass(n.midi)] += b - a;
      if (n.midi < bassMidi && n.start < t1 - 1e-6) bassMidi = n.midi;
    }
    if (Number.isFinite(bassMidi)) w[pitchClass(bassMidi)] += segLen * 0.5; // the lowest note leans the vote
    const total = w.reduce((x, y) => x + y, 0);
    if (total < segLen * 0.4) continue; // basically silence: carry the previous chord
    let best: { root: number; suffix: string; score: number } | null = null;
    for (let root = 0; root < 12; root++) {
      for (const t of TEMPLATES) {
        const set = new Set(t.tones.map((x) => (root + x) % 12));
        let inChord = 0, outChord = 0;
        for (let pc = 0; pc < 12; pc++) (set.has(pc) ? (inChord += w[pc]) : (outChord += w[pc]));
        let score = inChord - 0.7 * outChord + t.bias * total;
        if (Number.isFinite(bassMidi) && pitchClass(bassMidi) === root) score += 0.25 * total;
        // a seventh chord must really have its seventh, or the plain triad wins
        if (t.tones.length === 4 && w[(root + 10) % 12] < segLen * 0.2) score -= total;
        if (!best || score > best.score) best = { root, suffix: t.suffix, score };
      }
    }
    if (!best) continue;
    const symbol = names[best.root] + best.suffix;
    if (symbol !== prev) { out.push({ beat: t0, symbol }); prev = symbol; }
  }
  return out;
}
