import { audio } from '../audio/engine';
import { getKeyboard, midi } from '../app/runtime';
import { useMidiStatus } from '../app/hooks';
import { DEFAULT_SETTINGS, useApp } from '../store/store';
import { Seg, Toggle } from '../ui/widgets';
import { MicPanel } from '../ui/MicUI';

export function SettingsPage() {
  const s = useApp((x) => x.settings);
  const update = useApp((x) => x.updateSettings);
  const persistent = useApp((x) => x.persistent);
  const status = useMidiStatus();
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);

  return (
    <div className="page stack">
      <h1>Settings</h1>

      <section className="card stack">
        <h2>How you play</h2>
        <p className="small">
          The app works with no connection at all: it shows what to play and you play it on your piano (wearing headphones is fine).
          Everything below is optional, for when you want the app to listen and check you.
        </p>
        <Toggle checked={s.hearNotes} onChange={(v) => update({ hearNotes: v })}>Hear the song's notes from this device in Follow mode</Toggle>
        <Toggle checked={s.showComputerKeys} onChange={(v) => update({ showComputerKeys: v })}>Show computer-keyboard letters on the on-screen keys</Toggle>
      </section>

      <section className="card stack">
        <h2>Connect your piano (optional)</h2>
        <p className="small dim">
          MIDI is the cable signal a digital piano sends saying which key you pressed. With it, the app can check what you play. Your Yamaha P-115 sends it over its USB TO HOST port.
        </p>
        {status.kind === 'unsupported' && (
          <p>
            This browser cannot talk to a MIDI keyboard. {isIOS
              ? 'Safari and every other iPhone/iPad browser lack Web MIDI. On the phone you can still use the on-screen keys or the microphone; for your piano, open this page in Chrome or Edge on a laptop (or Chrome on Android).'
              : 'Use Chrome or Edge on a laptop, or Chrome on Android.'}
          </p>
        )}
        {status.kind !== 'unsupported' && (
          <div className="row">
            <button className="btn primary" onClick={() => void midi.init()} data-testid="connect-midi">
              {status.kind === 'ready' ? 'Rescan' : 'Connect piano (Web MIDI)'}
            </button>
            {status.kind === 'denied' && <span className="toast-err">MIDI access was refused: {status.message}</span>}
            {status.kind === 'ready' && status.devices.length === 0 && <span className="dim">No MIDI device found. Plug it in (USB) or pair it (Bluetooth), then Rescan.</span>}
          </div>
        )}
        {status.kind === 'ready' && status.devices.length > 0 && (
          <label className="row">Use
            <select value={s.midiDeviceId} onChange={(e) => { midi.select(e.target.value); update({ midiDeviceId: e.target.value }); }}>
              <option value="all">All connected devices</option>
              {status.devices.map((d) => <option key={d.id} value={d.id}>{d.name}{d.state === 'disconnected' ? ' (disconnected)' : ''}</option>)}
            </select>
          </label>
        )}
        <Toggle checked={s.appSoundForMidi} onChange={(v) => update({ appSoundForMidi: v })}>
          Also play piano sound from this app when I press a key
        </Toggle>
        <p className="dim small">
          Leave this off if your piano makes its own sound (the usual case): you would otherwise hear it twice, slightly out of sync.
          Turn it on for a piano with its speakers off or headphones plugged into the computer.
        </p>
        <label className="row small">Timing offset
          <input type="range" min={-100} max={150} step={5} value={s.inputOffsetMs} onChange={(e) => update({ inputOffsetMs: Number(e.target.value) })} />
          <b>{s.inputOffsetMs} ms</b>
        </label>
        <p className="dim small">Only for Scored mode. If you hear yourself playing on time but get marked "late" (common over Bluetooth), raise this a little.</p>
      </section>

      <section className="card stack">
        <MicPanel />
      </section>

      <section className="card stack">
        <h2>Computer keyboard piano</h2>
        <p className="small">
          Bottom row <kbd>Z</kbd>…<kbd>/</kbd> is C3 upwards, top row <kbd>Q</kbd>…<kbd>P</kbd> is C4 upwards; the number keys and <kbd>S D G H J L</kbd> are the black keys. <kbd>-</kbd> and <kbd>=</kbd> shift an octave. <kbd>Space</kbd> starts and pauses.
        </p>
        <label className="row small">Octave shift
          <Seg value={String(s.keyboardShift)} onChange={(v) => { const n = Number(v); update({ keyboardShift: n }); getKeyboard()?.setOctaveShift(n); }}
            options={[-2, -1, 0, 1, 2].map((n) => ({ value: String(n), label: n > 0 ? `+${n}` : String(n) }))} />
        </label>
      </section>

      <section className="card stack">
        <h2>Sound and display</h2>
        <label className="row small">Volume
          <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => { const v = Number(e.target.value); update({ volume: v }); audio.setVolume(v); }} />
        </label>
        <div className="row"><button className="btn small" onClick={() => { audio.unlock(); audio.noteOn(60, 0.8); setTimeout(() => audio.noteOff(60), 600); }}>Play a test note</button>
          <span className="dim small">Audio output latency reported by the browser: {audio.latencyMs()} ms</span></div>
        <label className="row small">Keyboard size
          <Seg value={s.keyRange} onChange={(v) => update({ keyRange: v })} options={[
            { value: 'auto', label: 'Fit song' }, { value: '61', label: '61 keys' }, { value: '88', label: '88 keys' },
          ]} />
        </label>
        <label className="row small">Daily practice goal
          <input type="number" min={1} max={240} value={s.dailyGoalMin} onChange={(e) => update({ dailyGoalMin: Math.max(1, Number(e.target.value) || DEFAULT_SETTINGS.dailyGoalMin) })} /> minutes
        </label>
      </section>

      <section className="card stack">
        <h2>Your data</h2>
        <p className="small dim">
          Everything (progress, settings, imported songs) is stored on this device in the browser's IndexedDB. There are no accounts and nothing is uploaded.
          {persistent ? '' : ' Storage is not available right now, so progress will be lost when you close the tab.'}
        </p>
        <h2>Credits</h2>
        <p className="small dim">
          Piano sounds: Salamander Grand Piano V3 by Alexander Holm, licensed CC BY 3.0. Notation: VexFlow (MIT). Font: Jost, SIL Open Font License. Built-in songs are public-domain tunes with arrangements written for this app.
        </p>
      </section>
    </div>
  );
}
