import { describe, expect, it } from 'vitest';
import { PracticeSession, type SessionConfig, type ScheduledEvent } from './session';
import { BUILTIN_SONGS } from '../content/songs';
import { beatsPerMeasure, lengthBeats } from '../core/song';

const song = (id: string) => BUILTIN_SONGS.find((s) => s.id === id)!;
const cfg = (over: Partial<SessionConfig> & { song: ReturnType<typeof song> }): SessionConfig => ({
  mode: 'play', hand: 'both', speed: 1, loop: null, metronome: false, countIn: false, backing: false, ...over,
});

/** Run a session with a fake clock in `step` ms increments, calling `each(t)` before every tick. */
function run(s: PracticeSession, endMs: number, each?: (t: number) => void, step = 10) {
  for (let t = 0; t <= endMs && s.state === 'running'; t += step) {
    each?.(t);
    s.tick(t);
  }
}

/** Time (ms since start) at which each required note is due, given speed and lead-in. */
function dueTimes(s: PracticeSession, notes: { start: number }[], leadInBeats: number) {
  const msPerBeat = 60000 / (s.song.tempo * s.config.speed);
  return notes.map((n) => (n.start + leadInBeats) * msPerBeat);
}

describe('PracticeSession - play-along', () => {
  it('a perfect performance scores 100% / 3 stars and finishes the song', () => {
    const mary = song('mary-rh');
    let result: ReturnType<PracticeSession['result']> | undefined;
    const s = new PracticeSession(cfg({ song: mary }), { onFinish: (r) => (result = r) });
    s.start(0);
    const due = dueTimes(s, mary.notes, 2); // no count-in -> 2 beats of lead-in
    let i = 0;
    run(s, 60000, (t) => {
      while (i < due.length && due[i] <= t) s.press(mary.notes[i].midi, due[i]), i++;
    }, 5);
    expect(s.state).toBe('finished');
    expect(result!.total).toBe(mary.notes.length);
    expect(result!.right).toBe(mary.notes.length);
    expect(result!.accuracy).toBe(1);
    expect(result!.stars).toBe(3);
  });

  it('playing nothing finishes with every note missed and no stars', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary }));
    s.start(0);
    run(s, 60000);
    expect(s.state).toBe('finished');
    const r = s.result();
    expect(r.missed).toBe(mary.notes.length);
    expect(r.accuracy).toBe(0);
    expect(r.stars).toBe(0);
  });

  it('applies the input offset to key-press timestamps', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, inputOffsetMs: 40 }));
    s.start(0);
    const due = dueTimes(s, mary.notes, 2);
    run(s, due[0] + 120);
    // Pressed 120 ms after the note was due; with a 40 ms offset it is judged 80 ms late -> "right".
    const out = s.press(mary.notes[0].midi, due[0] + 120);
    expect(out.judgement).toBe('right');
    expect(out.status).toBe('good');
  });

  it('only the chosen hand has to be played; the other hand is just backing', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, hand: 'R', backing: true }));
    s.start(0);
    const rightCount = both.notes.filter((n) => n.hand === 'R').length;
    run(s, 60000);
    expect(s.result().total).toBe(rightCount);
    // A left-hand pitch is not expected from a right-hand-only learner.
    const s2 = new PracticeSession(cfg({ song: both, hand: 'R' }));
    s2.start(0);
    const lhPitch = both.notes.find((n) => n.hand === 'L')!.midi;
    s2.tick(1000);
    expect(s2.press(lhPitch, 1000).status).toBe('bad');
  });

  it('left hand only works the same way', () => {
    const both = song('twinkle-both');
    const s = new PracticeSession(cfg({ song: both, hand: 'L' }));
    expect(s.status(both.notes.findIndex((n) => n.hand === 'R'))).toBe('backing');
    s.start(0);
    run(s, 120000);
    expect(s.result().total).toBe(both.notes.filter((n) => n.hand === 'L').length);
  });

  it('speed scales how fast the song moves', () => {
    const mary = song('mary-rh');
    const fast = new PracticeSession(cfg({ song: mary, speed: 1 }));
    const slow = new PracticeSession(cfg({ song: mary, speed: 0.5 }));
    fast.start(0);
    slow.start(0);
    run(fast, 2000);
    run(slow, 2000);
    // After the same wall-clock time the half-speed song has travelled half as far.
    const travelled = (s: PracticeSession) => s.pos + 2;
    expect(travelled(slow)).toBeCloseTo(travelled(fast) / 2, 1);
  });

  it('a tab that was asleep does not teleport the song forward', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary }));
    s.start(0);
    s.tick(60000);
    expect(s.pos).toBeLessThan(-2 + 1); // moved at most 100 ms of music
  });
});

describe('PracticeSession - wait mode', () => {
  it('stops at the first note and waits for as long as it takes', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    s.start(0);
    run(s, 10000);
    expect(s.pos).toBe(0);
    expect(s.waiting).toBe(true);
    expect(s.waitingFor()).toEqual([64]);
    expect(s.state).toBe('running');
  });

  it('plays through when every note is right, even when the learner is slow', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    s.start(0);
    let t = 0;
    for (const n of mary.notes) {
      // Spend 1.5 s thinking before each note.
      for (let k = 0; k < 150; k++) s.tick((t += 10));
      expect(s.press(n.midi, t).status).toBe('good');
    }
    run(s, t + 20000, undefined, 10);
    // Keep ticking from where we are.
    for (let k = 0; k < 600 && s.state === 'running'; k++) s.tick((t += 50));
    expect(s.state).toBe('finished');
    expect(s.result().accuracy).toBe(1);
  });

  it('wrong notes are reported, do not move the song, and lower accuracy', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    s.start(0);
    run(s, 3000);
    expect(s.press(61, 3000).status).toBe('bad');
    expect(s.pos).toBe(0);
    s.tick(3010);
    expect(s.press(64, 3010).status).toBe('good');
    expect(s.result().wrong).toBe(1);
  });

  it('ignores a right note pressed long before it arrives', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    s.start(0);
    s.tick(10); // pos is about -2 beats: the first note is far away
    expect(s.press(64, 10).status).toBe('neutral');
    expect(s.pos).toBeLessThan(-1.5);
  });

  it('does not run out the clock after the last note: it finishes only when the learner has played everything', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    s.start(0);
    run(s, 120000);
    expect(s.state).toBe('running'); // still waiting on the first note
  });
});

describe('PracticeSession - loops', () => {
  it('wraps from the end of the loop back to its start and records each pass', () => {
    const mary = song('mary-rh');
    const passes: number[] = [];
    const s = new PracticeSession(cfg({ song: mary, loop: { from: 2, to: 3 } }), { onLoop: () => passes.push(1) });
    s.start(0);
    const bar = beatsPerMeasure(mary);
    expect(s.pos).toBeCloseTo(bar - 2); // loop start (bar 2) minus the 2-beat lead-in
    let wrapped = 0;
    let last = s.pos;
    run(s, 40000, () => {}, 10);
    // Over 40 s at 96 bpm the 8-beat loop plays several times.
    for (const p of s.passes) expect(p.loop).toBe(true);
    expect(s.passes.length).toBeGreaterThanOrEqual(3);
    expect(passes.length).toBe(s.passes.length);
    expect(s.state).toBe('running');
    expect(s.pos).toBeGreaterThanOrEqual(bar * 1 - 0.0001);
    expect(s.pos).toBeLessThan(bar * 3);
    void wrapped; void last;
  });

  it('only scores the notes inside the loop', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, loop: { from: 2, to: 2 } }));
    s.start(0);
    run(s, 7000);
    const inBar2 = mary.notes.filter((n) => n.start >= 4 && n.start < 8).length;
    expect(s.passes[0].total).toBe(inBar2);
  });

  it('wait mode loops reset the group pointer', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'wait', loop: { from: 1, to: 1 } }));
    s.start(0);
    let t = 0;
    for (const n of mary.notes.filter((n) => n.start < 4)) {
      for (let k = 0; k < 120; k++) s.tick((t += 10));
      s.press(n.midi, t);
    }
    for (let k = 0; k < 400; k++) s.tick((t += 10));
    expect(s.passes.length).toBeGreaterThanOrEqual(1);
    expect(s.passes[0].accuracy).toBe(1);
    expect(s.waitingFor()).toBeDefined();
  });
});

describe('PracticeSession - what gets scheduled to sound', () => {
  function collect(s: PracticeSession, endMs: number) {
    const events: (ScheduledEvent & { at: number })[] = [];
    for (let t = 0; t <= endMs && s.state === 'running'; t += 25) {
      s.tick(t);
      for (const e of s.drainScheduled(t, 120)) events.push({ ...e, at: t + e.delayMs });
    }
    return events;
  }

  it('listen mode schedules every note exactly once at the right time', () => {
    const mary = song('mary-both');
    const s = new PracticeSession(cfg({ song: mary, mode: 'listen', hand: 'both' }));
    s.start(0);
    const ev = collect(s, 80000).filter((e) => e.kind === 'note');
    expect(ev).toHaveLength(mary.notes.length);
    const msPerBeat = 60000 / mary.tempo;
    const sorted = [...ev].sort((a, b) => a.at - b.at);
    sorted.forEach((e, i) => {
      expect(e.at).toBeCloseTo((mary.notes[i].start + 2) * msPerBeat, -1); // within ~5 ms
    });
  });

  it('listen mode can play one hand only', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, mode: 'listen', hand: 'L' }));
    s.start(0);
    const ev = collect(s, 80000).filter((e) => e.kind === 'note');
    expect(ev).toHaveLength(both.notes.filter((n) => n.hand === 'L').length);
  });

  it('plays the other hand as backing, and not the learner\'s own hand', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, hand: 'R', backing: true }));
    s.start(0);
    const ev = collect(s, 80000).filter((e) => e.kind === 'note');
    expect(ev.every((e) => e.hand === 'L')).toBe(true);
    expect(ev).toHaveLength(both.notes.filter((n) => n.hand === 'L').length);
    const none = new PracticeSession(cfg({ song: both, hand: 'R', backing: false }));
    none.start(0);
    expect(collect(none, 80000).filter((e) => e.kind === 'note')).toHaveLength(0);
  });

  it('metronome clicks once per beat with an accent on each bar, and a count-in bar first', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, metronome: true, countIn: true }));
    s.start(0);
    const clicks = collect(s, 80000).filter((e) => e.kind === 'click');
    const beats = lengthBeats(mary);
    expect(clicks).toHaveLength(beats + 4); // 4 count-in clicks + one per beat of the song
    expect(clicks.filter((c) => c.accent)).toHaveLength(mary.measures + 1);
    const msPerBeat = 60000 / mary.tempo;
    expect(clicks[4].at - clicks[3].at).toBeCloseTo(msPerBeat, -1);
  });

  it('count-in only: clicks before the song and none during it', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, metronome: false, countIn: true }));
    s.start(0);
    expect(collect(s, 80000).filter((e) => e.kind === 'click')).toHaveLength(4);
  });

  it('in wait mode nothing is scheduled beyond the note being waited for', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, mode: 'wait', hand: 'R', backing: true }));
    s.start(0);
    const ev = collect(s, 20000).filter((e) => e.kind === 'note');
    // The bass note at beat 0 sounds when the song reaches the first required note; nothing after that
    // until the learner plays it.
    expect(ev).toHaveLength(1);
    expect(ev[0].midi).toBe(48);
  });

  it('pausing cancels look-ahead so resuming does not double-schedule', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, mode: 'listen', hand: 'both' }));
    s.start(0);
    const first: ScheduledEvent[] = [];
    for (let t = 0; t <= 2000; t += 25) {
      s.tick(t);
      first.push(...s.drainScheduled(t, 120));
    }
    s.pause(2000);
    expect(s.drainScheduled(2000, 120)).toEqual([]);
    s.resume(5000);
    const more = [];
    for (let t = 5000; t <= 80000 && s.state === 'running'; t += 25) {
      s.tick(t);
      more.push(...s.drainScheduled(t, 120));
    }
    const notes = [...first, ...more].filter((e) => e.kind === 'note');
    // No duplicates, and at most the few notes that were inside the cancelled look-ahead are repeated.
    expect(notes.length).toBeGreaterThanOrEqual(both.notes.length);
    expect(notes.length).toBeLessThanOrEqual(both.notes.length + 2);
  });
});

describe('PracticeSession - note status for the display', () => {
  it('reports right / missed per note in play mode, and right per finished group in wait mode', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary }));
    s.start(0);
    expect(s.status(0)).toBe('pending');
    const due = dueTimes(s, mary.notes, 2);
    run(s, due[0]);
    s.press(mary.notes[0].midi, due[0]);
    expect(s.status(0)).toBe('right');
    run(s, 60000);
    expect(s.status(1)).toBe('missed');

    const w = new PracticeSession(cfg({ song: mary, mode: 'wait' }));
    w.start(0);
    run(w, 3000);
    expect(w.status(0)).toBe('pending');
    w.press(mary.notes[0].midi, 3000);
    expect(w.status(0)).toBe('right');
    expect(w.status(1)).toBe('pending');
  });
});

describe('PracticeSession - follow mode', () => {
  function collect(s: PracticeSession, endMs: number) {
    const events: ScheduledEvent[] = [];
    for (let t = 0; t <= endMs && s.state === 'running'; t += 25) {
      s.tick(t);
      events.push(...s.drainScheduled(t, 120));
    }
    return events.filter((e) => e.kind === 'note');
  }

  it('runs to the end by itself with no input and scores nothing', () => {
    const mary = song('mary-rh');
    let result: ReturnType<PracticeSession['result']> | undefined;
    const s = new PracticeSession(cfg({ song: mary, mode: 'follow' }), { onFinish: (r) => (result = r) });
    s.start(0);
    run(s, 60000, undefined, 25);
    expect(s.state).toBe('finished');
    expect(result!.mode).toBe('follow');
    expect(result!.wrong).toBe(0);
  });

  it('is silent by default: no notes are played out loud', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, mode: 'follow', hand: 'R' }));
    s.start(0);
    expect(collect(s, 80000)).toHaveLength(0);
  });

  it('can play your own hand (hearNotes) and the other hand (backing)', () => {
    const both = song('mary-both');
    const mine = new PracticeSession(cfg({ song: both, mode: 'follow', hand: 'R', hearNotes: true }));
    mine.start(0);
    expect(collect(mine, 80000)).toHaveLength(both.notes.filter((n) => n.hand === 'R').length);
    const all = new PracticeSession(cfg({ song: both, mode: 'follow', hand: 'R', hearNotes: true, backing: true }));
    all.start(0);
    expect(collect(all, 80000)).toHaveLength(both.notes.length);
    const other = new PracticeSession(cfg({ song: both, mode: 'follow', hand: 'R', backing: true }));
    other.start(0);
    expect(collect(other, 80000).every((e) => e.hand === 'L')).toBe(true);
  });

  it('pressing keys is never judged', () => {
    const mary = song('mary-rh');
    const s = new PracticeSession(cfg({ song: mary, mode: 'follow' }));
    s.start(0);
    s.tick(100);
    expect(s.press(30, 100).status).toBe('neutral');
  });

  it('draws the practised hand in full colour and the other hand dimmed', () => {
    const both = song('mary-both');
    const s = new PracticeSession(cfg({ song: both, mode: 'follow', hand: 'R' }));
    s.start(0);
    const iR = both.notes.findIndex((n) => n.hand === 'R');
    const iL = both.notes.findIndex((n) => n.hand === 'L');
    expect(s.status(iR)).toBe('pending');
    expect(s.status(iL)).toBe('backing');
  });
});
