import { useMemo } from 'react';
import { LEARNING_PATH, type PathItem } from '../content/path';
import { getLesson } from '../content/lessons';
import { getBuiltinSong } from '../content/songs';
import { computeStreak, dayKey, minutesOn } from '../store/progress';
import { useApp } from '../store/store';
import { Dots, Stars } from '../ui/widgets';

export function PathPage() {
  const songs = useApp((s) => s.songProgress);
  const lessons = useApp((s) => s.lessonProgress);
  const log = useApp((s) => s.practiceLog);
  const goal = useApp((s) => s.settings.dailyGoalMin);

  const isDone = (it: PathItem) => (it.type === 'lesson' ? !!lessons[it.id]?.completed : !!songs[it.id]?.completed);
  const nextIdx = LEARNING_PATH.findIndex((it) => !isDone(it));
  const doneCount = LEARNING_PATH.filter(isDone).length;

  const today = new Date();
  const minutes = minutesOn(log, dayKey(today));
  const streak = computeStreak(log, today);
  const week = useMemo(() => {
    const out: { label: string; min: number; today: boolean }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      out.push({ label: d.toLocaleDateString(undefined, { weekday: 'narrow' }), min: Math.floor((log[dayKey(d)] ?? 0) / 60), today: i === 0 });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log]);
  const weekMax = Math.max(goal, ...week.map((w) => w.min), 1);

  const encourage =
    doneCount === 0 ? 'Welcome. Start with the first lesson: it takes about four minutes.'
    : nextIdx === -1 ? 'You have finished the whole path. Revisit any song, or import one of your own.'
    : minutes >= goal ? 'Goal reached today. Anything more is a bonus.'
    : streak.current > 1 ? `${streak.current} days in a row. Keep it gentle and regular.`
    : 'A little every day beats a long session once a week.';

  return (
    <div className="page stack">
      <div>
        <h1>Your path</h1>
        <p className="dim">{encourage}</p>
      </div>

      <div className="card goal" data-testid="goal">
        <Ring minutes={minutes} goal={goal} />
        <div className="stack" style={{ gap: 4, flex: 1 }}>
          <div className="row" style={{ gap: 18 }}>
            <div><b data-testid="today-min" style={{ fontSize: '1.4rem' }}>{minutes}</b> <span className="dim">of {goal} min today</span></div>
            <div><b data-testid="streak" style={{ fontSize: '1.4rem' }}>{streak.current}</b> <span className="dim">day streak{streak.best > streak.current ? ` (best ${streak.best})` : ''}</span></div>
          </div>
          <div className="row" style={{ gap: 6, alignItems: 'flex-end', height: 38 }} aria-label="Minutes practised this week">
            {week.map((w, i) => (
              <div key={i} style={{ display: 'grid', justifyItems: 'center', gap: 2 }} title={`${w.min} min`}>
                <div style={{ width: 18, height: Math.max(3, (w.min / weekMax) * 26), background: w.min >= goal ? 'var(--good)' : w.min > 0 ? 'var(--accent)' : 'var(--panel-2)', borderRadius: 3 }} />
                <span className="dim" style={{ fontSize: '0.65rem', fontWeight: w.today ? 700 : 400 }}>{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="path" data-testid="path">
        {LEARNING_PATH.map((it, i) => {
          const done = isDone(it);
          const isNext = i === nextIdx;
          if (it.type === 'lesson') {
            const l = getLesson(it.id)!;
            const sc = lessons[it.id];
            return (
              <a key={i} className={`node lesson ${done ? 'done' : ''} ${isNext ? 'next' : ''}`} href={`#/lesson/${it.id}`} data-testid={`path-lesson-${it.id}`}>
                <span className="badge">{done ? '✓' : i + 1}</span>
                <span><span className="kind">Lesson · {l.minutes} min</span><br /><b>{l.title}</b><br /><span className="dim small">{l.summary}</span></span>
                <span className="dim small">{sc ? `${Math.round(sc.bestScore * 100)}%` : isNext ? 'Up next' : ''}</span>
              </a>
            );
          }
          const s = getBuiltinSong(it.id)!;
          const p = songs[it.id];
          return (
            <a key={i} className={`node song ${done ? 'done' : ''} ${isNext ? 'next' : ''}`} href={`#/song/${it.id}`} data-testid={`path-song-${it.id}`}>
              <span className="badge">{done ? '✓' : '♪'}</span>
              <span>
                <span className="kind">Song · {s.version === 'rh' ? 'right hand' : 'hands together'}</span><br />
                <b>{s.title}</b><br />
                <span className="row small dim" style={{ gap: 8 }}><Dots n={s.difficulty} />{it.why}</span>
              </span>
              <span>{p?.bestStars ? <Stars n={p.bestStars} /> : <span className="dim small">{isNext ? 'Up next' : ''}</span>}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

function Ring({ minutes, goal }: { minutes: number; goal: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, minutes / Math.max(1, goal));
  return (
    <svg className="ring" viewBox="0 0 64 64" role="img" aria-label={`${minutes} of ${goal} minutes today`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--panel-2)" strokeWidth="7" />
      <circle cx="32" cy="32" r={r} fill="none" stroke={frac >= 1 ? 'var(--good)' : 'var(--accent)'} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" />
    </svg>
  );
}
