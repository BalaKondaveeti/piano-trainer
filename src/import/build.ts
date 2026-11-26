// Turns a parsed score (from MIDI or MusicXML) plus the user's choices into a Song the app can play.

import { guessKey, isKnownKey, pitchClass } from '../core/music';
import { beatsPerMeasure, sortNotes, type Hand, type Song, type SongNote } from '../core/song';
import { inferChords } from './chords';
import { ImportError, type Assign, type ParsedScore } from './types';

export interface BuildOptions {
  title: string;
  assignments: Record<string, Assign>; // track id -> what to do with it
  splitMidi: number; // for "split" tracks
  tempo?: number;
  key?: string;
  chords: 'file' | 'guess' | 'off';
}

export const MAX_MEASURES = 400;
export const MAX_NOTES = 6000;

/** 1/12 of a beat covers sixteenth notes and triplets alike. */
const GRID = 12;
const snap = (x: number) => Math.round(x * GRID) / GRID;

export function defaultOptions(p: ParsedScore): BuildOptions {
  const assignments: Record<string, Assign> = {};
  for (const t of p.tracks) assignments[t.id] = t.defaultAssign;
  return { title: p.title, assignments, splitMidi: 60, chords: p.chords.length ? 'file' : 'guess' };
}

export function buildImportedSong(p: ParsedScore, opts: BuildOptions, now = Date.now()): Song {
  const offset = p.offset ?? 0;
  const notes: SongNote[] = [];
  for (const t of p.tracks) {
    const a = opts.assignments[t.id] ?? 'skip';
    if (a === 'skip') continue;
    for (const n of t.notes) {
      const hand: Hand = a === 'split' ? (n.midi >= opts.splitMidi ? 'R' : 'L') : a;
      const start = snap(n.start + offset);
      if (start < 0) continue;
      const note: SongNote = { midi: n.midi, start, dur: Math.max(1 / GRID, snap(n.dur)), hand };
      if (n.finger && n.finger >= 1 && n.finger <= 5) note.finger = n.finger;
      notes.push(note);
    }
  }
  if (notes.length === 0) throw new ImportError('No notes are assigned to a hand. Give at least one track to the right or left hand.');

  // One key can only be struck once at a time: cut a note short where the same key is hit again.
  const sorted = sortNotes(notes);
  const lastByKey = new Map<string, SongNote>();
  const unique: SongNote[] = [];
  for (const n of sorted) {
    const k = `${n.hand}${n.midi}`;
    const prev = lastByKey.get(k);
    if (prev) {
      if (Math.abs(prev.start - n.start) < 1e-6) { if (n.dur > prev.dur) prev.dur = n.dur; continue; } // same note twice at once
      if (prev.start + prev.dur > n.start) prev.dur = Math.max(1 / GRID, n.start - prev.start);
    }
    lastByKey.set(k, n);
    unique.push(n);
  }

  const bar = beatsPerMeasure({ timeSig: p.timeSig });
  const end = Math.max(...unique.map((n) => n.start + n.dur));
  let measures = Math.max(1, Math.ceil((end - 1e-6) / bar));
  const warnings = [...p.warnings];
  let final = unique;
  if (measures > MAX_MEASURES) {
    warnings.push(`The piece is ${measures} bars long; only the first ${MAX_MEASURES} were kept.`);
    measures = MAX_MEASURES;
    final = unique.filter((n) => n.start < measures * bar - 1e-6);
  }
  if (final.length > MAX_NOTES) {
    throw new ImportError(`This file has ${final.length} notes in the tracks you chose. The limit is ${MAX_NOTES}. Skip some tracks (drums, strings, guitar) and try again.`);
  }

  const midis = final.map((n) => n.midi);
  const key = opts.key && isKnownKey(opts.key) ? opts.key : p.key && isKnownKey(p.key) ? p.key : guessKey(midis);
  const tempo = Math.max(30, Math.min(240, Math.round(opts.tempo ?? p.tempo)));

  let chords = opts.chords === 'file' ? p.chords.map((c) => ({ beat: snap(c.beat + offset), symbol: c.symbol })).filter((c) => c.beat < measures * bar) : [];
  if (opts.chords === 'guess') chords = inferChords(final, bar, measures, key);

  const id = `import-${now.toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  const song: Song = {
    id,
    title: opts.title.trim() || 'Imported song',
    subtitle: 'Imported',
    family: id,
    version: 'custom',
    difficulty: estimateDifficulty(final, tempo),
    tempo,
    timeSig: p.timeSig,
    key,
    notes: final,
    chords,
    measures,
    builtin: false,
    description: warnings.length ? warnings.join(' ') : `Imported from a ${p.source === 'midi' ? 'MIDI' : 'MusicXML'} file.`,
    recommendedLessons: chords.length ? ['lead-sheets'] : undefined,
    createdAt: now,
    source: p.source,
  };
  return song;
}

/** A rough 1..10 difficulty so imported songs sort sensibly next to the built-in ones. */
export function estimateDifficulty(notes: SongNote[], tempo: number): number {
  if (!notes.length) return 1;
  const first = Math.min(...notes.map((n) => n.start));
  const last = Math.max(...notes.map((n) => n.start + n.dur));
  const seconds = Math.max(1, ((last - first) * 60) / tempo);
  const perSec = notes.length / seconds;
  const lo = Math.min(...notes.map((n) => n.midi));
  const hi = Math.max(...notes.map((n) => n.midi));
  const both = notes.some((n) => n.hand === 'L') && notes.some((n) => n.hand === 'R');
  // biggest handful at once
  const byStart = new Map<string, number>();
  for (const n of notes) { const k = `${n.hand}${n.start}`; byStart.set(k, (byStart.get(k) ?? 0) + 1); }
  const chordy = Math.max(...byStart.values()) >= 3;
  const black = notes.filter((n) => [1, 3, 6, 8, 10].includes(pitchClass(n.midi))).length / notes.length;
  let d = 1 + Math.min(4, perSec / 1.6) + (both ? 1.5 : 0) + Math.min(1.5, Math.max(0, hi - lo - 12) / 12) + (chordy ? 0.8 : 0) + black * 2;
  d = Math.max(1, Math.min(10, d));
  return Math.round(d);
}
