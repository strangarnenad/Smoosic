// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
/**
 * Pure helpers for the selected pitch of a chord.  A pitch is selected on the one note the note
 * entry caret is on, and only while the caret stays there.  SuiTracker uses them each time the
 * selection changes.  This module needs no DOM or VexFlow, so it can be tested without them.
 * @module /render/sui/pitchSelection
 */
import { SmoSelection, SmoSelector } from '../../smo/xform/selections';

/**
 * The note the note entry caret is on, as a key.
 * @param selections the selected notes
 * @param graceNoteSelected true if a grace note is selected: the caret is on it, not on the note
 * @returns the key of the one selected note, or '' when the caret is on no note
 */
export const caretNoteKey = (selections: SmoSelection[], graceNoteSelected: boolean): string =>
  (selections.length === 1 && !graceNoteSelected) ? SmoSelector.getNoteKey(selections[0].selector) : '';

/**
 * A pitch of a chord stays selected only while the caret stays on its note.  Unless the caret is on
 * the note it was on, the selected pitch is taken off every selected note.
 * @param selections the selected notes
 * @param graceNoteSelected true if a grace note is selected
 * @param before what {@link caretNoteKey} gave when this was last called
 * @returns caretNote: the key to pass next time; kept: the caret has not moved; dropped: a pitch was taken off
 */
export const keepPitchOnCaretNote = (selections: SmoSelection[], graceNoteSelected: boolean, before: string):
  { caretNote: string, kept: boolean, dropped: boolean } => {
  const caretNote = caretNoteKey(selections, graceNoteSelected);
  const kept = caretNote !== '' && caretNote === before;
  let dropped = false;
  if (!kept) {
    selections.forEach((selection) => {
      if (selection.selector.pitches?.length) {
        selection.selector.pitches = [];
        dropped = true;
      }
    });
  }
  return { caretNote, kept, dropped };
};
