/**
 * Headless checks for SmoMeasure.noteIndexAtTick: the note of a voice that sounds at a time in the
 * measure.  The tracker uses it when the voice is switched, to select the note on the same beat in
 * the other voice.  The switch itself needs the renderer and is checked by hand.
 *
 * Run with: npm run test:voice-switch
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoNote } from '../src/smo/data/note';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';

// The smo layer registers its deserialization factories at app start; do the same here
// without pulling in any UI.
noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

const W = 16384, H = 8192, Q = 4096, E = 2048;
/** Replace a voice with notes of the given tick lengths, creating the voice if it is not there */
const setVoice = (measure: SmoMeasure, voice: number, lengths: number[]) => {
  while (measure.voices.length <= voice) {
    measure.populateVoice(measure.voices.length);
  }
  const template = measure.voices[voice].notes[0];
  measure.voices[voice].notes = lengths.map((ticks) => {
    const note = SmoNote.clone(template);
    note.ticks = { numerator: ticks, denominator: 1, remainder: 0 };
    note.noteType = 'n';
    return note;
  });
};
/** The first measure (4/4) of a new score */
const measureOf = (): { score: SmoScore, measure: SmoMeasure } => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  return { score, measure: score.staves[0].measures[0] };
};
/** The index in a voice for each of these times */
const indices = (measure: SmoMeasure, voice: number, times: number[]) =>
  times.map((ticks) => measure.noteIndexAtTick(voice, ticks)).join();
/** Where each note of a voice starts */
const starts = (measure: SmoMeasure, voice: number) => measure.tickmapForVoice(voice).durationMap;

// --- one voice ---
{
  const { measure } = measureOf();
  setVoice(measure, 0, [Q, Q, Q, Q]);
  check('N1 four quarters: the start of each note gives that note',
    indices(measure, 0, [0, Q, 2 * Q, 3 * Q]) === '0,1,2,3', indices(measure, 0, [0, Q, 2 * Q, 3 * Q]));
  check('N2 a time inside a note gives that note',
    indices(measure, 0, [1, Q - 1, Q + 900, 3 * Q + 1]) === '0,0,1,3', indices(measure, 0, [1, Q - 1, Q + 900, 3 * Q + 1]));
  check('N3 the last tick of the measure gives the last note, and so does a time past the barline',
    indices(measure, 0, [W - 1, W, W + Q]) === '3,3,3', indices(measure, 0, [W - 1, W, W + Q]));
}
{
  const { measure } = measureOf();
  setVoice(measure, 0, [W]);
  check('N4 one whole note: every time gives it', indices(measure, 0, [0, Q, H, W - 1]) === '0,0,0,0', indices(measure, 0, [0, Q, H, W - 1]));
}

// --- two voices that divide the measure differently ---
{
  // voice 1: half, quarter, quarter.  Voice 2: four quarters.
  const { measure } = measureOf();
  setVoice(measure, 0, [H, Q, Q]);
  setVoice(measure, 1, [Q, Q, Q, Q]);
  const v1 = starts(measure, 0);
  const v2 = starts(measure, 1);
  check('N5 from each note of half, quarter, quarter: the quarter of the other voice on beats 1, 3 and 4',
    indices(measure, 1, v1) === '0,2,3', indices(measure, 1, v1));
  check('N6 and back from each of the four quarters: the half note for beats 1 and 2, then the two quarters',
    indices(measure, 0, v2) === '0,0,1,2', indices(measure, 0, v2));
}
{
  // voice 1: eight eighths.  Voice 2: four quarters.
  const { measure } = measureOf();
  setVoice(measure, 0, [E, E, E, E, E, E, E, E]);
  setVoice(measure, 1, [Q, Q, Q, Q]);
  const v1 = starts(measure, 0);
  const v2 = starts(measure, 1);
  check('N7 from each of eight eighths: the quarter of the other voice that sounds then',
    indices(measure, 1, v1) === '0,0,1,1,2,2,3,3', indices(measure, 1, v1));
  check('N8 from each of four quarters: the eighth that starts with it',
    indices(measure, 0, v2) === '0,2,4,6', indices(measure, 0, v2));
  check('N9 the seventh eighth, which has no note of that index in the other voice, gives the quarter on beat 4',
    measure.noteIndexAtTick(1, v1[6]) === 3, measure.noteIndexAtTick(1, v1[6]).toString());
}
{
  // voice 1: a whole note.  Voice 2: four quarters.
  const { measure } = measureOf();
  setVoice(measure, 0, [W]);
  setVoice(measure, 1, [Q, Q, Q, Q]);
  check('N10 from each of four quarters to a voice of one whole note: the whole note',
    indices(measure, 0, starts(measure, 1)) === '0,0,0,0', indices(measure, 0, starts(measure, 1)));
  check('N11 and from the whole note: the first quarter', measure.noteIndexAtTick(1, starts(measure, 0)[0]) === 0);
}

// --- a triplet ---
{
  // voice 1: a triplet of eighths on beat 1, then three quarters.  Voice 2: four quarters.
  const { score, measure } = measureOf();
  setVoice(measure, 0, [Q, Q, Q, Q]);
  SmoOperation.makeTuplet(SmoSelection.noteSelection(score, 0, 0, 0, 0)!, { numNotes: 3, notesOccupied: 2, bracketed: true, ratioed: false });
  setVoice(measure, 1, [Q, Q, Q, Q]);
  const v1 = starts(measure, 0);
  check('N12 builder: the triplet makes six notes, the fourth on beat 2', v1.length === 6 && v1[3] === Q, v1.join());
  check('N13 from each note of the triplet: the quarter on beat 1; from the quarters after it: beats 2, 3 and 4',
    indices(measure, 1, v1) === '0,0,0,1,2,3', indices(measure, 1, v1));
  check('N14 the middle of beat 1 is in the second note of the triplet, and the tick before beat 2 in the third',
    indices(measure, 0, [E, Q - 1]) === '1,2', indices(measure, 0, [E, Q - 1]));
  check('N15 from each quarter of the other voice: the first note of the triplet, then the three quarters',
    indices(measure, 0, starts(measure, 1)) === '0,3,4,5', indices(measure, 0, starts(measure, 1)));
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
