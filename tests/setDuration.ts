/**
 * Headless checks for giving a note, a rest or a grace note a note value: SmoOperation.setDuration,
 * the same through batchSelectionOperation, SmoOperation.addDot and removeDot, and
 * SmoOperation.setGraceNoteDuration.  Time that a change frees is filled with rests.
 *
 * Run with: npm run test:set-duration
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoGraceNote, SmoLyric, SmoArticulation } from '../src/smo/data/noteModifiers';
import { PitchLetter } from '../src/smo/data/common';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit, SmoTimeSignature } from '../src/smo/data/measureModifiers';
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

// whole, half, quarter, eighth, 16th, 32nd; DH, DQ and DE are the dotted half, quarter and eighth
const W = 16384, H = 8192, Q = 4096, E = 2048, S = 1024, T = 512;
const DH = 12288, DQ = 6144, DE = 3072;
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
  check('D1 quarter to eighth: an eighth and an eighth of freed time', valuesOf(score) === `${E},${E},${Q},${Q},${Q}`, valuesOf(score));
  check('D2 the freed time is a rest', lettersOf(score) === 'crdef', lettersOf(score));
  check('D3 the measure is still full', isFull(score), `${totalOf(score)}`);
  check('D4 an eighth and an eighth rest are not a beam group', measureOf(score).beamGroups.length === 0,
    `${measureOf(score).beamGroups.length}`);
}
{
  // The beamer carries a beam over a rest inside a group of eighths; that is not changed here
  const score = scoreWith([Q, E, E, H]);
  SmoOperation.setDuration(sel(score, 0), E);
  const groups = measureOf(score).beamGroups.map((bg) => bg.notes.map((nn) => nn.isRest() ? 'r' : nn.pitches[0].letter).join(''));
  check('D4a the measure is beamed again after the change: the eighth, the new rest and the two eighths',
    lettersOf(score) === 'crdef' && groups.join(' ') === 'crde', `${lettersOf(score)} / ${groups.join(' ')}`);
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), S);
  check('D5 quarter to 16th: a 16th, then a 16th rest and an eighth rest, no dot',
    valuesOf(score) === `${S},${S},${E},${Q},${Q},${Q}`, valuesOf(score));
  check('D6 the quarter keeps its pitch and the freed time is rests', lettersOf(score) === 'crrdef', lettersOf(score));
  check('D7 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  const score = scoreWith([DQ, E, H]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('D8 dotted quarter to quarter: a quarter and an eighth rest', valuesOf(score) === `${Q},${E},${E},${H}`, valuesOf(score));
  check('D9 the notes after it are not changed', lettersOf(score) === 'crde', lettersOf(score));
}
{
  const score = scoreWith([W]);
  SmoOperation.setDuration(sel(score, 0), S);
  check('D9a whole to 16th: a 16th rest, an eighth rest, a quarter rest and a half rest',
    valuesOf(score) === `${S},${S},${E},${Q},${H}` && lettersOf(score) === 'crrrr' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([W]);
  SmoOperation.setDuration(sel(score, 0), T);
  check('D9b whole to 32nd: every rest starts where a rest of its size belongs',
    valuesOf(score) === `${T},${T},${S},${E},${Q},${H}` && lettersOf(score) === 'crrrrr' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 1), S);
  check('D9c a quarter on the second beat to 16th: the rests stay in that beat',
    valuesOf(score) === `${Q},${S},${S},${E},${Q},${Q}` && lettersOf(score) === 'cdrref', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([H, H]);
  SmoOperation.setDuration(sel(score, 0), E);
  check('D9d half to eighth: an eighth rest ends the beat, a quarter rest is the next beat',
    valuesOf(score) === `${E},${E},${Q},${H}` && lettersOf(score) === 'crrd', `${valuesOf(score)} ${lettersOf(score)}`);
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
  check('D23 a triplet eighth to 16th: a 16th and a 16th rest in the triplet',
    valuesOf(score) === `${S},${S},${E},${E},${Q},${Q},${Q}` && lettersOf(score) === 'crccdef'
    && notesOf(score).slice(0, 4).every((nn) => nn.isTuplet) && !notesOf(score)[4].isTuplet, `${valuesOf(score)} ${lettersOf(score)}`);
  check('D24 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  // three quarters in the time of a half
  const score = scoreWith([H, H]);
  SmoOperation.makeTuplet(sel(score, 0), { numNotes: 3, notesOccupied: 2, ratioed: false, bracketed: true });
  SmoOperation.setDuration(sel(score, 0), S);
  check('D24a a triplet quarter to 16th: a 16th rest and an eighth rest, split from where the note starts',
    valuesOf(score) === `${S},${S},${E},${Q},${Q},${H}` && lettersOf(score) === 'crrccd', `${valuesOf(score)} ${lettersOf(score)}`);
  check('D24b the rests are in the triplet and the measure is still full',
    notesOf(score).slice(0, 5).every((nn) => nn.isTuplet) && !notesOf(score)[5].isTuplet && isFull(score), `${totalOf(score)}`);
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
  check('D27 two selected halves to quarter: each is a quarter and a quarter rest',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'crdr', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 1)], 'setDuration');
  check('D28 several notes and no value: nothing changes', valuesOf(score) === `${Q},${Q},${Q},${Q}` && isFull(score), valuesOf(score));
  SmoOperation.batchSelectionOperation(score, [sel(score, 0)], 'halveDuration');
  check('D29 the operations that take no value work as before', valuesOf(score) === `${E},${E},${Q},${Q},${Q}`, valuesOf(score));
}

// --- what is left of a note that a longer value takes only part of ---
{
  const score = scoreWith([Q, H, Q]);
  SmoOperation.setDuration(sel(score, 0), H);
  check('L1 quarter to half before a half: the half is gone and what is left of it is a quarter rest',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'cre' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([E, H, Q, E]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('L2 what is left is written by the beat: a quarter rest and an eighth rest, not a dotted quarter',
    valuesOf(score) === `${Q},${Q},${E},${Q},${E}` && lettersOf(score) === 'crref' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, H, Q]);
  notesOf(score)[0].makeRest();
  SmoOperation.setDuration(sel(score, 0), H);
  check('L3 a rest made longer: what is left is a rest too',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'rre', `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- the rests that fill freed time ---
{
  const score = quarters();
  const note = notesOf(score)[0];
  note.addLyric(new SmoLyric(SmoLyric.defaults));
  note.toggleArticulation(new SmoArticulation(SmoArticulation.defaults));
  SmoOperation.addGraceNote(sel(score, 0), new SmoGraceNote({
    pitches: [{ letter: 'g', accidental: 'n', octave: 4 }], ticks: { numerator: E, denominator: 1, remainder: 0 }
  }), 0);
  SmoOperation.setDuration(sel(score, 0), S);
  const [changed, ...others] = notesOf(score);
  const rests = others.slice(0, 2);
  check('F1 the note keeps its lyric, articulation and grace note',
    changed.getTrueLyrics().length === 1 && changed.articulations.length === 1 && changed.graceNotes.length === 1);
  check('F2 the rests have none of them', rests.every((rr) => rr.isRest() && rr.getTrueLyrics().length === 0
    && rr.articulations.length === 0 && rr.graceNotes.length === 0 && rr.textModifiers.length === 0));
  const restPitch = SmoMeasure.defaultPitchForClef['treble'];
  check('F3 the rests sit where a rest sits in the clef, not at the pitch of the note',
    rests.every((rr) => rr.pitches.length === 1 && rr.pitches[0].letter === restPitch.letter && rr.pitches[0].octave === restPitch.octave
      && rr.clef === changed.clef), JSON.stringify(rests.map((rr) => rr.pitches)));
  check('F4 each note and rest has its own id', new Set(notesOf(score).map((nn) => nn.attrs.id)).size === notesOf(score).length);
  const back = SmoScore.deserialize(JSON.stringify(score.serialize()));
  check('F5 the rests survive a save and load', valuesOf(back) === valuesOf(score) && lettersOf(back) === 'crrdef',
    `${valuesOf(back)} ${lettersOf(back)}`);
}
{
  const score = scoreWith([W]);
  notesOf(score)[0].makeRest();
  SmoOperation.setDuration(sel(score, 0), Q);
  check('F6 a whole rest to quarter: a quarter rest and a half rest follow',
    valuesOf(score) === `${Q},${Q},${H}` && lettersOf(score) === 'rrr' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- other meters, and a pickup ---
/** A score whose first measure has this meter and notes of these values */
const scoreIn = (actualBeats: number, beatDuration: number, values: number[]): SmoScore => {
  const score = scoreWith(values);
  const params = SmoTimeSignature.defaults;
  params.times = [{ actualBeats, beatDuration }];
  measureOf(score).timeSignature = new SmoTimeSignature(params);
  return score;
};
{
  const score = scoreIn(6, 8, [DH]);
  SmoOperation.setDuration(sel(score, 0), E);
  check('M1 6/8, a dotted half to eighth: two eighth rests end the beat, a dotted quarter rest is the next',
    valuesOf(score) === `${E},${E},${E},${DQ}` && lettersOf(score) === 'crrr' && totalOf(score) === DH, `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreIn(3, 4, [DH]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('M2 3/4, a dotted half to quarter: two quarter rests',
    valuesOf(score) === `${Q},${Q},${Q}` && lettersOf(score) === 'crr' && totalOf(score) === DH, `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  // The last beat and a half of a 4/4 measure: the dotted quarter starts on the second half of beat 3
  const score = scoreWith([DQ]);
  check('M3 the measure the pickup check starts from is a pickup', measureOf(score).isPickup());
  SmoOperation.setDuration(sel(score, 0), E);
  check('M4 in a pickup the beats are counted from the end: the freed time is beat 4, one quarter rest',
    valuesOf(score) === `${E},${Q}` && lettersOf(score) === 'cr' && totalOf(score) === DQ, `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- the dot ---
{
  const score = quarters();
  SmoOperation.addDot(sel(score, 0));
  check('T1 a dot on a quarter before a quarter: what is left of the second quarter is an eighth rest',
    valuesOf(score) === `${DQ},${E},${Q},${Q}` && lettersOf(score) === 'cref' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, H, Q]);
  SmoOperation.addDot(sel(score, 0));
  check('T2 a dot on a quarter before a half: the half is gone, an eighth rest and a quarter rest are left',
    valuesOf(score) === `${DQ},${E},${Q},${Q}` && lettersOf(score) === 'crre' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.addDot(sel(score, 3));
  check('T3 a dot on the last note would cross the barline: nothing changes',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'cdef', valuesOf(score));
}
{
  const score = scoreWith([DQ, E, H]);
  SmoOperation.removeDot(sel(score, 0));
  check('T4 the dot off a dotted quarter: a quarter and an eighth rest',
    valuesOf(score) === `${Q},${E},${E},${H}` && lettersOf(score) === 'crde' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  const before = notesOf(score).slice();
  SmoOperation.removeDot(sel(score, 0));
  check('T5 the dot off a note that has none: nothing changes',
    notesOf(score).length === 4 && notesOf(score).every((nn, ix) => nn === before[ix]));
}
{
  const score = scoreWith([DQ, E, H]);
  notesOf(score)[0].makeRest();
  SmoOperation.removeDot(sel(score, 0));
  check('T6 the dot off a dotted quarter rest: a quarter rest and an eighth rest',
    valuesOf(score) === `${Q},${E},${E},${H}` && lettersOf(score) === 'rrde', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 2)], 'addDot');
  check('T7 a dot on two selected quarters', valuesOf(score) === `${DQ},${E},${DQ},${E}` && lettersOf(score) === 'crer',
    `${valuesOf(score)} ${lettersOf(score)}`);
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 2)], 'removeDot');
  check('T8 and off again: each is a quarter with two eighth rests after it',
    valuesOf(score) === `${Q},${E},${E},${Q},${E},${E}` && lettersOf(score) === 'crrerr' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- the operations of the duration keys still fill with copies of the note ---
{
  const halved = quarters();
  SmoOperation.halveDuration(sel(halved, 0));
  check('K1 halveDuration: two eighths of the same pitch', valuesOf(halved) === `${E},${E},${Q},${Q},${Q}` && lettersOf(halved) === 'ccdef',
    `${valuesOf(halved)} ${lettersOf(halved)}`);
  const doubled = scoreWith([Q, H, Q]);
  SmoOperation.doubleDuration(sel(doubled, 0));
  check('K2 doubleDuration: what is left of the half is a copy of the note', valuesOf(doubled) === `${H},${Q},${Q}` && lettersOf(doubled) === 'cce',
    `${valuesOf(doubled)} ${lettersOf(doubled)}`);
  const dotted = quarters();
  SmoOperation.dotDuration(sel(dotted, 0));
  check('K3 dotDuration: what is left of the next quarter is a copy of the note', valuesOf(dotted) === `${DQ},${E},${Q},${Q}` && lettersOf(dotted) === 'ccef',
    `${valuesOf(dotted)} ${lettersOf(dotted)}`);
  const refused = scoreWith([Q, H, Q]);
  SmoOperation.dotDuration(sel(refused, 0));
  check('K4 dotDuration before a longer note: nothing changes', valuesOf(refused) === `${Q},${H},${Q}` && lettersOf(refused) === 'cde',
    `${valuesOf(refused)} ${lettersOf(refused)}`);
  const undotted = scoreWith([DQ, E, H]);
  SmoOperation.undotDuration(sel(undotted, 0));
  check('K5 undotDuration: a quarter and an eighth of the same pitch', valuesOf(undotted) === `${Q},${E},${E},${H}` && lettersOf(undotted) === 'ccde',
    `${valuesOf(undotted)} ${lettersOf(undotted)}`);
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
