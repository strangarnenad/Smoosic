import { SmoTimeSignature } from '../data/measureModifiers';
/**
 * How to fill a measure with rests.
 * - wholeRest: the largest rest that fits, then the largest that fits in what is left, and so on
 * - beats: a rest for each beat of the meter
 * - eighthRests: eighth rests
 * @category SmoTransform
 */
export type MeasureFillType = 'wholeRest' | 'beats' | 'eighthRests';
export declare const MeasureFillTypes: MeasureFillType[];
/**
 * The rests that fill a measure.  Always adds up to the length asked for, unless that is shorter than the
 * shortest rest.
 * @param timeSignature the measure's time signature; decides the beat for the 'beats' fill
 * @param fill which fill
 * @param totalTicks how long the measure is.  Defaults to a full measure of the time signature.  A pickup
 * measure is filled to the length it has.
 * @returns the duration in ticks of each rest, in order
 * @category SmoTransform
 */
export declare const fillRestDurations: (timeSignature: SmoTimeSignature, fill: MeasureFillType, totalTicks?: number) => number[];
/**
 * Rests without dots for `length` ticks that begin `offset` ticks after a strong point (the start of
 * a beat, or of a note in a tuplet).  Each rest starts where a rest of its size belongs, so the short
 * ones come first: after a 16th come a 16th rest and an eighth rest.
 * @param offset how far after the strong point the rests begin, in ticks
 * @param length how long they are together, in ticks
 * @returns the length of each rest in order, or null when the length cannot be written
 * @category SmoTransform
 */
export declare const alignedRestDurations: (offset: number, length: number) => number[] | null;
/**
 * The rests that fill a stretch of a measure, written as its meter asks.  Part of a beat gets rests
 * without dots.  A whole beat gets one rest (a dotted one in a compound meter), and two or four beats
 * share a rest only where such a rest may start: in 4/4 a half rest on the first or the third beat,
 * not across the middle of the measure.
 * @param timeSignature the measure's time signature; decides the beat
 * @param start where the stretch begins, in ticks from the start of the measure
 * @param length how long it is, in ticks
 * @returns the length of each rest in order, or null when the stretch cannot be written
 * @category SmoTransform
 */
export declare const restDurationsForSpan: (timeSignature: SmoTimeSignature, start: number, length: number) => number[] | null;
