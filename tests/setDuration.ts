/**
 * Headless checks for giving a note, a rest or a grace note a note value: SmoOperation.setDuration,
 * the same through batchSelectionOperation, and SmoOperation.setGraceNoteDuration.
 *
 * Run with: npm run test:set-duration
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoGraceNote } from '../src/smo/data/noteModifiers';
import { PitchLetter } from '../src/smo/data/common';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';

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

// whole, half, quarter, eighth, 16th; DQ and DE are the dotted quarter and the dotted eighth
const W = 16384, H = 8192, Q = 4096, E = 2048, S = 1024;
const DQ = 6144, DE = 3072;
const letters: PitchLetter[] = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];

/**
 * A score whose first measure (4/4) has notes of these values.  The first is a C, the second a D
 * and so on, so a check can tell which note is which afterwards.
 */
const scoreWith = (values: number[]): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const measure = score.staves[0].measures[0];
  const proto = measure.voices[0].notes[0];
  measure.voices[0].notes = values.map((tt, ix) => {
    const note = SmoNote.cloneWithDuration(proto, tt);
    note.noteType = 'n';
    note.pitches = [{ letter: letters[ix % letters.length], accidental: 'n', octave: 4 }];
    return note;
  });
  return score;
};
const measureOf = (score: SmoScore) => score.staves[0].measures[0];
const notesOf = (score: SmoScore) => measureOf(score).voices[0].notes;
const sel = (score: SmoScore, tick: number): SmoSelection => SmoSelection.noteSelection(score, 0, 0, 0, tick)!;
/** The values of the notes of the measure, as drawn */
const valuesOf = (score: SmoScore) => notesOf(score).map((nn) => nn.stemTicks).join(',');
/** The pitch letter of each note of the measure, r for a rest */
const lettersOf = (score: SmoScore) => notesOf(score).map((nn) => nn.isRest() ? 'r' : nn.pitches[0].letter).join('');
/** The time the notes of the measure take */
const totalOf = (score: SmoScore) => notesOf(score).reduce((sum, nn) => sum + nn.tickCount, 0);
const isFull = (score: SmoScore) => Math.abs(totalOf(score) - W) < 1;
const quarters = () => scoreWith([Q, Q, Q, Q]);

check('D0 the measure the checks start from is a full 4/4', isFull(quarters()) && valuesOf(quarters()) === `${Q},${Q},${Q},${Q}`);

// --- a shorter value ---
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), E);
  check('D1 quarter to eighth: two eighths', valuesOf(score) === `${E},${E},${Q},${Q},${Q}`, valuesOf(score));
  check('D2 the freed time is filled with a copy of the note', lettersOf(score) === 'ccdef', lettersOf(score));
  check('D3 the measure is still full', isFull(score), `${totalOf(score)}`);
  check('D4 the two eighths are beamed',
    measureOf(score).beamGroups.map((bg) => bg.notes.length).join(',') === '2',
    measureOf(score).beamGroups.map((bg) => bg.notes.length).join(','));
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), S);
  check('D5 quarter to 16th: a 16th and one dotted eighth', valuesOf(score) === `${S},${DE},${Q},${Q},${Q}`, valuesOf(score));
  check('D6 both have the pitch of the quarter', lettersOf(score) === 'ccdef', lettersOf(score));
  check('D7 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  const score = scoreWith([DQ, E, H]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('D8 dotted quarter to quarter: a quarter and an eighth', valuesOf(score) === `${Q},${E},${E},${H}`, valuesOf(score));
  check('D9 the notes after it are not changed', lettersOf(score) === 'ccde', lettersOf(score));
}

// --- a longer value ---
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), H);
  check('D10 quarter to half: the next quarter is gone', valuesOf(score) === `${H},${Q},${Q}`, valuesOf(score));
  check('D11 the half has the pitch of the note that was set', lettersOf(score) === 'cef', lettersOf(score));
  check('D12 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), W);
  check('D13 the first quarter to whole: one whole note', valuesOf(score) === `${W}` && lettersOf(score) === 'c', valuesOf(score));
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 1), W);
  check('D14 a quarter on the second beat to whole would cross the barline: nothing changes',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'cdef', valuesOf(score));
}

// --- no change ---
{
  const score = quarters();
  const before = notesOf(score).slice();
  SmoOperation.setDuration(sel(score, 0), Q);
  check('D15 the value the note already has: nothing changes',
    notesOf(score).length === 4 && notesOf(score).every((nn, ix) => nn === before[ix]));
  SmoOperation.setDuration(sel(score, 0), undefined as any);
  check('D16 no value: nothing changes', valuesOf(score) === `${Q},${Q},${Q},${Q}` && isFull(score), valuesOf(score));
}

// --- rests ---
{
  const score = quarters();
  notesOf(score)[0].makeRest();
  SmoOperation.setDuration(sel(score, 0), E);
  check('D17 a quarter rest to eighth: two eighth rests', valuesOf(score) === `${E},${E},${Q},${Q},${Q}` && lettersOf(score) === 'rrdef',
    `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  notesOf(score)[0].makeRest();
  SmoOperation.setDuration(sel(score, 0), H);
  check('D18 a quarter rest to half: a half rest', valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'ref',
    `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- in a triplet ---
const tripletScore = (): SmoScore => {
  const score = quarters();
  // the first quarter becomes three eighths in the time of two
  SmoOperation.makeTuplet(sel(score, 0), { numNotes: 3, notesOccupied: 2, ratioed: false, bracketed: true });
  return score;
};
{
  const score = tripletScore();
  check('D19 the triplet the checks start from: three eighths, then three quarters',
    valuesOf(score) === `${E},${E},${E},${Q},${Q},${Q}` && isFull(score), `${valuesOf(score)} ${totalOf(score)}`);
  SmoOperation.setDuration(sel(score, 1), Q);
  check('D20 a triplet eighth to quarter takes the next triplet eighth', valuesOf(score) === `${E},${Q},${Q},${Q},${Q}`, valuesOf(score));
  check('D21 both are still in the triplet', notesOf(score).slice(0, 2).every((nn) => nn.isTuplet) && !notesOf(score)[2].isTuplet);
  check('D22 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  // The first note of a triplet holds the tick that three equal parts leave over.  Whatever the
  // stretch does with it, a value twice the note's own must give what doubleDuration gives.
  const ticksOf = (score: SmoScore) => notesOf(score).map((nn) => `${nn.stemTicks}/${nn.tickCount}`).join(',');
  const score = tripletScore();
  const doubled = tripletScore();
  SmoOperation.setDuration(sel(score, 0), Q);
  SmoOperation.doubleDuration(sel(doubled, 0));
  check('D22a the first triplet eighth to quarter: the same as doubling it',
    valuesOf(score) === `${Q},${E},${Q},${Q},${Q}` && ticksOf(score) === ticksOf(doubled), `${ticksOf(score)} / ${ticksOf(doubled)}`);
}
{
  const score = tripletScore();
  SmoOperation.setDuration(sel(score, 0), S);
  check('D23 a triplet eighth to 16th: two 16ths in the triplet',
    valuesOf(score) === `${S},${S},${E},${E},${Q},${Q},${Q}` && notesOf(score).slice(0, 4).every((nn) => nn.isTuplet), valuesOf(score));
  check('D24 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  const score = tripletScore();
  SmoOperation.setDuration(sel(score, 0), H);
  check('D25 a triplet eighth to half would leave the triplet: nothing changes',
    valuesOf(score) === `${E},${E},${E},${Q},${Q},${Q}` && isFull(score), valuesOf(score));
}

// --- several selected notes ---
{
  const score = quarters();
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 1)], 'setDuration', H);
  check('D26 two selected quarters to half: one half, the second quarter is skipped',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'cef', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([H, H]);
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 1)], 'setDuration', Q);
  check('D27 two selected halves to quarter: four quarters',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'ccdd', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 1)], 'setDuration');
  check('D28 several notes and no value: nothing changes', valuesOf(score) === `${Q},${Q},${Q},${Q}` && isFull(score), valuesOf(score));
  SmoOperation.batchSelectionOperation(score, [sel(score, 0)], 'halveDuration');
  check('D29 the operations that take no value work as before', valuesOf(score) === `${E},${E},${Q},${Q},${Q}`, valuesOf(score));
}

// --- grace notes ---
{
  const score = quarters();
  const grace = (letter: PitchLetter, ticks: number): SmoGraceNote => new SmoGraceNote({
    pitches: [{ letter, accidental: 'n', octave: 4 }],
    ticks: { numerator: ticks, denominator: 1, remainder: 0 }
  });
  const g0 = grace('g', E);
  const g1 = grace('a', DE);
  SmoOperation.addGraceNote(sel(score, 1), g0, 0);
  SmoOperation.addGraceNote(sel(score, 1), g1, 1);
  SmoOperation.setGraceNoteDuration(sel(score, 1), g0, S);
  check('G1 a grace note to 16th', g0.tickCount() === S && g0.dots === 0, `${g0.tickCount()}`);
  check('G2 the other grace note of the note is not changed', g1.tickCount() === DE && g1.dots === 1, `${g1.tickCount()}`);
  check('G3 the notes of the measure are not changed',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'cdef' && isFull(score), valuesOf(score));
  SmoOperation.setGraceNoteDuration(sel(score, 1), [g0, g1], Q);
  check('G4 several grace notes at once, and a dotted one loses its dot',
    g0.tickCount() === Q && g1.tickCount() === Q && g1.dots === 0, `${g0.tickCount()} ${g1.tickCount()}`);
  check('G5 the grace notes are still on the note, in order',
    notesOf(score)[1].graceNotes.length === 2 && notesOf(score)[1].graceNotes[0] === g0 && notesOf(score)[1].graceNotes[1] === g1);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
