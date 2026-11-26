import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';

function icon(size, maskable) {
  const c = createCanvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = '#0d131b';
  g.fillRect(0, 0, size, size);
  const pad = size * (maskable ? 0.26 : 0.16);
  const x0 = pad, y0 = pad * 1.1, w = size - pad * 2, h = size - pad * 2.2;
  g.fillStyle = '#f3efe6';
  const r = size * 0.05;
  g.beginPath(); g.roundRect(x0, y0, w, h, r); g.fill();
  const n = 5, kw = w / n;
  g.strokeStyle = '#2a3340'; g.lineWidth = Math.max(1, size * 0.008);
  for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x0 + i * kw, y0); g.lineTo(x0 + i * kw, y0 + h); g.stroke(); }
  g.fillStyle = '#151a21';
  for (const i of [1, 2, 4]) g.fillRect(x0 + i * kw - kw * 0.3, y0, kw * 0.6, h * 0.6);
  g.fillStyle = '#4cc3ff';
  g.beginPath(); g.roundRect(x0 + kw * 0.12, y0 + h * 0.62, kw * 0.76, h * 0.3, r * 0.6); g.fill();
  return c.toBuffer('image/png');
}
writeFileSync('public/icons/icon-192.png', icon(192, false));
writeFileSync('public/icons/icon-512.png', icon(512, false));
writeFileSync('public/icons/icon-512-maskable.png', icon(512, true));
console.log('icons written');
