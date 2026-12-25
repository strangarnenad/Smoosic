/**
 * What is selected, summed up for controls that show it: a button that is lit for the note value
 * or the voice of the selection, or disabled when nothing is selected.  The tracker keeps one of
 * these up to date ({@link SuiMapper.selectionState}).  It is worked out by a plain function, so it
 * can be tested without a DOM.
 * @module /render/sui/selectionState
 */
import { SmoSelection } from '../../smo/xform/selections';
import { SmoGraceNote } from '../../smo/data/noteModifiers';
/**
 * @category SuiRender
 */
export interface SelectionState {
    /** how many notes, rests or grace notes are selected */
    count: number;
    /** the note value they all have, without its dots (4096 is a quarter note); null if they differ */
    baseTicks: number | null;
    /** the number of dots they all have; 0 if they differ */
    dots: number;
    /** everything selected is a rest */
    rest: boolean;
    /** the voice that all the selected notes are in (0 is voice 1); null if they differ or nothing is selected */
    voice: number | null;
    /**
     * how many voices each selected measure has, in the order of the selection.  The first is the
     * measure the selection is in after the voice is switched.
     */
    voiceCounts: number[];
}
/**
 * @param selections the selected notes and rests
 * @param grace the selected grace notes.  If there are any, the state is theirs: they are what a
 *   duration key or button changes, not the note they are on.
 * @category SuiRender
 */
export declare const selectionStateOf: (selections: SmoSelection[], grace: SmoGraceNote[]) => SelectionState;
