# Piano Trainer

**Live app: https://balakondaveeti.github.io/piano-trainer/** (installable as an app, works offline after the first visit)

![Practice screen: falling notes on the left, sheet music on the right](docs/screenshot.png)

A piano learning app that runs in the browser, in a Bauhaus look. **Learn** has four separate tracks of short lessons (read sheet music, music theory basics, beginner mistakes, learn faster). **Practice** has songs with a falling-notes view zoomed to the song's range and engraved sheet music (side by side or switchable), hands separate or together, loops and speed control, plus import of your own MIDI or MusicXML files. It works with no connection at all: in the default *Follow* mode the song scrolls and lights the keys and you play them on your piano (headphones are fine). MIDI and the microphone are optional extras.
Everything is stored on your device (IndexedDB). There are no accounts and nothing is uploaded.

## Run it

```bash
git clone https://github.com/BalaKondaveeti/piano-trainer.git
cd piano-trainer
npm install
npm run dev          # http://localhost:5173 (also on your LAN)
```

Open it in **Chrome or Edge on a laptop** if you want to plug in a piano (see below). Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | type-check and build the app into `dist/` (installable, works offline) |
| `npm run preview` | serve the built app |
| `npm run test` | 224 unit tests (note matching, timing and scoring, sheet layout, lessons, importers, mic note tracker) |
| `npm run e2e` | full browser test in headless Chrome against the build (needs `npm run build` first) |
| `npm run e2e:mic` | microphone test using Chrome's fake microphone playing a recording |
| `npm run e2e:offline` | installs the service worker, goes offline, reloads, checks songs, sheet music and sound |
| `npm run dev:https` | dev server with a self-signed certificate (see "iPhone" below) |

The e2e scripts use the system Chrome at `/usr/bin/google-chrome`; set `CHROME=/path/to/chrome` to change that. Screenshots go to `e2e-shots/`.

## Connect your digital piano (optional)

You do not need to. In Follow mode the app just shows what to play. Connecting a piano over MIDI lets the app check what you play (Wait and Scored modes) and tick off lesson questions automatically. Without it, lesson questions can be answered on the on-screen keys or with "I played it on my piano".

1. Plug the piano into the computer with a USB cable (most weighted-key pianos have a "USB to host" port), or pair it over Bluetooth MIDI.
2. Open the app in **Chrome or Edge** (desktop) or **Chrome on Android**. Go to Settings, Connect your piano, **Connect piano (Web MIDI)**. Allow the permission prompt.
3. A chip in the top bar turns green and shows your piano's name. Play a key; the keyboard on screen lights up.

Notes on sound: your piano already makes its own sound, so the app does not play a second one by default (you would hear it twice, slightly out of sync). If your piano's speakers are off or you use headphones on the computer, turn on "Also play piano sound from this app" in Settings.

Bluetooth MIDI often adds some delay. If Scored mode calls you late while you feel on time, raise the timing offset in Settings.

On macOS, Bluetooth MIDI must first be paired in the Audio MIDI Setup app (Window, Show MIDI Studio, Bluetooth). Chrome then sees it like any other device. On Windows, Chrome can usually see a Bluetooth MIDI piano once Windows has paired it, but that has not been tested.

### iPhone and iPad

Safari and every other iPhone/iPad browser have no Web MIDI, so a piano cannot connect there. On the phone you can use the on-screen keys or the **microphone** (single notes work well, chords are approximate). The microphone and "Add to Home Screen" need a secure address: either deploy the build to any https host, or run `npm run dev:https` on your laptop and open `https://<laptop-ip>:5173` on the phone (accept the self-signed certificate warning once).
A native iOS app (CoreMIDI) would give the phone real piano input, but needs a Mac with Xcode, Swift and a developer account. The project stays on the web so it works on a laptop and, for everything except MIDI, on a phone.

## No MIDI cable? Use the microphone

Settings, Microphone, **Start listening**. Put the device near the piano in a fairly quiet room.

* It recognises one pitch at a time. Melodies work well. Chords are hard for a single-pitch detector, so with the microphone on, hearing any one note of a chord counts for the whole chord, and the app says so in a banner.
* It matches notes by pitch name, so an octave slip is forgiven.
* The metronome, count-in clicks and the other-hand backing are muted unless you tick "I am wearing headphones", because the microphone would hear them and think you played them.
* Microphone timing includes the sound travelling to the mic, the browser and the detector, so the app subtracts a delay (default 60 ms, adjustable). Wait mode does not care about timing at all.
* Turn off noise cancelling or "voice isolation" for the microphone if your device has it.

## Other ways to play

The practice modes are **Follow** (default: nothing is judged, optional "Hear the notes"), **Wait** (the song waits for the right key), **Scored** (timing is scored; needs MIDI or the microphone) and **Listen**. Mark a song "I can play this" when it feels comfortable.

The computer keyboard is a piano too: bottom row (Z to /) starts at C3, top row (Q to P) at C4, number keys and S D G H J L are the black keys, `-` and `=` shift an octave, Space starts and pauses. You can also tap the on-screen keys. The on-screen keys show note names; letters for the computer keyboard are off unless you turn them on in Settings.

## Importing your own songs

Practice, Import a song. Choose a `.mid` / `.midi`, `.musicxml` / `.xml` or compressed `.mxl` file, check which track is the right hand and which the left (or split one track at middle C), and add it. Files are read in the browser and never leave the device. The app does not ship or fetch copyrighted songs; use arrangements you made, public-domain scores (MuseScore, IMSLP, Mutopia) or files you have the right to use.

## Speed and latency (measured)

* MIDI message to scoring to audio source start: about 0.07 to 0.09 ms per note in headless Chrome (500 notes through the whole path; single-note timing is below the browser's timer resolution). The browser's audio output latency comes on top (the Settings page shows what Chrome reports; usually 10 to 30 ms on a laptop).
* Pitch detection from the microphone, on synthetic piano-like notes: 13 to 43 ms after the note starts (higher for low notes), on top of the device's audio input delay.

## What is in the box

* 8 public-domain songs (Mary Had a Little Lamb, Twinkle Twinkle, Ode to Joy, Au Clair de la Lune, Jingle Bells, Minuet in G, a simplified Pachelbel Canon in D, the opening of Für Elise), each in a right-hand and a hands-together arrangement written for this app, ordered from easiest to hardest, with stars and best score.
* 31 short lessons in four separate tracks: **Read sheet music** (10), **Music theory basics** (8), **Beginner mistakes** (7) and **Learn faster** (6). Questions are answered on a piano, the computer keyboard or the screen keys.
* A daily-minutes goal and streak on the Learn page.

## Hosting

Every push to `main` is built, tested and published to GitHub Pages by `.github/workflows/deploy.yml`. The app uses hash routes (`#/songs`) and relative paths, so it runs from any sub-folder, including `/piano-trainer/`.

## Licenses

This project is MIT licensed (see `LICENSE`). No third-party code was forked or copied into the source; libraries are used as dependencies:

| Library | License | Used for |
| --- | --- | --- |
| React, React DOM | MIT | UI |
| zustand | MIT | state |
| idb | ISC | IndexedDB access |
| VexFlow (with its bundled Bravura and Academico fonts, SIL OFL) | MIT | engraving sheet music |
| Jost font (via @fontsource-variable/jost) | SIL OFL 1.1 | the app's typeface |
| pitchy | MIT | pitch detection for the microphone |
| midi-file | MIT | reading MIDI files |
| fflate | MIT | unzipping `.mxl` files |
| Vite, vite-plugin-pwa, Workbox | MIT | build and offline support |
| Vitest, jsdom, fake-indexeddb, puppeteer-core, TypeScript, @napi-rs/canvas | MIT / Apache-2.0 | tests and tooling only |

Piano sounds: Salamander Grand Piano V3 by Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The song arrangements are written for this app from public-domain tunes.

## Credits

Piano sounds: Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0, credited in the app (Settings) and in `public/samples/LICENSE.txt`.

## Known limits (honest list)

* Not tested with a real piano, real Bluetooth MIDI or a real microphone in a real room. Everything was exercised with a mocked Web MIDI device, synthetic and recorded audio in headless Chrome, and unit tests. Expect to tune the timing offset or microphone delay once.
* Imported scores are simplified for the sheet view: one voice per hand, notes snapped to a 16th and triplet grid, no tuplet brackets, no grace notes, repeats and endings are not unrolled, one tempo for the whole piece. What you hear and what is scored are the exact notes.
* The microphone follows a single pitch. Chords and fast passages are approximate, very low notes (below about B1) and very high ones (above about C7) are ignored, and a noisy room hurts.
* Chord symbols for imported files can come from the file or be guessed from the notes; guesses are rough on sparse music.
* No native iOS app, so no MIDI on iPhone.
* No left/right hand fingering for imported MIDI (MusicXML fingerings are kept if present).
