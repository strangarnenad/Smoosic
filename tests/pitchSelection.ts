/**
 * Headless checks for the rule that a pitch of a chord stays selected only while the note entry
 * caret stays on its note (src/render/sui/pitchSelection.ts).  What the tracker and the caret do
 * with the result needs the renderer and is checked in a browser.
 *
 * Run with: npm run test:pitch-selection
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSelection } from '../src/smo/xform/selections';
import { caretNoteKey, keepPitchOnCaretNote } from '../src/render/sui/pitchSelection';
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

const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
/** The note of the first measure at an index, with these pitches selected */
const at = (tick: number, pitches: number[] = []): SmoSelection => {
  const selection = SmoSelection.noteSelection(score, 0, 0, 0, tick) as SmoSelection;
  selection.selector.pitches = pitches;
  return selection;
};

check('P1 one selected note is the caret note', caretNoteKey([at(1)], false) === '0-0-0-1');
check('P2 several selected notes: the caret is on none', caretNoteKey([at(0), at(1)], false) === '');
check('P3 a grace note is selected: the caret is not on the note', caretNoteKey([at(1)], true) === '');
check('P4 nothing selected', caretNoteKey([], false) === '');
{
  const chord = at(0, [1]);
  const got = keepPitchOnCaretNote([chord], false, '0-0-0-0');
  check('P5 the caret has not moved: the pitch stays',
    got.kept && !got.dropped && chord.selector.pitches.join() === '1' && got.caretNote === '0-0-0-0');
}
{
  // the pitch was left on this note when the caret was last here
  const chord = at(0, [1]);
  const got = keepPitchOnCaretNote([chord], false, '0-0-0-1');
  check('P6 the caret comes back to the note: the pitch is gone',
    !got.kept && got.dropped && chord.selector.pitches.length === 0 && got.caretNote === '0-0-0-0');
}
{
  const chord = at(0, [1]);
  const got = keepPitchOnCaretNote([chord, at(1)], false, '0-0-0-0');
  check('P7 a second note is selected too: the pitch is gone',
    !got.kept && got.dropped && chord.selector.pitches.length === 0 && got.caretNote === '');
}
{
  const chord = at(0, [1]);
  const got = keepPitchOnCaretNote([chord], true, '0-0-0-0');
  check('P8 the caret goes onto a grace note of the note: the pitch is gone',
    !got.kept && got.dropped && chord.selector.pitches.length === 0 && got.caretNote === '');
  const back = keepPitchOnCaretNote([chord], false, got.caretNote);
  check('P9 back on the note, no pitch is selected',
    !back.kept && !back.dropped && chord.selector.pitches.length === 0 && back.caretNote === '0-0-0-0');
}
{
  const got = keepPitchOnCaretNote([at(2)], false, '0-0-0-0');
  check('P10 a note with no selected pitch: nothing to take off', !got.kept && !got.dropped && got.caretNote === '0-0-0-2');
}
{
  // several notes stay selected: a pitch that got onto one of them goes each time
  const chord = at(0, [1]);
  const got = keepPitchOnCaretNote([chord, at(1)], false, '');
  check('P11 several notes selected before and now: no pitch stays', !got.kept && got.dropped && chord.selector.pitches.length === 0);
}

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
