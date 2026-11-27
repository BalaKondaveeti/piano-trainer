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
      {head !== 'lesson' && (
      <header className="topbar">
        <a className="brand" href="#/" aria-label="Piano Trainer: home" data-testid="logo">
          <svg viewBox="0 0 44 34" aria-hidden="true">
            <rect x="2" y="2" width="40" height="30" fill="#fffdf6" stroke="#111" strokeWidth="3" />
            <path d="M12 2V32M22 2V32M32 2V32" stroke="#111" strokeWidth="2.5" />
            <rect x="8" y="2" width="8" height="18" fill="#111" />
            <rect x="18" y="2" width="8" height="18" fill="#111" />
            <rect x="28" y="2" width="8" height="18" fill="#111" />
            <circle cx="7" cy="26" r="3.2" fill="#e03a2f" stroke="#111" strokeWidth="1.5" />
            <rect x="17.8" y="22.8" width="6.4" height="6.4" fill="#1f4ea3" stroke="#111" strokeWidth="1.5" />
            <path d="M32 29.5 L35.2 23 L38.4 29.5 Z" fill="#f6c11b" stroke="#111" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span className="name">Piano Trainer</span>
        </a>
        <nav className="nav">
          {NAV.map((n) => <a key={n.to} href={`#${n.to}`} className={n.match.includes(head) ? 'active' : ''}>{n.label}</a>)}
        </nav>
        <span className="spacer" />
        <InputChip />
      </header>
      )}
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
