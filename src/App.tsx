import { useEffect } from 'react';
import { initRuntime } from './app/runtime';
import { useHashPath, useMidiStatus } from './app/hooks';
import { useApp } from './store/store';
import { LibraryPage } from './pages/LibraryPage';
import { PracticePage } from './pages/PracticePage';
import { SettingsPage } from './pages/SettingsPage';
import { LessonPage } from './pages/LessonPage';
import { LearnPage } from './pages/LearnPage';
import { TrackPage } from './pages/TrackPage';
import { ImportPage } from './pages/ImportPage';

const NAV: { to: string; label: string; match: string[] }[] = [
  { to: '/', label: 'Learn', match: ['', 'learn', 'lessons', 'lesson'] },
  { to: '/songs', label: 'Practice', match: ['songs', 'song', 'import'] },
  { to: '/settings', label: 'Settings', match: ['settings'] },
];

export function App() {
  const path = useHashPath();
  const ready = useApp((s) => s.ready);
  useEffect(() => { void useApp.getState().hydrate().then(() => initRuntime()); }, []);
  const head = path[0] ?? '';

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">
          <svg viewBox="0 0 34 26" aria-hidden="true">
            <circle cx="7" cy="13" r="6" fill="#e03a2f" stroke="#111" strokeWidth="2.5" />
            <rect x="14" y="7" width="12" height="12" fill="#1f4ea3" stroke="#111" strokeWidth="2.5" />
            <path d="M24 21 L30 6 L36 21 Z" transform="translate(-4 0)" fill="#f6c11b" stroke="#111" strokeWidth="2.5" strokeLinejoin="round" />
          </svg>
          <span className="name">Piano Trainer</span>
        </span>
        <nav className="nav">
          {NAV.map((n) => <a key={n.to} href={`#${n.to}`} className={n.match.includes(head) ? 'active' : ''}>{n.label}</a>)}
        </nav>
        <span className="spacer" />
        <InputChip />
      </header>
      <main className="main">
        {!ready ? <div className="page dim">Loading…</div>
          : head === 'song' && path[1] ? <PracticePage songId={decodeURIComponent(path[1])} />
          : head === 'learn' && path[1] ? <TrackPage trackId={decodeURIComponent(path[1])} />
          : head === 'lesson' && path[1] ? <LessonPage key={path[1]} lessonId={decodeURIComponent(path[1])} />
          : head === 'settings' ? <SettingsPage />
          : head === 'import' ? <ImportPage />
          : head === 'songs' ? <LibraryPage />
          : <LearnPage />}
      </main>
    </div>
  );
}

function InputChip() {
  const st = useMidiStatus();
  // Only worth a header chip once a piano is actually connected; Settings has the (optional) setup.
  if (st.kind !== 'ready') return null;
  const dev = st.devices.filter((d) => d.state === 'connected');
  if (!dev.length) return null;
  const text = `Piano: ${dev[0].name}${dev.length > 1 ? ` +${dev.length - 1}` : ''}`;
  return <span className="chip ok" data-testid="midi-chip"><span className="dot" />{text}</span>;
}
