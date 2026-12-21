// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * Commands: things the user can do, each defined once.  A key binding or a toolbar button names a
 * command by its id and runs it, and a button asks the same command whether it is enabled or lit.
 * @module /ui/commands/command
 */
import type { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';

/**
 * What a command is given.  It is an object so that more can be handed to commands later, without
 * a change to the ones there are.
 * @category SuiCommand
 */
export interface CommandContext {
  view: SuiScoreViewOperations
}
/**
 * A text that is fixed, or that depends on what is selected
 * @category SuiCommand
 */
export type CommandText = string | ((ctx: CommandContext) => string);
/**
 * @category SuiCommand
 */
export const commandText = (text: CommandText, ctx: CommandContext): string =>
  typeof text === 'function' ? text(ctx) : text;

/**
 * @param id unique.  A key binding's `action` with this value runs the command.
 * @param label what the command is called, for a tooltip or a menu
 * @param icon the css classes of its icon
 * @param run do it
 * @param enabled whether it can be done now.  Left out, it always can.
 * @param active whether a control for it is shown lit, for instance the button of the note value
 *   that the selected note has.  Left out, it never is.
 * @category SuiCommand
 */
export interface SuiCommand {
  id: string,
  label: CommandText,
  icon: CommandText,
  run: (ctx: CommandContext) => Promise<void>,
  enabled?: (ctx: CommandContext) => boolean,
  active?: (ctx: CommandContext) => boolean
}
/**
 * The commands there are, by id.
 * @category SuiCommand
 */
export class SuiCommands {
  private static table: Record<string, SuiCommand> = {};
  /**
   * Add commands.  One with the id of a command that is there already takes its place.
   */
  static register(commands: SuiCommand[]) {
    commands.forEach((command) => {
      SuiCommands.table[command.id] = command;
    });
  }
  static find(id: string): SuiCommand | undefined {
    return SuiCommands.table[id];
  }
}
