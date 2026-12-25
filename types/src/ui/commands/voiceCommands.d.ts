/**
 * The commands that go to a voice, one for each of the four voices.  A measure has voice 1 and may
 * have more; a command for a voice that the measure does not have yet adds it, as Voices > Voice N
 * does, and says so in its label and its icon.
 * @module /ui/commands/voiceCommands
 */
import { SuiCommand } from './command';
/**
 * @category SuiCommand
 */
export declare const voiceCommands: SuiCommand[];
