// Piano keyboard geometry, drawing and hit-testing. Used by the falling-notes view, the lessons and the
// on-screen touch keyboard.

import { isBlackKey, pitchClass, spelledName } from '../core/music';
import { COLORS } from '../ui/colors';

export interface KeyRect {
  midi: number;
  x: number;
  w: number;
  black: boolean;
}

export interface KeyboardLayout {
  lo: number;
  hi: number;
  width: number;
  whiteW: number;
  keys: KeyRect[];
  byMidi: Map<number, KeyRect>;
}

/** Snap a range outward to whole octaves (C .. B). */
export function snapRange(lo: number, hi: number): [number, number] {
  return [lo - pitchClass(lo), hi + (11 - pitchClass(hi))];
}

export function buildKeyboard(lo: number, hi: number, width: number): KeyboardLayout {
  [lo, hi] = snapRange(lo, hi);
  let whites = 0;
  for (let m = lo; m <= hi; m++) if (!isBlackKey(m)) whites++;
  const whiteW = width / whites;
  const bw = whiteW * 0.6;
  const keys: KeyRect[] = [];
  const byMidi = new Map<number, KeyRect>();
  let wi = 0;
  for (let m = lo; m <= hi; m++) {
    let k: KeyRect;
    if (isBlackKey(m)) k = { midi: m, x: wi * whiteW - bw / 2, w: bw, black: true };
    else {
      k = { midi: m, x: wi * whiteW, w: whiteW, black: false };
      wi++;
    }
    keys.push(k);
    byMidi.set(m, k);
  }
  return { lo, hi, width, whiteW, keys, byMidi };
}

export function autoRange(noteLo: number, noteHi: number, minOctaves = 3): [number, number] {
  let [lo, hi] = snapRange(noteLo - 2, noteHi + 2);
  while ((hi - lo + 1) / 12 < minOctaves) {
    if (lo > 36) lo -= 12;
    if ((hi - lo + 1) / 12 < minOctaves && hi < 96) hi += 12;
  }
  return [Math.max(21, lo), Math.min(108, hi)];
}

export function rangeFor(setting: 'auto' | '61' | '88', noteLo: number, noteHi: number): [number, number] {
  if (setting === '88') return [21, 108];
  if (setting === '61') return [36, 95]; // C2..B6
  return autoRange(noteLo, noteHi);
}

/** Which key is at (x, y)? y is relative to the top of the keyboard. */
export function keyAt(layout: KeyboardLayout, x: number, y: number, height: number): number | null {
  if (y < 0 || y > height || x < 0 || x > layout.width) return null;
  if (y < height * 0.62) {
    for (const k of layout.keys) if (k.black && x >= k.x && x <= k.x + k.w) return k.midi;
  }
  for (const k of layout.keys) if (!k.black && x >= k.x && x < k.x + k.w) return k.midi;
  return null;
}

export type PressStatus = 'neutral' | 'good' | 'bad';
export interface KeyTint {
  color: string;
  alpha: number;
}

export interface KeyboardDrawOpts {
  names: boolean;
  keyName: string; // key signature, for spelling black-key names
  lit: Map<number, KeyTint>; // keys highlighted by the song
  pressed: Map<number, PressStatus>; // keys the learner is holding
  hints?: Set<number>; // keys to press next (wait mode): pulsing outline
  pulse?: number; // 0..1
  labels?: Map<number, string>; // e.g. computer-keyboard letters
}

const PRESS_COLOR: Record<PressStatus, string> = { neutral: '#9fcbff', good: COLORS.good, bad: COLORS.bad };

function roundRectBottom(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.closePath();
}

export function drawKeyboard(ctx: CanvasRenderingContext2D, layout: KeyboardLayout, top: number, height: number, o: KeyboardDrawOpts) {
  const blackH = height * 0.62;
  // White keys first.
  for (const k of layout.keys) {
    if (k.black) continue;
    const press = o.pressed.get(k.midi);
    const tint = o.lit.get(k.midi);
    roundRectBottom(ctx, k.x + 0.5, top, k.w - 1, height, Math.min(6, k.w * 0.25));
    ctx.fillStyle = press ? PRESS_COLOR[press] : COLORS.whiteKey;
    ctx.fill();
    if (tint && !press) {
      ctx.globalAlpha = tint.alpha;
      ctx.fillStyle = tint.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#2a3340';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Black keys on top.
  for (const k of layout.keys) {
    if (!k.black) continue;
    const press = o.pressed.get(k.midi);
    const tint = o.lit.get(k.midi);
    roundRectBottom(ctx, k.x, top, k.w, blackH, Math.min(4, k.w * 0.25));
    ctx.fillStyle = press ? PRESS_COLOR[press] : COLORS.blackKey;
    ctx.fill();
    if (tint && !press) {
      ctx.globalAlpha = tint.alpha;
      ctx.fillStyle = tint.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#000';
    ctx.stroke();
  }
  // "Press me next" pulse.
  if (o.hints?.size) {
    const a = 0.45 + 0.55 * (o.pulse ?? 1);
    for (const m of o.hints) {
      const k = layout.byMidi.get(m);
      if (!k) continue;
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = 3;
      const h = k.black ? blackH : height;
      roundRectBottom(ctx, k.x + 1.5, top + 1.5, k.w - 3, h - 3, 4);
      ctx.stroke();
    }
  }
  // Labels.
  if (o.names || o.labels) {
    ctx.textAlign = 'center';
    for (const k of layout.keys) {
      if (k.black) continue;
      const cx = k.x + k.w / 2;
      if (o.names && k.w >= 15) {
        const isC = pitchClass(k.midi) === 0;
        ctx.fillStyle = isC ? '#2c3a52' : '#6d7a8e';
        ctx.font = `${isC ? 700 : 500} ${Math.max(9, Math.min(13, k.w * 0.42))}px system-ui, sans-serif`;
        ctx.fillText(spelledName(k.midi, o.keyName) + (isC ? String(Math.floor(k.midi / 12) - 1) : ''), cx, top + height - 8);
      }
      const lab = o.labels?.get(k.midi);
      if (lab && k.w >= 18) {
        ctx.fillStyle = '#9a8f78';
        ctx.font = `600 ${Math.max(9, Math.min(11, k.w * 0.34))}px ui-monospace, monospace`;
        ctx.fillText(lab, cx, top + height - (o.names ? 24 : 8));
      }
    }
  }
}
