// Bauhaus palette: warm paper, black ink, and the three primaries. The CSS variables in styles.css use the same values.
export const COLORS = {
  bg: '#f1e9d4', // paper
  bgPanel: '#fffdf6',
  ink: '#111111',
  grid: 'rgba(17,17,17,0.09)',
  gridStrong: 'rgba(17,17,17,0.38)',
  text: '#111111',
  textDim: '#5b564a',
  rh: '#1f4ea3', // right hand: blue
  lh: '#f6c11b', // left hand: yellow
  good: '#2a9d5c',
  bad: '#e03a2f', // red
  early: '#f28c28',
  accent: '#e03a2f',
  whiteKey: '#fffdf6',
  blackKey: '#111111',
} as const;

export const handColor = (hand: "R" | "L"): string => (hand === "R" ? COLORS.rh : COLORS.lh);

/** Readable label colour on top of one of the note fills. */
export const onColor = (fill: string): string =>
  fill === COLORS.rh || fill === COLORS.good || fill === COLORS.bad ? '#ffffff' : '#111111';
