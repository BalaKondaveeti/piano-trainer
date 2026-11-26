import { useMemo } from 'react';
import { getLesson } from '../content/lessons';
import { TRACKS, type Track } from '../content/tracks';
import { computeStreak, dayKey, minutesOn } from '../store/progress';
import { useApp } from '../store/store';

export function LearnPage() {
  const lessons = useApp((s) => s.lessonProgress);
  const log = useApp((s) => s.practiceLog);
  const goal = useApp((s) => s.settings.dailyGoalMin);
  const done = (id: string) => !!lessons[id]?.completed;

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

  // "Start here": the first unfinished lesson of the first track that still has one.
  const startTrack = TRACKS.find((t) => t.lessons.some((id) => !done(id)));
  const startId = startTrack?.lessons.find((id) => !done(id));
  const totalDone = TRACKS.reduce((n, t) => n + t.lessons.filter(done).length, 0);

  return (
    <div className="page stack">
      <div>
        <h1>Learn</h1>
        <p className="dim">Short lessons in four separate tracks. Pick any track, in any order. Songs are in the Practice tab.</p>
      </div>

      <div className="card goal" data-testid="goal">
        <Ring minutes={minutes} goal={goal} />
        <div className="stack" style={{ gap: 4, flex: 1 }}>
          <div className="row" style={{ gap: 18 }}>
            <div><b data-testid="today-min" className="big">{minutes}</b> <span className="dim">of {goal} min today</span></div>
            <div><b data-testid="streak" className="big">{streak.current}</b> <span className="dim">day streak{streak.best > streak.current ? ` (best ${streak.best})` : ''}</span></div>
          </div>
          <div className="week" aria-label="Minutes practised this week">
            {week.map((w, i) => (
              <div key={i} className="day" title={`${w.min} min`}>
                <div className={`bar ${w.min >= goal ? 'full' : w.min > 0 ? 'some' : ''}`} style={{ height: Math.max(4, (w.min / weekMax) * 28) }} />
                <span className="dim" style={{ fontSize: '0.65rem', fontWeight: w.today ? 800 : 500 }}>{w.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {startId && (
        <a className="card start-here" href={`#/lesson/${startId}`} data-testid="start-here">
          <span className="kind">{totalDone === 0 ? 'Start here' : 'Up next'} · {startTrack!.title}</span>
          <b>{getLesson(startId)!.title}</b>
          <span className="dim small">{getLesson(startId)!.summary}</span>
        </a>
      )}

      <div className="track-grid" data-testid="tracks">
        {TRACKS.map((t) => <TrackCard key={t.id} track={t} done={done} />)}
      </div>
    </div>
  );
}

function TrackCard({ track, done }: { track: Track; done: (id: string) => boolean }) {
  const n = track.lessons.filter(done).length;
  return (
    <a className={`track-card ${track.color}`} href={`#/learn/${track.id}`} data-testid={`track-${track.id}`}>
      <span className="shape" aria-hidden="true" />
      <b className="track-title">{track.title}</b>
      <span className="small">{track.tagline}</span>
      <span className="track-count"><i style={{ width: `${(n / track.lessons.length) * 100}%` }} /></span>
      <span className="small"><b>{n}</b> of {track.lessons.length} lessons</span>
    </a>
  );
}

function Ring({ minutes, goal }: { minutes: number; goal: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, minutes / Math.max(1, goal));
  return (
    <svg className="ring" viewBox="0 0 64 64" role="img" aria-label={`${minutes} of ${goal} minutes today`}>
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--paper-2)" strokeWidth="9" />
      <circle cx="32" cy="32" r={r} fill="none" stroke={frac >= 1 ? 'var(--blue)' : 'var(--red)'} strokeWidth="9"
        strokeDasharray={`${c * frac} ${c}`} transform="rotate(-90 32 32)" />
    </svg>
  );
}
