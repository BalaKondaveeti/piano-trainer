import { useEffect, useRef } from 'react';
import { Accidental, Beam, Formatter, Renderer, Stave, StaveConnector, StaveNote, Voice } from 'vexflow/bravura';
import { spell, spelledName } from '../core/music';
import type { NoteLen, StaffSpec } from '../content/lessons';

const BEATS: Record<NoteLen, number> = { w: 4, h: 2, q: 1, '8': 0.5 };

/** A tiny notation illustration for lessons (one or two staves, a few notes). */
export function MiniStaff({ staves, keySig = 'C', names = false }: { staves: StaffSpec[]; keySig?: string; names?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const spec = JSON.stringify({ staves, keySig, names });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try { await document.fonts.ready; } catch { /* draw anyway */ }
      const el = host.current;
      if (cancelled || !el) return;
      el.innerHTML = '';
      const width = Math.min(560, Math.max(260, (wrap.current?.clientWidth ?? 520) - 16));
      const gap = 110;
      const height = 50 + staves.length * 90 + (staves.length - 1) * (gap - 90) + (names ? 28 : 8);
      const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();
      const built = staves.map((s, i) => {
        const stave = new Stave(24, 10 + i * gap, width - 40);
        stave.addClef(s.clef);
        if (keySig !== 'C') stave.addKeySignature(keySig);
        if (s.timeSig) stave.addTimeSignature(s.timeSig);
        const notes = s.notes.map((n) => {
          const sp = spell(n.midi, keySig);
          const key = n.rest ? (s.clef === 'treble' ? 'b/4' : 'd/3') : `${sp.letter.toLowerCase()}${sp.accidental}/${sp.octave}`;
          return new StaveNote({ keys: [key], duration: (n.len ?? 'q') + (n.rest ? 'r' : ''), clef: s.clef, autoStem: true });
        });
        const total = s.notes.reduce((a, n) => a + BEATS[n.len ?? 'q'], 0);
        const voice = new Voice({ numBeats: Math.max(1, Math.ceil(total)), beatValue: 4 }).setMode(Voice.Mode.SOFT).addTickables(notes);
        return { stave, notes, voice, spec: s };
      });
      if (built.length === 2) {
        const nx = Math.max(...built.map((b) => b.stave.getNoteStartX()));
        built.forEach((b) => b.stave.setNoteStartX(nx));
      }
      built.forEach((b) => b.stave.setContext(ctx).draw());
      if (built.length === 2) {
        new StaveConnector(built[0].stave, built[1].stave).setType('brace').setContext(ctx).draw();
        new StaveConnector(built[0].stave, built[1].stave).setType('singleLeft').setContext(ctx).draw();
      }
      for (const b of built) Accidental.applyAccidentals([b.voice], keySig);
      const f = new Formatter();
      for (const b of built) f.joinVoices([b.voice]);
      const noteWidth = built[0].stave.getNoteEndX() - built[0].stave.getNoteStartX() - 30;
      f.format(built.map((b) => b.voice), Math.max(60, noteWidth));
      for (const b of built) {
        const beams = Beam.generateBeams(b.notes);
        b.voice.draw(ctx, b.stave);
        beams.forEach((bm) => bm.setContext(ctx).draw());
        if (names) {
          ctx.save();
          ctx.setFont('Arial', 12, 'bold');
          ctx.setFillStyle('#111111');
          b.notes.forEach((note, i) => {
            const n = b.spec.notes[i];
            if (n.rest) return;
            const nm = spelledName(n.midi, keySig);
            const cx = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
            ctx.fillText(nm, cx - nm.length * 3.4, b.stave.getYForLine(4) + 38);
          });
          ctx.restore();
        }
      }
    })();
    return () => { cancelled = true; };
  }, [spec]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={wrap} className="lesson-visual" data-testid="staff-visual"><div ref={host} /></div>;
}
