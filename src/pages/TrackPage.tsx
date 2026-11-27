import { getLesson } from '../content/lessons';
import { GLOSSARY, getTrack } from '../content/tracks';
import { useApp } from '../store/store';

export function TrackPage({ trackId }: { trackId: string }) {
  const lessons = useApp((s) => s.lessonProgress);
  const track = getTrack(trackId);
  if (!track) return <div className="page"><h2>Track not found</h2><a className="btn" href="#/">Back to Learn</a></div>;
  const done = (id: string) => !!lessons[id]?.completed;
  const nextId = track.lessons.find((id) => !done(id));
  const count = track.lessons.filter(done).length;

  return (
    <div className="page stack">
      <div className={`track-head ${track.color}`}>
        <a className="btn ghost small" href="#/">← Learn</a>
        <h1>{track.title}</h1>
        <p>{track.tagline}</p>
        <span className="small"><b>{count}</b> of {track.lessons.length} lessons done</span>
      </div>
      <div className="path" data-testid="path">
        {track.lessons.map((id, i) => {
          const l = getLesson(id)!;
          const isDone = done(id);
          const isNext = id === nextId;
          const sc = lessons[id];
          return (
            <a key={id} className={`node lesson ${isDone ? 'done' : ''} ${isNext ? 'next' : ''}`} href={`#/lesson/${id}`} data-testid={`lesson-${id}`}>
              <span className={`badge ${track.color}`}>{isDone ? '✓' : i + 1}</span>
              <span><span className="kind">{l.minutes} min</span><br /><b>{l.title}</b><br /><span className="dim small">{l.summary}</span></span>
              <span className="dim small">{sc ? `${Math.round(sc.bestScore * 100)}%` : isNext ? 'Up next' : ''}</span>
            </a>
          );
        })}
      </div>
      {track.id === 'read' && (
        <details className="card" data-testid="glossary">
          <summary>Sheet music words, in plain English</summary>
          <dl style={{ margin: '12px 0 0' }}>
            {GLOSSARY.map((g) => (
              <div key={g.term} style={{ marginBottom: 8 }}><dt style={{ fontWeight: 800 }}>{g.term}</dt><dd style={{ margin: 0 }}>{g.meaning}</dd></div>
            ))}
          </dl>
        </details>
      )}
    </div>
  );
}
