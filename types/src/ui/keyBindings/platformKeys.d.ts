/**
 * What is different on an Apple keyboard.  Command does there what Ctrl does elsewhere, and Option
 * (the Alt key) changes the character that a key types: Option+G is "©".  The key bindings are
 * written with Ctrl and Alt and the plain character, on every platform.
 * @module /ui/keyBindings/platformKeys
 */
/**
 * Whether the page runs on a Mac, an iPad or an iPhone
 * @category SuiUiBase
 */
export declare const isApple: () => boolean;
/**
 * What of a key or mouse event the key bindings look at.  A mouse event has no key.
 * @category SuiUiBase
 */
export interface PressedKeys {
    key?: string;
    code?: string;
    keyCode?: number | string;
    ctrlKey: boolean;
    altKey: boolean;
    shiftKey: boolean;
    metaKey?: boolean;
}
/**
 * The key and the Ctrl state of an event as the key bindings name them.  On an Apple keyboard:
 * - Command counts as Ctrl.  Control still does.
 * - with Option, the key is the letter on the key cap, not the character Option makes of it.
 * - with Command and Shift a letter is a capital.  Some browsers send it as a small letter.
 *
 * Elsewhere they are those of the event.
 * @param apple whether the keyboard is an Apple one.  By default, as {@link isApple} finds.
 * @category SuiUiBase
 */
export declare const bindingKey: (ev: PressedKeys, apple?: boolean) => {
    key?: string;
    ctrlKey: boolean;
};
/**
 * A key name as the user reads it.  On an Apple keyboard "Ctrl-3" is "⌘3" and "Alt-f" is "⌥F";
 * elsewhere the text as it is.  The text can be a label, or html with key names in it.
 * @param apple whether the keyboard is an Apple one.  By default, as {@link isApple} finds.
 * @category SuiUiBase
 */
export declare const keyLabel: (text: string, apple?: boolean) => string;
