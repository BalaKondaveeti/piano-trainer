# Research notes and decisions

Goal: a piano learning app for an adult beginner who is a software engineer, with a weighted-key digital piano (USB or Bluetooth MIDI), an iPhone and a laptop, and an acoustic fallback.

## What already exists

| Project | What it is | Why it was not used as a base |
| --- | --- | --- |
| Sightread | Browser app, falling notes, MIDI keyboard support | Closest in spirit. As far as could be determined it is GPL-licensed and built around playing existing MIDI files, not around lessons, scoring modes and sheet view together, so extending it meant inheriting its structure and licence for little gain. Worth trying as a comparison. |
| PianoBooster | Desktop app (C++/Qt), MIDI, sheet music, scoring | GPL and not a web app, so no iPhone or browser path |
| Neothesia | Desktop falling-notes player (Rust) | Desktop only, no lessons or sheet view |
| OpenSheetMusicDisplay (OSMD) | MusicXML renderer on top of VexFlow | Good for rendering whole scores, but the app needs per-note anchors, a moving cursor driven by its own session and tight control of the layout. Going to VexFlow directly gave that. |
| VexFlow | JavaScript notation engraver (MIT) | **Used** (v5, bundled Bravura font so it works offline) |
| Verovio | C++/WASM engraver | Heavier (WASM, larger payload) than needed; LGPL |
| Tone.js | Web Audio framework | Its default scheduling look-ahead alone eats a large part of the roughly 20 ms key-to-sound budget, and the app needs only "play a sample now or at time T" plus a click. A custom ~150-line sampler is smaller and faster. |
| Salamander Grand Piano V3 | Free multisampled grand piano | **Used** (every third semitone, pitch-shifted by at most 1.5 semitones), CC BY 3.0, credited in the app |

Licences are as understood at research time; re-check before reusing anyone's code.

## Decisions

1. **No fork.** Nothing existing covers the combination (lessons, hands separate, Wait and Play-along scoring, sheet and game views, mic fallback, import, offline phone use) under a licence and platform that fits. Writing it fresh also kept the scoring logic pure and testable.
2. **Web app (PWA), not native.** One codebase for laptop and phone, installable, works offline, no store or developer account. Cost: iOS browsers have no Web MIDI, so on the iPhone the piano cannot connect; microphone and on-screen keys work there. Native iOS (CoreMIDI) would need a Mac, Xcode, Swift and a paid account.
3. **Input.** Web MIDI is the primary path (best timing, real velocity and note-off). A microphone pitch tracker is the fallback for acoustic pianos and phones, with an honest "chords are less reliable" message and lenient chord matching. The computer keyboard acts as a fake piano so everything is testable without hardware.
4. **Timing.** MIDI messages carry their own timestamp, so scoring uses that rather than the time the handler runs. The key-to-sound path is synchronous and does no awaiting. Audio for the song is scheduled 130 ms ahead of the clock.
5. **Public-domain content only; imports are the user's own files.** The app never bundles or fetches copyrighted songs.
6. **Storage.** IndexedDB only, no accounts, no network calls after the first load.

## Architecture in one paragraph

A song is a list of notes in quarter-note beats. `PracticeSession` is pure logic: `tick(now)` and `press(midi, time)` with a fake-clock-friendly API; `WaitTracker` and `PlayAlongScorer` judge input; `PracticeController` owns the animation-frame loop, the audio scheduler and the input bus. The sheet view builds a measure model (quantised, split at barlines with ties, legal durations, rests), lays out systems, engraves them with VexFlow and records a beat-to-x map so a cursor can follow the session. Importers (MIDI, MusicXML, MXL) produce a neutral `ParsedScore`; one builder turns it into a song after the user assigns hands. The microphone tracker is a state machine on top of the McLeod pitch detector.

## Test strategy

* 217 unit tests: note matching, Wait tracking, scoring and star thresholds, timing windows, controller behaviour (latency, mic compensation, no feedback), sheet measure construction, lesson judging, importers, chord inference, mic tracker on synthetic signals (pitch accuracy across the range, re-attacks, legato, noise, hum, clicks, noisy rooms).
* End-to-end in headless Chrome against the production build: library, Wait mode played through, sheet rendering and cursor, Play-along with deliberately early, late, wrong and missed notes, loops, speed, metronome, lessons and path, a mocked Web MIDI device, import of generated MIDI and MusicXML files, a fake microphone playing a recording, and an offline reload with the service worker.
