import { useEffect, useMemo, useRef, useState } from 'react';
import { midiToName } from '../core/music';
import { beatsPerMeasure, type Song } from '../core/song';
import { go } from '../app/hooks';
import { buildImportedSong, defaultOptions, type BuildOptions } from '../import/build';
import { parseMidiFile } from '../import/midi';
import { parseMusicXml, parseMxl } from '../import/musicxml';
import { ImportError, type Assign, type ParsedScore } from '../import/types';
import { renderSheet } from '../sheet/render';
import { useApp } from '../store/store';
import { Dots, Seg } from '../ui/widgets';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Am', 'Em', 'Bm', 'F#m', 'C#m', 'Dm', 'Gm', 'Cm', 'Fm'];

export async function parseFile(file: File): Promise<ParsedScore> {
  if (file.size > MAX_FILE_BYTES) throw new ImportError('That file is larger than 8 MB, which is far more than a piano piece needs.');
  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.(mid|midi|kar)$/.test(name)) return parseMidiFile(bytes, file.name);
  if (name.endsWith('.mxl')) return parseMxl(bytes, file.name);
  if (/\.(musicxml|xml)$/.test(name)) return parseMusicXml(new TextDecoder().decode(bytes), file.name);
  // Unknown extension: sniff.
  if (bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64) return parseMidiFile(bytes, file.name);
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return parseMxl(bytes, file.name);
  return parseMusicXml(new TextDecoder().decode(bytes), file.name);
}

export function ImportPage() {
  const add = useApp((s) => s.addImportedSong);
  const [score, setScore] = useState<ParsedScore | null>(null);
  const [opts, setOpts] = useState<BuildOptions | null>(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    try {
      const p = await parseFile(file);
      setScore(p);
      setOpts(defaultOptions(p));
    } catch (e) {
      setScore(null); setOpts(null);
      setError(e instanceof ImportError ? e.message : 'Something went wrong reading that file. Is it a valid MIDI or MusicXML file?');
      if (!(e instanceof ImportError)) console.error(e);
    }
  };

  const built = useMemo<{ song?: Song; error?: string }>(() => {
    if (!score || !opts) return {};
    try { return { song: buildImportedSong(score, opts, 0) }; }
    catch (e) { return { error: e instanceof Error ? e.message : String(e) }; }
  }, [score, opts]);

  const set = (patch: Partial<BuildOptions>) => setOpts((o) => (o ? { ...o, ...patch } : o));
  const hasSplit = !!opts && Object.values(opts.assignments).includes('split');

  const addToLibrary = async () => {
    if (!score || !opts) return;
    try {
      const song = buildImportedSong(score, opts);
      await add(song);
      go(`/song/${song.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); }
  };

  return (
    <div className="page stack">
      <div>
        <h1>Import a song</h1>
        <p className="dim">
          Bring your own MIDI (.mid) or MusicXML (.musicxml, .xml, .mxl) file, for example an arrangement you made, a piece from a public-domain
          library like MuseScore's or IMSLP, or a score you have the right to use. Files are read in your browser and stay on this device.
          Nothing is uploaded, and no copyrighted songs are bundled with the app.
        </p>
      </div>

      <div
        className={`dropzone${over ? ' over' : ''}`}
        data-testid="dropzone"
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void load(e.dataTransfer.files[0]); }}
      >
        <p style={{ margin: '0 0 10px' }}>Drop a file here, or</p>
        <button className="btn primary" onClick={() => input.current?.click()}>Choose a file…</button>
        <input
          ref={input} type="file" hidden data-testid="import-file"
          accept=".mid,.midi,.kar,.musicxml,.xml,.mxl,audio/midi,audio/x-midi"
          onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }}
        />
      </div>

      {error && <div className="card" role="alert" data-testid="import-error" style={{ background: '#f6c9c4' }}>{error}</div>}

      {score && opts && (
        <div className="card stack" data-testid="import-form">
          <div className="row">
            <label className="stack" style={{ gap: 4, flex: 1, minWidth: 220 }}>
              <span className="dim small">Title</span>
              <input type="text" value={opts.title} onChange={(e) => set({ title: e.target.value })} data-testid="import-title" />
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span className="dim small">Tempo (beats/min)</span>
              <input type="number" min={30} max={240} value={opts.tempo ?? score.tempo} onChange={(e) => set({ tempo: Number(e.target.value) || score.tempo })} data-testid="import-tempo" />
            </label>
            <label className="stack" style={{ gap: 4 }}>
              <span className="dim small">Key</span>
              <select value={opts.key ?? ''} onChange={(e) => set({ key: e.target.value || undefined })} data-testid="import-key">
                <option value="">{score.key ? `From file (${score.key})` : 'Guess from the notes'}</option>
                {KEYS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </label>
          </div>

          <div>
            <h3 style={{ margin: '0 0 6px' }}>Which hand plays what?</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="tracks" data-testid="import-tracks">
                <thead><tr><th>Track</th><th>Notes</th><th>Range</th><th>Hand</th></tr></thead>
                <tbody>
                  {score.tracks.map((t) => {
                    const lo = Math.min(...t.notes.map((n) => n.midi));
                    const hi = Math.max(...t.notes.map((n) => n.midi));
                    return (
                      <tr key={t.id}>
                        <td>{t.name}</td>
                        <td>{t.notes.length}</td>
                        <td>{midiToName(lo)}–{midiToName(hi)}</td>
                        <td>
                          <Seg<Assign>
                            value={opts.assignments[t.id] ?? 'skip'}
                            onChange={(v) => set({ assignments: { ...opts.assignments, [t.id]: v } })}
                            options={[
                              { value: 'R', label: 'Right' }, { value: 'L', label: 'Left' },
                              { value: 'split', label: 'Split', title: 'Notes at or above the split point go to the right hand, the rest to the left' },
                              { value: 'skip', label: 'Skip' },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {hasSplit && (
              <div className="row" style={{ marginTop: 8 }}>
                <span className="dim small">Split point: notes from</span>
                <input type="number" min={36} max={84} value={opts.splitMidi} onChange={(e) => set({ splitMidi: Number(e.target.value) || 60 })} data-testid="import-split" />
                <span className="small">{midiToName(opts.splitMidi)}{opts.splitMidi === 60 ? ' (middle C)' : ''} upward go to the right hand</span>
              </div>
            )}
          </div>

          <div className="row">
            <span className="dim small">Chord symbols</span>
            <Seg<BuildOptions['chords']>
              value={opts.chords}
              onChange={(v) => set({ chords: v })}
              options={[
                { value: 'file', label: 'From file', disabled: !score.chords.length, title: score.chords.length ? '' : 'This file has no chord symbols' },
                { value: 'guess', label: 'Guess' },
                { value: 'off', label: 'None' },
              ]}
            />
          </div>

          {score.warnings.length > 0 && (
            <ul className="small" style={{ margin: 0, paddingLeft: 18, color: '#f0cf75' }} data-testid="import-warnings">
              {score.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          )}

          {built.error && <div role="alert" data-testid="import-build-error" style={{ color: 'var(--red)', fontWeight: 700 }}>{built.error}</div>}
          {built.song && (
            <>
              <div className="row dim small" data-testid="import-summary">
                <Dots n={built.song.difficulty} />
                <span>{built.song.measures} bars</span>
                <span>{built.song.notes.length} notes</span>
                <span>{built.song.timeSig[0]}/{built.song.timeSig[1]} · {built.song.key}</span>
              </div>
              <Preview song={built.song} />
              <p className="dim small" style={{ margin: 0 }}>
                The preview shows the first few bars. Imported music is simplified for the sheet view: one voice per hand, notes snapped to a
                16th-note/triplet grid, no repeats or tuplet brackets. What you hear and the scoring always use the exact notes.
              </p>
            </>
          )}

          <div className="row">
            <button className="btn primary" disabled={!built.song} onClick={() => void addToLibrary()} data-testid="import-add">Add to my songs and practise</button>
            <button className="btn ghost" onClick={() => { setScore(null); setOpts(null); setError(''); }}>Start over</button>
          </div>
        </div>
      )}
    </div>
  );
}

const PREVIEW_BARS = 6;

function Preview({ song }: { song: Song }) {
  const host = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const short = useMemo<Song>(() => {
    const bars = Math.min(song.measures, PREVIEW_BARS);
    const limit = bars * beatsPerMeasure(song);
    return { ...song, measures: bars, notes: song.notes.filter((n) => n.start < limit - 1e-6), chords: song.chords.filter((c) => c.beat < limit) };
  }, [song]);

  useEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(Math.round(el.clientWidth / 40) * 40);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!width) return;
    let cancelled = false;
    void (async () => {
      try { await document.fonts.ready; } catch { /* draw anyway */ }
      if (cancelled || !host.current) return;
      try {
        renderSheet(host.current, short, { width });
        host.current.dataset.ready = '1';
      } catch (e) {
        host.current.textContent = 'Could not draw a preview for this piece, but it can still be imported.';
        console.error(e);
      }
    })();
    return () => { cancelled = true; if (host.current) host.current.dataset.ready = ''; };
  }, [short, width]);

  return (
    <div ref={box} className="import-preview sheet-scroll show-chords" data-testid="import-preview">
      <div ref={host} />
    </div>
  );
}
