// Built-in songs: all public-domain tunes, arranged by hand for this app (no third-party scores).
// Each tune comes as a right-hand-only version and a hands-together version. Fingerings are written
// only where I am sure of a sensible one (the first five-finger songs); the rest leave them out.
// Bar lengths are verified by the test-suite (src/content/songs.test.ts).

import type { Song } from '../core/song';
import { buildSong, type SongSpec } from '../core/dsl';

interface Family {
  key: string;
  title: string;
  composer: string;
  timeSig: [number, number];
  songKey: string;
  tempo: number;
  rh: string;
  lh: string;
  chords: string;
  baseDifficulty: { rh: number; both: number };
  rhDescription: string;
  bothDescription: string;
  rhLessons?: string[];
  bothLessons?: string[];
}

const FAMILIES: Family[] = [
  {
    key: 'mary',
    title: 'Mary Had a Little Lamb',
    composer: 'Traditional',
    timeSig: [4, 4],
    songKey: 'C',
    tempo: 96,
    baseDifficulty: { rh: 1, both: 3 },
    rhDescription: 'Your first song: five notes, thumb on middle C.',
    bothDescription: 'Same tune with a slow left-hand bass note under it.',
    rhLessons: ['find-notes'],
    bothLessons: ['bass-staff'],
    rh:
      'E4:q/3 D4:q/2 C4:q/1 D4:q/2 | E4:q/3 E4:q/3 E4:h/3 | D4:q/2 D4:q/2 D4:h/2 | E4:q/3 G4:q/5 G4:h/5 | ' +
      'E4:q/3 D4:q/2 C4:q/1 D4:q/2 | E4:q/3 E4:q/3 E4:q/3 E4:q/3 | D4:q/2 D4:q/2 E4:q/3 D4:q/2 | C4:w/1',
    lh: 'C3:w | C3:w | G2:w | C3:w | C3:w | C3:w | G2:w | C3:w',
    chords: 'C:4 | C:4 | G:4 | C:4 | C:4 | C:4 | G:4 | C:4',
  },
  {
    key: 'twinkle',
    title: 'Twinkle, Twinkle, Little Star',
    composer: 'Traditional',
    timeSig: [4, 4],
    songKey: 'C',
    tempo: 96,
    baseDifficulty: { rh: 2, both: 4 },
    rhDescription: 'Repeated notes and a leap to G. Good for finding your hand position.',
    bothDescription: 'Left hand moves between C, F and G.',
    rhLessons: ['note-lengths'],
    bothLessons: ['bass-staff'],
    rh:
      'C4:q/1 C4:q/1 G4:q/5 G4:q/5 | A4:q/5 A4:q/5 G4:h/5 | F4:q/4 F4:q/4 E4:q/3 E4:q/3 | D4:q/2 D4:q/2 C4:h/1 | ' +
      'G4:q/5 G4:q/5 F4:q/4 F4:q/4 | E4:q/3 E4:q/3 D4:h/2 | G4:q/5 G4:q/5 F4:q/4 F4:q/4 | E4:q/3 E4:q/3 D4:h/2 | ' +
      'C4:q/1 C4:q/1 G4:q/5 G4:q/5 | A4:q/5 A4:q/5 G4:h/5 | F4:q/4 F4:q/4 E4:q/3 E4:q/3 | D4:q/2 D4:q/2 C4:h/1',
    lh:
      'C3:h C3:h | F3:h C3:h | F3:h C3:h | G2:h C3:h | C3:h F3:h | C3:h G2:h | C3:h F3:h | C3:h G2:h | ' +
      'C3:h C3:h | F3:h C3:h | F3:h C3:h | G2:h C3:h',
    chords:
      'C:4 | F:2 C:2 | F:2 C:2 | G:2 C:2 | C:2 F:2 | C:2 G:2 | C:2 F:2 | C:2 G:2 | C:4 | F:2 C:2 | F:2 C:2 | G:2 C:2',
  },
  {
    key: 'ode',
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    timeSig: [4, 4],
    songKey: 'C',
    tempo: 100,
    baseDifficulty: { rh: 2, both: 4 },
    rhDescription: 'Mostly stepwise, with a dotted rhythm at the end of each line.',
    bothDescription: 'Bass notes on C and G keep the harmony moving.',
    rhLessons: ['note-lengths'],
    bothLessons: ['bass-staff'],
    rh:
      'E4:q/3 E4:q/3 F4:q/4 G4:q/5 | G4:q/5 F4:q/4 E4:q/3 D4:q/2 | C4:q/1 C4:q/1 D4:q/2 E4:q/3 | E4:q./3 D4:e/2 D4:h/2 | ' +
      'E4:q/3 E4:q/3 F4:q/4 G4:q/5 | G4:q/5 F4:q/4 E4:q/3 D4:q/2 | C4:q/1 C4:q/1 D4:q/2 E4:q/3 | D4:q./2 C4:e/1 C4:h/1 | ' +
      'D4:q/2 D4:q/2 E4:q/3 C4:q/1 | D4:q/2 E4:e/3 F4:e/4 E4:q/3 C4:q/1 | D4:q/2 E4:e/3 F4:e/4 E4:q/3 D4:q/2 | C4:q/1 D4:q/2 G4:h/5 | ' +
      'E4:q/3 E4:q/3 F4:q/4 G4:q/5 | G4:q/5 F4:q/4 E4:q/3 D4:q/2 | C4:q/1 C4:q/1 D4:q/2 E4:q/3 | D4:q./2 C4:e/1 C4:h/1',
    lh:
      'C3:w | C3:h G2:h | C3:w | C3:h G2:h | C3:w | C3:h G2:h | C3:w | G2:h C3:h | ' +
      'G2:h C3:h | G2:h C3:h | G2:w | C3:h G2:h | C3:w | C3:h G2:h | C3:w | G2:h C3:h',
    chords:
      'C:4 | C:2 G:2 | C:4 | C:2 G:2 | C:4 | C:2 G:2 | C:4 | G:2 C:2 | ' +
      'G:2 C:2 | G:2 C:2 | G:4 | C:2 G:2 | C:4 | C:2 G:2 | C:4 | G:2 C:2',
  },
  {
    key: 'auclair',
    title: 'Au Clair de la Lune',
    composer: 'Traditional French',
    timeSig: [4, 4],
    songKey: 'C',
    tempo: 88,
    baseDifficulty: { rh: 3, both: 5 },
    rhDescription: 'A gentle French tune with a hand shift in the third line.',
    bothDescription: 'Slow bass notes under the melody, including a D minor colour.',
    rhLessons: ['rests-time'],
    bothLessons: ['bass-staff'],
    rh:
      'C4:q/1 C4:q/1 C4:q/1 D4:q/2 | E4:h/3 D4:h/2 | C4:q/1 E4:q/3 D4:q/2 D4:q/2 | C4:w/1 | ' +
      'C4:q/1 C4:q/1 C4:q/1 D4:q/2 | E4:h/3 D4:h/2 | C4:q/1 E4:q/3 D4:q/2 D4:q/2 | C4:w/1 | ' +
      'D4:q D4:q D4:q D4:q | A4:h A4:h | D5:q C5:q B4:q A4:q | G4:w | ' +
      'C4:q/1 C4:q/1 C4:q/1 D4:q/2 | E4:h/3 D4:h/2 | C4:q/1 E4:q/3 D4:q/2 D4:q/2 | C4:w/1',
    lh:
      'C3:w | C3:h G2:h | C3:h G2:h | C3:w | C3:w | C3:h G2:h | C3:h G2:h | C3:w | ' +
      'G2:w | D3:w | G2:w | C3:w | C3:w | C3:h G2:h | C3:h G2:h | C3:w',
    chords:
      'C:4 | C:2 G:2 | C:2 G:2 | C:4 | C:4 | C:2 G:2 | C:2 G:2 | C:4 | ' +
      'G:4 | Dm:4 | G:4 | C:4 | C:4 | C:2 G:2 | C:2 G:2 | C:4',
  },
  {
    key: 'jingle',
    title: 'Jingle Bells',
    composer: 'James Lord Pierpont',
    timeSig: [4, 4],
    songKey: 'C',
    tempo: 120,
    baseDifficulty: { rh: 3, both: 5 },
    rhDescription: 'The chorus, in the five-finger position. Watch the dotted rhythm.',
    bothDescription: 'Chorus with bass notes on C, F and G.',
    rhLessons: ['note-lengths'],
    bothLessons: ['bass-staff'],
    rh:
      'E4:q/3 E4:q/3 E4:h/3 | E4:q/3 E4:q/3 E4:h/3 | E4:q/3 G4:q/5 C4:q./1 D4:e/2 | E4:w/3 | ' +
      'F4:q/4 F4:q/4 F4:q./4 F4:e/4 | F4:q/4 E4:q/3 E4:q/3 E4:e/3 E4:e/3 | E4:q/3 D4:q/2 D4:q/2 E4:q/3 | D4:h/2 G4:h/5 | ' +
      'E4:q/3 E4:q/3 E4:h/3 | E4:q/3 E4:q/3 E4:h/3 | E4:q/3 G4:q/5 C4:q./1 D4:e/2 | E4:w/3 | ' +
      'F4:q/4 F4:q/4 F4:q./4 F4:e/4 | F4:q/4 E4:q/3 E4:q/3 E4:e/3 E4:e/3 | G4:q/5 G4:q/5 F4:q/4 D4:q/2 | C4:w/1',
    lh:
      'C3:w | C3:w | C3:w | C3:w | F3:w | C3:w | C3:h G2:h | G2:w | ' +
      'C3:w | C3:w | C3:w | C3:w | F3:w | C3:w | G2:w | C3:w',
    chords:
      'C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | C:2 G:2 | G:4 | C:4 | C:4 | C:4 | C:4 | F:4 | C:4 | G:4 | C:4',
  },
  {
    key: 'minuet',
    title: 'Minuet in G',
    composer: 'Christian Petzold',
    timeSig: [3, 4],
    songKey: 'G',
    tempo: 108,
    baseDifficulty: { rh: 4, both: 6 },
    rhDescription: 'Your first piece in three-four time and in G major (watch for F sharp).',
    bothDescription: 'A dotted-half bass note under each bar of the dance.',
    rhLessons: ['accidentals', 'rests-time'],
    bothLessons: ['bass-staff', 'accidentals'],
    rh:
      'D5:q G4:e A4:e B4:e C5:e | D5:q G4:q G4:q | E5:q C5:e D5:e E5:e F#5:e | G5:q G4:q G4:q | ' +
      'C5:q D5:e C5:e B4:e A4:e | B4:q C5:e B4:e A4:e G4:e | F#4:q G4:e A4:e B4:e G4:e | A4:h. | ' +
      'D5:q G4:e A4:e B4:e C5:e | D5:q G4:q G4:q | E5:q C5:e D5:e E5:e F#5:e | G5:q G4:q G4:q | ' +
      'C5:q D5:e C5:e B4:e A4:e | B4:q C5:e B4:e A4:e G4:e | A4:q B4:e A4:e G4:e F#4:e | G4:h.',
    lh:
      'G2:h. | G2:h. | C3:h. | G2:h. | C3:h. | G2:h. | D3:h. | D3:h. | ' +
      'G2:h. | G2:h. | C3:h. | G2:h. | C3:h. | G2:h. | D3:h. | G2:h.',
    chords: 'G:3 | G:3 | C:3 | G:3 | C:3 | G:3 | D:3 | D:3 | G:3 | G:3 | C:3 | G:3 | C:3 | G:3 | D:3 | G:3',
  },
  {
    key: 'canon',
    title: 'Canon in D (simplified)',
    composer: 'Johann Pachelbel',
    timeSig: [4, 4],
    songKey: 'D',
    tempo: 76,
    baseDifficulty: { rh: 5, both: 6 },
    rhDescription: 'The famous falling melody, first in slow notes, then doubled up.',
    bothDescription: 'Add the famous eight-note ground bass in the left hand.',
    rhLessons: ['accidentals', 'scales'],
    bothLessons: ['bass-staff', 'triads'],
    rh:
      'F#5:h E5:h | D5:h C#5:h | B4:h A4:h | B4:h C#5:h | ' +
      'F#5:q F#5:q E5:q E5:q | D5:q D5:q C#5:q C#5:q | B4:q B4:q A4:q A4:q | B4:q B4:q C#5:q C#5:q | D5:w',
    lh:
      'D3:h A2:h | B2:h F#2:h | G2:h D3:h | G2:h A2:h | D3:h A2:h | B2:h F#2:h | G2:h D3:h | G2:h A2:h | D3:w',
    chords:
      'D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:2 A:2 | Bm:2 F#m:2 | G:2 D:2 | G:2 A:2 | D:4',
  },
  {
    key: 'elise',
    title: 'Für Elise (opening)',
    composer: 'Ludwig van Beethoven',
    timeSig: [3, 4],
    songKey: 'Am',
    tempo: 76,
    baseDifficulty: { rh: 6, both: 7 },
    rhDescription: 'The famous opening, written in 3/4 with the note values doubled so it reads at a learner pace.',
    bothDescription: 'Add the rolling left-hand arpeggios under the melody.',
    rhLessons: ['accidentals', 'rests-time'],
    bothLessons: ['bass-staff', 'triads'],
    rh:
      'r:h E5:e D#5:e | E5:e D#5:e E5:e B4:e D5:e C5:e | A4:q r:e C4:e E4:e A4:e | B4:q r:e E4:e G#4:e B4:e | ' +
      'C5:q r:q E5:e D#5:e | E5:e D#5:e E5:e B4:e D5:e C5:e | A4:q r:e C4:e E4:e A4:e | B4:q r:e E4:e C5:e B4:e | A4:h.',
    lh:
      'r:h. | r:h. | A2:e E3:e A3:e r:q. | E2:e E3:e G#3:e r:q. | ' +
      'A2:e E3:e A3:e r:q. | r:h. | A2:e E3:e A3:e r:q. | E2:e E3:e G#3:e r:q. | A2:h.',
    chords: 'Am:3 | Am:3 | Am:3 | E:3 | Am:3 | Am:3 | Am:3 | E:3 | Am:3',
  },
];

function make(f: Family, version: 'rh' | 'both'): Song {
  const spec: SongSpec = {
    id: `${f.key}-${version}`,
    title: f.title,
    subtitle: version === 'rh' ? 'Right hand' : 'Hands together',
    composer: f.composer,
    family: f.key,
    version,
    difficulty: f.baseDifficulty[version],
    tempo: f.tempo,
    timeSig: f.timeSig,
    key: f.songKey,
    rh: f.rh,
    lh: version === 'both' ? f.lh : undefined,
    chords: f.chords,
    description: version === 'rh' ? f.rhDescription : f.bothDescription,
    recommendedLessons: version === 'rh' ? f.rhLessons : f.bothLessons,
  };
  return buildSong(spec);
}

export const BUILTIN_SONGS: Song[] = FAMILIES.flatMap((f) => [make(f, 'rh'), make(f, 'both')]).sort(
  (a, b) => a.difficulty - b.difficulty || a.id.localeCompare(b.id),
);

const BY_ID = new Map(BUILTIN_SONGS.map((s) => [s.id, s]));
export const getBuiltinSong = (id: string): Song | undefined => BY_ID.get(id);
