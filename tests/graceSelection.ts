/**
 * Headless checks for how selected grace notes are shown (src/render/sui/graceSelection.ts).
 * One selected grace note has the note entry caret on it and no outline.  Several are outlined
 * together, so severalGraceBox gives the box that holds them all, and nothing for fewer than two.
 *
 * Run with: npm run test:grace-selection
 */
import { severalGraceBox } from '../src/render/sui/graceSelection';
import { SvgBox } from '../src/smo/data/common';

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};
const box = (x: number, y: number, width: number, height: number): SvgBox => ({ x, y, width, height });
const show = (bb: SvgBox | null) => bb === null ? 'null' : `${bb.x},${bb.y} ${bb.width}x${bb.height}`;
const is = (bb: SvgBox | null, x: number, y: number, width: number, height: number) =>
  bb !== null && bb.x === x && bb.y === y && bb.width === width && bb.height === height;

// Two eighth grace notes as they are drawn: 8 wide, 26 tall, 12 apart
const first = box(148, 100, 8, 26);
const second = box(160, 100, 8, 26);

// --- fewer than two: the caret shows the selection, there is no box ---
check('no grace note selected: no box', severalGraceBox([]) === null);
check('one grace note selected: no box', severalGraceBox([first]) === null);
check('one with a box and one not drawn yet: no box', severalGraceBox([first, null]) === null);
check('none of them drawn yet: no box', severalGraceBox([null, undefined]) === null);

// --- two or more: one box around them ---
let rv = severalGraceBox([first, second]);
check('two side by side: from the left of the first to the right of the second', is(rv, 148, 100, 20, 26), show(rv));

rv = severalGraceBox([second, first]);
check('the order they were selected in does not matter', is(rv, 148, 100, 20, 26), show(rv));

// A grace chord in the middle reaches lower, and a higher grace note starts further up
rv = severalGraceBox([first, box(160, 90, 8, 46), box(172, 96, 8, 26)]);
check('three, the middle one taller: the box takes the highest top and the lowest bottom', is(rv, 148, 90, 32, 46), show(rv));

rv = severalGraceBox([first, undefined, second]);
check('one of three not drawn yet: the box of the other two', is(rv, 148, 100, 20, 26), show(rv));

rv = severalGraceBox([first, first]);
check('the same box twice: that box', is(rv, 148, 100, 8, 26), show(rv));

// --- the boxes passed in are not changed ---
severalGraceBox([first, second]);
check('the boxes passed in are left as they were', is(first, 148, 100, 8, 26) && is(second, 160, 100, 8, 26));

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
