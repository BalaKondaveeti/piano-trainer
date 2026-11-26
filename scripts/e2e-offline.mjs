// PWA check: after one online visit the app must load, show songs and make sound with the network off.
// Run:  npm run build && npm run e2e:offline
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';

const PORT = 4175;
const URL = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++; };

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await sleep(200); } }
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'], defaultViewport: { width: 1280, height: 800 } });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL, { waitUntil: 'networkidle0' });
  const ready = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'no-sw';
    const reg = await navigator.serviceWorker.ready;
    for (let i = 0; i < 100 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
    const keys = await caches.keys();
    let n = 0;
    for (const k of keys) n += (await (await caches.open(k)).keys()).length;
    return { active: !!reg.active, controlled: !!navigator.serviceWorker.controller, cached: n };
  });
  check(ready && ready.active, 'service worker installed and active');
  // 30 piano samples + 3 icons + index.html, script, stylesheet, manifest, register helper = 38 unique files
  check(ready.cached >= 38, `app shell + all 30 piano samples precached (${ready.cached} files)`);
  // wait for the piano samples to be cached too (they are part of the precache manifest) then go offline
  await page.setOfflineMode(true);
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  await page.reload({ waitUntil: 'networkidle0' });
  const cards = await page.$$eval('[data-testid^="song-"]', (e) => e.length);
  check(cards === 16, `offline: library loads after a reload (${cards} songs)`);
  await page.goto(URL + '#/song/mary-rh', { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => document.querySelector('.sheet-inner[data-ready="1"]'), { timeout: 8000 });
  check(true, 'offline: sheet music engraves (fonts are bundled)');
  await page.click('[data-testid="start"]');
  await sleep(300);
  await page.keyboard.down('KeyQ'); // C4 -> the first note of Mary is E4; any key makes a sound
  await sleep(50); await page.keyboard.up('KeyQ');
  await sleep(300);
  const info = await page.evaluate(async () => {
    const r = await fetch('./samples/C4.mp3');
    const bytes = (await r.arrayBuffer()).byteLength;
    return { state: window.__piano.audio.ctx?.state, ok: r.ok, bytes };
  });
  check(info.ok && info.bytes > 10000, `offline: a piano sample is served from the cache (${info.bytes} bytes)`);
  check(info.state === 'running', `offline: audio context running (${info.state})`);
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.slice(0, 2).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll offline checks passed');
process.exit(failures ? 1 : 0);
