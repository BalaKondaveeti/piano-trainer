import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';

function icon(size, maskable) {
  const c = createCanvas(size, size);
  const g = c.getContext('2d');
  const ink = '#111111';
  g.fillStyle = '#f1e9d4';
  g.fillRect(0, 0, size, size);
  const pad = size * (maskable ? 0.26 : 0.14);
  const x0 = pad, y0 = pad, w = size - pad * 2, h = size - pad * 2;
  const lw = Math.max(2, size * 0.028);
  // A block of white keys with three Bauhaus black keys: red circle, blue square, yellow triangle underneath.
  g.fillStyle = '#fffdf6';
  g.fillRect(x0, y0, w, h);
  const n = 4, kw = w / n;
  g.strokeStyle = ink; g.lineWidth = lw;
  for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x0 + i * kw, y0); g.lineTo(x0 + i * kw, y0 + h); g.stroke(); }
  g.fillStyle = ink;
  for (const i of [1, 2, 3]) g.fillRect(x0 + i * kw - kw * 0.28, y0, kw * 0.56, h * 0.55);
  const cy = y0 + h * 0.78, r = kw * 0.32;
  g.fillStyle = '#e03a2f'; g.beginPath(); g.arc(x0 + kw * 0.5, cy, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1f4ea3'; g.fillRect(x0 + kw * 1.5 - r, cy - r, r * 2, r * 2);
  g.fillStyle = '#f6c11b'; g.beginPath(); g.moveTo(x0 + kw * 2.5, cy - r); g.lineTo(x0 + kw * 2.5 + r, cy + r); g.lineTo(x0 + kw * 2.5 - r, cy + r); g.closePath(); g.fill();
  g.strokeStyle = ink; g.lineWidth = lw;
  g.strokeRect(x0, y0, w, h);
  return c.toBuffer('image/png');
}
writeFileSync('public/icons/icon-192.png', icon(192, false));
writeFileSync('public/icons/icon-512.png', icon(512, false));
writeFileSync('public/icons/icon-512-maskable.png', icon(512, true));
console.log('icons written');
