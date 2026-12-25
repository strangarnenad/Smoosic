// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * What is selected, summed up for controls that show it: a button that is lit for the note value
 * or the voice of the selection, or disabled when nothing is selected.  The tracker keeps one of
 * these up to date ({@link SuiMapper.selectionState}).  It is worked out by a plain function, so it
 * can be tested without a DOM.
 * @module /render/sui/selectionState
 */
import { SmoSelection } from '../../smo/xform/selections';
import { SmoGraceNote } from '../../smo/data/noteModifiers';
import { SmoNote } from '../../smo/data/note';
import { SmoMusic } from '../../smo/data/music';

/**
 * @category SuiRender
 */
export interface SelectionState {
  /** how many notes, rests or grace notes are selected */
  count: number,
  /** the note value they all have, without its dots (4096 is a quarter note); null if they differ */
  baseTicks: number | null,
  /** the number of dots they all have; 0 if they differ */
  dots: number,
  /** everything selected is a rest */
  rest: boolean,
  /** the voice that all the selected notes are in (0 is voice 1); null if they differ or nothing is selected */
  voice: number | null,
  /**
   * how many voices each selected measure has, in the order of the selection.  The first is the
   * measure the selection is in after the voice is switched.
   */
  voiceCounts: number[]
}
/**
 * @param selections the selected notes and rests
 * @param grace the selected grace notes.  If there are any, the state is theirs: they are what a
 *   duration key or button changes, not the note they are on.
 * @category SuiRender
 */
export const selectionStateOf = (selections: SmoSelection[], grace: SmoGraceNote[]): SelectionState => {
  const notes = selections.map((selection) => selection.note).filter((note): note is SmoNote => !!note);
  // A note in a tuplet counts with the value it is drawn with
  const ticks = grace.length ? grace.map((gg) => gg.tickCount()) : notes.map((note) => note.stemTicks);
  const durations = ticks.map((tt) => SmoMusic.closestSmoDurationFromTicks(tt));
  const first = durations[0] ?? null;
  const same = first !== null && durations.every((dd) => dd !== null && dd.ticks === first.ticks);
  const voices = selections.map((selection) => selection.selector.voice);
  return {
    count: ticks.length,
    baseTicks: same ? first.baseTicks : null,
    dots: same ? first.dots : 0,
    rest: grace.length === 0 && notes.length > 0 && notes.every((note) => note.isRest()),
    voice: voices.length > 0 && voices.every((voice) => voice === voices[0]) ? voices[0] : null,
    // The list of measures that populateVoice works through, so that a control promises what a click does
    voiceCounts: SmoSelection.getMeasureList(selections).map((selection) => selection.measure.voices.length)
  };
};
