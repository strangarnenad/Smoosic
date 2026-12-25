/**
 * How selected grace notes are shown.  One selected grace note has the note entry caret on it and
 * nothing else.  Several are outlined together, as several selected notes are.
 * Only a type is imported, so it can be tested without a DOM.
 * @module /render/sui/graceSelection
 */
import { SvgBox } from '../../smo/data/common';
/**
 * The box to draw around several selected grace notes.
 * @param boxes the boxes of the selected grace notes; one that hasn't been drawn has none
 * @returns the smallest box that holds them all, or null when fewer than two have a box
 */
export declare function severalGraceBox(boxes: (SvgBox | null | undefined)[]): SvgBox | null;
