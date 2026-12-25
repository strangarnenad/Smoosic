/**
 * Headless checks for the voice of the selection (selectionStateOf) and for the voice commands:
 * which is lit, which is enabled, which says that it adds a voice, and what they run.  Also that the
 * default toolbar names them, and that the stylesheet has their icons.
 *
 * Run with: npm run test:voice-commands
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoMeasure } from '../src/smo/data/measure';
import { SmoNote } from '../src/smo/data/note';
import { SmoGraceNote } from '../src/smo/data/noteModifiers';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';
import { SelectionState, selectionStateOf } from '../src/render/sui/selectionState';
import { SuiCommands, CommandContext, commandText } from '../src/ui/commands/command';
import { voiceCommands } from '../src/ui/commands/voiceCommands';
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

const Q = 4096;
/** Give a measure this many voices, each of four quarter notes */
const setVoices = (measure: SmoMeasure, count: number) => {
  while (measure.voices.length < count) {
    measure.populateVoice(measure.voices.length);
  }
  measure.voices.forEach((voice) => {
    const template = voice.notes[0];
    voice.notes = [Q, Q, Q, Q].map((ticks) => {
      const note = SmoNote.clone(template);
      note.ticks = { numerator: ticks, denominator: 1, remainder: 0 };
      note.noteType = 'n';
      return note;
    });
  });
};
/** A score of four 4/4 measures that have one, two, three and four voices */
const buildScore = (): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < 4) {
    score.addMeasure(score.staves[0].measures.length - 1);
  }
  score.staves[0].measures.forEach((measure, ix) => setVoices(measure, ix + 1));
  return score;
};
const sel = (score: SmoScore, measure: number, voice: number, ...ticks: number[]): SmoSelection[] =>
  ticks.map((tick) => SmoSelection.noteSelection(score, 0, measure, voice, tick)!);
const voiceOf = (state: SelectionState, voice: number | null, counts: number[]) =>
  state.voice === voice && state.voiceCounts.join() === counts.join();
const show = (state: SelectionState) => `voice ${state.voice}, voiceCounts [${state.voiceCounts.join()}]`;

// --- the voice of the selection ---
const score = buildScore();
check('builder: four measures of one, two, three and four voices',
  score.staves[0].measures.map((measure) => measure.voices.length).join() === '1,2,3,4');
{
  let state = selectionStateOf([], []);
  check('V1 nothing selected: no voice and no measure', voiceOf(state, null, []), show(state));
  state = selectionStateOf(sel(score, 0, 0, 1), []);
  check('V2 a note in a measure of one voice: voice 1, one voice there', voiceOf(state, 0, [1]), show(state));
  state = selectionStateOf(sel(score, 1, 1, 2), []);
  check('V3 a note of voice 2 in a measure of two voices', voiceOf(state, 1, [2]), show(state));
  state = selectionStateOf(sel(score, 1, 0, 0, 1, 2), []);
  check('V4 three notes of voice 1 in one measure: that voice, and the measure once', voiceOf(state, 0, [2]), show(state));
  state = selectionStateOf([...sel(score, 1, 0, 1), ...sel(score, 1, 1, 1)], []);
  check('V5 notes of voice 1 and voice 2 together: no voice', voiceOf(state, null, [2]), show(state));
  state = selectionStateOf([...sel(score, 0, 0, 3), ...sel(score, 1, 0, 0)], []);
  check('V6 voice 1 across measures of one and two voices: the voices of each, in order', voiceOf(state, 0, [1, 2]), show(state));
  state = selectionStateOf([...sel(score, 1, 0, 3), ...sel(score, 2, 0, 0), ...sel(score, 3, 0, 0)], []);
  check('V7 across measures of two, three and four voices', voiceOf(state, 0, [2, 3, 4]), show(state));
  state = selectionStateOf(sel(score, 3, 3, 0), []);
  check('V8 a note of voice 4', voiceOf(state, 3, [4]), show(state));
}
{
  const graceScore = buildScore();
  const grace = new SmoGraceNote({
    pitches: [{ letter: 'g', accidental: 'n', octave: 4 }],
    ticks: { numerator: 1024, denominator: 1, remainder: 0 }
  });
  const onto = sel(graceScore, 1, 1, 2);
  SmoOperation.addGraceNote(onto[0], grace, 0);
  const state = selectionStateOf(onto, [grace]);
  check('V9 a grace note selected: the voice of the note it is on', voiceOf(state, 1, [2]) && state.count === 1, show(state));
}

// --- the command table ---
SuiCommands.register(voiceCommands);
const ids = ['voice1', 'voice2', 'voice3', 'voice4'];
check('C1 the four voice commands, each under its id',
  voiceCommands.length === 4 && ids.every((id) => SuiCommands.find(id)?.id === id), voiceCommands.map((cc) => cc.id).join());

// --- the voice commands ---
/** A stand-in for the view: it has the state the commands read, and notes what they run */
const standIn = (voice: number | null, voiceCounts: number[]) => {
  const ran: string[] = [];
  const state: SelectionState = { count: voiceCounts.length ? 1 : 0, baseTicks: Q, dots: 0, rest: false, voice, voiceCounts };
  const view = {
    tracker: { selectionState: state, clearModifierSelections: () => { ran.push('clear'); } },
    populateVoice: async (index: number) => { ran.push(`populateVoice ${index}`); }
  };
  return { ctx: { view } as unknown as CommandContext, ran };
};
const command = (id: string) => SuiCommands.find(id)!;
const lit = (ctx: CommandContext) => ids.map((id) => command(id).active!(ctx)).join();
const enabled = (ctx: CommandContext) => ids.map((id) => command(id).enabled!(ctx)).join();
const labels = (ctx: CommandContext) => ids.map((id) => commandText(command(id).label, ctx)).join(' / ');
const icons = (ctx: CommandContext) => ids.map((id) => commandText(command(id).icon, ctx));
const plus = (ctx: CommandContext) => icons(ctx).map((icon) => icon.split(' ').includes('is-new')).join();
{
  const { ctx } = standIn(0, [1]);
  check('D1 voice 1 of a measure with one voice: 1 is lit', lit(ctx) === 'true,false,false,false', lit(ctx));
  check('D2 1 and 2 are enabled; 3 and 4 are not', enabled(ctx) === 'true,true,false,false', enabled(ctx));
  check('D3 2 says that it adds the voice', labels(ctx) === 'Voice 1 / Add voice 2 / Voice 3 / Voice 4', labels(ctx));
  check('D4 and only 2 has the plus', plus(ctx) === 'false,true,false,false', plus(ctx));
  check('D5 each icon is the number of its voice',
    icons(ctx).join('|') === 'voice-num voice-num-1|voice-num voice-num-2 is-new|voice-num voice-num-3|voice-num voice-num-4', icons(ctx).join('|'));
}
{
  const { ctx } = standIn(1, [2]);
  check('D6 voice 2 of a measure with two voices: 2 is lit', lit(ctx) === 'false,true,false,false', lit(ctx));
  check('D7 1, 2 and 3 are enabled', enabled(ctx) === 'true,true,true,false', enabled(ctx));
  check('D8 3 adds its voice; 2 no longer does', labels(ctx) === 'Voice 1 / Voice 2 / Add voice 3 / Voice 4' && plus(ctx) === 'false,false,true,false',
    `${labels(ctx)} ${plus(ctx)}`);
}
{
  const { ctx } = standIn(3, [4]);
  check('D9 voice 4 of a measure with four voices: 4 is lit, all are enabled, none adds a voice',
    lit(ctx) === 'false,false,false,true' && enabled(ctx) === 'true,true,true,true' && plus(ctx) === 'false,false,false,false',
    `${lit(ctx)} ${enabled(ctx)} ${plus(ctx)}`);
}
{
  const { ctx } = standIn(null, [2]);
  check('D10 notes of two voices selected: nothing is lit, and the buttons work as for the measure',
    lit(ctx) === 'false,false,false,false' && enabled(ctx) === 'true,true,true,false', `${lit(ctx)} ${enabled(ctx)}`);
}
{
  const { ctx } = standIn(null, []);
  check('D11 nothing selected: nothing is enabled, lit or adding', enabled(ctx) === 'false,false,false,false'
    && lit(ctx) === 'false,false,false,false' && plus(ctx) === 'false,false,false,false', `${enabled(ctx)} ${lit(ctx)} ${plus(ctx)}`);
}
{
  // The first selected measure has two voices and the next has one
  const { ctx } = standIn(0, [2, 1]);
  check('D12 measures of two voices and of one: 2 has the plus, for the measure that lacks it; 3 has it too',
    plus(ctx) === 'false,true,true,false' && enabled(ctx) === 'true,true,true,false', `${plus(ctx)} ${enabled(ctx)}`);
}
{
  // The first selected measure has one voice and the next has two: voice 3 could be added to the
  // second only, and the selection would stay in the first
  const { ctx } = standIn(0, [1, 2]);
  check('D13 measures of one voice and of two: 3 is not enabled, since the first measure cannot have it yet',
    enabled(ctx) === 'true,true,false,false', enabled(ctx));
}
(async () => {
  for (let voice = 0; voice < 4; ++voice) {
    const { ctx, ran } = standIn(voice === 0 ? 1 : 0, [4]);
    await command(ids[voice]).run(ctx);
    check(`R1.${voice} ${ids[voice]} drops the modifier selection, then goes to voice ${voice + 1}`,
      ran.join() === `clear,populateVoice ${voice}`, ran.join());
  }
  {
    const { ctx, ran } = standIn(0, [1]);
    await command('voice2').run(ctx);
    check('R2 the voice that is added runs the same operation', ran.join() === 'clear,populateVoice 1', ran.join());
  }
  {
    const { ctx, ran } = standIn(1, [2]);
    await command('voice2').run(ctx);
    check('R3 the voice that everything selected is in already: nothing runs', ran.length === 0, ran.join());
  }
  {
    const { ctx, ran } = standIn(null, [2]);
    await command('voice1').run(ctx);
    check('R4 notes of two voices selected: the command goes to its voice', ran.join() === 'clear,populateVoice 0', ran.join());
  }
  // --- the default toolbar, and the icons ---
  {
    const layout = defaultRibbonLayout.toolbar;
    check('T1 the default toolbar ends with the four voices', JSON.stringify(layout[layout.length - 1]) === JSON.stringify(ids), JSON.stringify(layout));
    const css = readFileSync(join(__dirname, '..', 'src', 'styles', 'ribbon.css'), 'utf8');
    const missing = [1, 2, 3, 4].filter((voice) => !css.includes(`.voice-num-${voice}::before { content: "${voice}"; }`));
    check('T2 the stylesheet has the number of each voice', missing.length === 0, `missing: ${missing.join(' ')}`);
    check('T3 and the plus of a voice that is added', css.includes('.voice-num {') && css.includes('.voice-num.is-new::after {'));
  }
  if (failures > 0) {
    console.log(`${failures} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log('all checks passed');
  }
})();
