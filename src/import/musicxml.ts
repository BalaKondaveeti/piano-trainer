// MusicXML import (score-partwise, plain .musicxml / .xml or compressed .mxl). Reads notes with ties,
// chords, rests/backup/forward, fingerings and chord symbols (<harmony>), and maps every part+staff to a
// ParsedTrack. Uses the browser's DOMParser.

import { strFromU8, unzipSync } from 'fflate';
import { ImportError, type Assign, type ParsedScore, type ParsedTrack, type RawNote } from './types';
import type { ChordSymbol } from '../core/song';
import { keyFromSignature } from './midi';

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const KIND: Record<string, string> = {
  major: '', minor: 'm', dominant: '7', 'major-seventh': 'maj7', 'minor-seventh': 'm7', diminished: 'dim', augmented: 'aug',
  'suspended-fourth': 'sus4', 'suspended-second': 'sus2', 'major-sixth': '6', 'minor-sixth': 'm6', 'dominant-ninth': '9',
  'half-diminished': 'm7b5', 'diminished-seventh': 'dim7', 'major-minor': 'm(maj7)', power: '5', 'dominant-seventh': '7', 'min': 'm', 'maj': '',
};

const kids = (el: Element, tag?: string): Element[] => Array.from(el.children).filter((c) => !tag || c.tagName === tag);
const kid = (el: Element | null | undefined, tag: string): Element | null => (el ? kids(el, tag)[0] ?? null : null);
const txt = (el: Element | null | undefined, tag: string): string | undefined => kid(el, tag)?.textContent?.trim();
const num = (el: Element | null | undefined, tag: string): number | undefined => {
  const t = txt(el, tag);
  if (t === undefined || t === '') return undefined;
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
};

export function parseMxl(data: Uint8Array, fileName = 'score.mxl'): ParsedScore {
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(data); } catch { throw new ImportError('This .mxl file could not be unzipped.'); }
  let path: string | undefined;
  const container = files['META-INF/container.xml'];
  if (container) {
    const doc = new DOMParser().parseFromString(strFromU8(container), 'application/xml');
    path = doc.getElementsByTagName('rootfile')[0]?.getAttribute('full-path') ?? undefined;
  }
  if (!path || !files[path]) path = Object.keys(files).find((f) => !f.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(f));
  if (!path) throw new ImportError('No score was found inside this .mxl file.');
  return parseMusicXml(strFromU8(files[path]), fileName);
}

interface TrackBuild { id: string; name: string; notes: RawNote[]; clef: string }

export function parseMusicXml(text: string, fileName = 'score.musicxml'): ParsedScore {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length || !doc.documentElement) throw new ImportError('This file could not be read as MusicXML.');
  const root = doc.documentElement;
  if (root.tagName === 'score-timewise') throw new ImportError('This is a "timewise" MusicXML file. Re-export it from your notation program as "partwise" (the usual default).');
  if (root.tagName !== 'score-partwise') throw new ImportError('This does not look like a MusicXML score.');

  const warnings: string[] = [];
  const title = txt(kid(root, 'work'), 'work-title') || txt(root, 'movement-title') || fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
  const names = new Map<string, string>();
  for (const sp of Array.from(root.getElementsByTagName('score-part'))) names.set(sp.getAttribute('id') ?? '', txt(sp, 'part-name') ?? '');

  let timeSig: [number, number] | undefined;
  let key: string | undefined;
  let tempo: number | undefined;
  let sawRepeat = false;
  let offset = 0;
  const chords: ChordSymbol[] = [];
  const builds: TrackBuild[] = [];
  const parts = kids(root, 'part');
  if (!parts.length) throw new ImportError('No parts were found in this score.');

  parts.forEach((part, pi) => {
    const partId = part.getAttribute('id') ?? `P${pi + 1}`;
    const partName = names.get(partId) || `Part ${pi + 1}`;
    let divisions = 1;
    let staves = 1;
    const clefs = new Map<number, string>();
    const tracks = new Map<number, TrackBuild>();
    const getTrack = (staff: number) => {
      let t = tracks.get(staff);
      if (!t) { t = { id: `${partId}:${staff}`, name: partName, notes: [], clef: clefs.get(staff) ?? (staff === 2 ? 'F' : 'G') }; tracks.set(staff, t); }
      return t;
    };
    const open = new Map<string, RawNote>(); // ties in progress: "staff:voice:midi"
    let measureStart = 0; // beats

    kids(part, 'measure').forEach((m, mi) => {
      let cursor = 0; // divisions inside the measure
      let maxCursor = 0;
      let lastStart = 0;
      const beatOf = (c: number) => measureStart + c / divisions;
      for (const el of kids(m)) {
        switch (el.tagName) {
          case 'attributes': {
            const d = num(el, 'divisions'); if (d) divisions = d;
            const st = num(el, 'staves'); if (st) staves = st;
            for (const c of kids(el, 'clef')) clefs.set(Number(c.getAttribute('number') ?? 1), txt(c, 'sign') ?? 'G');
            const t = kid(el, 'time');
            if (t && !timeSig) { const b = num(t, 'beats'), bt = num(t, 'beat-type'); if (b && bt) timeSig = [b, bt]; }
            const k = kid(el, 'key');
            if (k && key === undefined) { const f = num(k, 'fifths'); if (f !== undefined) key = keyFromSignature(f, txt(k, 'mode') === 'minor' ? 1 : 0); }
            break;
          }
          case 'direction': {
            const s = kid(el, 'sound');
            const tp = s ? Number(s.getAttribute('tempo')) : NaN;
            if (!tempo && tp > 0) tempo = tp;
            const met = el.getElementsByTagName('metronome')[0];
            if (!tempo && met) {
              const unit = txt(met, 'beat-unit'); const pm = Number(txt(met, 'per-minute'));
              if (pm > 0) tempo = pm * ({ whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25 }[unit ?? 'quarter'] ?? 1) * (kid(met, 'beat-unit-dot') ? 1.5 : 1);
            }
            for (const r of Array.from(el.getElementsByTagName('repeat'))) { void r; sawRepeat = true; }
            break;
          }
          case 'sound': { const tp = Number(el.getAttribute('tempo')); if (!tempo && tp > 0) tempo = tp; break; }
          case 'barline': if (kid(el, 'repeat') || kid(el, 'ending')) sawRepeat = true; break;
          case 'harmony': {
            const rs = txt(kid(el, 'root'), 'root-step');
            if (rs && pi === 0) {
              const alter = num(kid(el, 'root'), 'root-alter') ?? 0;
              const kindEl = kid(el, 'kind');
              const kindName = kindEl?.textContent?.trim() ?? '';
              const suffix = kindName in KIND ? KIND[kindName] : (kindEl?.getAttribute('text') ?? '');
              const bs = txt(kid(el, 'bass'), 'bass-step');
              const bAlter = num(kid(el, 'bass'), 'bass-alter') ?? 0;
              const acc = (a: number) => (a > 0 ? '#' : a < 0 ? 'b' : '');
              chords.push({ beat: beatOf(cursor), symbol: rs + acc(alter) + suffix + (bs ? `/${bs}${acc(bAlter)}` : '') });
            }
            break;
          }
          case 'backup': cursor -= num(el, 'duration') ?? 0; break;
          case 'forward': cursor += num(el, 'duration') ?? 0; maxCursor = Math.max(maxCursor, cursor); break;
          case 'note': {
            const isChord = !!kid(el, 'chord');
            const dur = num(el, 'duration') ?? 0;
            const start = isChord ? lastStart : cursor;
            if (!isChord) lastStart = cursor;
            const grace = !!kid(el, 'grace');
            const cue = !!kid(el, 'cue');
            const pitch = kid(el, 'pitch');
            if (!isChord && !grace) { cursor += dur; maxCursor = Math.max(maxCursor, cursor); }
            if (!pitch || grace || cue) break; // rests, grace notes, cue notes, percussion
            const step = STEP[txt(pitch, 'step') ?? ''];
            if (step === undefined) break;
            const midi = 12 * ((num(pitch, 'octave') ?? 4) + 1) + step + Math.round(num(pitch, 'alter') ?? 0);
            const staff = num(el, 'staff') ?? 1;
            const voice = txt(el, 'voice') ?? '1';
            const ties = kids(el, 'tie').map((t) => t.getAttribute('type'));
            const tk = `${staff}:${voice}:${midi}`;
            const startBeat = beatOf(start);
            const durBeats = dur / divisions;
            const continuing = ties.includes('stop') ? open.get(tk) : undefined;
            if (continuing) {
              continuing.dur = startBeat + durBeats - continuing.start;
              if (!ties.includes('start')) open.delete(tk);
              break;
            }
            const note: RawNote = { midi, start: startBeat, dur: durBeats };
            const fing = Number(el.getElementsByTagName('fingering')[0]?.textContent?.trim());
            if (fing >= 1 && fing <= 5) note.finger = fing;
            getTrack(staff).notes.push(note);
            if (ties.includes('start')) open.set(tk, note);
            break;
          }
          default: break;
        }
      }
      // Pickup measure ("anacrusis"): shorten the first bar's worth of time so the barlines line up.
      if (pi === 0 && mi === 0 && m.getAttribute('implicit') === 'yes' && timeSig) {
        const bar = (timeSig[0] * 4) / timeSig[1];
        const len = maxCursor / divisions;
        if (len > 0 && len < bar - 1e-6) offset = bar - len;
      }
      measureStart += maxCursor / divisions;
    });

    for (let s = 1; s <= Math.max(staves, tracks.size ? Math.max(...tracks.keys()) : 1); s++) {
      const t = tracks.get(s);
      if (!t || !t.notes.length) continue;
      if (staves > 1) t.name = `${partName}, staff ${s}`;
      t.clef = clefs.get(s) ?? t.clef;
      builds.push(t);
    }
  });

  if (!builds.length) throw new ImportError('No pitched notes were found in this score.');
  if (sawRepeat) warnings.push('Repeat signs and endings are not unrolled: the music is played once as written.');

  const tracks: ParsedTrack[] = builds.map((b) => ({
    id: b.id, name: b.name, notes: b.notes.sort((a, c) => a.start - c.start || a.midi - c.midi), defaultAssign: 'skip' as Assign,
  }));
  // Treble clef -> right hand, bass clef -> left hand; only the first of each is used by default.
  let gotR = false, gotL = false;
  tracks.forEach((t, i) => {
    const bass = builds[i].clef === 'F';
    if (!bass && !gotR) { t.defaultAssign = 'R'; gotR = true; }
    else if (bass && !gotL) { t.defaultAssign = 'L'; gotL = true; }
  });
  if (!gotR && !gotL) tracks[0].defaultAssign = 'split';

  return { title, source: 'musicxml', tempo: Math.round(tempo ?? 90), timeSig: timeSig ?? [4, 4], key, tracks, chords, warnings, offset };
}
