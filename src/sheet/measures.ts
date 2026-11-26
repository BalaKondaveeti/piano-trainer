// Turns a Song into engraver-friendly measures: notes quantised to a sixteenth-note grid, split at bar
// lines (with ties), split into durations that exist in notation (dotted values included), and gaps filled
// with rests. Pure and DOM-free, so it can be unit-tested. Imported scores are simplified here on purpose:
// one voice per hand, no tuplets - everything is rounded to the nearest sixteenth.

import { beatsPerMeasure, lengthBeats, type Hand, type Song } from '../core/song';

export interface SheetEvent {
  pos: number; // beats from the start of the measure
  dur: number; // beats; always a notatable value (4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25) or a full-bar rest
  midis: number[]; // ascending; empty = rest
  noteIdx: number[]; // indices into song.notes
  tieIn: boolean; // tied from the previous event
  tieOut: boolean; // tied into the next event
  fullBar?: boolean; // whole-measure rest
}

export interface SheetMeasure {
  index: number; // 0-based
  start: number; // beat of the barline
  treble: SheetEvent[];
  bass: SheetEvent[] | null;
}

export interface SheetModel {
  measures: SheetMeasure[];
  hasBass: boolean;
  barBeats: number;
}

const EPS = 1e-6;
const LEGAL = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];
export const GRID = 0.25;
const quant = (x: number) => Math.round(x / GRID) * GRID;

interface Meter { bar: number; compound: boolean }

function allowed(v: number, p: number, m: Meter): boolean {
  const on = (step: number) => Math.abs(p / step - Math.round(p / step)) < EPS;
  // Readability: off-beat pieces stay inside their beat, and 4/4 pieces do not straddle the middle of the bar.
  if (!on(1) && p + v > Math.floor(p + EPS) + 1 + EPS) return false;
  if (m.bar % 4 === 0 && v > 1 && p < 2 - EPS && p + v > 2 + EPS && !(p < EPS)) return false;
  switch (v) {
    case 4: return on(4) && m.bar >= 4;
    case 3: return on(m.bar) && m.bar >= 3;
    case 2: return on(m.bar % 4 === 0 ? 2 : 1);
    case 1.5: return on(m.compound ? 1.5 : 1);
    case 1: return on(1);
    case 0.75: return on(0.5);
    case 0.5: return on(0.5);
    default: return true;
  }
}

/** Split a duration starting at position p (in beats, inside a bar) into notatable pieces. */
export function splitDuration(p: number, dur: number, m: Meter): number[] {
  const out: number[] = [];
  let rem = dur;
  let pos = p;
  while (rem > EPS) {
    const v = LEGAL.find((x) => x <= rem + EPS && allowed(x, pos, m)) ?? GRID;
    out.push(v);
    rem -= v;
    pos += v;
  }
  return out;
}

interface Raw { start: number; dur: number; midis: number[]; noteIdx: number[] }

/** One voice for a hand: chords grouped by (quantised) onset, each lasting until the next onset at most. */
function voiceOf(song: Song, hand: Hand, total: number): Raw[] {
  const groups = new Map<number, { midis: number[]; idx: number[]; dur: number }>();
  song.notes.forEach((n, i) => {
    if (n.hand !== hand) return;
    const start = quant(n.start);
    if (start >= total - EPS) return;
    const dur = Math.max(GRID, quant(n.dur));
    const g = groups.get(start);
    if (g) { g.midis.push(n.midi); g.idx.push(i); g.dur = Math.min(g.dur, dur); }
    else groups.set(start, { midis: [n.midi], idx: [i], dur });
  });
  const starts = [...groups.keys()].sort((a, b) => a - b);
  return starts.map((s, k) => {
    const g = groups.get(s)!;
    const limit = (k + 1 < starts.length ? starts[k + 1] : total) - s;
    return { start: s, dur: Math.min(g.dur, limit), midis: [...new Set(g.midis)].sort((a, b) => a - b), noteIdx: g.idx };
  });
}

function sliceIntoMeasures(raws: Raw[], measures: number, m: Meter): SheetEvent[][] {
  const out: SheetEvent[][] = Array.from({ length: measures }, () => []);
  const addRest = (bar: number, pos: number, dur: number) => {
    let p = pos;
    for (const v of splitDuration(p, dur, m)) {
      out[bar].push({ pos: p, dur: v, midis: [], noteIdx: [], tieIn: false, tieOut: false });
      p += v;
    }
  };
  let cursor = 0; // absolute beat up to which the voice has been filled
  const fillGap = (to: number) => {
    while (cursor < to - EPS) {
      const bar = Math.min(measures - 1, Math.floor((cursor + EPS) / m.bar));
      const barEnd = (bar + 1) * m.bar;
      const end = Math.min(to, barEnd);
      addRest(bar, cursor - bar * m.bar, end - cursor);
      cursor = end;
    }
  };
  for (const r of raws) {
    fillGap(r.start);
    // Cut at bar lines, then into notatable values.
    const pieces: { bar: number; pos: number; dur: number }[] = [];
    let s = r.start;
    let left = r.dur;
    while (left > EPS) {
      const bar = Math.min(measures - 1, Math.floor((s + EPS) / m.bar));
      const room = (bar + 1) * m.bar - s;
      const d = Math.min(left, room);
      let p = s - bar * m.bar;
      for (const v of splitDuration(p, d, m)) { pieces.push({ bar, pos: p, dur: v }); p += v; }
      s += d;
      left -= d;
    }
    pieces.forEach((pc, i) => {
      out[pc.bar].push({
        pos: pc.pos, dur: pc.dur, midis: r.midis, noteIdx: r.noteIdx,
        tieIn: i > 0, tieOut: i < pieces.length - 1,
      });
    });
    cursor = r.start + r.dur;
  }
  fillGap(measures * m.bar);
  // Whole-bar rests are drawn as one centred whole rest.
  return out.map((evs) => {
    if (evs.length > 0 && evs.every((e) => e.midis.length === 0)) {
      return [{ pos: 0, dur: m.bar, midis: [], noteIdx: [], tieIn: false, tieOut: false, fullBar: true }];
    }
    return evs;
  });
}

export function buildSheetModel(song: Song): SheetModel {
  const bar = beatsPerMeasure(song);
  const meter: Meter = { bar, compound: song.timeSig[1] === 8 && song.timeSig[0] % 3 === 0 };
  const total = lengthBeats(song);
  const hasBass = song.notes.some((n) => n.hand === 'L');
  const treble = sliceIntoMeasures(voiceOf(song, 'R', total), song.measures, meter);
  const bass = hasBass ? sliceIntoMeasures(voiceOf(song, 'L', total), song.measures, meter) : null;
  const measures: SheetMeasure[] = treble.map((t, i) => ({ index: i, start: i * bar, treble: t, bass: bass ? bass[i] : null }));
  return { measures, hasBass, barBeats: bar };
}
