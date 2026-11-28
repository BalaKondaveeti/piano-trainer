import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_RANGE, getLesson, type ChoiceStep, type ChordStep, type NoteStep, type RhythmStep, type SequenceStep, type Step, type Visual } from '../content/lessons';
import { nextLessonInTrack, trackOfLesson } from '../content/tracks';
import { midiToName } from '../core/music';
import { audio } from '../audio/engine';
import { usePracticeClock } from '../app/hooks';
import { inputBus, type InputEvent } from '../input/bus';
import { ChordTracker, judgeNote, judgeRhythm, rhythmLength, rhythmOnsets, SequenceTracker, type RhythmResult } from '../lessons/judge';
import { useApp } from '../store/store';
import { MiniKeys } from '../ui/MiniKeys';
import { MiniStaff } from '../ui/MiniStaff';
import { StaffDiagram } from '../ui/StaffDiagram';
import type { PressStatus } from '../views/keyboard';
import { Stars } from '../ui/widgets';

type Done = (perfect: boolean) => void;

export function LessonPage({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId);
  const ready = useApp((s) => s.ready);
  const record = useApp((s) => s.recordLesson);
  const addSeconds = useApp((s) => s.addPracticeSeconds);
  const add = useCallback((s: number) => addSeconds(s), [addSeconds]);
  usePracticeClock(add);

  const [index, setIndex] = useState(0);
  const [perfect, setPerfect] = useState(0);
  const [scorable, setScorable] = useState(0);
  const [stepDone, setStepDone] = useState(false);
  const [finished, setFinished] = useState<number | null>(null);

  if (!ready) return null;
  if (!lesson) return <div className="page"><h2>Lesson not found</h2><a className="btn" href="#/">Back to Learn</a></div>;
  const step = lesson.steps[index];

  const next = () => {
    if (index + 1 >= lesson.steps.length) {
      const score = scorable ? perfect / scorable : 1;
      record(lesson.id, score);
      setFinished(score);
    } else { setIndex(index + 1); setStepDone(false); }
  };
  const onDone: Done = (ok) => {
    if (step.kind !== 'info') { setScorable((n) => n + 1); if (ok) setPerfect((n) => n + 1); }
    setStepDone(true);
  };

  if (finished !== null) return <LessonComplete lessonId={lesson.id} title={lesson.title} score={finished} />;

  return (
    <div className="page stack" style={{ maxWidth: 760 }}>
      <div className="row">
        <a className="btn ghost small" href={trackOfLesson(lesson.id) ? `#/learn/${trackOfLesson(lesson.id)!.id}` : '#/'}>← {trackOfLesson(lesson.id)?.title ?? 'Learn'}</a>
        <h2>{lesson.title}</h2>
        <span className="spacer" />
        <span className="dim small">Step {index + 1} of {lesson.steps.length}</span>
      </div>
      <div className="progress" style={{ flex: 'none' }}><i style={{ width: `${(index / lesson.steps.length) * 100}%` }} /></div>
      <div className="card lesson-body" key={index}>
        <h3>{step.title}</h3>
        <StepView step={step} onDone={onDone} done={stepDone} />
      </div>
      <div className="row">
        {['note', 'sequence', 'chord'].includes(step.kind) && !stepDone && (
          <button className="btn small" onClick={() => onDone(true)} data-testid="skip-step" title="Use this if you played it on your piano and the app cannot hear it">
            I played it on my piano
          </button>
        )}
        <span className="spacer" />
        <button className="btn primary" disabled={step.kind !== 'info' && !stepDone} onClick={next} data-testid="next-step">
          {index + 1 >= lesson.steps.length ? 'Finish lesson' : 'Continue'}
        </button>
      </div>
    </div>
  );
}

function LessonComplete({ lessonId, title, score }: { lessonId: string; title: string; score: number }) {
  const lessons = useApp((s) => s.lessonProgress);
  const stars = score >= 0.9 ? 3 : score >= 0.7 ? 2 : 1;
  const track = trackOfLesson(lessonId);
  const upcoming = nextLessonInTrack(lessonId, (id) => !!lessons[id]?.completed);
  return (
    <div className="page stack" style={{ maxWidth: 560, textAlign: 'center' }}>
      <h1>Lesson complete</h1>
      <p className="dim">{title}</p>
      <Stars n={stars} big />
      <p>{score >= 0.9 ? 'Spot on. You are ready to use this in a song.' : score >= 0.7 ? 'Solid. A couple of slips are normal; you will see this again in the songs.' : 'You got through it. Come back to this lesson any time, or just move on: songs will reinforce it.'}</p>
      <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
        {upcoming && <a className="btn primary" href={`#/lesson/${upcoming}`} data-testid="next-lesson">Next lesson →</a>}
        {track && <a className={`btn ${upcoming ? '' : 'primary'}`} href={`#/learn/${track.id}`}>{track.title}</a>}
        <a className="btn ghost" href="#/">All tracks</a>
        <a className="btn ghost" href="#/songs">Practice a song</a>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------

function StepView({ step, onDone, done }: { step: Step; onDone: Done; done: boolean }) {
  switch (step.kind) {
    case 'info': return <InfoView step={step} />;
    case 'choice': return <ChoiceView step={step} onDone={onDone} done={done} />;
    case 'note': return <NoteView step={step} onDone={onDone} done={done} />;
    case 'sequence': return <SequenceView step={step} onDone={onDone} done={done} />;
    case 'chord': return <ChordView step={step} onDone={onDone} done={done} />;
    case 'rhythm': return <RhythmView step={step} onDone={onDone} done={done} />;
  }
}

function VisualView({ visual }: { visual?: Visual }) {
  if (!visual) return null;
  if (visual.type === 'diagram') return <StaffDiagram name={visual.name} />;
  if (visual.type === 'staff') return <MiniStaff staves={visual.staves} keySig={visual.key} names={visual.names} />;
  return <MiniKeys lo={DEFAULT_RANGE[0]} hi={DEFAULT_RANGE[1]} names={visual.names} highlight={visual.highlight} />;
}

function InfoView({ step }: { step: Extract<Step, { kind: 'info' }> }) {
  return (<>
    {step.body.map((p, i) => <p key={i}>{p}</p>)}
    <VisualView visual={step.visual} />
    {step.visual?.type === 'keys' && <p className="dim small">Tap the keys to hear them, or play on your piano.</p>}
  </>);
}

/** Listens to note-on events from every input while a step is on screen. */
function useNotes(onNote: (midi: number, ev: InputEvent) => void, onUp?: (midi: number) => void) {
  const cb = useRef(onNote);
  const up = useRef(onUp);
  cb.current = onNote;
  up.current = onUp;
  useEffect(() => inputBus.subscribe((e) => {
    if (e.type === 'on') cb.current(e.midi, e);
    else if (e.type === 'off') up.current?.(e.midi);
  }), []);
}

function Feedback({ kind, text }: { kind: 'good' | 'bad' | 'hint' | null; text: string }) {
  if (!kind || !text) return <div style={{ minHeight: 42 }} />;
  return <div className={`feedback ${kind === 'bad' ? 'bad' : kind === 'good' ? 'good' : ''}`} style={kind === 'hint' ? { background: 'var(--yellow)' } : undefined} data-testid="feedback">{text}</div>;
}

function useVerdicts() {
  return useRef(new Map<number, PressStatus>());
}

function NoteView({ step, onDone, done }: { step: NoteStep; onDone: Done; done: boolean }) {
  const verdicts = useVerdicts();
  const [mistakes, setMistakes] = useState(0);
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad' | 'hint'; text: string } | null>(null);
  const [showHint, setShowHint] = useState(false);
  const doneRef = useRef(false);
  useNotes((m) => {
    if (doneRef.current) return;
    if (judgeNote(step.accept, m, step.pitchClass) === 'done') {
      doneRef.current = true;
      verdicts.current.set(m, 'good');
      setMsg({ kind: 'good', text: step.success ?? 'Correct.' });
      onDone(mistakes === 0 && !showHint);
    } else {
      verdicts.current.set(m, 'bad');
      setMistakes((n) => n + 1);
      setMsg({ kind: 'bad', text: `That was ${midiToName(m)}. Have another go.` });
      if (mistakes + 1 >= 2) setShowHint(true);
    }
  });
  const range = step.range ?? DEFAULT_RANGE;
  return (<>
    <p className="prompt">{step.prompt}</p>
    <VisualView visual={step.visual} />
    <MiniKeys lo={range[0]} hi={range[1]} verdicts={verdicts} hints={showHint ? step.hintKeys ?? step.accept : []} />
    <Feedback kind={msg?.kind ?? null} text={msg?.text ?? ''} />
    {!done && <HintBox hint={step.hint} shown={showHint} onShow={() => setShowHint(true)} />}
  </>);
}

function HintBox({ hint, shown, onShow }: { hint?: string; shown: boolean; onShow: () => void }) {
  if (!hint) return null;
  return shown
    ? <p className="dim small" data-testid="hint">Hint: {hint}</p>
    : <button className="btn ghost small" style={{ alignSelf: 'flex-start' }} onClick={onShow} data-testid="show-hint">Show me</button>;
}

function SequenceView({ step, onDone, done }: { step: SequenceStep; onDone: Done; done: boolean }) {
  const verdicts = useVerdicts();
  const tracker = useMemo(() => new SequenceTracker(step.notes, step.pitchClass), [step]);
  const [progress, setProgress] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad' | 'hint'; text: string } | null>(null);
  useNotes((m) => {
    if (tracker.complete) return;
    const v = tracker.press(m);
    setProgress(tracker.index);
    if (v === 'wrong') {
      verdicts.current.set(m, 'bad');
      setMistakes(tracker.mistakes);
      setMsg({ kind: 'bad', text: `That was ${midiToName(m)}. Next note: look again.` });
      if (tracker.mistakes >= 2) setShowHint(true);
    } else {
      verdicts.current.set(m, 'good');
      setMsg(null);
      if (v === 'done') { setMsg({ kind: 'good', text: step.success ?? 'Well done.' }); onDone(tracker.mistakes === 0 && !showHint); }
    }
  });
  const range = step.range ?? DEFAULT_RANGE;
  const next = step.notes[progress];
  return (<>
    <p className="prompt">{step.prompt}</p>
    <VisualView visual={step.visual} />
    <div className="row" aria-label="progress" data-testid="seq-progress">
      {step.notes.map((n, i) => (
        <span key={i} className="chip" style={i < progress ? { borderColor: 'var(--green)', color: 'var(--green)' } : i === progress && showHint ? { borderColor: 'var(--red)' } : undefined}>
          {i < progress || showHint ? midiToName(n).replace(/\d/, '') : '•'}{step.fingers ? <span className="dim small"> {step.fingers[i]}</span> : null}
        </span>
      ))}
      <span className="dim small">{mistakes ? `${mistakes} slip${mistakes > 1 ? 's' : ''}` : ''}</span>
    </div>
    <MiniKeys lo={range[0]} hi={range[1]} verdicts={verdicts} hints={showHint && next !== undefined ? [next] : []} />
    <Feedback kind={msg?.kind ?? null} text={msg?.text ?? ''} />
    {!done && <HintBox hint={step.hint} shown={showHint} onShow={() => setShowHint(true)} />}
  </>);
}

function ChordView({ step, onDone, done }: { step: ChordStep; onDone: Done; done: boolean }) {
  const verdicts = useVerdicts();
  const [chordIdx, setChordIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'good' | 'bad' | 'hint'; text: string } | null>(null);
  const tracker = useRef<ChordTracker>(new ChordTracker(step.chords[0].notes));
  const idxRef = useRef(0);
  const total = useRef(0);
  const finished = useRef(false);
  const awaitingRelease = useRef(false);

  useNotes((m) => {
    if (finished.current) return;
    if (awaitingRelease.current) return; // wait until the last chord is let go
    const v = tracker.current.down(m);
    if (v === 'wrong') {
      verdicts.current.set(m, 'bad');
      total.current++;
      setMistakes(total.current);
      setMsg({ kind: 'bad', text: `${midiToName(m)} is not in ${step.chords[idxRef.current].name}.` });
      if (total.current >= 2) setShowHint(true);
    } else {
      verdicts.current.set(m, 'good');
      if (v === 'done') {
        if (idxRef.current + 1 >= step.chords.length) {
          finished.current = true;
          setMsg({ kind: 'good', text: step.success ?? 'Well done.' });
          onDone(total.current === 0 && !showHint);
        } else {
          awaitingRelease.current = true;
          setMsg({ kind: 'good', text: `${step.chords[idxRef.current].name}: good. Let go, then play ${step.chords[idxRef.current + 1].name}.` });
        }
      }
    }
  }, (m) => {
    tracker.current.up(m);
    if (awaitingRelease.current && tracker.current.held.size === 0) {
      awaitingRelease.current = false;
      idxRef.current++;
      setChordIdx(idxRef.current);
      tracker.current = new ChordTracker(step.chords[idxRef.current].notes);
    }
  });

  const cur = step.chords[Math.min(chordIdx, step.chords.length - 1)];
  const range = step.range ?? DEFAULT_RANGE;
  return (<>
    <p className="prompt">{step.prompt}</p>
    <VisualView visual={step.visual} />
    <div className="row">
      {step.chords.map((c, i) => (
        <span key={i} className="chip" style={i < chordIdx || (finished.current && i === chordIdx) ? { borderColor: 'var(--green)', color: 'var(--green)' } : i === chordIdx ? { borderColor: 'var(--red)', color: 'var(--ink)' } : undefined}>{c.name}</span>
      ))}
      <span className="dim small">{mistakes ? `${mistakes} slip${mistakes > 1 ? 's' : ''}` : ''}</span>
    </div>
    <MiniKeys lo={range[0]} hi={range[1]} verdicts={verdicts} names={showHint} hints={showHint && !done ? cur.notes : []} />
    <Feedback kind={msg?.kind ?? null} text={msg?.text ?? ''} />
    {!done && <HintBox hint={step.hint} shown={showHint} onShow={() => setShowHint(true)} />}
  </>);
}

function ChoiceView({ step, onDone, done }: { step: ChoiceStep; onDone: Done; done: boolean }) {
  const [wrong, setWrong] = useState<number[]>([]);
  const [right, setRight] = useState<number | null>(null);
  const choose = (i: number) => {
    if (right !== null || wrong.includes(i)) return;
    if (i === step.answer) { setRight(i); onDone(wrong.length === 0); }
    else setWrong((w) => [...w, i]);
  };
  return (<>
    <p className="prompt">{step.prompt}</p>
    <VisualView visual={step.visual} />
    <div className="choices">
      {step.options.map((o, i) => (
        <button key={i} className={right === i ? 'right' : wrong.includes(i) ? 'wrong' : ''} disabled={wrong.includes(i) || right !== null} onClick={() => choose(i)} data-testid={`choice-${i}`}>{o}</button>
      ))}
    </div>
    {wrong.length > 0 && right === null && <Feedback kind="bad" text="Not quite. Have another look." />}
    {right !== null && <Feedback kind="good" text={step.explain} />}
    {done && null}
  </>);
}

// ---- rhythm ---------------------------------------------------------------------------------------

type Phase = 'idle' | 'running' | 'result';

function RhythmView({ step, onDone, done }: { step: RhythmStep; onDone: Done; done: boolean }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<RhythmResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [beatLabel, setBeatLabel] = useState('');
  const playhead = useRef<HTMLDivElement>(null);
  const clock = useRef<{ start: number; beatMs: number; taps: number[]; running: boolean } | null>(null);
  const total = rhythmLength(step.pattern);
  const onsets = useMemo(() => rhythmOnsets(step.pattern), [step]);

  const tap = useCallback((time: number) => {
    const c = clock.current;
    if (!c || !c.running) return;
    c.taps.push((time - audio.latencyMs() - c.start) / c.beatMs);
  }, []);
  useNotes((_m, e) => { if (e.type === 'on') tap(e.time); });
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      if (clock.current?.running) tap(e.timeStamp || performance.now());
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [tap]);

  const begin = () => {
    audio.unlock();
    const beatMs = 60000 / step.bpm;
    const now = performance.now();
    const t0 = now + 250;
    const count = step.beatsPerBar;
    const totalClicks = count + Math.ceil(total);
    for (let i = 0; i < totalClicks; i++) audio.click(i % step.beatsPerBar === 0, t0 + i * beatMs - now);
    const start = t0 + count * beatMs;
    clock.current = { start, beatMs, taps: [], running: true };
    setPhase('running');
    setResult(null);
    const endAt = start + (total + 0.6) * beatMs;
    const frame = () => {
      const c = clock.current;
      if (!c || !c.running) return;
      const t = performance.now();
      const beatsIn = (t - c.start) / c.beatMs;
      if (playhead.current) playhead.current.style.left = `${Math.max(0, Math.min(1, beatsIn / total)) * 100}%`;
      setBeatLabel(beatsIn < 0 ? String(Math.min(count, Math.floor(count + beatsIn) + 1)) : '');
      if (t >= endAt) {
        c.running = false;
        const r = judgeRhythm(onsets, c.taps);
        setResult(r);
        setPhase('result');
        setAttempts((a) => a + 1);
        if (r.passed) onDone(attempts === 0);
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  useEffect(() => () => { if (clock.current) clock.current.running = false; audio.cancelScheduled(); }, []);

  const hitIdx = useMemo(() => {
    // For colouring the cells after a run.
    if (!result || !clock.current) return new Set<number>();
    const set = new Set<number>();
    onsets.forEach((o, i) => { if (clock.current!.taps.some((t) => Math.abs(t - o) <= 0.3)) set.add(i); });
    return set;
  }, [result, onsets]);

  let noteNo = -1;
  return (<>
    <p className="prompt">{step.prompt}</p>
    <div className="beatrow" data-testid="rhythm-row" style={{ position: 'relative', gap: 4 }}>
      {step.pattern.map((p, i) => {
        if (!p.rest) noteNo++;
        const cls = p.rest ? '' : phase === 'result' ? (hitIdx.has(noteNo) ? 'hit' : 'miss') : '';
        return <div key={i} className={`b ${cls}`} style={{ flex: p.dur, opacity: p.rest ? 0.45 : 1, display: 'grid', placeItems: 'center', fontSize: '0.8rem' }}>{p.rest ? 'rest' : '♩'}</div>;
      })}
      {phase === 'running' && <div ref={playhead} style={{ position: 'absolute', top: -4, bottom: -4, width: 3, background: 'var(--red)', borderRadius: 2, left: 0 }} />}
    </div>
    {phase === 'running' && <div className="bignum" style={{ minHeight: 60 }}>{beatLabel || '…'}</div>}
    <div className="tapzone" onPointerDown={() => inputBus.noteOn(60, 'screen')} onPointerUp={() => inputBus.noteOff(60, 'screen')} data-testid="tapzone">
      {phase === 'running' ? 'Tap here, press Space, or play any key' : 'Tap zone: you can also press Space or play any key'}
    </div>
    {phase === 'idle' && <button className="btn primary" onClick={begin} data-testid="rhythm-start">Start (4 clicks, then you)</button>}
    {phase === 'result' && result && (
      <>
        <Feedback kind={result.passed ? 'good' : 'bad'} text={result.passed
          ? `${step.success ?? 'Nice.'} ${result.hits} of ${result.expected} on time.`
          : `${result.hits} of ${result.expected} on time${result.extras ? `, ${result.extras} extra tap${result.extras > 1 ? 's' : ''}` : ''}${result.early > result.late ? '. You tended to rush' : result.late > result.early ? '. You tended to drag' : ''}. Try again.`} />
        {!result.passed && <button className="btn primary" onClick={begin} data-testid="rhythm-retry">Try again</button>}
        {result.passed && !done && null}
      </>
    )}
  </>);
}
