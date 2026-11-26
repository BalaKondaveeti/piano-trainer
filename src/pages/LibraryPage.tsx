import { useMemo } from 'react';
import { BUILTIN_SONGS } from '../content/songs';
import { getLesson } from '../content/lessons';
import type { Song } from '../core/song';
import { useApp } from '../store/store';
import { Dots, Stars } from '../ui/widgets';
import { isSongDone } from '../store/progress';

export function LibraryPage() {
  const progress = useApp((s) => s.songProgress);
  const imported = useApp((s) => s.importedSongs);
  const done = BUILTIN_SONGS.filter((s) => isSongDone(progress[s.id])).length;
  return (
    <div className="page stack">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1>Practice</h1>
          <p className="dim">Songs from easiest to hardest. Open one and follow the lit-up keys on your piano. {done} of {BUILTIN_SONGS.length} learned. Lessons are in the Learn tab.</p>
        </div>
        <a className="btn" href="#/import" data-testid="import-link">Import a song</a>
      </div>
      <SongList songs={BUILTIN_SONGS} />
      {imported.length > 0 && (<>
        <h2>Your imported songs</h2>
        <SongList songs={imported} removable />
      </>)}
    </div>
  );
}

function SongList({ songs, removable = false }: { songs: Song[]; removable?: boolean }) {
  const remove = useApp((s) => s.removeImportedSong);
  const progress = useApp((s) => s.songProgress);
  const lessons = useApp((s) => s.lessonProgress);
  const sorted = useMemo(() => [...songs].sort((a, b) => a.difficulty - b.difficulty), [songs]);
  return (
    <div className="songlist">
      {sorted.map((s) => {
        const p = progress[s.id];
        return (
          <a key={s.id} className="songcard" href={`#/song/${s.id}`} data-testid={`song-${s.id}`}>
            <div className="stack" style={{ gap: 6 }}>
              <h3>
                {s.title}
                <span className={`tag ${s.version}`}>{s.version === 'rh' ? 'Right hand' : s.version === 'both' ? 'Hands together' : 'Imported'}</span>
                {isSongDone(p) && <span className="tag done">✓ I can play this</span>}
              </h3>
              <div className="meta">
                <Dots n={s.difficulty} />
                <span>{s.measures} bars</span>
                <span>{s.timeSig[0]}/{s.timeSig[1]} · {s.key}</span>
                {s.description && <span>{s.description}</span>}
              </div>
              {(s.recommendedLessons ?? []).filter((id) => !lessons[id]?.completed && getLesson(id)).length > 0 && (
                <div className="meta">
                  <span>Helpful first:</span>
                  {(s.recommendedLessons ?? []).filter((id) => !lessons[id]?.completed && getLesson(id)).map((id) => (
                    <span key={id} className="tag">{getLesson(id)!.title}</span>
                  ))}
                </div>
              )}
            </div>
            <div className="stack" style={{ alignItems: 'flex-end', gap: 2 }}>
              <Stars n={p?.bestStars ?? 0} />
              {removable && (
                <button className="btn ghost small" data-testid={`remove-${s.id}`} onClick={(e) => {
                  e.preventDefault();
                  if (window.confirm(`Remove "${s.title}" from your songs?`)) void remove(s.id);
                }}>Remove</button>
              )}
              <span className="dim small">{p?.best.wait || p?.best.play ? `Best ${Math.round(Math.max(p.best.wait?.accuracy ?? 0, p.best.play?.accuracy ?? 0) * 100)}%` : (p?.plays ? 'Played' : 'Not played yet')}</span>
            </div>
          </a>
        );
      })}
    </div>
  );
}
