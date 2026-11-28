// New lessons for the "Read sheet music" track.
import type { Lesson } from './lessons';

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, B4 = 71, C5 = 72;
const qs = (ms: number[]) => ms.map((m) => ({ midi: m, len: 'q' as const }));

export const READ_LESSONS: Lesson[] = [
  {
    id: 'staff-basics',
    title: 'The staff: lines and spaces',
    minutes: 4,
    summary: 'The five lines every note sits on. No note names yet, only how to see where a note is.',
    steps: [
      {
        kind: 'info', title: 'Sheet music sits on a staff',
        body: ['Written music sits on five lines. Together they are called a staff.', 'The gaps between the lines are called spaces. So a staff has five lines and four spaces.'],
        visual: { type: 'diagram', name: 'staff-parts' },
      },
      {
        kind: 'info', title: 'Always count from the bottom',
        body: ['The lowest line is line 1, and the top one is line 5. Spaces are counted from the bottom too: the lowest space is space 1.'],
        visual: { type: 'diagram', name: 'staff-parts' },
      },
      { kind: 'choice', title: 'How many lines?', prompt: 'How many lines does a staff have?', options: ['3', '5', '8'], answer: 1, explain: 'Five lines, and four spaces between them.' },
      {
        kind: 'info', title: 'A note is an oval',
        body: ['Each oval is a note. A note is either ON a line, with the line going through it, or IN a space, sitting between two lines.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 64, len: 'q' }, { midi: 65, len: 'q' }] }], names: false },
      },
      { kind: 'choice', title: 'Line or space?', prompt: 'Is this note on a line or in a space?', visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 64, len: 'w' }] }], names: false }, options: ['On a line', 'In a space'], answer: 0, explain: 'The line goes right through this note, so it is on a line (the bottom line).' },
      { kind: 'choice', title: 'Line or space?', prompt: 'Is this note on a line or in a space?', visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 65, len: 'w' }] }], names: false }, options: ['On a line', 'In a space'], answer: 1, explain: 'This note sits in the gap above the bottom line, so it is in a space.' },
      { kind: 'choice', title: 'Line or space?', prompt: 'Is this note on a line or in a space?', visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 67, len: 'w' }] }], names: false }, options: ['On a line', 'In a space'], answer: 0, explain: 'The line goes through the middle of this note: on a line (line 2).' },
      { kind: 'choice', title: 'Line or space?', prompt: 'Is this note on a line or in a space?', visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 69, len: 'w' }] }], names: false }, options: ['On a line', 'In a space'], answer: 1, explain: 'This note sits between line 2 and line 3: in a space.' },
      {
        kind: 'info', title: 'Higher on the page means higher sound',
        body: ['The higher a note is on the staff, the higher it sounds, and the further to the right it is on a piano. Lower on the staff means lower sound and further left.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [64, 65, 67, 69, 71].map((m) => ({ midi: m, len: 'q' as const })) }], names: false },
      },
      { kind: 'choice', title: 'Up the page', prompt: 'A note is higher on the staff than the one before it. On the piano it is…', options: ['Further left', 'Further right', 'The same key'], answer: 1, explain: 'Higher on the page means higher in sound, and higher notes are to the right on the piano.' },
    ],
  },
  {
    id: 'clef-basics',
    title: 'The clef: the sign at the start',
    minutes: 4,
    summary: 'What the curly sign at the start of every staff is, and why there are two.',
    steps: [
      {
        kind: 'info', title: 'The sign at the start is called a clef',
        body: ['Look at the very start of a staff. There is a curly sign there. It is called a clef (say “kleff”).', 'You never play it. It is not a note.'],
        visual: { type: 'diagram', name: 'treble-clef' },
      },
      {
        kind: 'info', title: 'What a clef does',
        body: ['On its own, five lines do not say which keys to press. The clef is what tells you. It works like the legend on a map: it says what the lines and spaces mean.', 'Different clef, different notes, same five lines.'],
      },
      { kind: 'choice', title: 'Do you play it?', prompt: 'Do you play the clef?', options: ['Yes, it is the first note', 'No, it tells you what the lines mean'], answer: 1, explain: 'A clef is a label, like a map legend. Only the ovals are notes.' },
      {
        kind: 'info', title: 'Piano music has two clefs',
        body: ['The curly one you have been looking at is the treble clef. “Treble” just means high. It is used for the higher notes, usually played with your right hand.'],
        visual: { type: 'diagram', name: 'treble-clef' },
      },
      {
        kind: 'info', title: 'The other one is the bass clef',
        body: ['The second clef looks like a backwards C with two dots. It is called the bass clef. “Bass” means low. It is used for the lower notes, usually played with your left hand.'],
        visual: { type: 'diagram', name: 'bass-clef' },
      },
      { kind: 'choice', title: 'Which clef is this?', prompt: 'Which clef is this?', visual: { type: 'diagram', name: 'treble-clef' }, options: ['Treble clef', 'Bass clef'], answer: 0, explain: 'The curly one is the treble clef: high notes, right hand.' },
      { kind: 'choice', title: 'And this one?', prompt: 'Which clef is this?', visual: { type: 'diagram', name: 'bass-clef' }, options: ['Treble clef', 'Bass clef'], answer: 1, explain: 'The backwards C with two dots is the bass clef: low notes, left hand.' },
      { kind: 'choice', title: 'Which hand?', prompt: 'You see a staff with a bass clef. Which hand usually plays it?', options: ['Right hand', 'Left hand'], answer: 1, explain: 'Bass means low, and low notes are on the left of the piano, so the left hand usually plays them.' },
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
