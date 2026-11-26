// A tiny text notation for writing the built-in songs, with bar-length checking so that a typo in a
// rhythm is caught by the test-suite instead of by a confused learner.
//
//   "E4:q/3 D4:q/2 C4:h/1 | r:w | C3+E3+G3:h/5,3,1"
//     pitch[+pitch...] : duration [ / finger[,finger...] ]      "r" is a rest, "|" is a bar line
//   durations: w=4  h=2  q=1  e=0.5  s=0.25, a trailing "." dots it (q. = 1.5); plain numbers work too.

import { nameToMidi } from './music';
import type { ChordSymbol, Hand, Song, SongNote } from './song';
import { beatsPerMeasure, sortNotes } from './song';

const DUR: Record<string, number> = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 };

export function parseDuration(s: string): number {
  if (/^\d+(\.\d+)?$/.test(s)) return parseFloat(s);
  const m = /^([whqes])(\.?)$/.exec(s);
  if (!m) throw new Error(`Bad duration "${s}"`);
  return DUR[m[1]] * (m[2] ? 1.5 : 1);
}

const TOKEN = /^(r|[A-G][#b]?-?\d(?:\+[A-G][#b]?-?\d)*):([whqes]\.?|\d+(?:\.\d+)?)(?:\/(\d(?:,\d)*))?$/;

export function parseHand(text: string, hand: Hand, barBeats: number, label = ''): { notes: SongNote[]; beats: number } {
  const notes: SongNote[] = [];
  let pos = 0;
  let bar = 1;
  const tokens = text.split(/\s+/).filter(Boolean);
  const checkBar = () => {
    const bars = pos / barBeats;
    if (Math.abs(bars - Math.round(bars)) > 1e-9) {
      throw new Error(`${label} ${hand}: bar ${bar} is the wrong length (ends at beat ${pos}, bar length ${barBeats})`);
    }
  };
  for (const tok of tokens) {
    if (tok === '|') {
      checkBar();
      bar++;
      continue;
    }
    const m = TOKEN.exec(tok);
    if (!m) throw new Error(`${label} ${hand}: cannot parse token "${tok}" in bar ${bar}`);
    const dur = parseDuration(m[2]);
    if (m[1] !== 'r') {
      const pitches = m[1].split('+').map(nameToMidi);
      const fingers = m[3] ? m[3].split(',').map(Number) : [];
      if (fingers.length && fingers.length !== pitches.length) {
        throw new Error(`${label} ${hand}: finger count does not match pitches in "${tok}"`);
      }
      pitches.forEach((midi, i) => notes.push({ midi, start: pos, dur, hand, finger: fingers[i] }));
    }
    pos += dur;
  }
  checkBar();
  return { notes, beats: pos };
}

export function parseChords(text: string): { chords: ChordSymbol[]; beats: number } {
  const chords: ChordSymbol[] = [];
  let pos = 0;
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (tok === '|') continue;
    const m = /^([A-G][#b]?[^:\s]*):(\d+(?:\.\d+)?)$/.exec(tok);
    if (!m) throw new Error(`Bad chord token "${tok}"`);
    chords.push({ beat: pos, symbol: m[1] });
    pos += parseFloat(m[2]);
  }
  return { chords, beats: pos };
}

export interface SongSpec {
  id: string;
  title: string;
  subtitle?: string;
  composer?: string;
  family: string;
  version: 'rh' | 'both';
  difficulty: number;
  tempo: number;
  timeSig: [number, number];
  key: string;
  rh: string;
  lh?: string;
  chords?: string;
  description?: string;
  recommendedLessons?: string[];
}

export function buildSong(spec: SongSpec): Song {
  const bar = beatsPerMeasure({ timeSig: spec.timeSig });
  const rh = parseHand(spec.rh, 'R', bar, spec.id);
  const lh = spec.lh ? parseHand(spec.lh, 'L', bar, spec.id) : { notes: [], beats: rh.beats };
  if (Math.abs(rh.beats - lh.beats) > 1e-9) {
    throw new Error(`${spec.id}: right hand is ${rh.beats} beats but left hand is ${lh.beats}`);
  }
  const ch = spec.chords ? parseChords(spec.chords) : { chords: [], beats: rh.beats };
  if (spec.chords && Math.abs(ch.beats - rh.beats) > 1e-9) {
    throw new Error(`${spec.id}: chord line is ${ch.beats} beats but the music is ${rh.beats}`);
  }
  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    composer: spec.composer,
    family: spec.family,
    version: spec.version,
    difficulty: spec.difficulty,
    tempo: spec.tempo,
    timeSig: spec.timeSig,
    key: spec.key,
    notes: sortNotes([...rh.notes, ...lh.notes]),
    chords: ch.chords,
    measures: Math.round(rh.beats / bar),
    builtin: true,
    description: spec.description,
    recommendedLessons: spec.recommendedLessons,
  };
}
