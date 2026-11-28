// End-to-end check in headless Chrome against the production build (vite preview).
// Run:  npm run build && npm run e2e      Screenshots land in ./e2e-shots
import puppeteer from 'puppeteer-core';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { writeMidi } from 'midi-file';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 4173;
const URL = `http://localhost:${PORT}/`;
const CHROME = process.env.CHROME ?? '/usr/bin/google-chrome';
mkdirSync('e2e-shots', { recursive: true });

const BOTTOM = ['KeyZ','KeyS','KeyX','KeyD','KeyC','KeyV','KeyG','KeyB','KeyH','KeyN','KeyJ','KeyM','Comma','KeyL','Period','Semicolon','Slash'];
const TOP = ['KeyQ','Digit2','KeyW','Digit3','KeyE','KeyR','Digit5','KeyT','Digit6','KeyY','Digit7','KeyU','KeyI','Digit9','KeyO','Digit0','KeyP'];
const codeFor = (midi) => (midi >= 60 ? TOP[midi - 60] : BOTTOM[midi - 48]);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const nameToMidi = (n) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };

let failures = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await sleep(200); } }

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: 'new',
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'],
  defaultViewport: { width: 1280, height: 800 },
});

try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  // A fake Web MIDI stack so the MIDI path (permission -> device -> messages -> timestamps) is exercised.
  await page.evaluateOnNewDocument(() => {
    const input = { id: 'mock1', name: 'Mock Digital Piano', manufacturer: 'Test', state: 'connected', onmidimessage: null };
    const access = { inputs: new Map([['mock1', input]]), outputs: new Map(), onstatechange: null };
    navigator.requestMIDIAccess = async () => access;
    window.__midi = (status, d1, d2) => input.onmidimessage?.({ data: new Uint8Array([status, d1, d2]), timeStamp: performance.now() });
    // Record when any audio source is started, to measure key -> sound.
    window.__starts = [];
    const orig = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...a) { window.__starts.push(performance.now()); return orig.apply(this, a); };
  });

  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  const cards = await page.$$eval('[data-testid^="song-"]', (els) => els.length);
  check(cards === 16, `library lists 16 songs (got ${cards})`);
  const firstTitle = await page.$eval('[data-testid^="song-"] h3', (e) => e.textContent);
  check(/Mary/.test(firstTitle), `easiest song first ("${firstTitle.slice(0, 40)}")`);
  await page.screenshot({ path: 'e2e-shots/library.png' });

  // --- Follow mode is the default and needs no input at all ---
  const defaults = await page.evaluate(() => window.__piano.store.getState().settings);
  check(defaults.mode === 'follow' && defaults.showComputerKeys === false && defaults.hearNotes === false, `defaults: Follow mode, no QWERTY labels, silent (${defaults.mode})`);
  await page.goto(URL + '#/song/mary-rh', { waitUntil: 'networkidle0' });
  const modeLabels = await page.$$eval('.controls .seg button', (b) => b.map((x) => x.textContent));
  check(['Follow', 'Wait', 'Scored', 'Listen'].every((l) => modeLabels.includes(l)), `mode switch offers Follow / Wait / Scored / Listen (${modeLabels.join(', ')})`);
  const startsBefore = await page.evaluate(() => window.__starts.length);
  await page.click('[data-testid="start"]');
  await page.waitForSelector('[data-testid="mark-learned"]', { timeout: 60000 });
  const silent = await page.evaluate(() => window.__starts.length);
  check(silent - startsBefore <= 8, `Follow mode finished by itself and stayed quiet (${silent - startsBefore} sounds, only count-in clicks)`);
  check(/End of the song/.test(await page.$eval('.modal', (e) => e.textContent)), 'Follow mode ends with "End of the song", not a score');
  await page.click('[data-testid="mark-learned"]');
  await sleep(150);
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  const learnedTag = await page.$$eval('.tag.done', (e) => e.map((x) => x.textContent));
  check(learnedTag.some((t) => /I can play this/.test(t)), 'a song marked "I can play this" is tagged in Practice');
  await page.evaluate(() => window.__piano.store.getState().updateSettings({ mode: 'wait' }));

  // --- Wait mode with the computer keyboard ---
  await page.goto(URL + '#/song/mary-rh', { waitUntil: 'networkidle0' });
  await page.click('[data-testid="start"]');
  await sleep(300);
  await page.screenshot({ path: 'e2e-shots/practice-start.png' });
  const status = () => page.$eval('[data-testid="status"]', (e) => e.textContent);

  let played = 0, stuck = 0;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (await page.$('[data-testid="again"]')) break;
    const s = await status();
    const m = /^Play (.+)$/.exec(s);
    if (m) {
      for (const n of m[1].split(' + ')) await page.keyboard.down(codeFor(nameToMidi(n)));
      await sleep(30);
      for (const n of m[1].split(' + ')) await page.keyboard.up(codeFor(nameToMidi(n)));
      played++; stuck = 0;
      await sleep(40);
    } else { await sleep(30); if (++stuck > 400) break; }
    if (played === 6) await page.screenshot({ path: 'e2e-shots/practice-midway.png' });
  }
  const finished = !!(await page.$('[data-testid="again"]'));
  check(finished, `Wait mode: played Mary RH to the end through the computer keyboard (${played} steps)`);
  if (finished) {
    const txt = await page.$eval('.modal', (e) => e.textContent);
    check(/100%/.test(txt), `clean run scores 100% (${/(\d+)%/.exec(txt)?.[1]}%)`);
    check(/Song complete/.test(txt), 'results dialog shown');
    await page.screenshot({ path: 'e2e-shots/results.png' });
  }

  // wrong notes are penalised
  await page.keyboard.press('Escape');
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  const finishedTag = await page.$$eval('.tag.done', (e) => e.length);
  check(finishedTag >= 1, 'finished song is marked in the library');
  const persisted = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]);
    r.then((d) => res(d.map((x) => x.name)));
  }));
  check(persisted.length > 0, `progress stored in IndexedDB (${persisted.join(',')})`);

  // --- M2: sheet music view ---
  await page.goto(URL + '#/song/mary-rh', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.sheet-inner[data-ready="1"]', { timeout: 10000 });
  const noteEls = await page.$$eval('[data-testid="sheet"] .vf-stavenote', (e) => e.length);
  check(noteEls >= 26, `sheet engraved the song (${noteEls} note/rest elements)`);
  const hasStaff = await page.$$eval('[data-testid="sheet"] svg path', (e) => e.length);
  check(hasStaff > 40, `staves, clef and key drawn as SVG (${hasStaff} paths)`);
  const cursorX = () => page.$eval('.sheet-cursor', (e) => new DOMMatrix(getComputedStyle(e).transform).m41);
  const x0 = await cursorX();
  await page.click('[data-testid="start"]');
  for (let i = 0; i < 100 && !/^Play E4/.test(await status()); i++) await sleep(50);
  await page.keyboard.down(codeFor(64)); await sleep(30); await page.keyboard.up(codeFor(64));
  for (let i = 0; i < 40 && !/^Play D4/.test(await status()); i++) await sleep(50);
  await page.keyboard.down(codeFor(62)); await sleep(30); await page.keyboard.up(codeFor(62));
  for (let i = 0; i < 40 && !/^Play C4/.test(await status()); i++) await sleep(50);
  await sleep(200);
  const x1 = await cursorX();
  check(x1 > x0 + 20, `sheet cursor moves with playback (${x0.toFixed(0)} -> ${x1.toFixed(0)} px)`);
  const right = await page.$$eval('.sheet-scroll .nc-right', (e) => e.length);
  check(right >= 2, `notes you played turn green on the sheet (${right})`);
  await page.screenshot({ path: 'e2e-shots/sheet-playing.png' });
  // click a bar -> loop it
  await page.keyboard.press('Escape');
  const box = await page.evaluate(() => {
    const el = document.querySelectorAll('[data-testid="sheet"] .vf-stavenote')[10];
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(box.x, box.y);
  await sleep(300);
  const loopOn = await page.evaluate(() => [...document.querySelectorAll('label.toggle')].find((l) => /Loop bars/.test(l.textContent)).querySelector('input').checked);
  check(loopOn, 'clicking a bar on the sheet turns on loop for that bar');
  const band = await page.$$eval('.sheet-loop', (e) => e.length);
  check(band === 1, `loop band drawn over the chosen bar (${band})`);
  await page.screenshot({ path: 'e2e-shots/sheet-loop.png' });

  // every built-in song engraves without errors
  const songIds = ['mary-rh','mary-both','twinkle-rh','twinkle-both','ode-rh','ode-both','auclair-rh','auclair-both','jingle-rh','jingle-both','minuet-rh','minuet-both','canon-rh','canon-both','elise-rh','elise-both'];
  let engraved = 0;
  for (const id of songIds) {
    await page.goto(URL + '#/song/' + id, { waitUntil: 'networkidle0' });
    try {
      await page.waitForSelector('.sheet-inner[data-ready="1"]', { timeout: 8000 });
      const n = await page.$$eval('[data-testid="sheet"] .vf-stavenote', (e) => e.length);
      if (n > 0) engraved++;
    } catch { console.log('  engraving failed for', id); }
  }
  check(engraved === songIds.length, `all ${songIds.length} built-in songs engrave (${engraved})`);

  // --- M3: play-along scoring, loop, speed, listen + metronome ---
  const clickText = (sel, text) => page.evaluate((s, t) => { [...document.querySelectorAll(s)].find((e) => e.textContent.trim() === t)?.click(); }, sel, text);
  // Drives the song from inside the page with real KeyboardEvents, timed from the session's own clock.
  // plan(i, note) -> { dtMs, skip, wrongMidi }
  const drive = (planSrc) => page.evaluate((src, codes) => new Promise((resolve) => {
    const plan = new Function('i', 'note', src);
    const { controller } = window.__piano;
    const s = controller.session;
    const notes = s.song.notes.filter((n) => n.hand === 'R');
    const code = (m) => (m >= 60 ? codes.top[m - 60] : codes.bottom[m - 48]);
    const press = (m) => { const c = code(m); window.dispatchEvent(new KeyboardEvent('keydown', { code: c })); setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })), 70); };
    let i = 0;
    const timer = setInterval(() => {
      if (document.querySelector('[data-testid="again"]')) { clearInterval(timer); resolve('done'); return; }
      if (s.state !== 'running') return;
      while (i < notes.length) {
        const n = notes[i];
        const p = plan(i, n) || {};
        const target = n.start + (p.dtMs || 0) / s.beatMs;
        if (s.positionAt(performance.now()) < target) break;
        if (!p.skip) press(p.wrongMidi ?? n.midi);
        i++;
      }
    }, 4);
    setTimeout(() => { clearInterval(timer); resolve('timeout'); }, 60000);
  }), planSrc, { top: TOP, bottom: BOTTOM });
  const readBreakdown = () => page.$$eval('.modal .breakdown b', (e) => e.map((x) => Number(x.textContent)));
  const readPct = () => page.$eval('.modal .bignum', (e) => Number(e.textContent.replace('%', '')));

  const openSong = async (id, mode) => {
    await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
    await page.goto(URL + '#/song/' + id, { waitUntil: 'networkidle0' });
    if (mode) await clickText('.seg button', mode);
    await sleep(150);
  };

  // (a) a clean run
  await openSong('mary-rh', 'Scored');
  await page.click('[data-testid="start"]');
  const rA = await drive('return {}');
  check(rA === 'done', 'play-along: clean run reaches the results dialog');
  if (rA === 'done') {
    const [right, early, late, missed, wrong] = await readBreakdown();
    const pct = await readPct();
    check(pct >= 95 && wrong === 0 && missed === 0, `clean play-along scores ~100% (${pct}%: right ${right}, early ${early}, late ${late}, missed ${missed}, wrong ${wrong})`);
    const stars = await page.$$eval('.modal .bigstars .on', (e) => e.length);
    check(stars === 3, `3 stars awarded (${stars})`);
  }

  // (b) late, wrong and missed notes are judged
  await openSong('mary-rh', 'Scored');
  await page.click('[data-testid="start"]');
  const rB = await drive('if (i === 2) return { dtMs: 170 }; if (i === 5) return { wrongMidi: 65 }; if (i === 8) return { skip: true }; if (i === 11) return { dtMs: -170 }; return {};');
  check(rB === 'done', 'play-along: imperfect run reaches the results dialog');
  if (rB === 'done') {
    const [right, early, late, missed, wrong] = await readBreakdown();
    const pct = await readPct();
    check(late >= 1, `a note played 170 ms late is marked late (${late})`);
    check(early >= 1, `a note played 170 ms early is marked early (${early})`);
    check(wrong >= 1, `a wrong key counts as wrong (${wrong})`);
    check(missed >= 1, `a skipped note counts as missed (${missed})`);
    check(pct < 95 && pct > 60, `accuracy drops accordingly (${pct}%)`);
    await page.screenshot({ path: 'e2e-shots/results-play.png' });
  }
  // best score is kept: the worse run must not overwrite the 3-star one
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  const libStars = await page.$eval('[data-testid="song-mary-rh"] .stars', (e) => e.querySelectorAll('.on').length);
  check(libStars === 3, `library keeps the best result (${libStars} stars)`);

  // (c) speed
  await openSong('mary-rh', 'Wait');
  await page.focus('[data-testid="speed"]');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowLeft');
  await sleep(200);
  const beatMs = await page.evaluate(() => window.__piano.controller.session.beatMs);
  check(Math.abs(beatMs - 1250) < 1, `speed slider at 50% halves the tempo (beat = ${beatMs.toFixed(0)} ms)`);
  await page.focus('[data-testid="speed"]');
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight');

  // (d) loop bars 1-2 in wait mode: the song never leaves those bars
  await openSong('mary-rh', 'Wait');
  await page.evaluate(() => [...document.querySelectorAll('label.toggle')].find((l) => /Loop bars/.test(l.textContent)).querySelector('input').click());
  await sleep(150);
  await page.click('[data-testid="start"]');
  let maxPos = 0, loops = 0, lastNeed = '';
  for (let step = 0; step < 40; step++) {
    let need;
    for (let t = 0; t < 120; t++) { const m = /^Play (.+)$/.exec(await status()); if (m) { need = m[1]; break; } await sleep(30); }
    if (!need) break;
    if (need === 'E4' && lastNeed === 'D4' || (step > 0 && need === 'E4' && step % 8 === 0)) loops++;
    lastNeed = need;
    await page.keyboard.down(codeFor(nameToMidi(need))); await sleep(30); await page.keyboard.up(codeFor(nameToMidi(need)));
    await sleep(40);
    maxPos = Math.max(maxPos, await page.evaluate(() => window.__piano.controller.session.pos));
  }
  check(maxPos < 8.01, `loop keeps playback inside bars 1-2 (max position ${maxPos.toFixed(2)} beats over 40 notes)`);
  check(!(await page.$('[data-testid="again"]')), 'looping never ends the song');
  await page.keyboard.press('Escape');

  // (e) listen mode with metronome produces sound events and no input is needed
  await openSong('mary-rh', 'Listen');
  await page.evaluate(() => [...document.querySelectorAll('label.toggle')].find((l) => /Metronome/.test(l.textContent)).querySelector('input').click());
  await sleep(150);
  const before = await page.evaluate(() => window.__starts.length);
  await page.click('[data-testid="start"]');
  await sleep(5000);
  const after = await page.evaluate(() => window.__starts.length);
  check(after - before >= 8, `listen mode + metronome schedules audio by itself (${after - before} sounds in 5 s)`);
  await page.evaluate(() => [...document.querySelectorAll('label.toggle')].find((l) => /Metronome/.test(l.textContent)).querySelector('input').click());
  await page.keyboard.press('Escape');

  // --- M4: lessons, learning path, streak ---
  await page.goto(URL + '#/', { waitUntil: 'networkidle0' });
  const trackCards = await page.$$eval('[data-testid="tracks"] .track-card', (e) => e.map((x) => x.textContent));
  check(trackCards.length === 4, `Learn has four separate tracks (${trackCards.length})`);
  for (const [id, n] of [['read', 10], ['theory', 8], ['mistakes', 7], ['faster', 6]]) {
    await page.goto(URL + '#/learn/' + id, { waitUntil: 'networkidle0' });
    const count = await page.$$eval('[data-testid="path"] .node', (e) => e.length);
    check(count === n, `track "${id}" lists ${n} lessons (${count})`);
  }
  await page.screenshot({ path: 'e2e-shots/track.png' });
  await page.goto(URL + '#/', { waitUntil: 'networkidle0' });
  const startHere = await page.$eval('[data-testid="start-here"]', (e) => e.textContent);
  check(/Finding notes/.test(startHere), 'Learn suggests the first lesson to start with');
  const navLabels = await page.$$eval('.nav a', (a) => a.map((x) => x.textContent));
  check(navLabels.join() === 'Learn,Practice,Settings', `Learn and Practice are separate tabs (${navLabels.join()})`);
  await page.goto(URL + '#/settings', { waitUntil: 'networkidle0' });
  await page.click('[data-testid="logo"]');
  await sleep(200);
  check(await page.evaluate(() => location.hash === '#/' || location.hash === ''), 'the logo in the top left takes you home from another tab');
  await page.goto(URL + '#/lesson/find-notes', { waitUntil: 'networkidle0' });
  check(!(await page.$('.topbar')) && !(await page.$('[data-testid="logo"]')), 'no logo or top bar on a lesson screen');
  await page.goto(URL + '#/', { waitUntil: 'networkidle0' });

  // A wrong key is reported, the right key unlocks the next step.
  await page.goto(URL + '#/lesson/find-notes', { waitUntil: 'networkidle0' });
  const nextEnabled = () => page.$eval('[data-testid="next-step"]', (b) => !b.disabled);
  await page.click('[data-testid="next-step"]'); // info -> "Find a C"
  await sleep(200);
  check(!(await nextEnabled()), 'Continue is locked until the question is answered');
  await page.keyboard.down('KeyW'); await sleep(30); await page.keyboard.up('KeyW'); // D
  await sleep(150);
  const fb = await page.$eval('[data-testid="feedback"]', (e) => e.textContent);
  check(/D4/.test(fb), `a wrong key is named in the feedback ("${fb}")`);
  check(!(await nextEnabled()), 'still locked after a wrong key');
  await page.keyboard.down('KeyQ'); await sleep(30); await page.keyboard.up('KeyQ'); // C
  await sleep(150);
  check(await nextEnabled(), 'the right key unlocks Continue');

  // Every lesson can be completed by giving the right answers.
  const lessonIds = await page.evaluate(() => window.__piano.lessons.map((l) => l.id));
  const solve = async (id) => {
    await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
    await page.goto(URL + '#/lesson/' + id, { waitUntil: 'networkidle0' });
    const steps = await page.evaluate((i) => window.__piano.lessons.find((l) => l.id === i).steps, id);
    for (const st of steps) {
      if (st.kind === 'note') {
        await page.evaluate((m) => { const b = window.__piano.bus; b.noteOn(m, 'keyboard'); setTimeout(() => b.noteOff(m, 'keyboard'), 40); }, st.accept[0]);
      } else if (st.kind === 'sequence') {
        for (const m of st.notes) { await page.evaluate((m2) => { const b = window.__piano.bus; b.noteOn(m2, 'keyboard'); setTimeout(() => b.noteOff(m2, 'keyboard'), 30); }, m); await sleep(70); }
      } else if (st.kind === 'chord') {
        for (const c of st.chords) {
          await page.evaluate((notes) => { const b = window.__piano.bus; notes.forEach((m) => b.noteOn(m, 'keyboard')); setTimeout(() => notes.forEach((m) => b.noteOff(m, 'keyboard')), 120); }, c.notes);
          await sleep(300);
        }
      } else if (st.kind === 'choice') {
        await page.click(`[data-testid="choice-${st.answer}"]`);
      } else if (st.kind === 'rhythm') {
        await page.evaluate((s) => new Promise((resolve) => {
          const beatMs = 60000 / s.bpm;
          document.querySelector('[data-testid="rhythm-start"]').click();
          let t = 0; const onsets = [];
          for (const p of s.pattern) { if (!p.rest) onsets.push(t); t += p.dur; }
          for (const o of onsets) setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })), 250 + (s.beatsPerBar + o) * beatMs);
          setTimeout(resolve, 250 + (s.beatsPerBar + t + 0.8) * beatMs);
        }), st);
      }
      if (st.kind !== 'info') await page.waitForFunction(() => !document.querySelector('[data-testid="next-step"]').disabled, { timeout: 8000 });
      await page.click('[data-testid="next-step"]');
      await sleep(80);
    }
    return page.evaluate(() => document.body.textContent.includes('Lesson complete'));
  };
  let allDone = true;
  for (const id of lessonIds) {
    let ok = false;
    try { ok = await solve(id); } catch (e) { console.log('  lesson', id, 'failed:', String(e).slice(0, 100)); }
    if (!ok) allDone = false;
  }
  check(allDone, `all ${lessonIds.length} lessons can be completed on the keyboard`);
  const lessonState = await page.evaluate(() => window.__piano.store.getState().lessonProgress);
  const doneIds = Object.entries(lessonState).filter(([, v]) => v.completed).map(([k]) => k);
  check(doneIds.length === lessonIds.length, `lesson progress saved for each (${doneIds.length})`);
  const perfect = Object.values(lessonState).filter((v) => v.bestScore >= 0.99).length;
  check(perfect >= lessonIds.length - 1, `lessons answered correctly score ~100% (${perfect} of ${lessonIds.length} perfect)`);

  // Learn shows progress; minutes and streak come from practice time.
  await page.evaluate(() => window.__piano.store.getState().addPracticeSeconds(150));
  await page.goto(URL + '#/', { waitUntil: 'networkidle0' });
  const counts = await page.$$eval('[data-testid="tracks"] .track-card .small b', (e) => e.map((x) => Number(x.textContent)));
  check(counts.join() === '10,8,7,6', `every track shows its lessons as finished (${counts.join('/')})`);
  const todayMin = Number(await page.$eval('[data-testid="today-min"]', (e) => e.textContent));
  const streakDays = Number(await page.$eval('[data-testid="streak"]', (e) => e.textContent));
  check(todayMin >= 2, `today's practice minutes shown (${todayMin})`);
  check(streakDays >= 1, `streak counts today (${streakDays})`);
  check(!(await page.$('[data-testid="start-here"]')), 'no "start here" once every lesson is done');
  await page.screenshot({ path: 'e2e-shots/learn.png' });

  // --- Mock MIDI: connect, play, and measure latency ---
  await page.goto(URL + '#/settings', { waitUntil: 'networkidle0' });
  await page.click('[data-testid="connect-midi"]');
  await sleep(200);
  const chip = await page.$eval('[data-testid="midi-chip"]', (e) => e.textContent);
  check(/Mock Digital Piano/.test(chip), `piano shows as connected ("${chip}")`);

  await openSong('twinkle-rh', 'Wait');
  await page.click('[data-testid="start"]');
  await sleep(300);
  await page.click('[data-testid="connect-midi"]').catch(() => {});
  const wanted = await status();
  const first = /^Play (.+)$/.exec(wanted)?.[1];
  // wait for the count-in
  for (let i = 0; i < 100 && !/^Play /.test(await status()); i++) await sleep(50);
  const s2 = await status();
  const need = /^Play (.+)$/.exec(s2)?.[1];
  check(!!need, `Wait mode asks for a note (${need})`);
  if (need) {
    const midi = nameToMidi(need.split(' + ')[0]);
    await page.evaluate((m) => window.__midi(0x90, m, 100), midi);
    await sleep(60);
    await page.evaluate((m) => window.__midi(0x80, m, 0), midi);
    await sleep(200);
    const s3 = await status();
    check(s3 !== s2, `MIDI note advanced the song ("${s2}" -> "${s3}")`);
  }

  // key -> sound latency inside the page (needs sound-from-app on)
  await page.goto(URL + '#/settings', { waitUntil: 'networkidle0' });
  await page.evaluate(() => { for (const l of document.querySelectorAll('label.toggle')) if (/Also play piano sound/.test(l.textContent)) l.querySelector('input').click(); });
  await sleep(1500); // let samples decode
  const lat = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 30; i++) {
      const before = window.__starts.length;
      const t0 = performance.now();
      window.__midi(0x90, 60 + (i % 12), 90);
      const started = window.__starts.length > before ? window.__starts[window.__starts.length - 1] : null;
      out.push(started === null ? NaN : started - t0);
      window.__midi(0x80, 60 + (i % 12), 0);
      await new Promise((r) => setTimeout(r, 40));
    }
    return out;
  });
  const bulk = await page.evaluate(() => {
    const t0 = performance.now();
    for (let i = 0; i < 500; i++) { window.__midi(0x90, 48 + (i % 36), 90); window.__midi(0x80, 48 + (i % 36), 0); }
    return (performance.now() - t0) / 500;
  });
  console.log(`INFO  bulk: ${bulk.toFixed(3)} ms per note on+off through MIDI handler -> scoring -> audio (500 notes)`);
  const ok = lat.filter((x) => !Number.isNaN(x));
  const avg = ok.reduce((a, b) => a + b, 0) / (ok.length || 1);
  const max = Math.max(...ok);
  console.log(`INFO  MIDI message -> audio source started: avg ${avg.toFixed(2)} ms, max ${max.toFixed(2)} ms over ${ok.length} notes (browser audio output latency is added on top)`);
  check(ok.length === 30 && max < 10, 'in-app key -> sound dispatch is well under 10 ms');


  // ---------- Import: a generated MIDI file and a MusicXML file ----------
  const tmp = tmpdir();
  const ev = (d, type, n, ch = 0) => ({ deltaTime: d, type, channel: ch, noteNumber: n, velocity: type === 'noteOn' ? 80 : 0 });
  const mel = [60, 62, 64, 65, 67, 65, 64, 62];
  const rhTrack = [{ deltaTime: 0, type: 'trackName', text: 'Right hand' }, { deltaTime: 0, type: 'setTempo', microsecondsPerBeat: 600000 }];
  mel.forEach((n) => { rhTrack.push(ev(0, 'noteOn', n), ev(480, 'noteOff', n)); });
  const leftT = [{ deltaTime: 0, type: 'trackName', text: 'Left hand' }, ev(0, 'noteOn', 48), ev(1920, 'noteOff', 48), ev(0, 'noteOn', 52), ev(1920, 'noteOff', 52)];
  const midiBytes = Buffer.from(writeMidi({ header: { format: 1, numTracks: 2, ticksPerBeat: 480 }, tracks: [rhTrack, leftT].map((t) => [...t, { deltaTime: 0, type: 'endOfTrack' }]) }));
  const midiPath = join(tmp, 'Test_tune.mid');
  writeFileSync(midiPath, midiBytes);

  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  await page.click('[data-testid="import-link"]');
  const upload = async (path) => {
    await page.waitForFunction(() => !!document.querySelector('[data-testid="import-file"]'), { timeout: 5000 });
    await (await page.$('[data-testid="import-file"]')).uploadFile(path);
  };
  await upload(midiPath);
  await page.waitForSelector('[data-testid="import-form"]', { timeout: 5000 });
  const title = await page.$eval('[data-testid="import-title"]', (e) => e.value);
  check(title === 'Test tune', `import: title taken from file name ("${title}")`);
  const rows = await page.$$eval('[data-testid="import-tracks"] tbody tr', (r) => r.map((x) => [x.cells[0].textContent, x.querySelector('button.on').textContent]));
  check(rows.length === 2 && rows[0][1] === 'Right' && rows[1][1] === 'Left', `import: hands guessed from track names (${JSON.stringify(rows)})`);
  const summary = await page.$eval('[data-testid="import-summary"]', (e) => e.textContent);
  check(/2 bars/.test(summary) && /10 notes/.test(summary), `import: summary shows bars and notes ("${summary}")`);
  await page.waitForFunction(() => document.querySelector('[data-testid="import-preview"] [data-ready="1"]'), { timeout: 8000 });
  const previewPaths = await page.$eval('[data-testid="import-preview"] svg', (e) => e.querySelectorAll('path').length);
  check(previewPaths > 20, `import: sheet preview engraved (${previewPaths} paths)`);
  await page.screenshot({ path: 'e2e-shots/import.png' });
  await page.click('[data-testid="import-add"]');
  await page.waitForFunction(() => location.hash.startsWith('#/song/import-'), { timeout: 5000 });
  check(true, 'import: added to library and opened the practice page');
  await clickText('.seg button', 'Wait');
  await page.click('[data-testid="start"]');
  played = 0; stuck = 0;
  const dl2 = Date.now() + 40000;
  while (Date.now() < dl2) {
    if (await page.$('[data-testid="again"]')) break;
    const s2 = await status();
    const m2 = /^Play (.+)$/.exec(s2);
    if (m2) {
      const notes = m2[1].split(' + ');
      for (const n of notes) await page.keyboard.down(codeFor(nameToMidi(n)));
      await sleep(30);
      for (const n of notes) await page.keyboard.up(codeFor(nameToMidi(n)));
      played++; stuck = 0; await sleep(40);
    } else { await sleep(30); if (++stuck > 400) break; }
  }
  check(!!(await page.$('[data-testid="again"]')), `import: played the imported MIDI song to the end in Wait mode (${played} steps)`);
  await page.keyboard.press('Escape');
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  const importedCards = await page.$$eval('[data-testid^="song-import-"]', (e) => e.length);
  check(importedCards === 1, `import: song appears under "Your imported songs" (${importedCards})`);
  await page.reload({ waitUntil: 'networkidle0' });
  check((await page.$$eval('[data-testid^="song-import-"]', (e) => e.length)) === 1, 'import: still there after a reload (IndexedDB)');

  // MusicXML (plain) with chord symbols
  const xml = `<?xml version="1.0"?><score-partwise version="3.1"><work><work-title>XML Tune</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">
  <measure number="1"><attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign></clef><clef number="2"><sign>F</sign></clef></attributes>
  <harmony><root><root-step>C</root-step></root><kind>major</kind></harmony>
  <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff></note><note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff></note>
  <backup><duration>4</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note></measure></part></score-partwise>`;
  const xmlPath = join(tmp, 'xml_tune.musicxml');
  writeFileSync(xmlPath, xml);
  await page.goto(URL + '#/import', { waitUntil: 'networkidle0' });
  await upload(xmlPath);
  await page.waitForSelector('[data-testid="import-form"]', { timeout: 5000 });
  const t2 = await page.$eval('[data-testid="import-title"]', (e) => e.value);
  check(t2 === 'XML Tune', `import: MusicXML title read from the score ("${t2}")`);
  const rows2 = await page.$$eval('[data-testid="import-tracks"] tbody tr', (r) => r.map((x) => x.querySelector('button.on').textContent));
  check(rows2.join() === 'Right,Left', `import: MusicXML treble/bass staves -> right/left (${rows2})`);

  // junk file gives a friendly error
  const junk = join(tmp, 'junk.mid');
  writeFileSync(junk, 'not a midi file');
  await page.goto(URL + '#/import', { waitUntil: 'networkidle0' });
  await upload(junk);
  await page.waitForSelector('[data-testid="import-error"]', { timeout: 5000 });
  const errText = await page.$eval('[data-testid="import-error"]', (e) => e.textContent);
  check(/valid MIDI/.test(errText), `import: bad file shows a friendly error ("${errText}")`);

  // remove
  await page.goto(URL + '#/songs', { waitUntil: 'networkidle0' });
  page.once('dialog', (d) => d.accept());
  await page.click('[data-testid^="remove-import-"]');
  await sleep(300);
  check((await page.$$eval('[data-testid^="song-import-"]', (e) => e.length)) === 0, 'import: removing an imported song works');

  check(errors.length === 0, `no console/page errors${errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''}`);
} finally {
  await browser.close();
  server.kill();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll e2e checks passed');
process.exit(failures ? 1 : 0);
