// The learning path: theory lessons woven between songs, in the order they are most useful.
// Everything stays reachable; "next" is simply the first unfinished item.

export type PathItem =
  | { type: 'lesson'; id: string }
  | { type: 'song'; id: string; why?: string };

export const LEARNING_PATH: PathItem[] = [
  { type: 'lesson', id: 'find-notes' },
  { type: 'song', id: 'mary-rh', why: 'Your first song: five notes, right hand.' },
  { type: 'lesson', id: 'treble-staff' },
  { type: 'lesson', id: 'note-lengths' },
  { type: 'song', id: 'twinkle-rh', why: 'A leap and repeated notes.' },
  { type: 'song', id: 'ode-rh', why: 'Steps and a dotted rhythm.' },
  { type: 'lesson', id: 'bass-staff' },
  { type: 'song', id: 'mary-both', why: 'Add one slow left-hand note.' },
  { type: 'song', id: 'twinkle-both', why: 'Hands together.' },
  { type: 'lesson', id: 'rests-time' },
  { type: 'song', id: 'auclair-rh', why: 'Rests, and a hand shift.' },
  { type: 'song', id: 'ode-both', why: 'Hands together, bass on C and G.' },
  { type: 'lesson', id: 'steps-skips' },
  { type: 'lesson', id: 'accidentals' },
  { type: 'song', id: 'jingle-rh', why: 'Dotted rhythms at tempo.' },
  { type: 'lesson', id: 'scales' },
  { type: 'song', id: 'minuet-rh', why: 'Three-four time and F♯.' },
  { type: 'song', id: 'jingle-both', why: 'Bass line under the melody.' },
  { type: 'song', id: 'auclair-both', why: 'The same tune with a left-hand part.' },
  { type: 'lesson', id: 'triads' },
  { type: 'song', id: 'canon-rh', why: 'Slow and flowing.' },
  { type: 'song', id: 'canon-both', why: 'Chords in the left hand.' },
  { type: 'lesson', id: 'lead-sheets' },
  { type: 'song', id: 'minuet-both', why: 'Your first real two-handed piece.' },
  { type: 'song', id: 'elise-rh', why: 'The famous opening, right hand.' },
  { type: 'song', id: 'elise-both', why: 'Hands together.' },
];
