// New lessons for the "Music theory basics" track.
import type { Lesson } from './lessons';

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, C5 = 72;

export const THEORY_LESSONS: Lesson[] = [
  {
    id: 'half-whole',
    title: 'Half steps and whole steps',
    minutes: 4,
    summary: 'The two distances that every scale and chord on the piano is built from.',
    steps: [
      {
        kind: 'info', title: 'The smallest step',
        body: [
          'A half step is the distance from one key to the very next key, black or white. C to the black key right above it is a half step. So is E to F, because there is no black key between them.',
          'A whole step is two half steps: skip one key. C to D is a whole step, because the black key C♯ sits between them.',
        ],
        visual: { type: 'keys', highlight: [C4, 61, D4], names: true },
      },
      { kind: 'choice', title: 'E to F', prompt: 'E to F: half step or whole step?', options: ['Half step', 'Whole step'], answer: 0, explain: 'There is no black key between E and F, so they are neighbours: a half step. The same is true for B to C.', visual: { type: 'keys', highlight: [E4, F4], names: true } },
      { kind: 'note', title: 'Half step up', prompt: 'Play the key a half step above middle C.', accept: [61], hint: 'The very next key to the right of C, which is the black key.', success: 'C♯ (also called D♭), a half step above C.', hintKeys: [61] },
      { kind: 'note', title: 'Whole step up', prompt: 'Play the key a whole step above middle C.', accept: [D4], hint: 'Skip over the black key: C to D.', success: 'D is a whole step above C.', hintKeys: [D4] },
      { kind: 'sequence', title: 'Half, then whole', prompt: 'Play E, then a half step up, then a whole step up from there.', notes: [E4, F4, G4], hint: 'E to F is a half step. F to G skips the black key F♯: a whole step.', success: 'Half then whole: you can feel the different sizes.' },
      { kind: 'choice', title: 'B to C', prompt: 'B to the next C: half step or whole step?', options: ['Half step', 'Whole step'], answer: 0, explain: 'Like E to F, there is no black key between B and C. They are the two places where white keys sit side by side.' },
    ],
  },
  {
    id: 'intervals',
    title: 'Intervals: the distance between notes',
    minutes: 5,
    summary: 'Seconds, thirds, fourths and fifths: how musicians name how far apart two notes are.',
    steps: [
      {
        kind: 'info', title: 'Count the letters',
        body: [
          'An interval is the distance between two notes, named by counting letter names including both ends. C up to D is a 2nd. C up to E is a 3rd. C up to G is a 5th.',
          'Intervals are the same idea as the steps and skips you read on the staff: a step is a 2nd, a skip is a 3rd.',
        ],
        visual: { type: 'keys', highlight: [C4, D4, E4, F4, G4], names: true },
      },
      { kind: 'note', title: 'A 3rd above C', prompt: 'Play the note a 3rd above middle C.', accept: [E4], hint: 'Count C (1), D (2), E (3).', success: 'E: a 3rd above C. Skips on the staff are 3rds.', hintKeys: [E4] },
      { kind: 'note', title: 'A 5th above C', prompt: 'Play the note a 5th above middle C.', accept: [G4], hint: 'C (1), D (2), E (3), F (4), G (5).', success: 'G: a 5th above C. This pair appears in nearly every chord and bass line.', hintKeys: [G4] },
      { kind: 'note', title: 'A 4th above G', prompt: 'Play the note a 4th above G.', accept: [C5], hint: 'G (1), A (2), B (3), C (4).', success: 'C: a 4th above G.', hintKeys: [C5] },
      { kind: 'choice', title: 'Name the interval', prompt: 'C up to A: which interval is that?', options: ['A 4th', 'A 5th', 'A 6th'], answer: 2, explain: 'Count C, D, E, F, G, A: six letters, so it is a 6th.', visual: { type: 'keys', highlight: [C4, A4], names: true } },
      { kind: 'sequence', title: 'Build from the bottom', prompt: 'Play C, then a 3rd above it, then a 5th above C.', notes: [C4, E4, G4], hint: 'C, then E, then G. Stacked together, these three notes are the C major chord.', success: 'Intervals stack up into chords. Next up: the sound of major and minor.' },
    ],
  },
  {
    id: 'major-minor',
    title: 'Major and minor: bright and dark',
    minutes: 4,
    summary: 'One half step changes a chord from cheerful to sad. Hear and play the difference.',
    steps: [
      {
        kind: 'info', title: 'The middle note decides',
        body: [
          'A major chord sounds bright and settled. A minor chord sounds darker and more thoughtful. The only difference between them is the middle note.',
          'Take C, E, G. Lower the E by a half step to E♭ and you get C minor: C, E♭, G.',
        ],
        visual: { type: 'keys', highlight: [C4, 63, E4, G4], names: true },
      },
      { kind: 'sequence', title: 'C major, one note at a time', prompt: 'Play C, E, G.', notes: [C4, E4, G4], hint: 'The three notes of the C major chord, one after another.', success: 'Bright and open: major.' },
      { kind: 'sequence', title: 'C minor, one note at a time', prompt: 'Now lower the middle note: play C, E♭, G.', notes: [C4, 63, G4], hint: 'E♭ is the black key just left of E.', success: 'Hear how it got darker? One half step makes the difference.' },
      { kind: 'choice', title: 'Which is minor?', prompt: 'Which set of notes is a minor chord?', options: ['C  E  G', 'C  E♭  G', 'C  F  G'], answer: 1, explain: 'The lowered third (E♭) makes it minor. C E G is major, and C F G is neither: it has no third at all.' },
      { kind: 'choice', title: 'What changed?', prompt: 'What is the difference between A major and A minor?', options: ['The top note moves', 'The middle note drops a half step', 'The bottom note moves'], answer: 1, explain: 'Every minor chord is its major chord with the middle note lowered a half step.' },
    ],
  },
  {
    id: 'chord-progressions',
    title: 'Chord progressions: chords that fit together',
    minutes: 5,
    summary: 'Why songs sound like they go somewhere, and the four chords behind a lot of them.',
    steps: [
      {
        kind: 'info', title: 'Home, away, and back',
        body: [
          'A chord progression is the chord pattern under a song. The first chord of a key feels like home. Other chords pull away from it and then back, which is what gives music its feeling of motion.',
          'In C major the home chord is C. The two most useful neighbours are F and G, and F, G and C together can already accompany hundreds of songs.',
        ],
      },
      { kind: 'chord', title: 'Home, away, home', prompt: 'Play the chords in order: C  F  G  C.', chords: [{ name: 'C', notes: [48, 52, 55] }, { name: 'F', notes: [53, 57, 60] }, { name: 'G', notes: [55, 59, 62] }, { name: 'C', notes: [48, 52, 55] }], hint: 'C = C E G, F = F A C, G = G B D.', success: 'C – F – G – C: the classic “home, away, tension, home”.' },
      { kind: 'choice', title: 'Which chord is home?', prompt: 'A song is in the key of C major. Which chord feels like home?', options: ['C', 'F', 'G'], answer: 0, explain: 'The chord named after the key is home. Songs usually start and end there.' },
      { kind: 'chord', title: 'The pop favourite', prompt: 'Play: C  G  Am  F.', chords: [{ name: 'C', notes: [48, 52, 55] }, { name: 'G', notes: [55, 59, 62] }, { name: 'Am', notes: [57, 60, 64] }, { name: 'F', notes: [53, 57, 60] }], hint: 'C = C E G, G = G B D, Am = A C E, F = F A C.', success: 'This four-chord loop sits underneath an enormous number of pop songs.' },
      { kind: 'choice', title: 'Why it works', prompt: 'Why do chord progressions feel like they “go somewhere”?', options: ['They get louder', 'Some chords feel unsettled and want to return home', 'The notes get higher'], answer: 1, explain: 'Chords like G create tension that is released when you come back to C. That pull is what you feel.' },
    ],
  },
];
