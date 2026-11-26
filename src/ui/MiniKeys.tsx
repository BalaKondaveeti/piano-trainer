import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { getKeyboard, midi } from '../app/runtime';
import { useApp } from '../store/store';
import { inputBus } from '../input/bus';
import { midiToKeyLabel } from '../input/computerKeyboard';
import { buildKeyboard, drawKeyboard, keyAt, type KeyTint, type PressStatus } from '../views/keyboard';
import { COLORS } from './colors';

interface Props {
  lo: number;
  hi: number;
  names?: boolean;
  highlight?: number[]; // keys shown in the accent colour (info steps)
  hints?: number[]; // keys that pulse ("Show me")
  /** Lets a lesson mark the keys being held as right or wrong. */
  verdicts?: MutableRefObject<Map<number, PressStatus>>;
}

/** A small clickable keyboard for lessons. Piano, computer-keyboard and on-screen presses all show here. */
export function MiniKeys({ lo, hi, names = false, highlight = [], hints = [], verdicts }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const hlKey = highlight.join(',');
  const hintKey = hints.join(',');
  const hl = useMemo(() => highlight, [hlKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const hs = useMemo(() => new Set(hints), [hintKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = wrap.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext('2d')!;
    const held = new Map<number, number>(); // midi -> count (several sources can hold the same key)
    const pointers = new Map<number, number>();
    let layout = buildKeyboard(lo, hi, Math.max(200, el.clientWidth));
    let h = 120;
    let dpr = 1;
    let raf = 0;
    let midiConnected = false;
    const offStatus = midi.onStatus((s) => { midiConnected = s.kind === 'ready' && s.devices.some((d) => d.state === 'connected'); });

    const resize = () => {
      const w = Math.max(200, el.clientWidth);
      layout = buildKeyboard(lo, hi, w);
      h = Math.round(Math.max(96, Math.min(150, layout.whiteW * 4.6)));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    const offBus = inputBus.subscribe((e) => {
      if (e.type === 'on') held.set(e.midi, (held.get(e.midi) ?? 0) + 1);
      else if (e.type === 'off') {
        const n = (held.get(e.midi) ?? 0) - 1;
        if (n <= 0) { held.delete(e.midi); verdicts?.current.delete(e.midi); } else held.set(e.midi, n);
      }
    });

    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, layout.width, h);
      const lit = new Map<number, KeyTint>();
      for (const m of hl) lit.set(m, { color: COLORS.accent, alpha: 0.85 });
      const pressed = new Map<number, PressStatus>();
      for (const m of held.keys()) pressed.set(m, verdicts?.current.get(m) ?? 'neutral');
      const labels = new Map<number, string>();
      if (!midiConnected && useApp.getState().settings.showComputerKeys) {
        const shift = getKeyboard()?.getOctaveShift() ?? 0;
        for (const k of layout.keys) { const l = midiToKeyLabel(k.midi, shift); if (l) labels.set(k.midi, l); }
      }
      drawKeyboard(ctx, layout, 0, h, { names, keyName: 'C', lit, pressed, hints: hs, pulse: 0.5 + 0.5 * Math.sin(now / 180), labels });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    const hit = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return keyAt(layout, e.clientX - r.left, e.clientY - r.top, h);
    };
    const down = (e: PointerEvent) => {
      const m = hit(e);
      if (m === null) return;
      cv.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, m);
      inputBus.noteOn(m, 'screen', 0.8, e.timeStamp || performance.now());
    };
    const move = (e: PointerEvent) => {
      const cur = pointers.get(e.pointerId);
      if (cur === undefined) return;
      const m = hit(e);
      if (m === null || m === cur) return;
      inputBus.noteOff(cur, 'screen');
      pointers.set(e.pointerId, m);
      inputBus.noteOn(m, 'screen', 0.8, e.timeStamp || performance.now());
    };
    const up = (e: PointerEvent) => {
      const m = pointers.get(e.pointerId);
      if (m === undefined) return;
      pointers.delete(e.pointerId);
      inputBus.noteOff(m, 'screen');
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    return () => {
      cancelAnimationFrame(raf);
      offBus(); offStatus(); ro.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      for (const m of pointers.values()) inputBus.noteOff(m, 'screen');
    };
  }, [lo, hi, names, hl, hs, verdicts]);

  return (
    <div ref={wrap} className="minikeys" data-testid="minikeys">
      <canvas ref={canvas} />
    </div>
  );
}
