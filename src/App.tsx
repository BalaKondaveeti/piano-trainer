import { useEffect } from 'react';
import { initRuntime, midi } from './app/runtime';
import { useHashPath, useMidiStatus } from './app/hooks';
import { useApp } from './store/store';
import { LibraryPage } from './pages/LibraryPage';
import { PracticePage } from './pages/PracticePage';
import { SettingsPage } from './pages/SettingsPage';
import { LessonPage } from './pages/LessonPage';
import { PathPage } from './pages/PathPage';
import { ImportPage } from './pages/ImportPage';

const NAV: { to: string; label: string; match: string[] }[] = [
  { to: '/', label: 'Path', match: ['', 'path', 'lessons', 'lesson'] },
  { to: '/songs', label: 'Songs', match: ['songs', 'song', 'import'] },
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
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M8 5v8M12 5v8M16 5v8M6 19v-3M10 19v-3M14 19v-3M18 19v-3" /></svg>
          Piano Practice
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
          : head === 'lesson' && path[1] ? <LessonPage key={path[1]} lessonId={decodeURIComponent(path[1])} />
          : head === 'settings' ? <SettingsPage />
          : head === 'import' ? <ImportPage />
          : head === 'songs' ? <LibraryPage />
          : <PathPage />}
      </main>
    </div>
  );
}

function InputChip() {
  const st = useMidiStatus();
  let text = 'Computer keyboard / screen';
  let cls = 'warn';
  let action: (() => void) | undefined;
  if (st.kind === 'unsupported') text = 'No MIDI in this browser';
  else if (st.kind === 'pending') { text = 'Connect piano'; action = () => void midi.init(); }
  else if (st.kind === 'denied') { text = 'MIDI blocked: retry'; action = () => void midi.init(); }
  else {
    const dev = st.devices.filter((d) => d.state === 'connected');
    if (dev.length) { text = `Piano: ${dev[0].name}${dev.length > 1 ? ` +${dev.length - 1}` : ''}`; cls = 'ok'; }
    else { text = 'No piano found'; action = () => void midi.init(); }
  }
  const inner = <><span className="dot" />{text}</>;
  return action
    ? <button className={`chip ${cls}`} onClick={action} data-testid="midi-chip">{inner}</button>
    : <span className={`chip ${cls}`} data-testid="midi-chip">{inner}</span>;
}
