import { useEffect, useRef } from 'react';
import { Formatter, Renderer, Stave, StaveNote, Voice } from 'vexflow/bravura';

export type DiagramName = 'staff-parts' | 'treble-clef' | 'treble-g' | 'bass-clef' | 'bass-f' | 'ledger-c';

const RED = '#e03a2f', YELLOW = '#f6c11b', INK = '#111111';
const NS = 'http://www.w3.org/2000/svg';

function add(svg: SVGSVGElement, tag: string, attrs: Record<string, string | number>, text?: string) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  svg.appendChild(e);
  return e;
}
const label = (svg: SVGSVGElement, x: number, y: number, t: string, o: { fill?: string; size?: number; anchor?: string } = {}) =>
  add(svg, 'text', { x, y, fill: o.fill ?? INK, 'font-size': o.size ?? 14, 'font-weight': 700, stroke: 'none', 'text-anchor': o.anchor ?? 'middle', 'font-family': 'Jost Variable, system-ui, sans-serif' }, t);

/** A labelled picture of a staff: the lines are numbered, the clef is named, and so on. Drawn with VexFlow plus plain SVG labels. */
export function StaffDiagram({ name }: { name: DiagramName }) {
  const host = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try { await document.fonts.ready; } catch { /* draw anyway */ }
      const el = host.current;
      if (cancelled || !el) return;
      el.innerHTML = '';
      // Everything is drawn in a small 190 x 90 coordinate space and the SVG is scaled up to fit, so the staff is big and
      // the labels line up exactly.
      const width = Math.min(460, Math.max(280, (wrap.current?.clientWidth ?? 440) - 16));
      const W = 190, H = 90;
      const height = Math.round((width * H) / W);
      const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
      renderer.resize(width, height);
      const ctx = renderer.getContext();
      const svg = el.querySelector('svg') as SVGSVGElement;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const stave = new Stave(4, -22, W - 8); // the top line ends up at y = 18, the bottom line at y = 58
      const clef = name.startsWith('bass') ? 'bass' : name === 'staff-parts' ? null : 'treble';
      if (clef) stave.addClef(clef);
      stave.setContext(ctx).draw();
      const y = (i: number) => stave.getYForLine(i); // 0 = top line, 4 = bottom line
      const x0 = stave.getNoteStartX();
      const x1 = stave.getX() + stave.getWidth();
      const T = 8; // text size

      if (name === 'staff-parts') {
        for (let i = 0; i < 5; i++) {
          add(svg, 'circle', { cx: x0 + 30, cy: y(i), r: 4.6, fill: RED, stroke: INK, 'stroke-width': 0.8 });
          label(svg, x0 + 30, y(i) + 2.8, String(5 - i), { fill: '#fff', size: 7.5 });
        }
        for (let j = 0; j < 4; j++) {
          const cy = (y(j) + y(j + 1)) / 2;
          add(svg, 'rect', { x: x0 + 85 - 4.6, y: cy - 4.6, width: 9.2, height: 9.2, fill: YELLOW, stroke: INK, 'stroke-width': 0.8 });
          label(svg, x0 + 85, cy + 2.8, String(4 - j), { size: 7.5 });
        }
        label(svg, x0 + 30, 10, 'LINES', { fill: RED, size: T });
        label(svg, x0 + 85, 10, 'SPACES', { size: T });
        label(svg, W / 2, H - 8, 'Count from the bottom up', { size: T });
      } else if (name === 'treble-clef' || name === 'treble-g' || name === 'bass-clef' || name === 'bass-f') {
        const cx = stave.getX() + 14;
        const text = name.startsWith('treble') ? 'TREBLE CLEF' : 'BASS CLEF';
        label(svg, cx + 18, H - 6, text, { fill: RED, size: T + 1, anchor: 'start' });
        add(svg, 'path', { d: `M${cx + 14} ${H - 12} L${cx + 6} ${y(4) + 12}`, stroke: RED, 'stroke-width': 1.4, fill: 'none' });
        add(svg, 'path', { d: `M${cx + 1} ${y(4) + 16} L${cx + 5} ${y(4) + 8} L${cx + 11} ${y(4) + 13} Z`, fill: RED });
        if (name === 'treble-g' || name === 'bass-f') {
          const line = name === 'treble-g' ? 3 : 1; // second line from the bottom (G), fourth from the bottom (F)
          const letter = name === 'treble-g' ? 'G' : 'F';
          add(svg, 'rect', { x: x0 + 6, y: y(line) - 1.4, width: x1 - x0 - 38, height: 2.8, fill: RED, opacity: 0.9 });
          add(svg, 'circle', { cx: x1 - 12, cy: y(line), r: 6.5, fill: RED, stroke: INK, 'stroke-width': 0.9 });
          label(svg, x1 - 12, y(line) + 3.2, letter, { fill: '#fff', size: 9.5 });
          label(svg, x0 + (x1 - x0 - 30) / 2, y(line) - 4, `this line is ${letter}`, { fill: RED, size: 7 });
        }
      } else if (name === 'ledger-c') {
        const note = new StaveNote({ keys: ['c/4'], duration: 'w', clef: 'treble' });
        const voice = new Voice({ numBeats: 4, beatValue: 4 }).addTickables([note]);
        new Formatter().joinVoices([voice]).format([voice], 70);
        voice.draw(ctx, stave);
        const cy = y(4) + 5; // middle C hangs one line-spacing below the bottom line
        const nx = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
        add(svg, 'path', { d: `M${nx + 26} ${cy + 10} L${nx + 8} ${cy + 1}`, stroke: RED, 'stroke-width': 1.4 });
        label(svg, nx + 28, cy + 10, 'ledger line', { fill: RED, size: T, anchor: 'start' });
        label(svg, nx + 28, cy + 20, '= middle C', { size: T, anchor: 'start' });
      }
    })();
    return () => { cancelled = true; };
  }, [name]);

  return <div ref={wrap} className="lesson-visual" data-testid="diagram"><div ref={host} /></div>;
}
