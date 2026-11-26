export const COLORS = {
  bg: '#0d131b',
  bgPanel: '#141c27',
  grid: 'rgba(255,255,255,0.05)',
  gridStrong: 'rgba(255,255,255,0.14)',
  text: '#e6edf5',
  textDim: '#8b9bb0',
  rh: '#4cc3ff', // right hand: sky blue
  lh: '#ffab4d', // left hand: amber
  good: '#52e0a1',
  bad: '#ff6b6b',
  early: '#ffd75e',
  accent: '#7c9cff',
  whiteKey: '#f3efe6',
  blackKey: '#151a21',
} as const;

export const handColor = (hand: "R" | "L"): string => (hand === "R" ? COLORS.rh : COLORS.lh);
