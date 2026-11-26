// Two short tracks that have nothing to do with notation: the mistakes nearly every beginner makes, and the habits
// that make learning faster. Mostly reading and choosing; a few steps to play so the ideas stick.
import type { Lesson } from './lessons';

const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67;
const qs = (ms: number[]) => ms.map((m) => ({ midi: m, len: 'q' as const }));

export const MISTAKE_LESSONS: Lesson[] = [
  {
    id: 'posture-hands',
    title: 'Mistake: slouching and flat fingers',
    minutes: 4,
    summary: 'How to sit and how to shape your hands so playing feels easy from day one.',
    steps: [
      {
        kind: 'info', title: 'Sit like this',
        body: [
          'Sit near the front half of the bench with your feet flat on the floor and your back upright but not stiff. Your forearms should be roughly level with the keys, with your elbows a little in front of your body.',
          'If your wrists are bent up or your shoulders are hunched, adjust the bench height before you do anything else. A fixed posture problem is hard to unlearn later.',
        ],
      },
      {
        kind: 'info', title: 'Hands like holding a ball',
        body: [
          'Let your fingers curve as if you were holding a small ball. Play on the pads of your fingertips, not flat and not on the nails. The thumb plays on its side, not its flat face.',
          'A curved hand moves quicker, because each finger only has to drop a short distance, and it stays out of the way of the black keys.',
        ],
      },
      { kind: 'choice', title: 'Wrist height', prompt: 'Which wrist position is best?', options: ['Drooping below the keys', 'Level with the back of the hand', 'Raised high'], answer: 1, explain: 'A neutral, level wrist keeps tendons relaxed and lets your fingers move freely.' },
      { kind: 'choice', title: 'Fingertips', prompt: 'Which part of the finger usually touches the key?', options: ['The pad of the fingertip', 'The nail', 'The whole flat finger'], answer: 0, explain: 'The fingertip pad gives control. Flat fingers get clumsy and nails click on the keys.' },
      { kind: 'sequence', title: 'Try it', prompt: 'Sit properly, curve your fingers, and play C D E F G, one finger per note.', notes: [C4, D4, E4, F4, G4], fingers: [1, 2, 3, 4, 5], hint: 'Thumb on C, then each finger in turn up to the little finger on G.', success: 'Good. If it felt easy, the position is probably right.' },
    ],
  },
  {
    id: 'tension',
    title: 'Mistake: playing tense',
    minutes: 4,
    summary: 'Why a tight shoulder or a squeezed wrist slows you down, and how to let go.',
    steps: [
      {
        kind: 'info', title: 'Tension is invisible',
        body: [
          'Most beginners press harder than they need to and hold their breath without noticing. Tight shoulders, a gripped wrist and clenched fingers make playing slower, noisier and more tiring.',
          'Every so often, stop and check: are my shoulders down, is my jaw loose, am I breathing?',
        ],
      },
      { kind: 'choice', title: 'Spot the sign', prompt: 'Which of these is a sign you are playing tense?', options: ['Shoulders creeping up towards your ears', 'Breathing normally', 'Letting your arms hang between pieces'], answer: 0, explain: 'Raised shoulders are one of the most common signs of tension. Drop them and shake your arms out.' },
      { kind: 'note', title: 'Let the weight do it', prompt: 'Play middle C softly. Let the weight of your relaxed hand and arm press the key, not a push from your finger.', accept: [C4], hint: 'Rest your finger on the key, then let it sink. You do not need to hit it.', success: 'A relaxed note usually sounds rounder, too.', hintKeys: [C4] },
      {
        kind: 'info', title: 'Pain means stop',
        body: [
          'Playing should feel comfortable. If you feel a sharp or lasting pain, stop and rest. Do not play through it. If it keeps coming back, talk to a teacher or a doctor.',
          'Take a short break every fifteen to twenty minutes: stand up, roll your shoulders, shake out your hands.',
        ],
      },
      { kind: 'choice', title: 'What now?', prompt: 'Your wrist starts to ache after twenty minutes. What do you do?', options: ['Play through it, it will pass', 'Stop, stretch, and rest before continuing', 'Play louder'], answer: 1, explain: 'Rest first. Pushing through pain is how small problems become long ones.' },
    ],
  },
  {
    id: 'count-aloud',
    title: 'Mistake: not counting',
    minutes: 4,
    summary: 'Why you should say the beats out loud, and what it fixes.',
    steps: [
      {
        kind: 'info', title: 'Counting is not optional',
        body: [
          'A common beginner habit is to play the notes right but the lengths wrong: rushing easy parts and slowing down on hard ones. The fix is to count the beats out loud: “1, 2, 3, 4”.',
          'It feels silly for about a week, and then it feels natural. Counting also makes you notice the silences, which count too.',
        ],
      },
      { kind: 'rhythm', title: 'Steady quarters', prompt: 'Say “1 2 3 4” as you tap each beat. Keep it even.', bpm: 66, beatsPerBar: 4, pattern: [{ dur: 1 }, { dur: 1 }, { dur: 1 }, { dur: 1 }], success: 'Even beats. Notice the counting keeps you steady.' },
      { kind: 'rhythm', title: 'Counting through a rest', prompt: 'Tap beats 1, 2 and 4. Keep counting “3” silently.', bpm: 66, beatsPerBar: 4, pattern: [{ dur: 1 }, { dur: 1 }, { dur: 1, rest: true }, { dur: 1 }], success: 'You kept the beat through the silence.' },
      { kind: 'choice', title: 'Why count?', prompt: 'What does counting aloud help most with?', options: ['Playing louder', 'Keeping the beat steady, including rests', 'Remembering the note names'], answer: 1, explain: 'Counting gives you a steady inner pulse, so notes land at the right time and rests get their full length.' },
      { kind: 'rhythm', title: 'A half note and two quarters', prompt: 'Count “1 2 3 4”. Tap on 1, hold through 2, then tap 3 and 4.', bpm: 66, beatsPerBar: 4, pattern: [{ dur: 2 }, { dur: 1 }, { dur: 1 }], success: 'Holding a note while still counting is a key reading skill.' },
    ],
  },
  {
    id: 'dont-stop',
    title: 'Mistake: stopping at every slip',
    minutes: 4,
    summary: 'Why you should keep going when you play a wrong note, and when to stop and fix it.',
    steps: [
      {
        kind: 'info', title: 'A wrong note is just a wrong note',
        body: [
          'Everyone plays wrong notes. The bad habit is to stop, go back to the start and try again, because you end up with a perfect first bar and a shaky ending.',
          'When you slip, keep the beat going and carry on. Mark the spot, and fix it afterwards in a short loop.',
        ],
      },
      { kind: 'choice', title: 'You slip in bar 3', prompt: 'You hit a wrong note in bar 3 of a song. What is the best reaction?', options: ['Stop and start over from bar 1', 'Keep going, then loop bar 3 afterwards', 'Give up on the song'], answer: 1, explain: 'Keeping the beat trains you to recover. Fix the one bar later with a loop instead of replaying everything.' },
      { kind: 'sequence', title: 'Play through it', prompt: 'Play C D E F E D C steadily. If you slip, just carry on with the next note.', notes: [C4, D4, E4, F4, E4, D4, C4], hint: 'Up four notes, then back down to C.', success: 'Smooth. Real performers keep going through slips all the time.' },
      {
        kind: 'info', title: 'When to stop',
        body: [
          'Stopping is right when you are practising a hard spot, not when you are playing through. Pick the few notes that went wrong, slow them down and repeat them until they are right three times in a row.',
          'In this app, tap a bar in the sheet view to loop it, and use the speed slider to slow it down.',
        ],
      },
      { kind: 'choice', title: 'Practice versus performance', prompt: 'You are playing a song from start to finish. Which approach is better?', options: ['Keep going through slips', 'Stop at every mistake'], answer: 0, explain: 'Playing through builds flow. Save the stopping and repeating for your separate spot-fixing time.' },
    ],
  },
  {
    id: 'too-fast',
    title: 'Mistake: playing too fast too soon',
    minutes: 4,
    summary: 'Why slower practice makes you quicker, and how to know when to speed up.',
    steps: [
      {
        kind: 'info', title: 'Speed hides mistakes',
        body: [
          'It is tempting to play at the speed you imagine the song should go. But if you play faster than your fingers can manage, you practise the mistakes along with the notes.',
          'Slow enough that you can play it correctly is the right speed. The goal is to teach your fingers the right movements, and speed comes after.',
        ],
      },
      { kind: 'choice', title: 'The right speed', prompt: 'How do you know a tempo is right for practising?', options: ['It feels exciting', 'You can play it correctly several times in a row', 'It matches the recording'], answer: 1, explain: 'If you cannot play it correctly three times in a row, it is too fast. Slow down until you can.' },
      { kind: 'sequence', title: 'Slow and clean', prompt: 'Play C E G E C slowly and evenly, listening to each note.', notes: [C4, E4, G4, E4, C4], hint: 'Take your time. Even spacing matters more than speed.', success: 'Nice and even. Speed up by a small amount only once it feels easy.' },
      {
        kind: 'info', title: 'A simple speed-up rule',
        body: [
          'Start at about half speed. When you play a section cleanly three times in a row, raise the speed a little (five or ten percent). If mistakes come back, drop back down.',
          'The speed slider in this app goes down to 50% for exactly this reason.',
        ],
      },
      { kind: 'choice', title: 'Speed-up rule', prompt: 'You played a bar cleanly three times at 60%. What next?', options: ['Jump to 100%', 'Try 65%', 'Stay at 60% forever'], answer: 1, explain: 'A small step keeps it clean. Jumping straight to full speed usually brings the mistakes back.' },
    ],
  },
  {
    id: 'look-at-music',
    title: 'Mistake: watching your hands',
    minutes: 4,
    summary: 'How to keep your eyes on the music and find keys by feel.',
    steps: [
      {
        kind: 'info', title: 'Your eyes belong on the music',
        body: [
          'Looking down at your hands every note makes reading very slow, because you lose your place each time you look back up. Instead, learn to find the keys by feel and glance down only for big jumps.',
          'The black keys are your guide: you can feel the groups of two and three with your fingers without looking.',
        ],
      },
      { kind: 'note', title: 'Find C by feel', prompt: 'Without looking at the screen keyboard, find any C on your piano using the pairs of black keys, and play it.', accept: [C4], pitchClass: true, hint: 'Feel for a pair of black keys. C is the white key just left of the pair.', success: 'You found it by touch.', hintKeys: [48, 60, 72] },
      { kind: 'choice', title: 'Where to look', prompt: 'You need to jump a whole octave. What is a good approach?', options: ['Keep staring at the music only', 'Glance down briefly at the target, then back to the music', 'Stop reading entirely'], answer: 1, explain: 'A quick glance is fine for big jumps. The habit to avoid is looking down constantly for small moves.' },
      { kind: 'note', title: 'Find F by feel', prompt: 'Find any F by feel (just left of the group of three black keys) and play it.', accept: [F4], pitchClass: true, hint: 'Feel for three black keys together. F is the white key to their left.', success: 'Now you have two landmarks, C and F, that you can find without looking.', hintKeys: [53, 65, 77] },
      { kind: 'choice', title: 'Landmarks', prompt: 'Which pattern on the keyboard helps you find notes by touch?', options: ['The colour of the keys', 'The groups of two and three black keys', 'The brand name'], answer: 1, explain: 'The black-key groups repeat across the whole keyboard, so they work as landmarks everywhere.' },
    ],
  },
  {
    id: 'fingering',
    title: 'Mistake: using the wrong fingers',
    minutes: 4,
    summary: 'The finger numbers, and why one finger per key beats improvising.',
    steps: [
      {
        kind: 'info', title: 'Number your fingers',
        body: [
          'Fingers are numbered 1 to 5 starting with the thumb, in both hands: 1 thumb, 2 index, 3 middle, 4 ring, 5 little finger. The small numbers you see above notes in the music are these finger numbers.',
          'In a five-finger position, each finger gets its own key. Using the same finger for everything makes later pieces much harder.',
        ],
      },
      { kind: 'choice', title: 'Which finger is 2?', prompt: 'Which finger is number 2?', options: ['Thumb', 'Index finger', 'Little finger'], answer: 1, explain: 'The thumb is 1, then 2 is the index finger next to it.' },
      { kind: 'sequence', title: 'Right hand position', prompt: 'Right hand, thumb on C: play C D E F G using fingers 1 2 3 4 5.', notes: [C4, D4, E4, F4, G4], fingers: [1, 2, 3, 4, 5], hint: 'One finger per key, left to right: thumb, index, middle, ring, little.', success: 'This is the five-finger position you will use for many beginner songs.' },
      { kind: 'sequence', title: 'Left hand position', prompt: 'Left hand, little finger on C below: play C D E F G using fingers 5 4 3 2 1.', notes: [48, 50, 52, 53, 55], fingers: [5, 4, 3, 2, 1], hint: 'In the left hand the numbering is the same, but the thumb (1) is on the right-hand side, so you go 5 4 3 2 1.', success: 'The numbers run the other way in your left hand, because the thumbs both sit in the middle.' },
      { kind: 'choice', title: 'Why fingerings matter', prompt: 'Why bother with the finger numbers in the music?', options: ['They decide the speed', 'They make the notes easier to play and give you a repeatable path', 'They are decorations'], answer: 1, explain: 'A consistent fingering means your hands learn one reliable movement for each passage, so it gets faster and more accurate.' },
    ],
  },
];

export const FASTER_LESSONS: Lesson[] = [
  {
    id: 'little-often',
    title: 'Short and often beats long and rare',
    minutes: 3,
    summary: 'Why ten minutes every day does more for you than one long session a week.',
    steps: [
      {
        kind: 'info', title: 'Your brain learns between sessions',
        body: [
          'Learning a physical skill happens partly while you rest. A little practice each day gives your brain many chances to settle the movements, while one long session a week mostly just tires you out.',
          'Ten to twenty minutes a day is a very good target for a beginner. Set your daily goal in Settings and watch the streak on the Learn page.',
        ],
      },
      { kind: 'choice', title: 'Which wins?', prompt: 'Which practice pattern usually works best?', options: ['Two hours on Sunday only', 'Fifteen minutes every day', 'Only when you feel inspired'], answer: 1, explain: 'Regular short sessions give your brain time to consolidate what you practised. Consistency beats volume.' },
      {
        kind: 'info', title: 'Make it easy to start',
        body: [
          'Make starting effortless: leave the piano open, pick a regular time, and decide in advance what you will play. The hardest part is sitting down.',
          'Even a bad five minutes counts. A streak only needs a little music each day.',
        ],
      },
      { kind: 'choice', title: 'Tired, short on time', prompt: 'You only have five minutes today. What is the best choice?', options: ['Skip it', 'Play for five minutes anyway', 'Wait for tomorrow and do twice as much'], answer: 1, explain: 'Five minutes keeps the habit alive and still helps. Doubling up tomorrow rarely happens.' },
    ],
  },
  {
    id: 'slow-is-fast',
    title: 'Slow practice is fast practice',
    minutes: 3,
    summary: 'Why practising slowly gets you to the final speed sooner.',
    steps: [
      {
        kind: 'info', title: 'Accuracy first, speed second',
        body: [
          'Every repetition teaches your fingers something, right or wrong. Slow practice makes sure what you repeat is right, and speed arrives almost on its own once the movement is automatic.',
          'Try the 50% setting on the speed slider for anything new. It feels almost silly, and it works.',
        ],
      },
      { kind: 'choice', title: 'The shortcut', prompt: 'What is the quickest way to play a hard passage at full speed?', options: ['Play it fast over and over', 'Play it slowly and correctly, then speed up gradually', 'Skip it'], answer: 1, explain: 'Fast and sloppy practice teaches sloppy playing. Slow and clean practice builds it right.' },
      { kind: 'sequence', title: 'Slow it down', prompt: 'Play C D E F G at a slow, even pace. Think about each key.', notes: [C4, D4, E4, F4, G4], fingers: [1, 2, 3, 4, 5], hint: 'Take your time: one clear note every second or so.', success: 'Slow and clean. Now you can nudge the speed up a little.' },
      { kind: 'choice', title: 'How slow?', prompt: 'A passage has a few wrong notes at 80% speed. What do you try?', options: ['Go to 100%', 'Drop to 50–60%', 'Keep playing it at 80%'], answer: 1, explain: 'Going slower until it is clean is the fix. You can bring the speed back up in small steps.' },
    ],
  },
  {
    id: 'chunks-loops',
    title: 'Break it into chunks and loop them',
    minutes: 4,
    summary: 'Practise the hard two bars, not the whole song.',
    steps: [
      {
        kind: 'info', title: 'Find the hard part',
        body: [
          'Playing the whole song start to finish is mostly rehearsing the easy parts you already know. The fastest progress comes from finding the one or two hard bars and practising only those.',
          'In this app, tap a bar on the sheet to loop it. Tap another bar to stretch the loop. Loop practice does not change your saved score.',
        ],
      },
      { kind: 'choice', title: 'Where to spend time', prompt: 'A song has one hard bar out of sixteen. Where should most of your practice time go?', options: ['Evenly across all bars', 'On the hard bar, looped', 'On the first bar'], answer: 1, explain: 'Looping the hard bar gives you many more attempts at the thing that actually needs work.' },
      { kind: 'sequence', title: 'A looped chunk', prompt: 'Play this short chunk three times in a row without stopping: C E G E.', notes: [C4, E4, G4, E4, C4, E4, G4, E4, C4, E4, G4, E4], hint: 'Just keep cycling C E G E. The loop never stops until you decide to.', success: 'That is a loop: the same small piece again and again until it feels easy.' },
      {
        kind: 'info', title: 'Glue the chunks together',
        body: [
          'Once two neighbouring chunks are each comfortable, play them together, overlapping the boundary: end of the first chunk into the start of the second. The joins are where a lot of mistakes hide.',
          'Then step back and play a longer section, and finally the whole song.',
        ],
      },
      { kind: 'choice', title: 'The joins', prompt: 'Why practise the join between two chunks?', options: ['Joins are usually where you stumble', 'Joins are always easy', 'It is not important'], answer: 0, explain: 'Each chunk can be fine on its own and still break at the boundary. Practise the transition on purpose.' },
    ],
  },
  {
    id: 'hands-separate',
    title: 'Hands separately first',
    minutes: 3,
    summary: 'Learn each hand on its own, then put them together slowly.',
    steps: [
      {
        kind: 'info', title: 'One job at a time',
        body: [
          'Playing with both hands is two tasks at once. Learn each hand separately until it is comfortable, then combine them slowly. It is faster overall than trying both at the start.',
          'In this app pick Right or Left under the hand switch, then switch to Both once each hand feels solid.',
        ],
      },
      { kind: 'choice', title: 'First step', prompt: 'You have a new two-handed piece. What do you do first?', options: ['Both hands at full speed', 'Each hand on its own, slowly', 'Only the right hand forever'], answer: 1, explain: 'Separate hands first, then together at a slow tempo, then speed up.' },
      { kind: 'sequence', title: 'Left hand alone', prompt: 'Play the left hand part alone: C D E F G, one octave below middle C.', notes: [48, 50, 52, 53, 55], fingers: [5, 4, 3, 2, 1], hint: 'Little finger on the C below middle C, then up one key at a time.', success: 'Left hand done. Do the same for the right, then combine them slowly.' },
      { kind: 'choice', title: 'Together at last', prompt: 'When you first put the hands together, what speed should you use?', options: ['Full speed', 'Much slower than either hand alone', 'The same as before'], answer: 1, explain: 'Combining the hands is a new skill. Go slower than you think you need, then speed up.' },
    ],
  },
  {
    id: 'shapes-not-letters',
    title: 'Read shapes, not letters',
    minutes: 4,
    summary: 'See patterns in the music, like steps, skips and repeats, instead of naming every note.',
    steps: [
      {
        kind: 'info', title: 'Patterns beat spelling',
        body: [
          'Naming every note is slow. Fluent players notice patterns: notes moving up by steps, skipping, repeating, or forming a chord. Once you see the shape, your hand already knows where to go.',
          'Look at this phrase. You do not need seven note names: it is a run of steps going up.',
        ],
        visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([C4, D4, E4, F4, G4]) }], names: false },
      },
      { kind: 'choice', title: 'Name the shape', prompt: 'C E G: which shape is this?', options: ['Steps up', 'Skips up (a chord shape)', 'Repeated notes'], answer: 1, explain: 'Each note skips one white key. Skips stacked together are the notes of a chord.', visual: { type: 'staff', staves: [{ clef: 'treble', notes: qs([C4, E4, G4]) }] } },
      { kind: 'sequence', title: 'Play the shape', prompt: 'Start on E. Play the shape: step up, step up, step down, step down.', notes: [E4, F4, G4, F4, E4], hint: 'E to F to G (up), then back down to F and E.', success: 'You played that from the description of the shape, no note names needed.' },
      { kind: 'choice', title: 'Why shapes?', prompt: 'Why is reading shapes faster than naming every note?', options: ['Your hand follows a pattern instead of a list of letters', 'It is not faster', 'Because it is quieter'], answer: 0, explain: 'A pattern is one idea. A string of note names is many separate ideas to process.' },
    ],
  },
  {
    id: 'practice-plan',
    title: 'A ten-minute practice plan',
    minutes: 4,
    summary: 'A simple routine that mixes warm-up, new material, review and a bit of fun.',
    steps: [
      {
        kind: 'info', title: 'A simple routine',
        body: [
          'Two minutes warm up: the five-finger position or a scale, slowly. Four minutes on something new: loop the hard bars. Two minutes of review: a song you already know. Two minutes for fun: anything you enjoy.',
          'The mix matters. New material builds skill, review keeps it, and fun keeps you coming back.',
        ],
      },
      { kind: 'sequence', title: 'Warm up', prompt: 'Warm up: play C D E F G, then back down.', notes: [C4, D4, E4, F4, G4, F4, E4, D4, C4], fingers: [1, 2, 3, 4, 5, 4, 3, 2, 1], hint: 'One finger per key, up and then back down.', success: 'Warm-ups work best slow and relaxed.' },
      { kind: 'choice', title: 'Ten minutes', prompt: 'Which is the best use of the “new” part of practice?', options: ['Replaying what you already know', 'Working on the hard bars, looped and slow', 'Skipping it'], answer: 1, explain: 'New and hard material is where the learning happens. Review and fun fill the rest of the time.' },
      { kind: 'choice', title: 'Keeping it going', prompt: 'Which part keeps you motivated?', options: ['Only drills', 'Including a bit of music you enjoy', 'Never playing songs'], answer: 1, explain: 'Playing something you love makes it far easier to come back tomorrow.' },
      {
        kind: 'info', title: 'Use the app',
        body: [
          'Open the Practice tab, pick a song, and use Follow mode to learn it at your own pace. When you can play it comfortably, tap “I can play this”. Come back to the Learn tab when you want to understand something.',
        ],
      },
    ],
  },
];
