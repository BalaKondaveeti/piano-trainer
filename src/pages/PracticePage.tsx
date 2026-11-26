import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getBuiltinSong, BUILTIN_SONGS } from '../content/songs';
import { handsPresent, measureOfBeat, type HandSel, type Song } from '../core/song';
import { midiToName } from '../core/music';
import { PracticeSession, type LoopRange, type Mode, type SessionResult } from '../engine/session';
import { controller } from '../app/runtime';
import { go, useControllerChange, useMicStatus } from '../app/hooks';
import { useApp, type Settings } from '../store/store';
import { GameView } from '../views/GameView';
import { SheetView } from '../views/SheetView';
import { Modal, Seg, Stars, Toggle } from '../ui/widgets';
import { MicBanner } from '../ui/MicUI';

const MODE_HELP: Record<Mode, string> = {
  follow: 'Watch the keys light up and play them on your piano at your own pace. Nothing is checked.',
  wait: 'The song waits for you. Play the lit-up keys at your own pace.',
  play: 'The song keeps moving and scores your timing (needs a connected piano or microphone).',
  listen: 'Sit back and hear how it should sound.',
};

export function PracticePage({ songId }: { songId: string }) {
  const imported = useApp((s) => s.importedSongs);
  const ready = useApp((s) => s.ready);
  const song = useMemo<Song | undefined>(
    () => getBuiltinSong(songId) ?? imported.find((s) => s.id === songId),
    [songId, imported],
  );
  if (!ready) return null;
  if (!song) {
    return (
      <div className="page">
        <h2>Song not found</h2>
        <p className="dim">That song is not in your library.</p>
        <a className="btn" href="#/songs">Back to songs</a>
      </div>
    );
  }
  return <Practice key={song.id} song={song} />;
}

function Practice({ song }: { song: Song }) {
  useControllerChange();
  const settings = useApp((s) => s.settings);
  const update = useApp((s) => s.updateSettings);
  const record = useApp((s) => s.recordSongResult);
  const setLearned = useApp((s) => s.setSongLearned);
  const progress = useApp((s) => s.songProgress[song.id]);

  // With the microphone as the input: notes match by pitch class, a chord counts if one note is heard, and anything
  // the app would play out loud (clicks, the other hand) is muted unless the learner wears headphones.
  const micOn = useMicStatus().state === 'on';
  const quiet = micOn && !settings.micHeadphones;
  const metronome = settings.metronome && !quiet;
  const countIn = settings.countIn && !quiet;
  const backing = settings.backing && !quiet;

  const hands = handsPresent(song);
  const hasLeft = hands.includes('L');
  const hand: HandSel = hasLeft ? settings.hand : 'R';

  const [loopOn, setLoopOn] = useState(false);
  const [loopFrom, setLoopFrom] = useState(1);
  const [loopTo, setLoopTo] = useState(Math.min(2, song.measures));
  const [result, setResult] = useState<SessionResult | null>(null);

  const loop: LoopRange | null = loopOn ? { from: Math.min(loopFrom, loopTo), to: Math.max(loopFrom, loopTo) } : null;

  const build = useCallback(() => {
    setResult(null);
    const s = new PracticeSession(
      {
        song, mode: settings.mode, hand, speed: settings.speed, loop,
        metronome, countIn, backing, hearNotes: settings.hearNotes,
        inputOffsetMs: settings.inputOffsetMs,
        ...(micOn ? { pitchMatch: 'pitchClass' as const, score: { chordLeniency: true } } : {}),
      },
      {
        onFinish: (r) => { controller.notifyFinished(); record(r); setResult(r); },
      },
    );
    controller.setSession(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song, settings.mode, hand, settings.speed, loopOn, loopFrom, loopTo, metronome, countIn, backing, settings.hearNotes, micOn, settings.inputOffsetMs]);

  // A changed option starts a fresh run (nothing is lost - nothing was scored yet that matters).
  useEffect(() => { build(); }, [build]);
  useEffect(() => () => controller.setSession(null), []);

  // Click a bar on the sheet to loop it; click another (or shift-click) to stretch the loop; click it again to stop.
  const pickBar = useCallback((bar: number, extend: boolean) => {
    if (!loopOn) { setLoopFrom(bar); setLoopTo(bar); setLoopOn(true); return; }
    const lo = Math.min(loopFrom, loopTo);
    const hi = Math.max(loopFrom, loopTo);
    if (lo === hi && bar === lo) { setLoopOn(false); return; }
    if (extend || lo === hi) { setLoopFrom(Math.min(lo, bar)); setLoopTo(Math.max(hi, bar)); return; }
    setLoopFrom(bar); setLoopTo(bar);
  }, [loopOn, loopFrom, loopTo]);

  const session = controller.session;
  const state = session?.state ?? 'ready';

  const toggle = useCallback(() => {
    const s = controller.session;
    if (!s) return;
    if (s.state === 'ready') controller.begin();
    else if (s.state === 'running') controller.pause();
    else if (s.state === 'paused') controller.resume();
    else { build(); controller.begin(); }
  }, [build]);

  // Space = start/pause (letters and digits belong to the piano keys).
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(t.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); toggle(); }
      else if (e.code === 'Escape') controller.pause();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [toggle]);

  // Cheap per-frame HUD: written straight to the DOM so React does not re-render 60 times a second.
  const statusEl = useRef<HTMLSpanElement>(null);
  const barEl = useRef<HTMLElement>(null);
  const scoreEl = useRef<HTMLSpanElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => controller.subscribeFrames(() => {
    const s = controller.session;
    if (!s || !statusEl.current) return;
    const total = song.measures * (song.timeSig[0] * 4) / song.timeSig[1];
    let text: string;
    if (s.state === 'ready') text = 'Ready when you are';
    else if (s.state === 'paused') text = 'Paused';
    else if (s.state === 'finished') text = 'Finished';
    else if (s.pos < (s.loopBeats?.start ?? 0)) text = 'Count-in…';
    else if (s.config.mode === 'wait' && s.waiting) {
      const need = s.waitingFor();
      text = need.length ? `Play ${need.map((m) => midiToName(m)).join(' + ')}` : 'Waiting for you';
    } else text = `Bar ${Math.min(song.measures, measureOfBeat(song, Math.max(0, s.pos)) + 1)} of ${song.measures}`;
    if (statusEl.current.textContent !== text) statusEl.current.textContent = text;
    if (scoreEl.current) {
      const sm = s.config.mode === 'play' ? s.summary() : undefined;
      const t = sm ? `Right ${sm.right} · Early ${sm.early} · Late ${sm.late} · Wrong ${sm.wrong}` : '';
      if (scoreEl.current.textContent !== t) scoreEl.current.textContent = t;
    }
    if (barEl.current) barEl.current.style.width = `${Math.max(0, Math.min(1, s.pos / total)) * 100}%`;
  }), [song]);

  const bestRun = progress?.best[settings.mode === 'play' ? 'play' : 'wait'];
  const next = useMemo(() => {
    const i = BUILTIN_SONGS.findIndex((s) => s.id === song.id);
    return i >= 0 ? BUILTIN_SONGS[i + 1] : undefined;
  }, [song.id]);

  return (
    <div className="practice">
      <div className="practice-head">
        <a className="btn ghost small" href="#/songs">← Songs</a>
        <h2>{song.title}</h2>
        <span className="tag">{song.version === 'rh' ? 'Right hand' : song.version === 'both' ? 'Hands together' : 'Imported'}</span>
        <span className="dim small">{song.timeSig[0]}/{song.timeSig[1]} · key of {song.key} · ♩={Math.round(song.tempo * settings.speed)}</span>
        <span className="spacer" />
        <button className={`btn small ${progress?.learned ? 'primary' : ''}`} data-testid="learned"
          onClick={() => setLearned(song.id, !progress?.learned)} title="Mark this song as one you can play">
          {progress?.learned ? '✓ I can play this' : 'I can play this'}
        </button>
        {progress && progress.plays > 0 && <span className="row small dim">Best <Stars n={progress.bestStars} /> {bestRun ? `${Math.round(bestRun.accuracy * 100)}%` : ''}</span>}
      </div>

      <MicBanner />
      <div className="hud">
        <span className="status" ref={statusEl} data-testid="status">Ready when you are</span>
        <div className="progress"><i ref={barEl} /></div>
        <span className="small score" ref={scoreEl} data-testid="score" />
        <span className="small help">{MODE_HELP[settings.mode]}</span>
      </div>

      <div className={`stage ${settings.viewMode === 'both' ? 'both' : ''}`}>
        {settings.viewMode !== 'sheet' && <div className="pane"><GameView song={song} /></div>}
        {settings.viewMode !== 'game' && <div className="pane"><SheetView song={song} onPickBar={pickBar} /></div>}
        {state === 'ready' && (
          <div className="overlay">
            <div className="stack" style={{ alignItems: 'center' }}>
              <button className="btn primary" style={{ fontSize: '1.15rem', padding: '12px 28px' }} onClick={toggle} data-testid="start">
                ▶ Start
              </button>
              <span className="dim small center">{START_HELP[settings.mode]}</span>
            </div>
          </div>
        )}
      </div>

      <div className={`controls ${moreOpen ? 'open' : ''}`}>
        <div className="group">
          <button className="btn primary" onClick={toggle} data-testid="toggle">
            {state === 'running' ? '❚❚ Pause' : state === 'paused' ? '▶ Resume' : state === 'finished' ? '↻ Again' : '▶ Start'}
          </button>
          <button className="btn" onClick={() => { build(); }} title="Back to the beginning" data-testid="restart">↺ Restart</button>
          <Seg<Settings['viewMode']> value={settings.viewMode} onChange={(viewMode) => update({ viewMode })} options={[
            { value: 'game', label: 'Game' }, { value: 'sheet', label: 'Sheet' }, { value: 'both', label: 'Both' },
          ]} />
          <Seg<Mode> value={settings.mode} onChange={(mode) => update({ mode })} options={[
            { value: 'follow', label: 'Follow' }, { value: 'wait', label: 'Wait' }, { value: 'play', label: 'Scored' }, { value: 'listen', label: 'Listen' },
          ]} />
          <Seg<HandSel> value={hand} onChange={(h) => update({ hand: h })} options={[
            { value: 'R', label: 'Right' },
            { value: 'L', label: 'Left', disabled: !hasLeft, title: hasLeft ? undefined : 'This version has no left hand' },
            { value: 'both', label: 'Both', disabled: !hasLeft, title: hasLeft ? undefined : 'This version has no left hand' },
          ]} />
          <label className="speed">Speed
            <input type="range" min={50} max={100} step={5} value={Math.round(settings.speed * 100)}
              onChange={(e) => update({ speed: Number(e.target.value) / 100 })} data-testid="speed" />
            <b>{Math.round(settings.speed * 100)}%</b>
          </label>
        </div>
        <button className="btn small more-toggle" onClick={() => setMoreOpen((v) => !v)}>{moreOpen ? 'Fewer options' : 'More options'}</button>
        <div className="group more">
          <Toggle checked={metronome} onChange={(v) => update({ metronome: v })} title={quiet ? 'Muted while the microphone is listening (no headphones)' : undefined}>Metronome</Toggle>
          <Toggle checked={countIn} onChange={(v) => update({ countIn: v })} title={quiet ? 'Muted while the microphone is listening (no headphones)' : undefined}>Count-in</Toggle>
          {settings.mode === 'follow' && (
            <Toggle checked={settings.hearNotes} onChange={(v) => update({ hearNotes: v })} title="Play your hand out loud from this device">Hear the notes</Toggle>
          )}
          <Toggle checked={backing} onChange={(v) => update({ backing: v })} title="The app plays the hand you are not practising">Play the other hand</Toggle>
          <Toggle checked={settings.gameNoteNames && settings.sheetNoteNames} onChange={(v) => update({ gameNoteNames: v, sheetNoteNames: v })}>Note names</Toggle>
          <Toggle checked={settings.fingers} onChange={(v) => update({ fingers: v })}>Fingers</Toggle>
          <Toggle checked={settings.chordSymbols} onChange={(v) => update({ chordSymbols: v })}>Chords</Toggle>
          <span className="spacer" />
          <Toggle checked={loopOn} onChange={setLoopOn}>Loop bars</Toggle>
          {loopOn && (
            <span className="row small">
              <input type="number" min={1} max={song.measures} value={loopFrom} aria-label="Loop from bar"
                onChange={(e) => setLoopFrom(clampBar(e.target.value, song.measures))} />
              to
              <input type="number" min={1} max={song.measures} value={loopTo} aria-label="Loop to bar"
                onChange={(e) => setLoopTo(clampBar(e.target.value, song.measures))} />
            </span>
          )}
        </div>
      </div>

      {result && (
        <ResultModal
          result={result}
          best={progress}
          onAgain={() => { build(); controller.begin(); }}
          onClose={() => setResult(null)}
          onNext={next ? () => go(`/song/${next.id}`) : undefined}
          learned={!!progress?.learned}
          onLearned={() => setLearned(song.id, true)}
        />
      )}
    </div>
  );
}

const START_HELP: Record<Mode, string> = {
  follow: 'Play along on your piano as the keys light up. Or tap the on-screen keys to try it.',
  wait: 'The song waits until you press the right key: on your piano, the screen keys or your keyboard.',
  play: 'The song keeps moving and scores you. Needs a connected piano or the microphone.',
  listen: 'Just listen. Turn the sound on your phone up.',
};

const clampBar = (v: string, max: number) => Math.max(1, Math.min(max, Math.round(Number(v) || 1)));

function ResultModal({ result: r, best, onAgain, onClose, onNext, learned, onLearned }: {
  result: SessionResult;
  best: { bestStars: number } | undefined;
  onAgain: () => void;
  onClose: () => void;
  onNext?: () => void;
  learned: boolean;
  onLearned: () => void;
}) {
  if (r.mode === 'follow') return <FollowDone onAgain={onAgain} onClose={onClose} onNext={onNext} learned={learned} onLearned={onLearned} />;
  const listen = r.mode === 'listen';
  const counted = !listen && !r.loop;
  const pct = Math.round(r.accuracy * 100);
  const message = listen ? 'Nice listen.'
    : r.stars === 3 ? 'Beautiful. That was clean.'
    : r.stars === 2 ? 'Really good. A few bumps left to smooth out.'
    : r.stars === 1 ? 'You got through it. Slow it down and loop the tricky bars.'
    : 'Every run teaches your fingers something. Try a slower speed or one hand.';
  return (
    <Modal onClose={onClose}>
      <h2 style={{ textAlign: 'center' }}>{listen ? 'That was the song' : 'Song complete'}</h2>
      {!listen && (<>
        <Stars n={r.stars} big />
        <div className="bignum">{pct}%</div>
        <div className="breakdown">
          <div><b>{r.right}</b><span>{r.mode === 'wait' ? 'Clean' : 'Right'}</span></div>
          <div><b>{r.early}</b><span>Early</span></div>
          <div><b>{r.late}</b><span>Late</span></div>
          <div><b>{r.missed}</b><span>Missed</span></div>
          <div><b>{r.wrong}</b><span>Wrong</span></div>
        </div>
      </>)}
      <p style={{ textAlign: 'center' }}>{message}</p>
      {r.loop && !listen && <p className="dim small" style={{ textAlign: 'center' }}>Loop practice does not change your saved score.</p>}
      {counted && best && best.bestStars > 0 && <p className="dim small" style={{ textAlign: 'center' }}>Best so far: {best.bestStars} of 3 stars.</p>}
      <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
        <button className="btn primary" onClick={onAgain} data-testid="again">Play again</button>
        {onNext && r.stars >= 1 && <button className="btn" onClick={onNext}>Next song →</button>}
        <button className="btn ghost" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

function FollowDone({ onAgain, onClose, onNext, learned, onLearned }: {
  onAgain: () => void; onClose: () => void; onNext?: () => void; learned: boolean; onLearned: () => void;
}) {
  return (
    <Modal onClose={onClose}>
      <h2 style={{ textAlign: 'center' }}>End of the song</h2>
      <p style={{ textAlign: 'center' }}>
        {learned ? 'Marked as one you can play. Nice.' : 'Could you play it along with the screen? If it felt comfortable, mark it. If not, go again slower or one hand at a time.'}
      </p>
      <div className="row" style={{ justifyContent: 'center', marginTop: 8, flexWrap: 'wrap' }}>
        {!learned && <button className="btn primary" onClick={() => { onLearned(); }} data-testid="mark-learned">✓ I can play this</button>}
        <button className={`btn ${learned ? 'primary' : ''}`} onClick={onAgain} data-testid="again">Play again</button>
        {onNext && <button className="btn" onClick={onNext}>Next song →</button>}
        <button className="btn ghost" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}
