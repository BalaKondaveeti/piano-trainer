// Dev helper: screenshot a route of the production build.  node scripts/shot.mjs '#/song/mary-both' out.png [w] [h] ['Sheet' ...clicks]
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
const [hash, out, w = '1280', h = '800', ...clicks] = process.argv.slice(2);
const PORT = 4174;
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${PORT}/`); break; } catch { await sleep(200); } }
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'], defaultViewport: { width: +w, height: +h } });
try {
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`http://localhost:${PORT}/${hash}`, { waitUntil: 'networkidle0' });
  for (const c of clicks) {
    await page.evaluate((t) => { const b = [...document.querySelectorAll('button, label')].find((x) => x.textContent.trim() === t); b?.click(); }, c);
    await sleep(300);
  }
  if (process.env.HIDE_OVERLAY) await page.addStyleTag({ content: '.overlay{display:none!important}' });
  await sleep(1200);
  await page.screenshot({ path: out });
  if (errs.length) console.log('ERRORS', errs.slice(0, 5));
} finally { await browser.close(); server.kill(); }
