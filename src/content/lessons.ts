// The theory lessons: only what helps you play. Each lesson is a handful of short steps, most of them
// answered on the keyboard (your piano, the computer keyboard, or the on-screen keys).

export type NoteLen = 'w' | 'h' | 'q' | '8';
export interface StaffNote { midi: number; len?: NoteLen; rest?: boolean }
export interface StaffSpec { clef: 'treble' | 'bass'; notes: StaffNote[]; timeSig?: string }

export type Visual =
  | { type: 'staff'; staves: StaffSpec[]; key?: string; names?: boolean }
  | { type: 'keys'; highlight?: number[]; names?: boolean };

interface Base { title: string; visual?: Visual; range?: [number, number] }

export interface InfoStep extends Base { kind: 'info'; body: string[] }
export interface NoteStep extends Base {
  kind: 'note'; prompt: string; accept: number[]; pitchClass?: boolean; hint?: string; success?: string; hintKeys?: number[];
}
export interface SequenceStep extends Base {
  kind: 'sequence'; prompt: string; notes: number[]; pitchClass?: boolean; hint?: string; success?: string; fingers?: number[];
}
export interface ChordStep extends Base {
  kind: 'chord'; prompt: string; chords: { name: string; notes: number[] }[]; hint?: string; success?: string;
}
export interface RhythmStep extends Base {
  kind: 'rhythm'; prompt: string; bpm: number; beatsPerBar: number; pattern: { dur: number; rest?: boolean }[]; success?: string;
}
export interface ChoiceStep extends Base {
  kind: 'choice'; prompt: string; options: string[]; answer: number; explain: string;
}
export type Step = InfoStep | NoteStep | SequenceStep | ChordStep | RhythmStep | ChoiceStep;

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  summary: string;
  steps: Step[];
}

export const DEFAULT_RANGE: [number, number] = [48, 83]; // C3 .. B5

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, B4 = 71;
const q = (n = 1): { dur: number; rest?: boolean }[] => Array.from({ length: n }, () => ({ dur: 1 }));

const CORE_LESSONS: Lesson[] = [
  {
    id: 'find-notes',
    title: 'Finding notes on the keyboard',
    minutes: 4,
    summary: 'Black keys come in twos and threes. Use them as landmarks and you can find any note.',
    steps: [
      {
        kind: 'info', title: 'Landmarks, not labels',
        body: [
          'Piano keys only use seven letter names, A to G, repeating over and over. You never need to count: the black keys give you landmarks.',
          'They come in groups of two and groups of three. The white key just left of every group of two is a C.',
        ],
        visual: { type: 'keys', highlight: [48, 60, 72], names: false },
      },
      { kind: 'note', title: 'Find a C', prompt: 'Play any C: the white key just left of a pair of black keys.', accept: [C4], pitchClass: true,
        hint: 'Look for two black keys side by side, then take the white key on their left.', success: 'That is a C. There is one at the left of every pair of black keys.', hintKeys: [48, 60, 72] },
      { kind: 'note', title: 'Find an F', prompt: 'Now play any F: the white key just left of a group of three black keys.', accept: [F4], pitchClass: true,
        hint: 'Find a group of three black keys; F is the white key to their left.', success: 'F is the landmark for the three-key groups.', hintKeys: [53, 65, 77] },
      {
        kind: 'info', title: 'Counting up the white keys',
        body: ['From C the white keys go C, D, E, F, G, A, B and then C again. D sits between the pair of black keys, E is just right of them. G, A and B live inside the group of three.'],
        visual: { type: 'keys', highlight: [60, 62, 64, 65, 67, 69, 71, 72], names: true },
      },
      {
        kind: 'info', title: 'Which C is middle C?',
        body: [
          'Every C looks the same, so how do you know which one is “middle”? It is simply the C closest to the centre of your piano. On a full 88-key piano like your Yamaha, count the C keys from the left end: the fourth one is middle C.',
          'On the screen keyboard in these lessons, middle C always has a red arrow above it and every C is labelled (C3, C4, C5). Middle C is C4. Your right thumb will live here for your first songs.',
        ],
        visual: { type: 'keys', highlight: [C4], names: false },
      },
      { kind: 'note', title: 'Middle C', prompt: 'Play middle C: the key under the red arrow on screen, or the fourth C from the left end of your piano.', accept: [C4],
        hint: 'Find the red arrow labelled MIDDLE C. On a real 88-key piano count the Cs from the left end: 1, 2, 3, then 4: that one.', success: 'Middle C is called C4. Your right thumb will live here for your first songs.', hintKeys: [C4] },
      { kind: 'sequence', title: 'Walk up', prompt: 'Play C D E F G, going up one white key at a time.', notes: [C4, D4, E4, F4, G4], fingers: [1, 2, 3, 4, 5],
        hint: 'Start on middle C and move right, always to the next white key.', success: 'That is a five-finger position: one finger per note.' },
      { kind: 'choice', title: 'Quick check', prompt: 'Which white key sits between the two black keys of a pair?', options: ['C', 'D', 'E'], answer: 1, explain: 'D is in the middle of the pair. C is on the left and E on the right.', visual: { type: 'keys', highlight: [], names: false } },
    ],
  },
  {
    id: 'treble-staff',
    title: 'Reading the treble staff',
    minutes: 5,
    summary: 'Start from two notes you can always find, then count outward. No memorising yet.',
    steps: [
      {
        kind: 'info', title: 'Higher on the page, higher on the piano',
        body: [
          'Music is written on five lines called a staff. Each note sits either on a line or in a space between lines.',
          'The only rule to start with: the higher a note is on the staff, the further right it is on the piano. Notes that climb the page climb the keyboard.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [C4, D4, E4, F4, G4].map((m) => ({ midi: m, len: 'q' as const })) }], names: false },
      },
      {
        kind: 'info', title: 'The treble clef points out one note: G',
        body: [
          'Remember: the treble clef is the curly sign at the start, and it tells you what the lines mean. Look at its curl: it winds around the second line from the bottom. That is the clef saying “this line is G”.',
          'So a note drawn on that line is G. That is your first anchor: one note you can always find, and you work out the rest from it.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: G4, len: 'w' }] }], names: true },
      },
      {
        kind: 'info', title: 'Your second anchor: middle C',
        body: [
          'Middle C is the note that sits just below the staff, on its own little extra line. That extra line is called a ledger line.',
          'Two anchors are enough for now: middle C below the staff, and G on the clef’s line. You can work out the others by counting from them.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: C4, len: 'w' }] }], names: true },
      },
      { kind: 'note', title: 'Anchor: middle C', prompt: 'Play this note.', accept: [C4], visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: C4, len: 'w' }] }] },
        hint: 'It hangs on its own little line under the staff: middle C. On screen, look for the red arrow.', success: 'Middle C: hanging below the staff.', hintKeys: [C4] },
      { kind: 'note', title: 'Anchor: G', prompt: 'Play this note.', accept: [G4], visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: G4, len: 'w' }] }] },
        hint: 'It is on the second line from the bottom, where the clef curls. That is G. From middle C it is five white keys up.', success: 'G: the clef’s own line.', hintKeys: [G4] },
      {
        kind: 'info', title: 'Count from an anchor',
        body: [
          'Notes next to each other on the staff are next-door white keys. From G, the next note up sits in the space just above the line: that is A. The line above that is B.',
          'Line, space, line, space: each step on the page is one white key on the piano.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [G4, A4, B4].map((m) => ({ midi: m, len: 'q' as const })) }], names: true },
      },
      { kind: 'note', title: 'One step up from G', prompt: 'Play this note.', accept: [A4], visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: A4, len: 'w' }] }] },
        hint: 'It is in the space just above the G line. One white key up from G is A.', success: 'A: the next white key after G.', hintKeys: [A4] },
      { kind: 'sequence', title: 'Read three steps', prompt: 'Play these notes in order: start on middle C and step up.', notes: [C4, D4, E4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [C4, D4, E4].map((m) => ({ midi: m, len: 'q' as const })) }] },
        hint: 'C is the note under the staff, D is just below the bottom line, and E sits on the bottom line. Each is the next white key.', success: 'You just read a tiny melody.' },
      {
        kind: 'info', title: 'Optional shortcut for later',
        body: [
          'Many people memorise the lines as E G B D F (Every Good Boy Does Fine) and the spaces as F A C E (they spell FACE). It helps, but you do not need it yet: counting from your two anchors works fine, and the shortcut sticks naturally with practice.',
        ],
      },
      { kind: 'sequence', title: 'Read a short phrase', prompt: 'Play these notes in order.', notes: [G4, A4, B4, A4, G4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [G4, A4, B4, A4, G4].map((m) => ({ midi: m, len: 'q' as const })) }] },
        hint: 'Start on the clef’s line (G). Step up to A, up to B, then back down to A and G.', success: 'You read that melody from the staff.' },
    ],
  },
  {
    id: 'bass-staff',
    title: 'Reading the bass staff',
    minutes: 5,
    summary: 'The staff your left hand reads: same five lines, different names.',
    steps: [
      {
        kind: 'info', title: 'The bass clef: the same five lines, lower notes',
        body: [
          'Remember: a clef is the sign at the start that tells you what the lines mean. The bass clef looks like a backwards C with two dots, and “bass” means low. It is for the low notes, usually played by your left hand.',
          'The same five lines now stand for different, lower notes. The two dots of the clef sit on either side of the fourth line from the bottom, and that line is F. That is your anchor in the bass staff.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'bass', notes: [{ midi: 53, len: 'w' }] }], names: true },
      },
      {
        kind: 'info', title: 'Count from F',
        body: [
          'Just like on the treble staff, notes next to each other on the page are next-door white keys. From F (the line between the dots), the space above is G and the line above that is A. The space below F is E and the line below is D.',
          'You can find any bass note by counting from that one anchor. Memory phrases exist, but you do not need them yet.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'bass', notes: [50, 52, 53, 55, 57].map((m) => ({ midi: m, len: 'q' as const })) }], names: true },
      },
      {
        kind: 'info', title: 'Middle C sits between the two staves',
        body: ['Written on a ledger line above the bass staff, middle C is the same key as the one on a ledger line below the treble staff. The two staves together are called the grand staff.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: C4, len: 'w' }] }, { clef: 'bass', notes: [{ midi: C4, len: 'w' }] }], names: false },
      },
      { kind: 'note', title: 'Read a line note', prompt: 'Play this note.', accept: [53], visual: { type: 'staff', staves: [{ clef: 'bass', notes: [{ midi: 53, len: 'w' }] }] },
        hint: 'It is on the fourth line from the bottom, between the clef\'s two dots. That is F.', success: 'F3, the clef\'s own line.', hintKeys: [53] },
      { kind: 'note', title: 'Read a space note', prompt: 'Play this note.', accept: [48], visual: { type: 'staff', staves: [{ clef: 'bass', notes: [{ midi: 48, len: 'w' }] }] },
        hint: 'Second space from the bottom. Spaces go A C E G, so the second is C.', success: 'C3, the C below middle C.', hintKeys: [48] },
      { kind: 'note', title: 'Top of the bass staff', prompt: 'Play this note.', accept: [57], visual: { type: 'staff', staves: [{ clef: 'bass', notes: [{ midi: 57, len: 'w' }] }] },
        hint: 'The top line is A (Good Boys Do Fine Always).', success: 'A3.', hintKeys: [57] },
      { kind: 'sequence', title: 'A left-hand phrase', prompt: 'Play these notes in order.', notes: [48, 50, 52, 53, 55],
        visual: { type: 'staff', staves: [{ clef: 'bass', notes: [48, 50, 52, 53, 55].map((m) => ({ midi: m, len: 'q' as const })) }] },
        hint: 'C D E F G again, but an octave below middle C.', success: 'Same shape as your right-hand five-finger position, one octave lower.' },
    ],
  },
  {
    id: 'note-lengths',
    title: 'How long is each note?',
    minutes: 5,
    summary: 'Whole, half, quarter and eighth notes, and how to tap them in time.',
    steps: [
      {
        kind: 'info', title: 'Notes share out the beat',
        body: [
          'Music has a steady pulse, like a ticking clock or your footsteps. Each tick is called a beat. You can tap your foot to it.',
          'The shape of a note tells you how many beats to hold it for. A quarter note gets one beat. A half note gets two, a whole note four, and an eighth note half a beat. Count steadily and let the notes fit in: "1 2 3 4".',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: B4, len: 'w' }, { midi: B4, len: 'h' }, { midi: B4, len: 'q' }, { midi: B4, len: '8' }, { midi: B4, len: '8' }] }] },
      },
      { kind: 'rhythm', title: 'Quarter notes', prompt: 'Listen to the four clicks, then tap on every beat. Use the button, the space bar or any key.', bpm: 72, beatsPerBar: 4, pattern: q(4), success: 'Steady quarter notes: the foundation of almost every song.' },
      { kind: 'rhythm', title: 'Half notes and quarters', prompt: 'Tap only when a new note starts: two beats, then two quarters.', bpm: 72, beatsPerBar: 4, pattern: [{ dur: 2 }, { dur: 1 }, { dur: 1 }], success: 'The half note lasts two beats, so nothing to tap on beat 2.' },
      { kind: 'rhythm', title: 'Eighth notes', prompt: 'Two taps per beat now: tap "1-and 2-and".', bpm: 60, beatsPerBar: 4, pattern: [{ dur: 0.5 }, { dur: 0.5 }, { dur: 0.5 }, { dur: 0.5 }, { dur: 1 }, { dur: 1 }], success: 'Eighth notes are quick: two to a beat.' },
      { kind: 'choice', title: 'Quick check', prompt: 'How many beats does a half note get?', options: ['1', '2', '4'], answer: 1, explain: 'A half note gets two beats: half of a whole note\'s four.' },
      { kind: 'choice', title: 'A dot adds half', prompt: 'A dot after a note makes it half as long again. How many beats is a dotted half note?', options: ['2', '3', '4'], answer: 1, explain: 'A half note is 2 beats, plus half of that (1) makes 3 beats. You will see this at the end of Minuet bars.',
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: B4, len: 'h' }] }] } },
    ],
  },
  {
    id: 'rests-time',
    title: 'Rests and time signatures',
    minutes: 4,
    summary: 'Silence counts too. And what the two numbers at the start of a piece mean.',
    steps: [
      {
        kind: 'info', title: 'Rests are silent notes',
        body: ['Every note length has a matching rest: it lasts as long, and you play nothing. Keep counting through it, because the music keeps going.', 'The two numbers at the start of a piece are the time signature. The top number is how many beats are in each bar; the bottom says which note gets one beat. 4/4 means four quarter-note beats per bar. 3/4 means three.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', timeSig: '4/4', notes: [{ midi: B4, len: 'q' }, { midi: B4, len: 'q' }, { midi: B4, len: 'q', rest: true }, { midi: B4, len: 'q' }] }] },
      },
      { kind: 'choice', title: 'Beats per bar', prompt: 'How many beats are there in a bar of 3/4?', options: ['2', '3', '4'], answer: 1, explain: 'The top number is the beats per bar: three. Minuet in G is in 3/4: "1 2 3, 1 2 3".' },
      { kind: 'rhythm', title: 'Tap around a rest', prompt: 'Tap beats 1, 2 and 4. Stay silent on beat 3.', bpm: 72, beatsPerBar: 4, pattern: [{ dur: 1 }, { dur: 1 }, { dur: 1, rest: true }, { dur: 1 }], success: 'The silence on beat 3 is part of the rhythm.' },
      { kind: 'rhythm', title: 'Counting in three', prompt: 'Tap beat 1 of each bar, over two bars of 3/4. Count "1 2 3" in your head.', bpm: 84, beatsPerBar: 3, pattern: [{ dur: 3 }, { dur: 3 }], success: 'A dotted half note fills a whole bar of 3/4.' },
      { kind: 'rhythm', title: 'A little groove', prompt: 'Tap: quarter, quarter, two eighths, quarter.', bpm: 66, beatsPerBar: 4, pattern: [{ dur: 1 }, { dur: 1 }, { dur: 0.5 }, { dur: 0.5 }, { dur: 1 }], success: 'You can now read most of the rhythms in your first songs.' },
    ],
  },
  {
    id: 'steps-skips',
    title: 'Steps and skips',
    minutes: 4,
    summary: 'Read the shape of a melody instead of naming every note.',
    steps: [
      {
        kind: 'info', title: 'Read distances, not names',
        body: ['Fast readers do not name every note. They notice how the next note relates to the last one. Line to the next space is a step. Line to the next line (skipping one) is a skip. The same note again is a repeat.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [E4, F4, G4, B4, G4, G4].map((m) => ({ midi: m, len: 'q' as const })) }], names: false },
      },
      { kind: 'sequence', title: 'Steps up', prompt: 'Play these three notes. Each one is a step above the last.', notes: [C4, D4, E4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [C4, D4, E4].map((m) => ({ midi: m, len: 'q' as const })) }] }, hint: 'Next white key each time.', success: 'Steps: neighbouring white keys.' },
      { kind: 'sequence', title: 'Skips up', prompt: 'Now each note is a skip: miss out one white key.', notes: [C4, E4, G4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [C4, E4, G4].map((m) => ({ midi: m, len: 'q' as const })) }] }, hint: 'C, skip D, E, skip F, G. Line-to-line or space-to-space on the staff.', success: 'Skips: line to line. Together they make a C chord.' },
      { kind: 'choice', title: 'Step or skip?', prompt: 'On the staff: E to G. Is that a step or a skip?', options: ['A step', 'A skip', 'A repeat'], answer: 1, explain: 'E is on the bottom line and G on the second line: one line to the next line is a skip over F.',
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [E4, G4].map((m) => ({ midi: m, len: 'q' as const })) }] } },
      { kind: 'sequence', title: 'Read by shape', prompt: 'Start on G. Then: step down, step down, skip up, repeat.', notes: [G4, F4, E4, G4, G4],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [G4, F4, E4, G4, G4].map((m) => ({ midi: m, len: 'q' as const })) }] }, hint: 'G, F, E (steps down), then skip up to G and play G again.', success: 'You read that by distances. This is how reading becomes quick.' },
    ],
  },
  {
    id: 'accidentals',
    title: 'Sharps, flats and key signatures',
    minutes: 5,
    summary: 'The black keys, what the symbols mean, and why some songs start with a few of them.',
    steps: [
      {
        kind: 'info', title: 'Sharp, flat, natural',
        body: ['A sharp (♯) raises a note to the very next key on the right, black or white. A flat (♭) lowers it to the very next key on the left. A natural (♮) cancels a sharp or flat.', 'Most black keys have two names: the black key between C and D is C♯ and also D♭.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 61, len: 'q' }, { midi: 66, len: 'q' }] }], key: 'C', names: false },
      },
      { kind: 'note', title: 'Play a sharp', prompt: 'Play C♯: the black key just right of C.', accept: [61], pitchClass: true, hint: 'The black key directly to the right of C, between C and D.', success: 'C♯, one key up from C.', hintKeys: [61, 73] },
      { kind: 'note', title: 'Play a flat', prompt: 'Play B♭: the black key just left of B.', accept: [70], pitchClass: true, hint: 'The black key directly to the left of B.', success: 'B♭, one key down from B.', hintKeys: [58, 70] },
      {
        kind: 'info', title: 'Key signatures',
        body: ['Instead of writing a sharp every time, the music puts the sharps or flats at the start, right after the clef. That is the key signature, and it applies to every note of that name, in every octave, for the whole piece.', 'One sharp (F♯) is the key of G major. One flat (B♭) is the key of F major. Minuet in G has F♯ in its key signature.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 67, len: 'q' }, { midi: 66, len: 'q' }, { midi: 67, len: 'q' }] }], key: 'G', names: true },
      },
      { kind: 'note', title: 'Read with the key', prompt: 'The key signature has one sharp (F♯). Play this note.', accept: [78], pitchClass: false,
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: [{ midi: 78, len: 'w' }] }], key: 'G' }, hint: 'The note is on the top line: F. The key signature says every F is sharp, so play the black key.', success: 'F♯, with no sharp sign beside the note.', hintKeys: [78] },
      { kind: 'choice', title: 'Quick check', prompt: 'A key signature shows one flat, B♭. What happens to every B you see?', options: ['It stays B', 'It is played as B♭', 'It is played as B♯'], answer: 1, explain: 'The key signature applies to every note of that name, for the whole piece, unless a natural sign cancels it for a bar.' },
    ],
  },
  {
    id: 'scales',
    title: 'Major scales and five-finger positions',
    minutes: 6,
    summary: 'The pattern behind most melodies, in C, G and F, and how to place your hand.',
    steps: [
      {
        kind: 'info', title: 'A five-finger position',
        body: ['Rest your right hand on five neighbouring white keys, one finger on each: thumb is 1 and little finger is 5. That is a five-finger position, and it is how your first songs are played.', 'From C: thumb on C, then D, E, F, and little finger on G.'],
        visual: { type: 'keys', highlight: [60, 62, 64, 65, 67], names: true },
      },
      { kind: 'sequence', title: 'C position', prompt: 'Play C D E F G with fingers 1 2 3 4 5, then stop.', notes: [60, 62, 64, 65, 67], fingers: [1, 2, 3, 4, 5], hint: 'Thumb on middle C.', success: 'C major five-finger position.' },
      {
        kind: 'info', title: 'What makes a major scale',
        body: ['A major scale climbs by a pattern of whole steps (two keys) and half steps (the very next key): whole, whole, half, whole, whole, whole, half. Start on C and the pattern uses only white keys.', 'Start anywhere else and the pattern needs some black keys. That is where sharps and flats in key signatures come from.'],
        visual: { type: 'keys', highlight: [60, 62, 64, 65, 67, 69, 71, 72], names: true },
      },
      { kind: 'sequence', title: 'C major scale', prompt: 'Play the whole C major scale, C up to the next C.', notes: [60, 62, 64, 65, 67, 69, 71, 72], hint: 'All white keys from middle C up to the next C. Thumb passes under after the third finger.', success: 'C major: the template for everything else.' },
      { kind: 'sequence', title: 'G position', prompt: 'Move to G major: G A B C D, thumb on G.', notes: [67, 69, 71, 72, 74], fingers: [1, 2, 3, 4, 5], hint: 'Five white keys starting on G.', success: 'G major five-finger position. Its scale will need one black key.' },
      { kind: 'sequence', title: 'G major scale', prompt: 'Play the G major scale: G A B C D E F♯ G.', notes: [67, 69, 71, 72, 74, 76, 78, 79], hint: 'Same pattern as before, so the seventh note is the black key F♯ (just left of G).', success: 'One sharp: F♯, exactly what the key signature of G major says.' },
      { kind: 'sequence', title: 'F position', prompt: 'And F major: F G A B♭ C. Thumb on F, and the fourth finger plays a black key.', notes: [65, 67, 69, 70, 72], fingers: [1, 2, 3, 4, 5], hint: 'The fourth note is B♭, the black key just left of B.', success: 'F major has one flat, B♭. That matches its key signature.' },
      { kind: 'sequence', title: 'F major scale', prompt: 'Now the F major scale: F G A B♭ C D E F.', notes: [65, 67, 69, 70, 72, 74, 76, 77], hint: 'Same pattern again. Only the fourth note is a black key.', success: 'You now know three major scales and the logic behind all of them.' },
    ],
  },
  {
    id: 'triads',
    title: 'Triads and the chords I, IV, V and vi',
    minutes: 6,
    summary: 'Three-note chords, and the four that power thousands of songs. Played with your left hand.',
    steps: [
      {
        kind: 'info', title: 'A triad is three notes, skipping',
        body: ['A triad stacks three notes by skipping: a starting note (the root), the note two steps above it, and the note two steps above that. Starting on C that gives C, E, G.', 'In a major triad the gap from root to the middle note is four half steps, and from there to the top is three. A minor triad swaps them, giving it a darker sound.'],
        visual: { type: 'keys', highlight: [48, 52, 55], names: true },
      },
      { kind: 'chord', title: 'C major chord', prompt: 'Play C, E and G together with your left hand (fingers 5, 3, 1).', chords: [{ name: 'C', notes: [48, 52, 55] }], hint: 'C, E, G: keys one skip apart.', success: 'C major: the "I" chord in the key of C.' },
      {
        kind: 'info', title: 'I, IV, V and vi',
        body: ['Number the notes of the scale 1 to 7 and build a triad on each. In C major the useful ones are I (C), IV (F), V (G) and vi (A minor, written Am). Add them in order and you can accompany an enormous number of songs.', 'Roman numerals are capital for major chords and lowercase for minor ones, so vi is the minor chord.'],
        visual: { type: 'keys', highlight: [53, 57, 60], names: true },
      },
      { kind: 'chord', title: 'F major chord', prompt: 'Play F, A and C together: the IV chord.', chords: [{ name: 'F', notes: [53, 57, 60] }], hint: 'F A C, with the left hand over to the right of the first chord.', success: 'F major, the IV chord.' },
      { kind: 'chord', title: 'G major chord', prompt: 'Play G, B and D together: the V chord.', chords: [{ name: 'G', notes: [55, 59, 62] }], hint: 'G B D: one white key up from the F chord.', success: 'G major, the V chord. It wants to go home to C.' },
      { kind: 'chord', title: 'A minor chord', prompt: 'Play A, C and E together: the vi chord.', chords: [{ name: 'Am', notes: [57, 60, 64] }], hint: 'A C E. Compare it with C major: it shares two of the notes.', success: 'A minor: softer, more wistful.' },
      { kind: 'chord', title: 'A chord progression', prompt: 'Play the chords in order: C, F, G, C.', chords: [{ name: 'C', notes: [48, 52, 55] }, { name: 'F', notes: [53, 57, 60] }, { name: 'G', notes: [55, 59, 62] }, { name: 'C', notes: [48, 52, 55] }], hint: 'I, IV, V, I. Release the keys between chords.', success: 'That is the I–IV–V–I progression: the backbone of countless songs.' },
      { kind: 'choice', title: 'Quick check', prompt: 'In the key of C major, which chord is the V chord?', options: ['F', 'G', 'Am'], answer: 1, explain: 'V means the chord built on the fifth note of the scale: G.' },
    ],
  },
  {
    id: 'lead-sheets',
    title: 'Reading a lead sheet',
    minutes: 4,
    summary: 'A melody with chord symbols above it: the way pop songs are written down.',
    steps: [
      {
        kind: 'info', title: 'Melody on the staff, chords above',
        body: ['A lead sheet gives you the tune on the staff and chord symbols above it. The right hand plays the melody; the left hand plays the chord named above, usually when the symbol changes.', 'A symbol such as C or G means the major chord on that note. A small "m" (Am) means minor. A "7" adds one more note for a bluesier colour.'],
        visual: { type: 'staff', staves: [{ clef: 'treble', timeSig: '4/4', notes: [E4, E4, F4, G4].map((m) => ({ midi: m, len: 'q' as const })) }], names: false },
      },
      { kind: 'choice', title: 'Decode a symbol', prompt: 'A lead sheet shows "Am" above a bar. What do you play with your left hand?', options: ['A major chord (A C♯ E)', 'A minor chord (A C E)', 'The note A only'], answer: 1, explain: 'The "m" means minor, so the chord is A, C, E.' },
      { kind: 'chord', title: 'Follow the symbols', prompt: 'Play the chord for each symbol: C  Am  F  G.', chords: [{ name: 'C', notes: [48, 52, 55] }, { name: 'Am', notes: [57, 60, 64] }, { name: 'F', notes: [53, 57, 60] }, { name: 'G', notes: [55, 59, 62] }], hint: 'C = C E G, Am = A C E, F = F A C, G = G B D.', success: 'That progression, C – Am – F – G, appears in a huge number of pop songs.' },
      {
        kind: 'info', title: 'Now play from a lead sheet',
        body: ['Every song in this app shows its chord symbols above the staff, and you can turn them off under "Chords". When you import a MIDI or MusicXML file that includes chord symbols, they show up the same way.', 'Start simple: hold the chord with your left hand while the right hand plays the melody. Add rhythm later.'],
      },
    ],
  },
];

export const LESSONS: Lesson[] = [...CORE_LESSONS, ...READ_LESSONS, ...THEORY_LESSONS, ...MISTAKE_LESSONS, ...FASTER_LESSONS];

export const getLesson = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);

import { READ_LESSONS } from './lessons-read';
import { THEORY_LESSONS } from './lessons-theory';
import { MISTAKE_LESSONS, FASTER_LESSONS } from './lessons-habits';
