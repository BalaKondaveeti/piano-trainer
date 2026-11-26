// Engraves a Song with VexFlow into an SVG and returns the geometry the UI needs: where each beat is on
// the page (for the moving cursor), which SVG element belongs to which notes (for colouring), and where each
// measure is (for click-to-loop). Labels (note names, finger numbers, chord symbols) live in their own
// groups so the UI can toggle them with CSS instead of re-engraving.

import {
  Accidental, Barline, Beam, Dot, Formatter, Fraction, Renderer, Stave, StaveConnector, StaveNote, StaveTie, Voice,
} from 'vexflow/bravura';
import type { Song } from '../core/song';
import { spell, spelledName } from '../core/music';
import { buildSheetModel, type SheetEvent, type SheetModel } from './measures';

export interface SheetSystem {
  index: number;
  top: number; // px of the top of the system area
  cursorTop: number;
  cursorHeight: number;
  startBeat: number;
  endBeat: number;
  anchors: { beat: number; x: number }[]; // ascending in beat, with a sentinel at endBeat
  measures: { index: number; x0: number; x1: number }[];
}

export interface SheetEventRef {
  beat: number; // absolute start
  dur: number;
  noteIdx: number[];
  hand: 'R' | 'L';
  el: SVGElement | undefined;
  cls: string; // last status class applied
}

export interface SheetLayout {
  width: number;
  height: number;
  systems: SheetSystem[];
  events: SheetEventRef[];
  model: SheetModel;
}

export interface RenderOptions {
  width: number;
  minMeasureWidth?: number;
}

const LINE = 10; // staff line spacing (VexFlow default)
const MARGIN_X = 14;
const TOP_PAD = 14;
const TREBLE_TOP_LINE = 40; // VexFlow puts the top line 4 spaces below the stave's y
const STAFF_H = 4 * LINE;
const BASS_GAP = 104; // room between the staves for note names / finger numbers of the right hand
const LABEL_BELOW = 34;
const SYSTEM_GAP = 28;

const DURATION: Record<number, { d: string; dots: number }> = {
  4: { d: 'w', dots: 0 }, 3: { d: 'h', dots: 1 }, 2: { d: 'h', dots: 0 }, 1.5: { d: 'q', dots: 1 }, 1: { d: 'q', dots: 0 },
  0.75: { d: '8', dots: 1 }, 0.5: { d: '8', dots: 0 }, 0.25: { d: '16', dots: 0 },
};

const vexKey = (midi: number, key: string) => {
  const s = spell(midi, key);
  return `${s.letter.toLowerCase()}${s.accidental}/${s.octave}`;
};

interface BuiltStaff {
  notes: StaveNote[];
  events: SheetEvent[];
  beams: Beam[];
  voice: Voice;
}

function buildStaff(events: SheetEvent[], clef: 'treble' | 'bass', song: Song): BuiltStaff {
  const notes: StaveNote[] = [];
  for (const e of events) {
    const rest = e.midis.length === 0;
    const spec = e.fullBar ? { d: 'w', dots: 0 } : DURATION[e.dur] ?? { d: '16', dots: 0 };
    const note = new StaveNote({
      keys: rest ? [clef === 'treble' ? 'b/4' : 'd/3'] : e.midis.map((m) => vexKey(m, song.key)),
      duration: spec.d + (rest ? 'r' : ''),
      clef,
      autoStem: true,
      alignCenter: !!e.fullBar,
    });
    if (spec.dots) Dot.buildAndAttach([note], { all: true });
    notes.push(note);
  }
  const compound = song.timeSig[1] === 8 && song.timeSig[0] % 3 === 0;
  const beams = Beam.generateBeams(notes, { groups: [compound ? new Fraction(3, 8) : new Fraction(1, 4)] });
  const voice = new Voice({ numBeats: song.timeSig[0], beatValue: song.timeSig[1] }).setMode(Voice.Mode.SOFT);
  voice.addTickables(notes);
  return { notes, events, beams, voice };
}

interface MeasureBuild { treble: BuiltStaff; bass: BuiltStaff | null }

function buildMeasure(model: SheetModel, i: number, song: Song): MeasureBuild {
  const m = model.measures[i];
  return {
    treble: buildStaff(m.treble, 'treble', song),
    bass: m.bass ? buildStaff(m.bass, 'bass', song) : null,
  };
}

function modifiersWidth(first: boolean, withTime: boolean, song: Song): number {
  const s = new Stave(0, 0, 400);
  if (first) {
    s.addClef('treble').addKeySignature(song.key);
    if (withTime) s.addTimeSignature(`${song.timeSig[0]}/${song.timeSig[1]}`);
  }
  return s.getNoteStartX();
}

export function renderSheet(container: HTMLElement, song: Song, opts: RenderOptions): SheetLayout {
  container.innerHTML = '';
  const model = buildSheetModel(song);
  const W = Math.max(420, opts.width);
  const usable = W - MARGIN_X * 2;

  // ---- 1. measure the natural width of every bar ----
  const minContent: number[] = model.measures.map((_, i) => {
    const b = buildMeasure(model, i, song);
    const stave = new Stave(0, 0, 300);
    const voices = [b.treble.voice, ...(b.bass ? [b.bass.voice] : [])];
    b.treble.notes.forEach((n) => n.setStave(stave));
    b.bass?.notes.forEach((n) => n.setStave(stave));
    Accidental.applyAccidentals([b.treble.voice], song.key);
    if (b.bass) Accidental.applyAccidentals([b.bass.voice], song.key);
    const f = new Formatter();
    for (const v of voices) f.joinVoices([v]);
    return Math.max(opts.minMeasureWidth ?? 74, f.preCalculateMinTotalWidth(voices) + 26);
  });

  // ---- 2. pack bars into systems ----
  const firstOffset = (sysIndex: number) => modifiersWidth(true, sysIndex === 0, song);
  const plainOffset = modifiersWidth(false, false, song);
  const rows: { from: number; to: number; widths: number[] }[] = [];
  let i = 0;
  while (i < model.measures.length) {
    const sysIndex = rows.length;
    const from = i;
    const widths: number[] = [];
    let used = 0;
    while (i < model.measures.length) {
      // The first bar of a system also carries the clef / key signature (and the time signature on line 1).
      const extra = widths.length === 0 ? firstOffset(sysIndex) - plainOffset : 0;
      const w = minContent[i] + plainOffset + extra;
      if (widths.length > 0 && used + w > usable) break;
      widths.push(w);
      used += w;
      i++;
    }
    rows.push({ from, to: i, widths });
  }

  // Stretch each row to the page width (the last row only a little, so it does not look sparse).
  rows.forEach((row, r) => {
    const natural = row.widths.reduce((a, b) => a + b, 0);
    const free = usable - natural;
    const isLast = r === rows.length - 1;
    const factor = isLast ? Math.min(1 + free / natural, 1.35) : 1 + free / natural;
    row.widths = row.widths.map((w) => w * Math.max(1, factor));
  });

  // ---- 3. draw ----
  const sysHeight = (model.hasBass ? TREBLE_TOP_LINE + STAFF_H + BASS_GAP + STAFF_H : TREBLE_TOP_LINE + STAFF_H) + LABEL_BELOW + 8;
  const H = TOP_PAD + rows.length * (sysHeight + SYSTEM_GAP);
  const renderer = new Renderer(container as HTMLDivElement, Renderer.Backends.SVG);
  renderer.resize(W, H);
  const ctx = renderer.getContext();
  ctx.setFont('Arial', 11, 'bold');

  const layout: SheetLayout = { width: W, height: H, systems: [], events: [], model };
  const noteBySystem: Map<string, StaveNote> = new Map(); // "bar:staff:eventIdx" -> note
  const lastEventKey = (bar: number, staff: 'T' | 'B', k: number) => `${bar}:${staff}:${k}`;

  rows.forEach((row, r) => {
    const top = TOP_PAD + r * (sysHeight + SYSTEM_GAP);
    const trebleY = top;
    const bassY = top + TREBLE_TOP_LINE + STAFF_H + BASS_GAP - TREBLE_TOP_LINE;
    const trebleTopLine = trebleY + TREBLE_TOP_LINE;
    const trebleBottom = trebleTopLine + STAFF_H;
    const bassTopLine = bassY + TREBLE_TOP_LINE;
    const bassBottom = bassTopLine + STAFF_H;

    const system: SheetSystem = {
      index: r, top,
      cursorTop: trebleTopLine - 12,
      cursorHeight: (model.hasBass ? bassBottom : trebleBottom) - trebleTopLine + 24,
      startBeat: row.from * model.barBeats,
      endBeat: row.to * model.barBeats,
      anchors: [], measures: [],
    };

    // The note-start x must match between the two staves of a measure, or the beats will not line up.
    let x = MARGIN_X;
    const staves: { t: Stave; b: Stave | null; build: MeasureBuild; x: number; w: number }[] = [];
    for (let k = row.from; k < row.to; k++) {
      const first = k === row.from;
      const w = row.widths[k - row.from];
      const t = new Stave(x, trebleY, w);
      const b = model.hasBass ? new Stave(x, bassY, w) : null;
      if (first) {
        for (const s of [t, b]) {
          if (!s) continue;
          s.addClef(s === t ? 'treble' : 'bass').addKeySignature(song.key);
          if (r === 0) s.addTimeSignature(`${song.timeSig[0]}/${song.timeSig[1]}`);
        }
      }
      if (b) {
        const nx = Math.max(t.getNoteStartX(), b.getNoteStartX());
        t.setNoteStartX(nx);
        b.setNoteStartX(nx);
      }
      if (k === model.measures.length - 1) {
        t.setEndBarType(Barline.type.END);
        b?.setEndBarType(Barline.type.END);
      }
      t.setContext(ctx).draw();
      b?.setContext(ctx).draw();
      staves.push({ t, b, build: buildMeasure(model, k, song), x, w });
      x += w;
    }

    // Brace, bar connectors.
    if (model.hasBass) {
      const first = staves[0];
      new StaveConnector(first.t, first.b!).setType('brace').setContext(ctx).draw();
      new StaveConnector(first.t, first.b!).setType('singleLeft').setContext(ctx).draw();
      for (const s of staves) new StaveConnector(s.t, s.b!).setType('singleRight').setContext(ctx).draw();
    }

    // Notes.
    const nameTexts: { x: number; y: number; text: string; cls: string }[] = [];
    const anchorMap = new Map<number, number>();

    staves.forEach((s, idx) => {
      const k = row.from + idx;
      const vs = [s.build.treble.voice, ...(s.build.bass ? [s.build.bass.voice] : [])];
      Accidental.applyAccidentals([s.build.treble.voice], song.key);
      if (s.build.bass) Accidental.applyAccidentals([s.build.bass.voice], song.key);
      const formatter = new Formatter();
      for (const v of vs) formatter.joinVoices([v]);
      const width = s.t.getNoteEndX() - s.t.getNoteStartX() - 16;
      formatter.format(vs, Math.max(30, width));

      const drawStaff = (built: BuiltStaff, stave: Stave, staff: 'T' | 'B', hand: 'R' | 'L') => {
        built.voice.draw(ctx, stave);
        built.beams.forEach((bm) => bm.setContext(ctx).draw());
        built.notes.forEach((note, ei) => {
          const ev = built.events[ei];
          noteBySystem.set(lastEventKey(k, staff, ei), note);
          const absX = note.getAbsoluteX();
          const beat = model.measures[k].start + ev.pos;
          if (!anchorMap.has(beat) || staff === 'T') anchorMap.set(beat, absX);
          if (ev.midis.length) {
            layout.events.push({ beat, dur: ev.dur, noteIdx: ev.noteIdx, hand, el: note.getSVGElement(), cls: '' });
            const cx = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
            const labelY = (staff === 'T' ? trebleBottom : bassBottom) + LABEL_BELOW - 6;
            const nm = ev.midis.map((m) => spelledName(m, song.key));
            nameTexts.push({ x: cx, y: labelY, text: ev.midis.length > 2 ? nm[0] + '…' : nm.join('·'), cls: 'lyr-names' });
            const fs = ev.noteIdx.map((i2) => song.notes[i2].finger).filter((f): f is number => !!f);
            if (fs.length) nameTexts.push({ x: cx, y: labelY + 14, text: fs.join('·'), cls: 'lyr-fingers' });
          }
        });
      };
      drawStaff(s.build.treble, s.t, 'T', 'R');
      if (s.build.bass && s.b) drawStaff(s.build.bass, s.b, 'B', 'L');
      system.measures.push({ index: k, x0: s.x, x1: s.x + s.w });
      system.anchors.push({ beat: model.measures[k].start, x: s.t.getNoteStartX() });
    });

    // Anchors for the cursor.
    const pts = [...anchorMap.entries()].map(([beat, ax]) => ({ beat, x: ax })).sort((a, b) => a.beat - b.beat);
    // The cursor sits just left of the note head.
    system.anchors = pts.map((p) => ({ beat: p.beat, x: p.x - 4 }));
    system.anchors.push({ beat: system.endBeat, x: staves[staves.length - 1].t.getNoteEndX() - 6 });
    layout.systems.push(system);

    // Chord symbols above the staff.
    const xAt = (beat: number) => {
      const a = system.anchors;
      for (let j = 0; j < a.length - 1; j++) {
        if (beat >= a[j].beat - 1e-6 && beat < a[j + 1].beat - 1e-6) {
          const t = (beat - a[j].beat) / (a[j + 1].beat - a[j].beat);
          return a[j].x + 4 + t * (a[j + 1].x - a[j].x);
        }
      }
      return a[a.length - 1].x;
    };
    for (const c of song.chords) {
      if (c.beat < system.startBeat - 1e-6 || c.beat >= system.endBeat - 1e-6) continue;
      nameTexts.push({ x: xAt(c.beat) + 2, y: trebleTopLine - 18, text: c.symbol, cls: 'lyr-chords' });
    }

    // Draw the label texts, each layer in its own group (save/restore so the colours do not leak into the notes).
    ctx.save();
    for (const layer of ['lyr-names', 'lyr-fingers', 'lyr-chords']) {
      ctx.openGroup(layer);
      for (const t of nameTexts.filter((x2) => x2.cls === layer)) {
        ctx.setFont('Arial', layer === 'lyr-chords' ? 15 : 11, 'bold');
        ctx.setFillStyle(layer === 'lyr-chords' ? '#2b3a67' : layer === 'lyr-fingers' ? '#8a4b00' : '#444a57');
        const approx = t.text.length * (layer === 'lyr-chords' ? 0 : 3.2);
        ctx.fillText(t.text, t.x - approx, t.y);
      }
      ctx.closeGroup();
    }
    ctx.restore();

    // Ties inside the system and to/from neighbouring systems.
    if (row.from > 0) {
      for (const [staff, getEvents] of [['T', (m: number) => model.measures[m].treble], ['B', (m: number) => model.measures[m].bass]] as const) {
        const prev = getEvents(row.from - 1);
        const cur = getEvents(row.from);
        if (!prev || !cur || !prev[prev.length - 1].tieOut) continue;
        const note = noteBySystem.get(lastEventKey(row.from, staff, 0));
        const idx = cur[0].midis.map((_m, n) => n);
        if (note && idx.length) new StaveTie({ firstNote: null, lastNote: note, firstIndexes: idx, lastIndexes: idx }).setContext(ctx).draw();
      }
    }
    staves.forEach((_, idx) => {
      const k = row.from + idx;
      for (const [staff, getEvents] of [['T', (m: number) => model.measures[m].treble], ['B', (m: number) => model.measures[m].bass]] as const) {
        const evs = getEvents(k);
        if (!evs) continue;
        evs.forEach((e, ei) => {
          if (!e.tieOut) return;
          const first = noteBySystem.get(lastEventKey(k, staff, ei)) ?? null;
          let nextBar = k;
          let nextIdx = ei + 1;
          if (nextIdx >= evs.length) { nextBar = k + 1; nextIdx = 0; }
          const nextEvs = nextBar < model.measures.length ? getEvents(nextBar) : null;
          if (!nextEvs) return;
          const sameSystem = nextBar < row.to;
          const indexes = e.midis.map((_m, n) => n);
          if (sameSystem) {
            const last = noteBySystem.get(lastEventKey(nextBar, staff, nextIdx)) ?? null;
            if (first && last) new StaveTie({ firstNote: first, lastNote: last, firstIndexes: indexes, lastIndexes: indexes }).setContext(ctx).draw();
          } else if (first) {
            // The tie runs off the end of this system; it is finished in the next one.
            new StaveTie({ firstNote: first, lastNote: null, firstIndexes: indexes, lastIndexes: indexes }).setContext(ctx).draw();
          }
        });
      }
    });
  });

  layout.events.sort((a, b) => a.beat - b.beat);
  return layout;
}

/** x position of the cursor at a given beat position (linear between neighbouring anchors). */
export function cursorX(sys: SheetSystem, beat: number): number {
  const a = sys.anchors;
  if (beat <= a[0].beat) return a[0].x;
  for (let j = 0; j < a.length - 1; j++) {
    if (beat < a[j + 1].beat) {
      const span = a[j + 1].beat - a[j].beat;
      return a[j].x + ((beat - a[j].beat) / (span || 1)) * (a[j + 1].x - a[j].x);
    }
  }
  return a[a.length - 1].x;
}

export function systemAt(layout: SheetLayout, beat: number): SheetSystem {
  const s = layout.systems;
  for (let i = s.length - 1; i >= 0; i--) if (beat >= s[i].startBeat - 1e-6) return s[i];
  return s[0];
}
