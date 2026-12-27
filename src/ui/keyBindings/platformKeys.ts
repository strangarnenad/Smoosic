// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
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
export const isApple = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform);

/**
 * What of a key or mouse event the key bindings look at.  A mouse event has no key.
 * @category SuiUiBase
 */
export interface PressedKeys {
  key?: string,
  code?: string,
  keyCode?: number | string,
  ctrlKey: boolean,
  altKey: boolean,
  shiftKey: boolean,
  metaKey?: boolean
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
export const bindingKey = (ev: PressedKeys, apple: boolean = isApple()): { key?: string, ctrlKey: boolean } => {
  const ctrlKey = ev.ctrlKey || (apple && ev.metaKey === true);
  if (typeof ev.key !== 'string') {
    return { ctrlKey };
  }
  let key = ev.key;
  if (apple && ev.altKey) {
    // The key code is a letter's own code whatever Option makes of it, on the keyboard layout in
    // use.  A browser that has no such code for the key says where the key is on the keyboard.
    const keyCode = Number(ev.keyCode);
    const letter = keyCode >= 65 && keyCode <= 90 ? String.fromCharCode(keyCode) : /^Key([A-Z])$/.exec(ev.code ?? '')?.[1];
    if (letter) {
      key = ev.shiftKey ? letter : letter.toLowerCase();
    }
  } else if (apple && ev.metaKey && ev.shiftKey && key.length === 1) {
    key = key.toUpperCase();
  }
  return { key, ctrlKey };
};
/**
 * A key name as the user reads it.  On an Apple keyboard "Ctrl-3" is "⌘3" and "Alt-f" is "⌥F";
 * elsewhere the text as it is.  The text can be a label, or html with key names in it.
 * @param apple whether the keyboard is an Apple one.  By default, as {@link isApple} finds.
 * @category SuiUiBase
 */
export const keyLabel = (text: string, apple: boolean = isApple()): string => {
  if (!apple) {
    return text;
  }
  return text.replace(/\bCtrl[-+]/g, '⌘').replace(/\bAlt[-+]/g, '⌥')
    .replace(/([⌘⌥])([a-z])(?![a-z])/g, (_all, mod: string, letter: string) => mod + letter.toUpperCase());
};
