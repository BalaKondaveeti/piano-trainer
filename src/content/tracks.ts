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
    lessons: ['find-notes', 'treble-staff', 'bass-staff', 'grand-staff', 'note-lengths', 'rests-time', 'steps-skips', 'read-and-play'],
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
