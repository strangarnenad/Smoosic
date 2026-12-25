// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * The commands that go to a voice, one for each of the four voices.  A measure has voice 1 and may
 * have more; a command for a voice that the measure does not have yet adds it, as Voices > Voice N
 * does, and says so in its label and its icon.
 * @module /ui/commands/voiceCommands
 */
import { SuiCommand, CommandContext } from './command';

const state = (ctx: CommandContext) => ctx.view.tracker.selectionState;
/** The voices of the first selected measure: the one the selection is in after the switch */
const voicesHere = (ctx: CommandContext) => state(ctx).voiceCounts[0] ?? 0;
/** Running the command adds this voice to a selected measure: one that has exactly the voices before it */
const adds = (ctx: CommandContext, voice: number) => state(ctx).voiceCounts.includes(voice);

/**
 * @category SuiCommand
 */
export const voiceCommands: SuiCommand[] = [0, 1, 2, 3].map((voice): SuiCommand => ({
  id: `voice${voice + 1}`,
  label: (ctx) => adds(ctx, voice) ? `Add voice ${voice + 1}` : `Voice ${voice + 1}`,
  // The number of the voice, with a plus while running the command adds the voice
  icon: (ctx) => `voice-num voice-num-${voice + 1}${adds(ctx, voice) ? ' is-new' : ''}`,
  run: async (ctx) => {
    // Everything selected is in this voice already: leave the selection as it is
    if (state(ctx).voice === voice) {
      return;
    }
    // A selected grace note or marking belongs to the note that the selection leaves
    ctx.view.tracker.clearModifierSelections();
    // What Voices > Voice N runs: go to the voice, after adding it to the measures that end just before it
    await ctx.view.populateVoice(voice);
  },
  // The measure has the voice, or exactly the voices before it
  enabled: (ctx) => state(ctx).voiceCounts.length > 0 && voicesHere(ctx) >= voice,
  active: (ctx) => state(ctx).voice === voice
}));
