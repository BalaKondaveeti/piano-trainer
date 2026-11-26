// Microphone end-to-end: Chrome is started with a fake microphone that "plays" a WAV file of piano-like
// notes (first bars of Mary Had a Little Lamb). The app listens, and Wait mode should follow along.
// Run:  npm run build && npm run e2e:mic
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 4174;
const URL = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
mkdirSync('e2e-shots', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++; };

// ---- make the fake microphone recording ----
const SR = 48000;
const midiFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);
const NOTES = [64, 62, 60, 62, 64, 64, 64]; // E D C D E E E
const LEAD = 6.0, STEP = 1.1, ON = 0.75;
const total = LEAD + NOTES.length * STEP + 2;
const pcm = new Int16Array(Math.round(total * SR));
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 - 0.5; };
for (let i = 0; i < pcm.length; i++) pcm[i] = Math.round(rnd() * 0.004 * 32767 * 3.46); // faint room noise
NOTES.forEach((m, k) => {
  const f = midiFreq(m), s0 = Math.round((LEAD + k * STEP) * SR), n = Math.round(ON * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.005) * Math.exp(-t / 0.6) * Math.min(1, (n - i) / (0.02 * SR));
    const v = 0.25 * env * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.3 * Math.sin(6 * Math.PI * f * t) + 0.15 * Math.sin(8 * Math.PI * f * t));
    pcm[s0 + i] += Math.round(v * 32767);
  }
});
const wav = Buffer.alloc(44 + pcm.length * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + pcm.length * 2, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(SR, 24);
wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(pcm.length * 2, 40);
Buffer.from(pcm.buffer).copy(wav, 44);
const wavPath = join(tmpdir(), 'fake-mic-mary.wav');
writeFileSync(wavPath, wav);

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await sleep(200); } }

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wavPath}%noloop`],
  defaultViewport: { width: 1280, height: 800 },
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL + '#/song/mary-rh', { waitUntil: 'networkidle0' });
  // The microphone is started from Settings (an optional extra), not from the practice page.
  await page.evaluate(() => window.__piano.mic.start());
  await page.waitForFunction(() => document.querySelector('[data-testid="mic-banner"]'), { timeout: 8000 });
  check(true, 'mic: permission granted and banner shown');
  const banner = await page.$eval('[data-testid="mic-banner"]', (e) => e.textContent);
  check(/chords are harder/.test(banner), 'mic: banner is upfront that chords are less reliable');

  // switch to Wait mode, start
  await page.evaluate(() => { [...document.querySelectorAll('.seg button')].find((e) => e.textContent.trim() === 'Wait')?.click(); });
  await sleep(200);
  await page.click('[data-testid="start"]');
  const status = () => page.$eval('[data-testid="status"]', (e) => e.textContent);
  const seen = [];
  const seenAt = [];
  let sawWrong = false;
  const heard = new Set();
  const deadline = Date.now() + 22000;
  while (Date.now() < deadline) {
    const s = await status();
    const m = /^Play (\S+)$/.exec(s);
    if (m && seen[seen.length - 1] !== m[1]) { seen.push(m[1]); seenAt.push(Date.now()); }
    if (await page.evaluate(() => window.__piano.controller.toast?.status === 'bad')) sawWrong = true;
    const n = await page.$eval('[data-testid="mic-note"]', (e) => e.textContent).catch(() => null);
    if (n) heard.add(n);
    if (seen.length >= 6) break;
    await sleep(40);
  }
  console.log('INFO  Wait prompts seen:', seen.join(' '), '| notes the mic badge showed:', [...heard].join(' '));
  // Identical consecutive prompts are collapsed above, so E D C D E E E D shows up as E D C D E D.
  check(seen.slice(0, 6).join(' ') === 'E4 D4 C4 D4 E4 D4', 'mic: Wait mode followed the played melody E D C D E E E and is now asking for D');
  const stepMs = seenAt[5] - seenAt[4]; // the three repeated E's take about three note-steps
  check(stepMs > 2200, `mic: each repeated E was heard as its own note (${Math.round(stepMs)} ms for E E E)`);
  check(heard.has('E4') && heard.has('D4') && heard.has('C4'), 'mic: detected-note badge showed the notes being heard');
  check(!sawWrong, 'mic: no wrong-note feedback while the right notes were played');
  await page.screenshot({ path: 'e2e-shots/mic.png' });

  // stopping the mic clears the banner
  await page.click('[data-testid="mic-stop"]');
  await sleep(300);
  check(!(await page.$('[data-testid="mic-banner"]')), 'mic: stopping removes the banner');
  check(errors.length === 0, `no console/page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll mic e2e checks passed');
process.exit(failures ? 1 : 0);
