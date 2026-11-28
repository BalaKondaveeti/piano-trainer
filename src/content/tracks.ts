// Learning is split into four separate tracks, each a short list of lessons. They are independent: do them in any
// order. Songs live under Practice, not here.

export type TrackColor = 'red' | 'yellow' | 'blue' | 'black';

export interface Track {
  id: string;
  title: string;
  tagline: string;
  color: TrackColor;
  lessons: string[];
}

export const TRACKS: Track[] = [
  {
    id: 'read',
    title: 'Read sheet music',
    tagline: 'Lines, spaces, clefs and rhythm: turn the page into notes.',
    color: 'red',
    lessons: ['find-notes', 'staff-basics', 'clef-basics', 'treble-staff', 'bass-staff', 'grand-staff', 'note-lengths', 'rests-time', 'steps-skips', 'read-and-play'],
  },
  {
    id: 'theory',
    title: 'Music theory basics',
    tagline: 'Half steps, scales, intervals and chords, only what helps you play.',
    color: 'yellow',
    lessons: ['half-whole', 'accidentals', 'scales', 'intervals', 'major-minor', 'triads', 'chord-progressions', 'lead-sheets'],
  },
  {
    id: 'mistakes',
    title: 'Beginner mistakes',
    tagline: 'The habits that slow most beginners down, and how to avoid them.',
    color: 'blue',
    lessons: ['posture-hands', 'tension', 'count-aloud', 'dont-stop', 'too-fast', 'look-at-music', 'fingering'],
  },
  {
    id: 'faster',
    title: 'Learn faster',
    tagline: 'How to practise so every minute counts.',
    color: 'black',
    lessons: ['little-often', 'slow-is-fast', 'chunks-loops', 'hands-separate', 'shapes-not-letters', 'practice-plan'],
  },
];

export const getTrack = (id: string): Track | undefined => TRACKS.find((t) => t.id === id);
export const trackOfLesson = (lessonId: string): Track | undefined => TRACKS.find((t) => t.lessons.includes(lessonId));

/** The next lesson in the same track after `lessonId` that is not done yet (wrapping to earlier ones is not done). */
export function nextLessonInTrack(lessonId: string, done: (id: string) => boolean): string | undefined {
  const t = trackOfLesson(lessonId);
  if (!t) return undefined;
  return t.lessons.slice(t.lessons.indexOf(lessonId) + 1).find((id) => !done(id));
}

/** Plain-language definitions shown under the reading track, for anyone who meets a word they do not know. */
export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: 'Staff', meaning: 'The five horizontal lines the notes sit on.' },
  { term: 'Note', meaning: 'An oval dot on the staff. Where it sits says which key; its shape says how long.' },
  { term: 'Clef', meaning: 'The sign at the start of the staff that says which notes the lines stand for. You never play it.' },
  { term: 'Treble clef', meaning: 'The curly clef for high notes, usually the right hand. Its curl circles the G line.' },
  { term: 'Bass clef', meaning: 'The backwards-C clef with two dots, for low notes, usually the left hand. Its dots surround the F line.' },
  { term: 'Ledger line', meaning: 'A short extra line for a note too high or low for the staff. Middle C hangs on one.' },
  { term: 'Beat', meaning: 'The steady pulse of music, like tapping your foot.' },
  { term: 'Bar', meaning: 'A small chunk of music between two vertical bar lines, with a fixed number of beats.' },
  { term: 'Time signature', meaning: 'The two stacked numbers at the start (like 4/4). The top one is how many beats are in each bar.' },
];
