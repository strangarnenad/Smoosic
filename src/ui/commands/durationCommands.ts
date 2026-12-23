// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * The commands that change the length of what is selected: one for each note value, the dot, and
 * the four that the duration keys run.
 * @module /ui/commands/durationCommands
 */
import { SuiCommand, CommandContext } from './command';

const state = (ctx: CommandContext) => ctx.view.tracker.selectionState;
const hasSelection = (ctx: CommandContext) => state(ctx).count > 0;

/** The note values, each with the icon of its note and of its rest */
const values = [
  { id: 'durationWhole', name: 'Whole', note: 'bv note bv-noteWhole', rest: 'bv bv-restWholeLegerLine', ticks: 16384 },
  { id: 'durationHalf', name: 'Half', note: 'bv note bv-noteHalfUp', rest: 'bv bv-restHalfLegerLine', ticks: 8192 },
  { id: 'durationQuarter', name: 'Quarter', note: 'bv note bv-quarter', rest: 'bv bv-restQuarter', ticks: 4096 },
  { id: 'duration8th', name: 'Eighth', note: 'bv note bv-eighth', rest: 'bv bv-rest8th', ticks: 2048 },
  { id: 'duration16th', name: '16th', note: 'bv note bv-note16thUp', rest: 'bv bv-rest16th', ticks: 1024 },
  { id: 'duration32nd', name: '32nd', note: 'bv note bv-note32ndUp', rest: 'bv bv-rest32nd', ticks: 512 }
];

/**
 * @category SuiCommand
 */
export const durationCommands: SuiCommand[] = [
  // Give what is selected a note value.  While a rest is selected these are the rests: "Quarter rest".
  ...values.map((value): SuiCommand => ({
    id: value.id,
    label: (ctx) => `${value.name} ${state(ctx).rest ? 'rest' : 'note'}`,
    icon: (ctx) => state(ctx).rest ? value.rest : value.note,
    run: async ({ view }) => {
      await view.setDuration(value.ticks);
    },
    enabled: hasSelection,
    active: (ctx) => state(ctx).baseTicks === value.ticks
  })),
  {
    id: 'toggleDot',
    label: 'Dotted',
    icon: 'bv bv-augmentationDot',
    run: async (ctx) => {
      // Like the note values, the dot writes what fills freed time by the beat, and a note it takes
      // part of stays.  The keys' dotDuration and undotDuration (below) leave full copies of the note.
      await ctx.view.batchDurationOperation(state(ctx).dots > 0 ? 'removeDot' : 'addDot');
    },
    enabled: hasSelection,
    active: (ctx) => state(ctx).dots > 0
  },
  // What the duration keys run.  The ids are the `action` of their key bindings.
  {
    id: 'doubleDuration',
    label: 'Longer',
    icon: 'icon icon-smo icon-duration_grow',
    run: async ({ view }) => {
      await view.batchDurationOperation('doubleDuration');
    }
  },
  {
    id: 'halveDuration',
    label: 'Shorter',
    icon: 'icon icon-smo icon-duration_less',
    run: async ({ view }) => {
      await view.batchDurationOperation('halveDuration');
    }
  },
  {
    id: 'dotDuration',
    label: 'Add a dot',
    icon: 'icon icon-smo icon-duration_grow_dot',
    run: async ({ view }) => {
      await view.batchDurationOperation('dotDuration');
    }
  },
  {
    id: 'undotDuration',
    label: 'Remove a dot',
    icon: 'icon icon-smo icon-duration_less_dot',
    run: async ({ view }) => {
      await view.batchDurationOperation('undotDuration');
    }
  }
];
