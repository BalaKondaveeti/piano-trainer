import { useEffect, useRef, useState } from 'react';
import type { Song } from '../core/song';
import { controller } from '../app/runtime';
import { useApp } from '../store/store';
import { cursorX, renderSheet, systemAt, type SheetLayout } from '../sheet/render';

const STATUS_CLASS: Record<string, string> = { right: 'nc-right', early: 'nc-early', late: 'nc-early', missed: 'nc-missed' };

/** Sheet-music view: engraved with VexFlow, with a cursor driven by the same session as the falling notes. */
export function SheetView({ song, onPickBar }: { song: Song; onPickBar?: (bar: number, extend: boolean) => void }) {
  const scroll = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<SheetLayout | null>(null);
  const [width, setWidth] = useState(0);
  const settings = useApp((s) => s.settings);
  const pick = useRef(onPickBar);
  pick.current = onPickBar;

  // Track the container width (rounded, so small jitters do not trigger a full re-engrave).
  useEffect(() => {
    const el = scroll.current!;
    let t: ReturnType<typeof setTimeout>;
    const measure = () => setWidth(Math.round(el.clientWidth / 40) * 40);
    measure();
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(measure, 120); });
    ro.observe(el);
    return () => { ro.disconnect(); clearTimeout(t); };
  }, []);

  // Engrave.
  useEffect(() => {
    if (!width) return;
    let cancelled = false;
    void (async () => {
      try { await document.fonts.ready; } catch { /* old browsers: draw anyway */ }
      if (cancelled || !host.current || !inner.current) return;
      const L = renderSheet(host.current, song, { width });
      layoutRef.current = L;
      inner.current.style.width = `${L.width}px`;
      inner.current.style.height = `${L.height}px`;
      for (const ev of L.events) ev.el?.classList.add(ev.hand === 'R' ? 'h-R' : 'h-L');
      inner.current.dataset.systems = String(L.systems.length);
      inner.current.dataset.ready = '1';
    })();
    return () => { cancelled = true; if (inner.current) inner.current.dataset.ready = ''; };
  }, [song, width]);

  // Per-frame: cursor, note colours, loop band, auto-scroll.
  useEffect(() => {
    let lastSys = -1;
    let loopKey = '';
    const bands: HTMLDivElement[] = [];
    const off = controller.subscribeFrames(() => {
      const L = layoutRef.current;
      const cur = cursor.current;
      const el = scroll.current;
      if (!L || !cur || !el || !L.systems.length) return;
      const s = controller.session;
      const loop = s?.loopBeats ?? null;
      const pos = Math.max(loop?.start ?? 0, s?.pos ?? 0);
      const sys = systemAt(L, pos);
      cur.style.transform = `translate(${cursorX(sys, pos).toFixed(1)}px, ${sys.cursorTop}px)`;
      if (sys.index !== lastSys) {
        cur.style.height = `${sys.cursorHeight}px`;
        const first = lastSys < 0;
        lastSys = sys.index;
        const wanted = Math.max(0, sys.top - 18);
        if (first || s?.state === 'running') el.scrollTo({ top: wanted, behavior: first ? 'auto' : 'smooth' });
      }

      // Colour notes by how they were played.
      const running = s?.state === 'running';
      for (const ev of L.events) {
        if (!ev.el) continue;
        let cls = '';
        if (s) {
          const st = s.status(ev.noteIdx[0]);
          cls = STATUS_CLASS[st] ?? '';
          if (!cls && running && pos >= ev.beat - 1e-6 && pos < ev.beat + ev.dur - 1e-6) cls = 'nc-now';
        }
        if (cls !== ev.cls) {
          if (ev.cls) ev.el.classList.remove(ev.cls);
          if (cls) ev.el.classList.add(cls);
          ev.cls = cls;
        }
      }

      // Loop band over the selected bars.
      const key = loop ? `${loop.start}-${loop.end}-${L.width}` : '';
      if (key !== loopKey) {
        loopKey = key;
        bands.forEach((b) => b.remove());
        bands.length = 0;
        if (loop && inner.current) {
          for (const sy of L.systems) {
            for (const m of sy.measures) {
              const start = m.index * L.model.barBeats;
              if (start < loop.start - 1e-6 || start >= loop.end - 1e-6) continue;
              const d = document.createElement('div');
              d.className = 'sheet-loop';
              d.style.cssText = `left:${m.x0}px;width:${m.x1 - m.x0}px;top:${sy.cursorTop}px;height:${sy.cursorHeight}px`;
              inner.current.appendChild(d);
              bands.push(d);
            }
          }
        }
      }
    });
    return () => { off(); bands.forEach((b) => b.remove()); };
  }, []);

  const onClick = (e: React.MouseEvent) => {
    const L = layoutRef.current;
    if (!L || !inner.current) return;
    const r = inner.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    for (const sy of L.systems) {
      if (y < sy.top - 8 || y > sy.cursorTop + sy.cursorHeight + 70) continue;
      for (const m of sy.measures) if (x >= m.x0 && x < m.x1) { pick.current?.(m.index + 1, e.shiftKey); return; }
    }
  };

  const cls = ['sheet-scroll',
    settings.sheetNoteNames ? 'show-names' : '', settings.fingers ? 'show-fingers' : '',
    settings.chordSymbols ? 'show-chords' : '', settings.colorHands ? 'color-hands' : ''].join(' ');
  return (
    <div className={cls} ref={scroll} data-testid="sheet">
      <div className="sheet-inner" ref={inner} onClick={onClick}>
        <div ref={host} />
        <div className="sheet-cursor" ref={cursor} />
      </div>
    </div>
  );
}
