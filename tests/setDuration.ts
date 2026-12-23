/**
 * Headless checks for giving a note, a rest or a grace note a note value: SmoOperation.setDuration,
 * the same through batchSelectionOperation, SmoOperation.addDot and removeDot, and
 * SmoOperation.setGraceNoteDuration.  Time that a change frees is filled with notes of the same
 * pitches, written by the beat.
 *
 * Run with: npm run test:set-duration
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoGraceNote, SmoLyric, SmoArticulation, SmoOrnament, SmoDynamicText } from '../src/smo/data/noteModifiers';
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
  check('D2 the freed time is a note of the same pitch', lettersOf(score) === 'ccdef', lettersOf(score));
  check('D3 the measure is still full', isFull(score), `${totalOf(score)}`);
  const groups = measureOf(score).beamGroups.map((bg) => bg.notes.map((nn) => nn.pitches[0].letter).join(''));
  check('D4 the two eighths are beamed together', groups.join(' ') === 'cc', groups.join(' '));
}
{
  const score = scoreWith([Q, E, E, H]);
  SmoOperation.setDuration(sel(score, 0), E);
  const groups = measureOf(score).beamGroups.map((bg) => bg.notes.map((nn) => nn.isRest() ? 'r' : nn.pitches[0].letter).join(''));
  check('D4a the measure is beamed again after the change: the two eighths with the two after them',
    lettersOf(score) === 'ccdef' && groups.join(' ') === 'ccde', `${lettersOf(score)} / ${groups.join(' ')}`);
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 0), S);
  check('D5 quarter to 16th: a 16th, then a 16th and an eighth, no dot',
    valuesOf(score) === `${S},${S},${E},${Q},${Q},${Q}`, valuesOf(score));
  check('D6 all three have the pitch of the quarter', lettersOf(score) === 'cccdef', lettersOf(score));
  check('D7 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  const score = scoreWith([DQ, E, H]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('D8 dotted quarter to quarter: a quarter and an eighth', valuesOf(score) === `${Q},${E},${E},${H}`, valuesOf(score));
  check('D9 the eighth has its pitch, and the notes after it are not changed', lettersOf(score) === 'ccde', lettersOf(score));
}
{
  const score = scoreWith([W]);
  SmoOperation.setDuration(sel(score, 0), S);
  check('D9a whole to 16th: then a 16th, an eighth, a quarter and a half of the same pitch, no dots',
    valuesOf(score) === `${S},${S},${E},${Q},${H}` && lettersOf(score) === 'ccccc' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([W]);
  SmoOperation.setDuration(sel(score, 0), T);
  check('D9b whole to 32nd: every new note starts where a note of its size belongs',
    valuesOf(score) === `${T},${T},${S},${E},${Q},${H}` && lettersOf(score) === 'cccccc' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = quarters();
  SmoOperation.setDuration(sel(score, 1), S);
  check('D9c a quarter on the second beat to 16th: the new notes stay in that beat',
    valuesOf(score) === `${Q},${S},${S},${E},${Q},${Q}` && lettersOf(score) === 'cdddef', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([H, H]);
  SmoOperation.setDuration(sel(score, 0), E);
  check('D9d half to eighth: an eighth ends the beat, a quarter is the next beat',
    valuesOf(score) === `${E},${E},${Q},${H}` && lettersOf(score) === 'cccd', `${valuesOf(score)} ${lettersOf(score)}`);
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
    valuesOf(score) === `${S},${S},${E},${E},${Q},${Q},${Q}` && lettersOf(score) === 'ccccdef'
    && notesOf(score).slice(0, 4).every((nn) => nn.isTuplet) && !notesOf(score)[4].isTuplet, `${valuesOf(score)} ${lettersOf(score)}`);
  check('D24 the measure is still full', isFull(score), `${totalOf(score)}`);
}
{
  // three quarters in the time of a half
  const score = scoreWith([H, H]);
  SmoOperation.makeTuplet(sel(score, 0), { numNotes: 3, notesOccupied: 2, ratioed: false, bracketed: true });
  SmoOperation.setDuration(sel(score, 0), S);
  check('D24a a triplet quarter to 16th: then a 16th and an eighth, split from where the note starts',
    valuesOf(score) === `${S},${S},${E},${Q},${Q},${H}` && lettersOf(score) === 'cccccd', `${valuesOf(score)} ${lettersOf(score)}`);
  check('D24b the new notes are in the triplet and the measure is still full',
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
  check('D27 two selected halves to quarter: each is two quarters',
    valuesOf(score) === `${Q},${Q},${Q},${Q}` && lettersOf(score) === 'ccdd', `${valuesOf(score)} ${lettersOf(score)}`);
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
  check('L1 quarter to half before a half: what is left of the half is a quarter of its pitch',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'cde' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([E, H, Q, E]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('L2 what is left is written by the beat: a quarter and an eighth of its pitch, not a dotted quarter',
    valuesOf(score) === `${Q},${Q},${E},${Q},${E}` && lettersOf(score) === 'cddef' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, H, Q]);
  notesOf(score)[0].makeRest();
  SmoOperation.setDuration(sel(score, 0), H);
  check('L3 a rest made longer: what is left of the note it took part of is still that note',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'rde', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, H, Q]);
  notesOf(score)[1].makeRest();
  SmoOperation.setDuration(sel(score, 0), H);
  check('L4 a note that takes part of a rest: what is left is a rest',
    valuesOf(score) === `${H},${Q},${Q}` && lettersOf(score) === 'cre', `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, Q, H]);
  SmoOperation.setDuration(sel(score, 0), DH);
  check('L5 a value that takes one note whole and part of the next: what is left is of the last one taken',
    valuesOf(score) === `${DH},${Q}` && lettersOf(score) === 'ce' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  // What is written on a note that is partly taken stays on it
  const marked = (values: number[]): SmoScore => {
    const score = scoreWith(values);
    notesOf(score)[1].addLyric(new SmoLyric(SmoLyric.defaults));
    notesOf(score)[1].toggleArticulation(new SmoArticulation(SmoArticulation.defaults));
    return score;
  };
  const marks = (score: SmoScore) => notesOf(score).map((nn) => `${nn.getTrueLyrics().length}${nn.articulations.length}`).join(',');
  const one = marked([Q, Q, Q, Q]);
  SmoOperation.addDot(sel(one, 0));
  check('L6 a partly taken note keeps its lyric and articulation',
    lettersOf(one) === 'cdef' && marks(one) === '00,11,00,00', `${lettersOf(one)} ${marks(one)}`);
  const two = marked([Q, H, Q]);
  SmoOperation.addDot(sel(two, 0));
  check('L7 when two notes are left of it, the first one keeps them',
    valuesOf(two) === `${DQ},${E},${Q},${Q}` && lettersOf(two) === 'cdde' && marks(two) === '00,11,00,00', `${valuesOf(two)} ${lettersOf(two)} ${marks(two)}`);
}

// --- the notes that fill freed time ---
{
  const score = quarters();
  const note = notesOf(score)[0];
  note.addLyric(new SmoLyric(SmoLyric.defaults));
  note.addDynamic(new SmoDynamicText(SmoDynamicText.defaults));
  note.toggleArticulation(new SmoArticulation(SmoArticulation.defaults));
  note.toggleOrnament(new SmoOrnament(SmoOrnament.defaults));
  SmoOperation.addGraceNote(sel(score, 0), new SmoGraceNote({
    pitches: [{ letter: 'g', accidental: 'n', octave: 4 }], ticks: { numerator: E, denominator: 1, remainder: 0 }
  }), 0);
  note.noteHead = 'x2';
  note.flagState = SmoNote.flagStates.down;
  SmoOperation.setDuration(sel(score, 0), S);
  const [changed, ...others] = notesOf(score);
  const added = others.slice(0, 2);
  check('F1 the note keeps its lyric, dynamic, articulation, ornament and grace note',
    changed.getTrueLyrics().length === 1 && changed.textModifiers.length === 2 && changed.articulations.length === 1
    && changed.ornaments.length === 1 && changed.graceNotes.length === 1);
  check('F2 the new notes have none of them', added.every((nn) => !nn.isRest() && nn.textModifiers.length === 0
    && nn.articulations.length === 0 && nn.ornaments.length === 0 && nn.graceNotes.length === 0),
    JSON.stringify(added.map((nn) => [nn.noteType, nn.textModifiers.length, nn.articulations.length, nn.ornaments.length, nn.graceNotes.length])));
  check('F3 they have its pitch, note head, stem direction and clef',
    added.every((nn) => JSON.stringify(nn.pitches) === JSON.stringify(changed.pitches) && nn.noteHead === 'x2'
      && nn.flagState === SmoNote.flagStates.down && nn.clef === changed.clef),
    JSON.stringify(added.map((nn) => [nn.pitches, nn.noteHead, nn.flagState])));
  check('F4 each note has its own id', new Set(notesOf(score).map((nn) => nn.attrs.id)).size === notesOf(score).length);
  const back = SmoScore.deserialize(JSON.stringify(score.serialize()));
  check('F5 the new notes survive a save and load', valuesOf(back) === valuesOf(score) && lettersOf(back) === 'cccdef',
    `${valuesOf(back)} ${lettersOf(back)}`);
}
{
  const score = scoreWith([H, H]);
  notesOf(score)[0].pitches = [{ letter: 'c', accidental: 'n', octave: 4 }, { letter: 'e', accidental: 'b', octave: 4 }];
  SmoOperation.setDuration(sel(score, 0), Q);
  const chords = notesOf(score).slice(0, 2).map((nn) => nn.pitches.map((pp) => pp.letter + pp.accidental).join('+'));
  check('F5a a chord is copied whole', valuesOf(score) === `${Q},${Q},${H}` && chords.join(' ') === 'cn+eb cn+eb', chords.join(' '));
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
  check('M1 6/8, a dotted half to eighth: two eighths end the beat, a dotted quarter is the next',
    valuesOf(score) === `${E},${E},${E},${DQ}` && lettersOf(score) === 'cccc' && totalOf(score) === DH, `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreIn(3, 4, [DH]);
  SmoOperation.setDuration(sel(score, 0), Q);
  check('M2 3/4, a dotted half to quarter: two more quarters',
    valuesOf(score) === `${Q},${Q},${Q}` && lettersOf(score) === 'ccc' && totalOf(score) === DH, `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  // The last beat and a half of a 4/4 measure: the dotted quarter starts on the second half of beat 3
  const score = scoreWith([DQ]);
  check('M3 the measure the pickup check starts from is a pickup', measureOf(score).isPickup());
  SmoOperation.setDuration(sel(score, 0), E);
  check('M4 in a pickup the beats are counted from the end: the freed time is beat 4, one quarter',
    valuesOf(score) === `${E},${Q}` && lettersOf(score) === 'cc' && totalOf(score) === DQ, `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- the dot ---
{
  const score = quarters();
  SmoOperation.addDot(sel(score, 0));
  check('T1 a dot on a quarter before a quarter: what is left of the second quarter is an eighth of its pitch',
    valuesOf(score) === `${DQ},${E},${Q},${Q}` && lettersOf(score) === 'cdef' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}
{
  const score = scoreWith([Q, H, Q]);
  SmoOperation.addDot(sel(score, 0));
  check('T2 a dot on a quarter before a half: an eighth and a quarter are left of the half',
    valuesOf(score) === `${DQ},${E},${Q},${Q}` && lettersOf(score) === 'cdde' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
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
  check('T4 the dot off a dotted quarter: a quarter and an eighth of its pitch',
    valuesOf(score) === `${Q},${E},${E},${H}` && lettersOf(score) === 'ccde' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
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
  check('T7 a dot on two selected quarters: each takes half of the quarter after it', valuesOf(score) === `${DQ},${E},${DQ},${E}` && lettersOf(score) === 'cdef',
    `${valuesOf(score)} ${lettersOf(score)}`);
  SmoOperation.batchSelectionOperation(score, [sel(score, 0), sel(score, 2)], 'removeDot');
  check('T8 and off again: each is a quarter and an eighth of its pitch, before the eighth that was left',
    valuesOf(score) === `${Q},${E},${E},${Q},${E},${E}` && lettersOf(score) === 'ccdeef' && isFull(score), `${valuesOf(score)} ${lettersOf(score)}`);
}

// --- the operations of the duration keys still fill with full copies of the note ---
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
  const sung = quarters();
  notesOf(sung)[0].addLyric(new SmoLyric(SmoLyric.defaults));
  SmoOperation.halveDuration(sel(sung, 0));
  check('K6 their copies still carry what is written on the note', notesOf(sung).slice(0, 2).every((nn) => nn.getTrueLyrics().length === 1));
  // the mirror of L2: the keys leave one dotted quarter, and it is a copy of the lengthened note
  const offBeat = scoreWith([E, H, Q, E]);
  SmoOperation.doubleDuration(sel(offBeat, 0));
  check('K7 and are not written by the beat: what is left of the half is one dotted quarter',
    valuesOf(offBeat) === `${Q},${DQ},${Q},${E}` && lettersOf(offBeat) === 'ccef', `${valuesOf(offBeat)} ${lettersOf(offBeat)}`);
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
