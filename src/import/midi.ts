// Standard MIDI file import (the way you would bring in a pop song arrangement you are allowed to use).
// Turns every track (or, for single-track files, every channel) into a ParsedTrack with notes in
// quarter-note beats, and picks sensible default hands.

import { parseMidi } from 'midi-file';
import { ImportError, type Assign, type ParsedScore, type ParsedTrack, type RawNote } from './types';
import type { ChordSymbol } from '../core/song';

const SHARP_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const FLAT_KEYS = ['C', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb'];
const MINOR_SHARP = ['Am', 'Em', 'Bm', 'F#m', 'C#m', 'G#m', 'D#m', 'A#m'];
const MINOR_FLAT = ['Am', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm', 'Abm'];

export function keyFromSignature(sf: number, scale: number): string | undefined {
  if (sf < -7 || sf > 7 || !Number.isFinite(sf)) return undefined;
  const minor = scale === 1;
  const i = Math.abs(sf);
  return sf >= 0 ? (minor ? MINOR_SHARP : SHARP_KEYS)[i] : (minor ? MINOR_FLAT : FLAT_KEYS)[i];
}

const CHORD_RE = /^[A-G][#b]?(?:maj|min|m|M|dim|aug|sus[24]?|add\d+|\d+|[+-]|b5|#5|b9|#9)*(?:\/[A-G][#b]?)?$/;

interface Collected { track: number; channel: number; name: string; notes: RawNote[] }

export function parseMidiFile(data: Uint8Array, fileName = 'song.mid'): ParsedScore {
  let midi;
  try { midi = parseMidi(data); } catch { throw new ImportError('This does not look like a valid MIDI file.'); }
  const tpb = midi.header.ticksPerBeat;
  if (!tpb) throw new ImportError('This MIDI file uses SMPTE (time-code) timing, which is not supported. Re-export it with normal beat timing.');

  const warnings: string[] = [];
  let tempoEvents = 0, sigEvents = 0;
  let tempo = 0;
  let timeSig: [number, number] | undefined;
  let key: string | undefined;
  const chords: ChordSymbol[] = [];
  const collected: Collected[] = [];
  let drumsSkipped = 0;

  midi.tracks.forEach((events, ti) => {
    let tick = 0;
    let name = '';
    const open = new Map<string, number[]>(); // "ch:note" -> start ticks (FIFO)
    const perChannel = new Map<number, RawNote[]>();
    const close = (ch: number, note: number, endTick: number) => {
      const k = `${ch}:${note}`;
      const starts = open.get(k);
      if (!starts?.length) return;
      const s = starts.shift()!;
      if (ch === 9) { drumsSkipped++; return; }
      const list = perChannel.get(ch) ?? [];
      list.push({ midi: note, start: s / tpb, dur: Math.max(1, endTick - s) / tpb });
      perChannel.set(ch, list);
    };
    for (const ev of events) {
      tick += ev.deltaTime;
      switch (ev.type) {
        case 'trackName': if (!name) name = ev.text.trim(); break;
        case 'setTempo': tempoEvents++; if (!tempo) tempo = 60e6 / ev.microsecondsPerBeat; break;
        case 'timeSignature': sigEvents++; if (!timeSig) timeSig = [ev.numerator, ev.denominator] as [number, number]; break;
        case 'keySignature': if (!key) key = keyFromSignature(ev.key, ev.scale); break;
        case 'text': case 'marker': case 'lyrics': case 'cuePoint': {
          const t = ev.text.trim();
          if (t.length <= 9 && CHORD_RE.test(t)) chords.push({ beat: tick / tpb, symbol: t });
          break;
        }
        case 'noteOn':
          if (ev.velocity > 0) { const k = `${ev.channel}:${ev.noteNumber}`; open.set(k, [...(open.get(k) ?? []), tick]); }
          else close(ev.channel, ev.noteNumber, tick);
          break;
        case 'noteOff': close(ev.channel, ev.noteNumber, tick); break;
        default: break;
      }
    }
    for (const [k, starts] of open) { // notes never released: end with the track
      const [ch, note] = k.split(':').map(Number);
      for (const s of starts) { open.set(k, [s]); close(ch, note, tick); }
    }
    const chans = [...perChannel.keys()].sort((a, b) => a - b);
    // Single-track (type 0) files carry every instrument in one track, so offer each channel separately.
    if (midi.header.format === 0 && chans.length > 1) {
      for (const ch of chans) collected.push({ track: ti, channel: ch, name: `Channel ${ch + 1}`, notes: perChannel.get(ch)! });
    } else {
      const all = chans.flatMap((ch) => perChannel.get(ch)!);
      if (all.length) collected.push({ track: ti, channel: -1, name: name || `Track ${ti + 1}`, notes: all });
    }
  });

  const withNotes = collected.filter((c) => c.notes.length > 0);
  if (!withNotes.length) throw new ImportError('No notes were found in this MIDI file.');
  if (tempoEvents > 1) warnings.push('The tempo changes in this file; Piano Practice plays it at one steady tempo.');
  if (sigEvents > 1) warnings.push('The time signature changes in this file; only the first one is used.');
  if (drumsSkipped) warnings.push('Drum tracks (channel 10) were left out.');

  const tracks: ParsedTrack[] = withNotes.map((c, i) => ({
    id: `m${i}`, name: c.name, notes: c.notes.sort((a, b) => a.start - b.start || a.midi - b.midi), defaultAssign: 'skip' as Assign,
  }));
  assignDefaults(tracks);

  const useChords = chords.length >= 4 ? chords.sort((a, b) => a.beat - b.beat) : [];
  const title = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported song';
  return {
    title, source: 'midi',
    tempo: Math.round(tempo || 120),
    timeSig: timeSig && timeSig[0] > 0 && [2, 4, 8, 16].includes(timeSig[1]) ? timeSig : [4, 4],
    key, tracks, chords: useChords, warnings,
  };
}

const avg = (t: ParsedTrack) => t.notes.reduce((a, n) => a + n.midi, 0) / t.notes.length;

/** Guess hands: names first ("Right hand", "Left hand"), else highest track = right, lowest = left, one track = split. */
export function assignDefaults(tracks: ParsedTrack[]) {
  const usable = tracks.filter((t) => t.notes.length >= 4);
  const pool = usable.length ? usable : tracks;
  const byName = (re: RegExp) => tracks.find((t) => re.test(t.name)); // names count even for a short bass line
  const right = byName(/\b(right|rh|r\.h\.?|melody|vocal|lead)\b/i);
  const left = byName(/\b(left|lh|l\.h\.?|bass)\b/i);
  if (right || left) {
    if (right) right.defaultAssign = 'R';
    if (left && left !== right) left.defaultAssign = 'L';
    return;
  }
  if (pool.length === 1) { pool[0].defaultAssign = 'split'; return; }
  const ranked = [...pool].sort((a, b) => avg(b) - avg(a));
  ranked[0].defaultAssign = 'R';
  ranked[ranked.length - 1].defaultAssign = 'L';
}
