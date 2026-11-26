import { useEffect, useMemo, useRef } from 'react';
import type { Song } from '../core/song';
import { songRange } from '../core/song';
import { controller, getKeyboard, midi } from '../app/runtime';
import { inputBus } from '../input/bus';
import { midiToKeyLabel } from '../input/computerKeyboard';
import { useApp } from '../store/store';
import { buildKeyboard, keyAt, rangeFor, type KeyboardLayout } from './keyboard';
import { drawGame } from './gameDraw';

const LOOKAHEAD_BEATS = 5;
const MAX_WHITE_W = 64;

/** Falling-notes view + on-screen keyboard (touch/click plays notes too). */
export function GameView({ song }: { song: Song }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const layoutRef = useRef<KeyboardLayout | null>(null);
  const kbH = useRef(120);
  const range = useMemo(() => songRange(song), [song]);
  const keyRange = useApp((s) => s.settings.keyRange);
  const [lo, hi] = useMemo(() => rangeFor(keyRange, range.lo, range.hi), [keyRange, range]);

  useEffect(() => {
    const el = wrap.current!;
    const box = el.parentElement ?? el;
    const cv = canvas.current!;
    let whites = 0;
    for (let m = lo; m <= hi; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites++;
    const resize = () => {
      // Keys never get absurdly wide on a big screen: the keyboard (and the falling lanes) are centred instead.
      const w = Math.max(160, Math.min(box.clientWidth, whites * MAX_WHITE_W));
      const h = box.clientHeight;
      el.style.left = `${Math.round((box.clientWidth - w) / 2)}px`;
      el.style.width = `${w}px`;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      size.current = { w, h, dpr };
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
      layoutRef.current = buildKeyboard(lo, hi, w, false);
      kbH.current = Math.max(70, Math.min(170, Math.round(h * 0.26), layoutRef.current.whiteW * 5.2));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);

    const ctx = cv.getContext('2d')!;
    let midiConnected = false;
    const offStatus = midi.onStatus((s) => { midiConnected = s.kind === 'ready' && s.devices.some((d) => d.state === 'connected'); });

    const off = controller.subscribeFrames((now) => {
      const { w, h, dpr } = size.current;
      const layout = layoutRef.current;
      if (!layout || !w || !h) return;
      const session = controller.session;
      const settings = useApp.getState().settings;
      const labels = new Map<number, string>();
      if (!midiConnected && settings.showComputerKeys) {
        const shift = getKeyboard()?.getOctaveShift() ?? 0;
        for (const k of layout.keys) { const l = midiToKeyLabel(k.midi, shift); if (l) labels.set(k.midi, l); }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = controller.toast;
      drawGame(ctx, {
        width: w, height: h, song, layout,
        pos: session?.pos ?? -2,
        keyboardHeight: kbH.current,
        lookaheadBeats: LOOKAHEAD_BEATS,
        status: session ? (i) => session.status(i) : () => 'pending',
        live: controller.live,
        hints: new Set(session ? session.hintPitches(1.5) : []),
        loop: session?.loopBeats ?? null,
        showNames: settings.gameNoteNames,
        showFingers: settings.fingers,
        showKeyLabels: labels,
        timeMs: now,
        running: session?.state === 'running',
        toast: t ? { text: t.text, status: t.status, age: now - t.at } : null,
      });
    });
    return () => { off(); offStatus(); ro.disconnect(); };
  }, [song, lo, hi]);

  // Touch / mouse on the on-screen keyboard.
  useEffect(() => {
    const cv = canvas.current!;
    const held = new Map<number, number>(); // pointerId -> midi
    const hit = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const layout = layoutRef.current;
      if (!layout) return null;
      return keyAt(layout, e.clientX - r.left, e.clientY - r.top - (r.height - kbH.current), kbH.current);
    };
    const down = (e: PointerEvent) => {
      const m = hit(e);
      if (m === null) return;
      cv.setPointerCapture(e.pointerId);
      held.set(e.pointerId, m);
      inputBus.noteOn(m, 'screen', 0.8, e.timeStamp || performance.now());
    };
    const move = (e: PointerEvent) => {
      if (!held.has(e.pointerId)) return;
      const m = hit(e);
      const cur = held.get(e.pointerId)!;
      if (m === null || m === cur) return;
      inputBus.noteOff(cur, 'screen');
      held.set(e.pointerId, m);
      inputBus.noteOn(m, 'screen', 0.8, e.timeStamp || performance.now());
    };
    const up = (e: PointerEvent) => {
      const m = held.get(e.pointerId);
      if (m === undefined) return;
      held.delete(e.pointerId);
      inputBus.noteOff(m, 'screen');
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    return () => {
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      for (const m of held.values()) inputBus.noteOff(m, 'screen');
    };
  }, []);

  return (
    <div ref={wrap} style={{ position: 'absolute', top: 0, bottom: 0 }}>
      <canvas ref={canvas} data-testid="game-canvas" />
    </div>
  );
}
