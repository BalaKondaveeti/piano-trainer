// New lessons for the "Read sheet music" track.
import type { Lesson } from './lessons';

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, B4 = 71, C5 = 72;
const qs = (ms: number[]) => ms.map((m) => ({ midi: m, len: 'q' as const }));

export const READ_LESSONS: Lesson[] = [
  {
    id: 'sheet-basics',
    title: 'Sheet music from zero: the signs on the page',
    minutes: 5,
    summary: 'What the staff, the clef, a note and a ledger line actually are, in plain words, before any note names.',
    steps: [
      {
        kind: 'info', title: 'Sheet music is a map',
        body: [
          'Written music tells you two things for every sound: which key to press, and for how long. It does that with a small set of signs. Each sign always means the same thing, like the symbols on a map.',
          'You do not need to learn them all at once. This lesson names only the signs you will see in the next lessons, one by one.',
        ],
      },
      {
        kind: 'info', title: 'The staff: five lines',
        body: [
          'The staff is the five horizontal lines that the music sits on. Think of it as a ladder with five rungs.',
          'A note is the oval dot. It either sits on a line or in a gap between two lines (a space). The higher the note is on the ladder, the higher the sound, and the further to the right it is on the piano.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([E4, G4, B4, D4 + 12, F4 + 12]) }], names: false },
      },
      {
        kind: 'info', title: 'The clef: the curly sign at the start',
        body: [
          'The curly sign at the far left of every staff is called a clef (say “kleff”). It is not a note and you never play it. It is a label that tells you which notes the lines stand for, like the legend on a map. Without it, the same five lines could mean any notes at all.',
          'Piano music uses two clefs. The curly one is the treble clef: “treble” just means high, so it is for the higher notes, usually your right hand. The other looks like a backwards C with two dots, and it is called the bass clef: “bass” means low, so it is for the lower notes, usually your left hand.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([E4, G4]) }, { clef: 'bass', notes: qs([48, 43]) }], names: false },
      },
      { kind: 'choice', title: 'What does a clef do?', prompt: 'What is a clef?', options: ['A note you play', 'A label that says which notes the lines stand for', 'A sign for how fast to play'], answer: 1, explain: 'A clef is not played. It tells you what the lines and spaces mean, like a map legend.' },
      { kind: 'choice', title: 'Which hand?', prompt: 'The treble clef is for high notes. Which hand usually reads it?', options: ['Right hand', 'Left hand'], answer: 0, explain: 'High notes are on the right of the piano, so the right hand usually reads the treble clef. The left hand usually reads the bass clef.' },
      {
        kind: 'info', title: 'A ledger line is a short extra line',
        body: [
          'When a note is too high or too low for the five lines, music adds a tiny extra line just for that note. It is called a ledger line. You will meet one straight away: middle C hangs from a ledger line below the treble staff.',
          'Two more things you will see, which you can ignore for now. The vertical lines cutting across the staff are bar lines: they split the music into small chunks called bars to make it easier to count. The two numbers stacked at the start (like 4/4) are the time signature, which is about counting. Both have their own lesson later.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: C4, len: 'w' }] }], names: false },
      },
      { kind: 'choice', title: 'Going up', prompt: 'A note is higher on the staff than another one. On the piano it is…', options: ['Further left (lower)', 'Further right (higher)', 'Exactly the same key'], answer: 1, explain: 'Higher on the staff means a higher sound, so further right on the piano.' },
    ],
  },
  {
    id: 'grand-staff',
    title: 'The grand staff: two hands, two staves',
    minutes: 5,
    summary: 'How the treble and bass staves fit together, and where middle C lives between them.',
    steps: [
      {
        kind: 'info', title: 'Two staves joined by a brace',
        body: [
          'Piano music uses two staves joined by a curly brace. The top one has the treble clef and is usually read by your right hand. The bottom one has the bass clef and is usually read by your left.',
          'Read them the way you read a page: both at once, left to right, with notes that line up vertically played at the same time.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([E4, G4, C5, G4]) }, { clef: 'bass', notes: qs([48, 43, 48, 43]) }], names: false },
      },
      {
        kind: 'info', title: 'Middle C joins the two staves',
        body: [
          'Imagine one very tall staff of eleven lines with a gap in the middle. Middle C sits right in that gap, on a short ledger line, and it can be written on either staff.',
          'Notes just above it belong to the treble staff, notes just below it belong to the bass staff. That is why the two staves feel like one long ladder.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([C4, D4, E4]) }, { clef: 'bass', notes: qs([55, 53, 52]) }], names: true },
      },
      { kind: 'choice', title: 'Which hand?', prompt: 'A note is written low on the bass staff. Which hand usually plays it?', options: ['Right hand', 'Left hand'], answer: 1, explain: 'Low notes live on the bass staff, and the left hand usually covers them. Pieces can cross over, but this is the starting rule.' },
      { kind: 'note', title: 'A bass note', prompt: 'Play this note.', accept: [48], visual: { type: 'staff', staves: [{ clef: 'bass', notes: [{ midi: 48, len: 'w' }] }] },
        hint: 'Second space of the bass staff: spaces go A C E G, so it is C. This is the C below middle C.', success: 'C3, the C an octave below middle C.', hintKeys: [48] },
      { kind: 'note', title: 'A treble note', prompt: 'Play this note.', accept: [C5], visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: C5, len: 'w' }] }] },
        hint: 'Third space of the treble staff: spaces go F A C E, so it is C. This is the C above middle C.', success: 'C5, the next C up from middle C.', hintKeys: [C5] },
      { kind: 'sequence', title: 'Down to middle C', prompt: 'Play these notes in order. The last one is middle C, on its ledger line.', notes: [E4, D4, C4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([E4, D4, C4]) }] },
        hint: 'E is on the bottom line, D is just below it (under the staff), and middle C hangs on its own little line.', success: 'Middle C: the note that joins the two staves.' },
    ],
  },
  {
    id: 'read-and-play',
    title: 'Reading a real piece: a routine that works',
    minutes: 5,
    summary: 'What to look at before you play a single note, and how to keep your eyes ahead.',
    steps: [
      {
        kind: 'info', title: 'Look before you play',
        body: [
          'Before you play, spend ten seconds scanning: the time signature (how many beats in a bar), the key signature (any sharps or flats), the tempo, and the hardest-looking bar.',
          'That small habit prevents most wrong notes. You are making a plan instead of discovering the piece mid-performance.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', timeSig: '3/4', notes: qs([G4, A4, B4]) }], key: 'G', names: false },
      },
      { kind: 'choice', title: 'What does 3/4 tell you?', prompt: 'A piece starts with 3/4. What do you count?', options: ['1 2 3 4', '1 2 3', '1 2'], answer: 1, explain: 'The top number is the beats per bar. In 3/4 you count 1 2 3, over and over, with a little extra weight on beat 1.' },
      {
        kind: 'info', title: 'Eyes ahead of your hands',
        body: [
          'Fluent readers look one or two beats ahead of the note they are playing. If your eyes are on the note you are pressing right now, you are always late for the next one.',
          'Practise it by playing slowly and deliberately looking at the next bar while your fingers finish the current one. Follow mode in this app is a good way to train this: the notes arrive on screen before you need them.',
        ],
      },
      { kind: 'sequence', title: 'Read a phrase', prompt: 'Play this phrase. Say the first note’s name, then read by shape.', notes: [E4, E4, F4, G4, G4, F4, E4, D4],
        visual: { type: 'staff', staves: [{ clef: 'treble', timeSig: '4/4', notes: qs([E4, E4, F4, G4, G4, F4, E4, D4]) }] },
        hint: 'Start on E and repeat it. Then step up to F and G, repeat G, and step back down F, E, D.', success: 'That is the start of Ode to Joy, read straight from the staff.' },
      { kind: 'rhythm', title: 'Read the rhythm', prompt: 'Tap: quarter, quarter, half. Count “1 2 3 4” in your head.', bpm: 72, beatsPerBar: 4, pattern: [{ dur: 1 }, { dur: 1 }, { dur: 2 }], success: 'Rhythm first, then pitch: another good habit for reading new music.' },
      { kind: 'choice', title: 'Where do your eyes go?', prompt: 'While you play the notes of bar 1, where should your eyes be?', options: ['On your hands', 'On bar 2, just ahead', 'On the first note'], answer: 1, explain: 'Looking slightly ahead gives your brain time to plan the next notes before your fingers need them.' },
    ],
  },
];
