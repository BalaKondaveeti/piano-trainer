import type { ChordSymbol } from '../core/song';

export interface RawNote {
  midi: number;
  start: number; // quarter-note beats from the start of the piece
  dur: number;
  finger?: number;
}

/** What to do with a track when building the song. "split" = notes at or above the split point go to the right hand. */
export type Assign = 'R' | 'L' | 'split' | 'skip';

export interface ParsedTrack {
  id: string;
  name: string;
  notes: RawNote[];
  defaultAssign: Assign;
}

export interface ParsedScore {
  title: string;
  source: 'midi' | 'musicxml';
  tempo: number; // quarter notes per minute
  timeSig: [number, number];
  key?: string;
  tracks: ParsedTrack[];
  chords: ChordSymbol[];
  warnings: string[];
  /** Beats of silence to add before everything (a pickup measure shifts the barlines). */
  offset?: number;
}

export class ImportError extends Error {}
