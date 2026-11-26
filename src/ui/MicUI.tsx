import { mic } from '../app/runtime';
import { useMicStatus } from '../app/hooks';
import { midiToName } from '../core/music';
import { useApp } from '../store/store';
import { Toggle } from './widgets';

/** Compact mic switch for the practice screen: shows what is being heard while listening. */
export function MicChip() {
  const st = useMicStatus();
  const on = st.state === 'on';
  if (st.state === 'unsupported') return null;
  return (
    <button
      className={`chip mic ${on ? 'ok' : 'warn'}`}
      onClick={() => (on ? mic.stop() : void mic.start())}
      title={on ? 'Stop listening' : 'Listen to an acoustic piano with the microphone'}
      data-testid="mic-chip"
    >
      <span className="dot" />
      {st.state === 'starting' ? 'Starting mic…' : on ? (
        <>
          Mic: {st.midi !== null ? <b data-testid="mic-note">{midiToName(st.midi)}</b> : <span className="dim">listening…</span>}
          <span className="meter" aria-hidden><i style={{ width: `${Math.round(st.level * 100)}%` }} /></span>
        </>
      ) : 'Use microphone'}
    </button>
  );
}

/** One short, honest paragraph that appears while the microphone is the input. */
export function MicBanner() {
  const st = useMicStatus();
  const headphones = useApp((s) => s.settings.micHeadphones);
  if (st.state !== 'on') return null;
  return (
    <div className="mic-banner small" data-testid="mic-banner">
      Listening: {st.midi !== null ? <b data-testid="mic-note">{midiToName(st.midi)}</b> : <span className="dim">…</span>}. Single notes work well; chords are harder to hear, so playing any one note of a chord counts.
      {headphones ? ' Headphones mode: the app can play the other hand and the metronome.' : ' The metronome, count-in clicks and the other hand are muted so the microphone does not hear them. Wear headphones and switch that on in Settings to hear them.'}
      {' '}<button className="btn small" onClick={() => mic.stop()} data-testid="mic-stop">Stop listening</button>
    </div>
  );
}

export function MicPanel() {
  const st = useMicStatus();
  const s = useApp((x) => x.settings);
  const update = useApp((x) => x.updateSettings);
  const on = st.state === 'on';
  return (
    <>
      <h2>Microphone</h2>
      <p className="small">
        No MIDI cable, or an acoustic piano? The app can listen instead. Put the phone or laptop near the piano in a fairly quiet room, press the button
        and play. Notes are recognised by pitch, <b>one at a time</b>, so melodies work well and chords are only approximate.
        Audio is analysed on this device and never recorded or sent anywhere.
      </p>
      <div className="row">
        {st.state === 'unsupported'
          ? <span className="toast-err">{st.message}</span>
          : <button className={`btn ${on ? '' : 'primary'}`} onClick={() => (on ? mic.stop() : void mic.start())} data-testid="mic-toggle">
              {on ? 'Stop listening' : st.state === 'starting' ? 'Starting…' : 'Start listening'}
            </button>}
        {on && (
          <span className="row small">
            Heard: <b style={{ minWidth: 36 }}>{st.midi !== null ? midiToName(st.midi) : '–'}</b>
            <span className="meter wide" aria-label="Input level"><i style={{ width: `${Math.round(st.level * 100)}%` }} /></span>
          </span>
        )}
        {(st.state === 'denied' || st.state === 'error') && <span className="toast-err">{st.message}</span>}
      </div>
      <label className="row small">Delay to subtract
        <input type="range" min={0} max={200} step={5} value={s.micLatencyMs} onChange={(e) => update({ micLatencyMs: Number(e.target.value) })} data-testid="mic-latency" />
        <b>{s.micLatencyMs} ms</b>
      </label>
      <p className="dim small">
        The microphone path adds a little delay (the sound reaching the mic, the browser, the pitch detector: roughly 40 to 100 ms in total). This is taken off every note
        before it is scored. If Play-along marks you late while you feel on time, raise it; if it marks you early, lower it. Wait mode does not care.
      </p>
      <Toggle checked={s.micHeadphones} onChange={(v) => update({ micHeadphones: v })}>I am wearing headphones</Toggle>
      <p className="dim small">
        With the microphone on, the metronome, count-in clicks and the other-hand backing are muted unless you wear headphones, because the mic would hear them and mistake them for your playing.
        Turn off any noise cancelling or "voice isolation" that your device applies to the microphone if notes get missed.
      </p>
    </>
  );
}
