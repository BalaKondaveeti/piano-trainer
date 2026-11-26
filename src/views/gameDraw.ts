// Falling-notes renderer. A pure function of (song, position, statuses) onto a canvas context, so it
// can be unit-tested / screenshotted in Node as well as driven by requestAnimationFrame in the browser.

import type { Song } from '../core/song';
import { beatsPerMeasure, measureOfBeat } from '../core/song';
import { spelledName } from '../core/music';
import type { NoteStatus } from '../engine/session';
import { COLORS, handColor } from '../ui/colors';
import {
  drawKeyboard, type KeyboardLayout, type KeyTint, type PressStatus,
} from './keyboard';

export interface GameFrame {
  width: number;
  height: number;
  song: Song;
  pos: number; // beats
  layout: KeyboardLayout;
  keyboardHeight: number;
  lookaheadBeats: number;
  status: (noteIndex: number) => NoteStatus;
  live: Map<number, PressStatus>; // keys the learner is pressing
  hints: Set<number>; // wait mode: keys to press now
  loop: { start: number; end: number } | null;
  showNames: boolean;
  showFingers: boolean;
  showKeyLabels?: Map<number, string>;
  timeMs: number; // for pulsing
  running: boolean;
  toast?: { text: string; status: 'good' | 'bad' | 'neutral' | 'early'; age: number } | null; // age in ms
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGame(ctx: CanvasRenderingContext2D, f: GameFrame) {
  const { width: W, height: H, song, pos, layout } = f;
  const kbTop = H - f.keyboardHeight;
  const ppb = kbTop / f.lookaheadBeats; // pixels per beat
  const yOf = (beat: number) => kbTop - (beat - pos) * ppb;
  const bar = beatsPerMeasure(song);

  // Background + key columns.
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  for (const k of layout.keys) {
    if (k.black) continue;
    ctx.strokeStyle = (k.midi % 12 === 0) ? 'rgba(255,255,255,0.10)' : COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(k.x) + 0.5, 0);
    ctx.lineTo(Math.round(k.x) + 0.5, kbTop);
    ctx.stroke();
  }

  // Loop region.
  if (f.loop) {
    const y1 = yOf(f.loop.end);
    const y2 = yOf(f.loop.start);
    ctx.fillStyle = 'rgba(124,156,255,0.07)';
    ctx.fillRect(0, Math.max(0, y1), W, Math.min(kbTop, y2) - Math.max(0, y1));
  }

  // Beat and bar lines with bar numbers.
  const first = Math.floor(pos);
  for (let b = first; b <= pos + f.lookaheadBeats + 1; b++) {
    const y = yOf(b);
    if (y < 0 || y > kbTop || b < 0) continue;
    const isBar = Math.abs(b / bar - Math.round(b / bar)) < 1e-6;
    ctx.strokeStyle = isBar ? COLORS.gridStrong : COLORS.grid;
    ctx.lineWidth = isBar ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(W, Math.round(y) + 0.5);
    ctx.stroke();
    if (isBar && b < song.measures * bar) {
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(measureOfBeat(song, b) + 1), 6, y - 4);
    }
  }

  // Notes (clipped above the keyboard so they "disappear into" the keys).
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, kbTop);
  ctx.clip();
  const lit = new Map<number, KeyTint>();
  for (let i = 0; i < song.notes.length; i++) {
    const n = song.notes[i];
    if (n.start > pos + f.lookaheadBeats + 0.05) break;
    if (n.start + n.dur < pos - 0.6) continue;
    const key = layout.byMidi.get(n.midi);
    if (!key) continue;
    const st = f.status(i);
    const yBottom = yOf(n.start);
    const yTop = yOf(n.start + n.dur);
    const h = Math.max(6, yBottom - yTop - 3);
    const pad = key.black ? 0 : 1.5;
    const x = key.x + pad;
    const w = key.w - pad * 2;
    const base = handColor(n.hand);

    let fill: string = base;
    let alpha = 0.95;
    if (st === 'backing') alpha = 0.38;
    else if (st === 'right') { fill = COLORS.good; alpha = 0.55; }
    else if (st === 'early' || st === 'late') { fill = COLORS.early; alpha = 0.6; }
    else if (st === 'missed') { fill = '#8b94a3'; alpha = 0.28; }

    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    roundRect(ctx, x, yTop + 1.5, w, h, Math.min(7, w / 3));
    ctx.fill();
    if (!key.black) {
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Labels on the note.
    if ((f.showNames || f.showFingers) && st !== 'missed') {
      ctx.textAlign = 'center';
      const cx = x + w / 2;
      const dark = '#0b1220';
      if (f.showNames && h >= 17 && w >= 12) {
        ctx.fillStyle = dark;
        ctx.font = `700 ${Math.max(9, Math.min(13, w * 0.5))}px system-ui, sans-serif`;
        ctx.fillText(spelledName(n.midi, song.key), cx, yTop + 1.5 + h - 5);
      }
      if (f.showFingers && n.finger && h >= (f.showNames ? 34 : 18) && w >= 12) {
        ctx.fillStyle = 'rgba(11,18,32,0.78)';
        ctx.font = `800 ${Math.max(10, Math.min(14, w * 0.55))}px system-ui, sans-serif`;
        ctx.fillText(String(n.finger), cx, yTop + 1.5 + 13);
      }
    }

    // Key lighting: any note sounding right now lights its key.
    if (n.start <= pos + 1e-6 && n.start + n.dur > pos) {
      const t = st === 'backing' ? 0.5 : 0.85;
      lit.set(n.midi, { color: base, alpha: t });
    }
  }
  ctx.restore();

  // Hit line.
  const grad = ctx.createLinearGradient(0, kbTop - 3, 0, kbTop);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, kbTop - 3, W, 3);

  // Judgement toast ("Early", "Late", "Wrong note").
  if (f.toast && f.toast.age < 700) {
    const a = 1 - f.toast.age / 700;
    const color = f.toast.status === 'bad' ? COLORS.bad : f.toast.status === 'early' ? COLORS.early : COLORS.good;
    ctx.globalAlpha = a;
    ctx.fillStyle = color;
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.toast.text, W / 2, kbTop - 24 - (1 - a) * 16);
    ctx.globalAlpha = 1;
  }

  // Keyboard.
  const pulse = 0.5 + 0.5 * Math.sin(f.timeMs / 180);
  drawKeyboard(ctx, layout, kbTop, f.keyboardHeight, {
    names: f.showNames,
    keyName: song.key,
    lit,
    pressed: f.live,
    hints: f.hints,
    pulse,
    labels: f.showKeyLabels,
  });
}
