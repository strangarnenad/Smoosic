// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * The rule for filling a measure with rests: which rests, for a given time signature and fill choice.
 * Pure logic, no score or UI dependencies.
 * @module /smo/xform/measureFill
 */
import { SmoMusic } from '../data/music';
import { SmoTimeSignature } from '../data/measureModifiers';

/**
 * How to fill a measure with rests.
 * - wholeRest: the largest rest that fits, then the largest that fits in what is left, and so on
 * - beats: a rest for each beat of the meter
 * - eighthRests: eighth rests
 * @category SmoTransform
 */
export type MeasureFillType = 'wholeRest' | 'beats' | 'eighthRests';
export const MeasureFillTypes: MeasureFillType[] = ['wholeRest', 'beats', 'eighthRests'];

const eighthTicks = 2048;
/** whole note, the unit that the beat length of a time signature is worked out from */
const wholeTicks = 16384;

let validDescending: number[] | null = null;
/** The durations that a rest can have, longest first */
const restDurationsDescending = (): number[] => {
  if (validDescending === null) {
    validDescending = Object.keys(SmoMusic.validDurations).map((key) => parseInt(key, 10))
      .sort((a, b) => b - a);
  }
  return validDescending;
}
/**
 * Fill `ticks` with the largest rest that fits, then the largest that fits in what is left, and so on.
 * Stops if what is left is shorter than any rest can be.
 */
const greedy = (ticks: number): number[] => {
  const rv: number[] = [];
  const durations = restDurationsDescending();
  let left = ticks;
  while (left > 0) {
    const next = durations.find((dd) => dd <= left);
    if (next === undefined) {
      break;
    }
    rv.push(next);
    left -= next;
  }
  return rv;
}
/**
 * The length of one beat for the Beats fill.  Meters with a lower number of 4 or less beat on the note
 * value of the lower number (quarter notes in x/4).  Meters with a lower number of 8 or more beat on groups
 * of two of the lower note value (quarter notes in x/8), or three in compound meters, where the top number is a
 * multiple of 3 (dotted quarter notes in 6/8).
 */
const beatTicks = (timeSignature: SmoTimeSignature): number => {
  const lower = timeSignature.beatDuration;
  if (lower <= 4) {
    return wholeTicks / lower;
  }
  const unit = wholeTicks / lower;
  return (timeSignature.actualBeats % 3 === 0 ? 3 : 2) * unit;
}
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
export const fillRestDurations = (timeSignature: SmoTimeSignature, fill: MeasureFillType,
  totalTicks?: number): number[] => {
  const total = totalTicks ?? SmoMusic.timeSignatureToTicks(timeSignature.actualBeats, timeSignature.beatDuration);
  if (total <= 0) {
    return [];
  }
  if (fill === 'wholeRest') {
    return greedy(total);
  }
  const unit = fill === 'beats' ? beatTicks(timeSignature) : eighthTicks;
  const count = Math.floor(total / unit);
  const rv: number[] = new Array(count).fill(unit);
  return rv.concat(greedy(total - count * unit));
}
/**
 * Note values without dots for `length` ticks that begin `offset` ticks after a strong point (the
 * start of a beat, or of a note in a tuplet).  Each value starts where a value of its size belongs,
 * so the short ones come first: after a 16th come a 16th and an eighth.
 * @param offset how far after the strong point they begin, in ticks
 * @param length how long they are together, in ticks
 * @returns the length of each in order, or null when the length cannot be written
 * @category SmoTransform
 */
export const alignedDurations = (offset: number, length: number): number[] | null => {
  const rv: number[] = [];
  let at = offset;
  let left = length;
  while (left > 0) {
    // the longest plain value that fits and may start here
    const next = SmoMusic.durationsDescending.find((dd) => dd <= left && at % dd === 0);
    if (next === undefined) {
      return null;
    }
    rv.push(next);
    at += next;
    left -= next;
  }
  return rv;
}
/**
 * The note values that fill a stretch of a measure, written as its meter asks: for the notes, or
 * rests, that fill time a change of duration frees.  Part of a beat gets values without dots.  A
 * whole beat gets one value (a dotted one in a compound meter), and two or four beats share one only
 * where it may start: in 4/4 a half note on the first or the third beat, not across the middle of
 * the measure.
 * @param timeSignature the measure's time signature; decides the beat
 * @param start where the stretch begins, in ticks from the start of the measure
 * @param length how long it is, in ticks
 * @returns the length of each in order, or null when the stretch cannot be written
 * @category SmoTransform
 */
export const durationsForSpan = (timeSignature: SmoTimeSignature, start: number,
  length: number): number[] | null => {
  const beat = beatTicks(timeSignature);
  const end = start + length;
  const rv: number[] = [];
  let at = start;
  while (at < end) {
    const inBeat = at % beat;
    if (inBeat === 0 && end - at >= beat) {
      // Whole beats: one value for as many beats (1, 2, 4) as may start here and still fit
      let span = beat;
      while (at % (span * 2) === 0 && span * 2 <= end - at && SmoMusic.validDurations[span * 2]) {
        span *= 2;
      }
      rv.push(span);
      at += span;
    } else {
      // Part of a beat: up to the end of the beat, or of the stretch
      const until = Math.min(end, at - inBeat + beat);
      const part = alignedDurations(inBeat, until - at);
      if (part === null) {
        return null;
      }
      rv.push(...part);
      at = until;
    }
  }
  return rv;
}
