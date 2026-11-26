import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { BUILTIN_SONGS } from '../src/content/songs';
import { buildKeyboard, rangeFor } from '../src/views/keyboard';
import { drawGame } from '../src/views/gameDraw';
import { songRange } from '../src/core/song';
import { PracticeSession } from '../src/engine/session';

const id = process.argv[2] ?? 'mary-both';
const pos = parseFloat(process.argv[3] ?? '3.2');
const song = BUILTIN_SONGS.find((s) => s.id === id)!;
const W = 1100, H = 620, kb = 120;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
const { lo, hi } = songRange(song);
const [a, b] = rangeFor('auto', lo, hi);
const layout = buildKeyboard(a, b, W);
const s = new PracticeSession({ song, mode: 'wait', hand: 'R', speed: 1, metronome: false, countIn: false, backing: true });
s.start(0);
s.pos = pos;
drawGame(ctx, {
  width: W, height: H, song, pos, layout, keyboardHeight: kb, lookaheadBeats: 5,
  status: (i) => (i < 3 ? 'right' : s.status(i)), live: new Map([[64, 'good']]), hints: new Set([67]),
  loop: null, showNames: true, showFingers: true, timeMs: 0, running: true,
});
writeFileSync(process.argv[4] ?? '/tmp/game.png', canvas.toBuffer('image/png'));
console.log('wrote');
