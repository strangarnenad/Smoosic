/**
 * Headless checks for the state of the selection that controls show (selectionStateOf), for the
 * command table, and for the duration commands: which is lit, which is enabled, their icon and
 * label for notes and for rests, and what they run.  Also that the default toolbar names commands that
 * are there, and that the icons the commands name are in the stylesheets.
 *
 * Run with: npm run test:duration-commands
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoNote } from '../src/smo/data/note';
import { SmoGraceNote } from '../src/smo/data/noteModifiers';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { SelectionState, selectionStateOf } from '../src/render/sui/selectionState';
import { SuiCommands, SuiCommand, CommandContext, commandText } from '../src/ui/commands/command';
import { durationCommands } from '../src/ui/commands/durationCommands';
import { defaultEditorKeys } from '../src/ui/keyBindings/default/editorKeys';
import { defaultRibbonLayout } from '../src/ui/ribbonLayout/default/defaultRibbon';
import { readFileSync } from 'fs';
import { join } from 'path';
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

const W = 16384, H = 8192, Q = 4096, E = 2048, S = 1024, T = 512;
const DQ = 6144, DE = 3072;

/** A score whose first measure (4/4) has notes of these values */
const scoreWith = (values: number[]): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  const measure = score.staves[0].measures[0];
  const proto = measure.voices[0].notes[0];
  measure.voices[0].notes = values.map((tt) => {
    const note = SmoNote.cloneWithDuration(proto, tt);
    note.noteType = 'n';
    return note;
  });
  return score;
};
const notesOf = (score: SmoScore) => score.staves[0].measures[0].voices[0].notes;
const sel = (score: SmoScore, ...ticks: number[]): SmoSelection[] =>
  ticks.map((tick) => SmoSelection.noteSelection(score, 0, 0, 0, tick)!);
const grace = (ticks: number): SmoGraceNote => new SmoGraceNote({
  pitches: [{ letter: 'g', accidental: 'n', octave: 4 }],
  ticks: { numerator: ticks, denominator: 1, remainder: 0 }
});
const is = (state: SelectionState, count: number, baseTicks: number | null, dots: number, rest: boolean) =>
  state.count === count && state.baseTicks === baseTicks && state.dots === dots && state.rest === rest;
const show = (state: SelectionState) => JSON.stringify(state);

// --- the state of the selection ---
{
  const score = scoreWith([Q, Q, E, E, DQ, E]);
  let state = selectionStateOf([], []);
  check('S1 nothing selected', is(state, 0, null, 0, false), show(state));
  state = selectionStateOf(sel(score, 0), []);
  check('S2 one quarter note', is(state, 1, Q, 0, false), show(state));
  state = selectionStateOf(sel(score, 0, 1), []);
  check('S3 two quarter notes: the value they share', is(state, 2, Q, 0, false), show(state));
  state = selectionStateOf(sel(score, 1, 2), []);
  check('S4 a quarter and an eighth: no value', is(state, 2, null, 0, false), show(state));
  state = selectionStateOf(sel(score, 4), []);
  check('S5 a dotted quarter: a quarter with one dot', is(state, 1, Q, 1, false), show(state));
  state = selectionStateOf(sel(score, 0, 4), []);
  check('S6 a quarter and a dotted quarter: no value and no dot', is(state, 2, null, 0, false), show(state));
}
{
  const score = scoreWith([Q, Q, Q, Q]);
  notesOf(score)[0].makeRest();
  notesOf(score)[1].makeRest();
  let state = selectionStateOf(sel(score, 0), []);
  check('S7 a quarter rest', is(state, 1, Q, 0, true), show(state));
  state = selectionStateOf(sel(score, 0, 1), []);
  check('S8 two rests', is(state, 2, Q, 0, true), show(state));
  state = selectionStateOf(sel(score, 1, 2), []);
  check('S9 a rest and a note of the same value: the value, and not a rest', is(state, 2, Q, 0, false), show(state));
}
{
  const score = scoreWith([Q, Q, Q, Q]);
  const g0 = grace(S);
  const g1 = grace(DE);
  SmoOperation.addGraceNote(sel(score, 1)[0], g0, 0);
  SmoOperation.addGraceNote(sel(score, 1)[0], g1, 1);
  let state = selectionStateOf(sel(score, 1), [g0]);
  check('S10 a grace note on a quarter note: the grace note\'s value, not the note\'s', is(state, 1, S, 0, false), show(state));
  state = selectionStateOf(sel(score, 1), [g1]);
  check('S11 a dotted grace note', is(state, 1, E, 1, false), show(state));
  state = selectionStateOf(sel(score, 1), [g0, g1]);
  check('S12 two grace notes of different values: no value', is(state, 2, null, 0, false), show(state));
  notesOf(score)[1].makeRest();
  state = selectionStateOf(sel(score, 1), [g0]);
  check('S13 a grace note on a rest is not a rest', is(state, 1, S, 0, false), show(state));
}
{
  const score = scoreWith([Q, Q, Q, Q]);
  SmoOperation.makeTuplet(sel(score, 0)[0], { numNotes: 3, notesOccupied: 2, ratioed: false, bracketed: true });
  const state = selectionStateOf(sel(score, 0, 1, 2), []);
  check('S14 the notes of a triplet count with the value they are drawn with', is(state, 3, E, 0, false), show(state));
}

// --- the command table ---
SuiCommands.register(durationCommands);
const ids = ['durationWhole', 'durationHalf', 'durationQuarter', 'duration8th', 'duration16th', 'duration32nd',
  'toggleDot', 'doubleDuration', 'halveDuration', 'dotDuration', 'undotDuration'];
check('C1 the duration commands, each under its id',
  durationCommands.length === ids.length && ids.every((id) => SuiCommands.find(id)?.id === id),
  durationCommands.map((cc) => cc.id).join(','));
check('C2 no command under an id that is not there', SuiCommands.find('noSuchCommand') === undefined);
{
  const replacement: SuiCommand = { id: 'durationWhole', label: 'Other', icon: '', run: async () => { } };
  SuiCommands.register([replacement]);
  check('C3 a command registered under an id that is taken replaces the one there', SuiCommands.find('durationWhole') === replacement);
  SuiCommands.register(durationCommands);
}

// --- the duration commands ---
/**
 * A stand-in for the view: it has the state the commands read, and notes what they run.  The
 * duration commands do not read the voice of the selection (tests/voiceCommands.ts checks that part).
 */
const standIn = (values: Pick<SelectionState, 'count' | 'baseTicks' | 'dots' | 'rest'>) => {
  const ran: string[] = [];
  const state: SelectionState = { ...values, voice: 0, voiceCounts: [1] };
  const view = {
    tracker: { selectionState: state },
    setDuration: async (ticks: number) => { ran.push(`setDuration ${ticks}`); },
    batchDurationOperation: async (operation: string) => { ran.push(`batch ${operation}`); }
  };
  return { ctx: { view } as unknown as CommandContext, ran };
};
const command = (id: string) => SuiCommands.find(id)!;
const valueIds = ids.slice(0, 6);
const valueTicks = [W, H, Q, E, S, T];
{
  const { ctx } = standIn({ count: 1, baseTicks: Q, dots: 0, rest: false });
  check('D1 a quarter note selected: only the quarter is lit',
    valueIds.map((id) => command(id).active!(ctx)).join() === [false, false, true, false, false, false].join());
  check('D2 and the dot is not', command('toggleDot').active!(ctx) === false);
  check('D3 they show notes', commandText(command('durationQuarter').label, ctx) === 'Quarter note'
    && commandText(command('durationQuarter').icon, ctx) === 'bv note bv-quarter'
    && commandText(command('duration16th').label, ctx) === '16th note');
  check('D4 all are enabled', [...valueIds, 'toggleDot'].every((id) => command(id).enabled!(ctx)));
}
{
  const { ctx } = standIn({ count: 1, baseTicks: H, dots: 1, rest: true });
  check('D5 a dotted half rest selected: the half and the dot are lit',
    valueIds.map((id) => command(id).active!(ctx)).join() === [false, true, false, false, false, false].join()
    && command('toggleDot').active!(ctx) === true);
  check('D6 they show rests', commandText(command('durationHalf').label, ctx) === 'Half rest'
    && commandText(command('durationHalf').icon, ctx) === 'bv bv-restHalfLegerLine'
    && commandText(command('duration8th').icon, ctx) === 'bv bv-rest8th');
  check('D7 the dot is the same for a rest', commandText(command('toggleDot').label, ctx) === 'Dotted'
    && commandText(command('toggleDot').icon, ctx) === 'bv bv-augmentationDot');
}
{
  const { ctx } = standIn({ count: 2, baseTicks: null, dots: 0, rest: false });
  check('D8 notes of different values selected: nothing is lit, everything is enabled',
    [...valueIds, 'toggleDot'].every((id) => !command(id).active!(ctx) && command(id).enabled!(ctx)));
}
{
  const { ctx } = standIn({ count: 0, baseTicks: null, dots: 0, rest: false });
  check('D9 nothing selected: nothing is enabled', [...valueIds, 'toggleDot'].every((id) => !command(id).enabled!(ctx)));
}
(async () => {
  for (let i = 0; i < valueIds.length; ++i) {
    const { ctx, ran } = standIn({ count: 1, baseTicks: Q, dots: 0, rest: false });
    await command(valueIds[i]).run(ctx);
    check(`D10.${i} ${valueIds[i]} sets ${valueTicks[i]} ticks`, ran.join() === `setDuration ${valueTicks[i]}`, ran.join());
  }
  {
    const { ctx, ran } = standIn({ count: 1, baseTicks: Q, dots: 0, rest: false });
    await command('toggleDot').run(ctx);
    check('D11 the dot on a note without one runs addDot', ran.join() === 'batch addDot', ran.join());
  }
  {
    const { ctx, ran } = standIn({ count: 1, baseTicks: Q, dots: 1, rest: false });
    await command('toggleDot').run(ctx);
    check('D12 the dot on a dotted note runs removeDot', ran.join() === 'batch removeDot', ran.join());
  }
  // --- the default toolbar, and the icons ---
  {
    // The first two groups are the duration commands'; tests/voiceCommands.ts checks the group after them
    const layout = defaultRibbonLayout.toolbar.slice(0, 2);
    check('T1 the default toolbar begins with the six note values, then the dot',
      JSON.stringify(layout) === JSON.stringify([valueIds, ['toggleDot']]), JSON.stringify(layout));
    check('T2 every id in it is a command', layout.every((group) => group.every((id) => SuiCommands.find(id) !== undefined)));
    const css = ['bravuraIcon.css', 'menus.css'].map((name) => readFileSync(join(__dirname, '..', 'src', 'styles', name), 'utf8')).join('\n');
    const note = standIn({ count: 1, baseTicks: Q, dots: 0, rest: false }).ctx;
    const rest = standIn({ count: 1, baseTicks: Q, dots: 0, rest: true }).ctx;
    const classes = new Set<string>();
    layout.forEach((group) => group.forEach((id) => [note, rest].forEach((ctx) =>
      commandText(command(id).icon, ctx).split(' ').forEach((name) => classes.add(name)))));
    const glyphs = [...classes].filter((name) => name.startsWith('bv-'));
    const missing = glyphs.filter((name) => !css.includes(`.${name}::before`));
    check('T3 the stylesheet has a glyph for each icon of the toolbar: six notes, six rests and the dot',
      glyphs.length === 13 && missing.length === 0, `${glyphs.length} glyphs, missing: ${missing.join(' ')}`);
    check('T4 and the classes the icons add to them', classes.has('bv') && classes.has('note') && css.includes('.bv {') && css.includes('.bv.note {'));
  }
  // --- the commands of the duration keys ---
  const keyActions = ['doubleDuration', 'halveDuration', 'dotDuration', 'undotDuration'];
  const bound = defaultEditorKeys.keys.map((kb) => kb.action);
  check('K1 each has the id that a key binding has as its action', keyActions.every((id) => bound.includes(id)));
  for (const id of keyActions) {
    const { ctx, ran } = standIn({ count: 0, baseTicks: null, dots: 0, rest: false });
    await command(id).run(ctx);
    check(`K2 ${id} runs the operation of that name, and is never disabled or lit`,
      ran.join() === `batch ${id}` && command(id).enabled === undefined && command(id).active === undefined, ran.join());
  }
  if (failures > 0) {
    console.log(`${failures} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log('all checks passed');
  }
})();
