// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { parseMusicXml, parseMxl } from './musicxml';
import { ImportError } from './types';

const wrap = (body: string, extraPart = '') => `<?xml version="1.0"?>
<score-partwise version="3.1">
  <work><work-title>Test Piece</work-title></work>
  <part-list>
    <score-part id="P1"><part-name>Piano</part-name></score-part>
  </part-list>
  <part id="P1">${body}</part>${extraPart}
</score-partwise>`;

const note = (step: string, oct: number, dur: number, extra = '', alter = 0) =>
  `<note><pitch><step>${step}</step>${alter ? `<alter>${alter}</alter>` : ''}<octave>${oct}</octave></pitch><duration>${dur}</duration>${extra}</note>`;
const attrs = `<attributes><divisions>2</divisions><key><fifths>1</fifths><mode>major</mode></key><time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>`;

describe('parseMusicXml', () => {
  it('reads title, time, key, tempo and notes in beats (grand staff -> two tracks)', () => {
    const xml = wrap(`<measure number="1">${attrs}<direction><sound tempo="96"/></direction>
      ${note('C', 5, 2, '<staff>1</staff>')}${note('D', 5, 4, '<staff>1</staff>')}
      <backup><duration>6</duration></backup>
      ${note('C', 3, 6, '<staff>2</staff>')}
    </measure>`);
    const s = parseMusicXml(xml);
    expect(s.title).toBe('Test Piece');
    expect(s.timeSig).toEqual([3, 4]);
    expect(s.key).toBe('G');
    expect(s.tempo).toBe(96);
    expect(s.tracks).toHaveLength(2);
    expect(s.tracks[0].notes).toEqual([{ midi: 72, start: 0, dur: 1 }, { midi: 74, start: 1, dur: 2 }]);
    expect(s.tracks[1].notes).toEqual([{ midi: 48, start: 0, dur: 3 }]);
    expect(s.tracks.map((t) => t.defaultAssign)).toEqual(['R', 'L']);
  });
  it('handles chords, rests, forward, accidentals and grace notes', () => {
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      ${note('C', 4, 1)}${note('E', 4, 1, '<chord/>')}${note('G', 4, 1, '<chord/>')}
      <note><rest/><duration>1</duration></note>
      <note><grace/><pitch><step>A</step><octave>4</octave></pitch></note>
      ${note('F', 4, 1, '', 1)}
      <forward><duration>1</duration></forward>
    </measure><measure number="2">${note('B', 3, 4, '', -1)}</measure>`);
    const s = parseMusicXml(xml);
    const n = s.tracks[0].notes;
    expect(n.filter((x) => x.start === 0).map((x) => x.midi)).toEqual([60, 64, 67]);
    expect(n.find((x) => x.start === 2)?.midi).toBe(66); // F#4, grace note skipped
    expect(n.find((x) => x.start === 4)?.midi).toBe(58); // Bb3 in bar 2
    expect(n).toHaveLength(5);
  });
  it('merges tied notes', () => {
    const tie = (t: string) => `<tie type="${t}"/>`;
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>
      ${note('C', 4, 2, tie('start'))}</measure>
      <measure number="2">${note('C', 4, 2, tie('stop'))}</measure>`);
    const n = parseMusicXml(xml).tracks[0].notes;
    expect(n).toEqual([{ midi: 60, start: 0, dur: 4 }]);
  });
  it('reads fingerings and chord symbols (harmony)', () => {
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
      <harmony><root><root-step>C</root-step></root><kind>major</kind></harmony>
      ${note('C', 4, 2, '<notations><technical><fingering>3</fingering></technical></notations>')}
      <harmony><root><root-step>B</root-step><root-alter>-1</root-alter></root><kind>minor-seventh</kind><bass><bass-step>F</bass-step></bass></harmony>
      ${note('D', 4, 2)}
    </measure>`);
    const s = parseMusicXml(xml);
    expect(s.tracks[0].notes[0].finger).toBe(3);
    expect(s.chords).toEqual([{ beat: 0, symbol: 'C' }, { beat: 2, symbol: 'Bbm7/F' }]);
  });
  it('detects a pickup measure and warns about repeats', () => {
    const xml = wrap(`<measure number="0" implicit="yes"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>${note('G', 4, 1)}</measure>
      <measure number="1">${note('C', 5, 4)}<barline location="right"><repeat direction="backward"/></barline></measure>`);
    const s = parseMusicXml(xml);
    expect(s.offset).toBe(3);
    expect(s.warnings.join(' ')).toMatch(/repeat/i);
  });
  it('uses split for a part without clef information and a bass-only part as left hand', () => {
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions><clef><sign>F</sign></clef></attributes>${note('C', 3, 4)}</measure>`);
    expect(parseMusicXml(xml).tracks[0].defaultAssign).toBe('L');
  });
  it('rejects non-MusicXML, timewise and score-less files', () => {
    expect(() => parseMusicXml('hello')).toThrow(ImportError);
    expect(() => parseMusicXml('<html/>')).toThrow(/MusicXML/);
    expect(() => parseMusicXml('<score-timewise/>')).toThrow(/partwise/);
    expect(() => parseMusicXml(wrap('<measure number="1"><note><rest/><duration>4</duration></note></measure>'))).toThrow(/No pitched notes/);
  });
});

describe('parseMxl', () => {
  it('unzips via container.xml', () => {
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions></attributes>${note('E', 4, 4)}</measure>`);
    const zip = zipSync({
      'META-INF/container.xml': strToU8(`<container><rootfiles><rootfile full-path="score/main.xml"/></rootfiles></container>`),
      'score/main.xml': strToU8(xml),
    });
    const s = parseMxl(zip, 'x.mxl');
    expect(s.tracks[0].notes[0].midi).toBe(64);
  });
  it('falls back to the first xml file and rejects non-zip data', () => {
    const xml = wrap(`<measure number="1"><attributes><divisions>1</divisions></attributes>${note('E', 4, 4)}</measure>`);
    expect(parseMxl(zipSync({ 'a.musicxml': strToU8(xml) })).tracks).toHaveLength(1);
    expect(() => parseMxl(new Uint8Array([1, 2, 3]))).toThrow(ImportError);
  });
});
