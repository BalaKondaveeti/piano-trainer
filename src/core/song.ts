// The one internal song model. Built-in songs, imported MIDI and imported MusicXML all become this.
// Time is measured in quarter-note beats from the start of the song (beat 0 = first beat of bar 1).

export type Hand = 'R' | 'L';
export type HandSel = Hand | 'both';

export interface SongNote {
  midi: number;
  start: number; // beats
  dur: number; // beats
  hand: Hand;
  finger?: number; // 1 (thumb) .. 5
}

export interface ChordSymbol {
  beat: number;
  symbol: string; // "C", "Am", "G7", ...
}

export interface Song {
  id: string;
  title: string;
  subtitle?: string;
  composer?: string;
  family: string; // songs that are versions of the same tune share a family
  version: 'rh' | 'both' | 'custom';
  difficulty: number; // 1 (easiest) .. 10
  tempo: number; // quarter-note beats per minute at 100% speed
  timeSig: [number, number];
  key: string; // "C", "G", "F", "Am", ...
  notes: SongNote[]; // sorted by start, then pitch
  chords: ChordSymbol[];
  measures: number;
  builtin: boolean;
  description?: string;
  recommendedLessons?: string[];
  createdAt?: number;
  source?: 'midi' | 'musicxml';
}

export const beatsPerMeasure = (song: Pick<Song, 'timeSig'>) => (song.timeSig[0] * 4) / song.timeSig[1];
export const lengthBeats = (song: Pick<Song, 'timeSig' | 'measures'>) => song.measures * beatsPerMeasure(song);
export const measureStart = (song: Pick<Song, 'timeSig'>, measure0: number) => measure0 * beatsPerMeasure(song);
export const measureOfBeat = (song: Pick<Song, 'timeSig'>, beat: number) =>
  Math.max(0, Math.floor((beat + 1e-9) / beatsPerMeasure(song)));

/** Metronome click spacing in beats: every quarter, every eighth in x/8 time, dotted quarter in compound time. */
export function clickInterval(song: Pick<Song, 'timeSig'>): number {
  const [num, den] = song.timeSig;
  if (den === 8) return num % 3 === 0 && num > 3 ? 1.5 : 0.5;
  if (den === 2) return 2;
  return 1;
}

export function handsPresent(song: Pick<Song, 'notes'>): Hand[] {
  const set = new Set(song.notes.map((n) => n.hand));
  return (['R', 'L'] as Hand[]).filter((h) => set.has(h));
}

export function sortNotes(notes: SongNote[]): SongNote[] {
  return [...notes].sort((a, b) => a.start - b.start || a.midi - b.midi || (a.hand < b.hand ? -1 : 1));
}

export function songRange(song: Pick<Song, 'notes'>): { lo: number; hi: number } {
  if (!song.notes.length) return { lo: 60, hi: 72 };
  let lo = 127;
  let hi = 0;
  for (const n of song.notes) {
    if (n.midi < lo) lo = n.midi;
    if (n.midi > hi) hi = n.midi;
  }
  return { lo, hi };
}

/** Notes the learner has to play for a given hand selection. */
export function requiredNotes(song: Pick<Song, 'notes'>, hands: HandSel): SongNote[] {
  return hands === 'both' ? song.notes : song.notes.filter((n) => n.hand === hands);
}

export interface NoteGroup {
  beat: number;
  notes: SongNote[];
  pitches: number[]; // unique, sorted
}

/** Notes sharing an onset (within a hair) form a group - a chord, or both hands striking together. */
export function noteGroups(notes: SongNote[]): NoteGroup[] {
  const sorted = sortNotes(notes);
  const groups: NoteGroup[] = [];
  for (const n of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last.beat - n.start) < 1e-6) {
      last.notes.push(n);
      if (!last.pitches.includes(n.midi)) last.pitches.push(n.midi);
    } else {
      groups.push({ beat: n.start, notes: [n], pitches: [n.midi] });
    }
  }
  for (const g of groups) g.pitches.sort((a, b) => a - b);
  return groups;
}

export const beatsToMs = (beats: number, bpm: number, speed = 1) => (beats * 60000) / (bpm * speed);
export const msToBeats = (ms: number, bpm: number, speed = 1) => (ms * bpm * speed) / 60000;
