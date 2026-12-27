/**
 * Headless checks for the keys of an Apple keyboard: bindingKey, which reads an event as the key
 * bindings name it, and keyLabel, which names a key for the user.
 *
 * - K: the key and Ctrl of an event, on an Apple keyboard and elsewhere
 * - B: which of the default key bindings an event finds, by the comparison of the key handler
 * - L: the labels
 *
 * Run with: npm run test:mac-keys
 */
import { bindingKey, keyLabel, PressedKeys } from '../src/ui/keyBindings/platformKeys';
import { defaultEditorKeys } from '../src/ui/keyBindings/default/editorKeys';
import { defaultTrackerKeys } from '../src/ui/keyBindings/default/trackerKeys';

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

/** A key press as a browser sends it.  What isn't given is not held. */
const press = (key: string, keyCode: number, code: string, held: Partial<PressedKeys> = {}): PressedKeys =>
  ({ key, keyCode, code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...held });
const cmd = { metaKey: true };
const ctrl = { ctrlKey: true };
const alt = { altKey: true };
const shift = { shiftKey: true };
/** What bindingKey makes of an event, as text: "Ctrl+c", "g", "(no key)" */
const read = (ev: PressedKeys, apple: boolean): string => {
  const { key, ctrlKey } = bindingKey(ev, apple);
  return `${ctrlKey ? 'Ctrl+' : ''}${key === undefined ? '(no key)' : key}`;
};
const expectKey = (name: string, ev: PressedKeys, apple: boolean, expected: string) => {
  check(name, read(ev, apple) === expected, `${read(ev, apple)}, expected ${expected}`);
};

// ---- K: elsewhere than on an Apple keyboard, the event as it is ----
expectKey('K1 elsewhere, Ctrl+C is Ctrl+c', press('c', 67, 'KeyC', ctrl), false, 'Ctrl+c');
expectKey('K2 elsewhere, the Windows key is not Ctrl', press('c', 67, 'KeyC', cmd), false, 'c');
expectKey('K3 elsewhere, Alt+G is the key that is sent', press('g', 71, 'KeyG', alt), false, 'g');
expectKey('K4 elsewhere, a character sent with Alt is kept', press('©', 71, 'KeyG', alt), false, '©');
expectKey('K5 elsewhere, a click with the Windows key has no Ctrl and no key',
  { ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, false, '(no key)');
check('K6 a click has no key in the result', !('key' in bindingKey({ ctrlKey: false, altKey: false, shiftKey: false }, false)) &&
  !('key' in bindingKey({ ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, true)));

// ---- K: on an Apple keyboard ----
expectKey('K10 Command+C is Ctrl+c', press('c', 67, 'KeyC', cmd), true, 'Ctrl+c');
expectKey('K11 Control+C is still Ctrl+c', press('c', 67, 'KeyC', ctrl), true, 'Ctrl+c');
expectKey('K12 Command+3 is Ctrl+3', press('3', 51, 'Digit3', cmd), true, 'Ctrl+3');
expectKey('K13 Command+right is Ctrl+ArrowRight', press('ArrowRight', 39, 'ArrowRight', cmd), true, 'Ctrl+ArrowRight');
expectKey('K14 Option+G, sent as ©, is g', press('©', 71, 'KeyG', alt), true, 'g');
expectKey('K15 Option+E, a dead key, is e', press('Dead', 69, 'KeyE', alt), true, 'e');
expectKey('K16 a dead key without a key code of its own is the letter of its place', press('Dead', 229, 'KeyE', alt), true, 'e');
expectKey('K17 Option+Z on a keyboard with Y and Z swapped is the z on the key cap', press('Ω', 90, 'KeyY', alt), true, 'z');
expectKey('K18 Option+Shift+G is G', press('˝', 71, 'KeyG', { ...alt, ...shift }), true, 'G');
expectKey('K19 Option+right stays ArrowRight', press('ArrowRight', 39, 'ArrowRight', alt), true, 'ArrowRight');
expectKey('K20 Option+3 stays what is sent', press('£', 51, 'Digit3', alt), true, '£');
expectKey('K21 Command+Shift+I, sent as i, is Ctrl+I', press('i', 73, 'KeyI', { ...cmd, ...shift }), true, 'Ctrl+I');
expectKey('K22 Command+Shift+right is Ctrl+ArrowRight', press('ArrowRight', 39, 'ArrowRight', { ...cmd, ...shift }), true, 'Ctrl+ArrowRight');
expectKey('K23 a plain letter is itself', press('c', 67, 'KeyC'), true, 'c');
expectKey('K24 Shift+E is E', press('E', 69, 'KeyE', shift), true, 'E');
expectKey('K25 the delete key is Backspace', press('Backspace', 8, 'Backspace'), true, 'Backspace');
expectKey('K26 a Command+click has Ctrl and no key', { ctrlKey: false, altKey: false, shiftKey: false, metaKey: true }, true, 'Ctrl+(no key)');
expectKey('K27 a plain click has neither', { ctrlKey: false, altKey: false, shiftKey: false, metaKey: false }, true, '(no key)');

// ---- B: the default key bindings ----
const bindings = defaultEditorKeys.keys.concat(defaultTrackerKeys.keys);
/** The action of the binding an event finds on an Apple keyboard, compared as the key handler compares */
const actionOf = (ev: PressedKeys, apple: boolean = true): string => {
  const { key, ctrlKey } = bindingKey(ev, apple);
  const found = bindings.find((bb) => bb.event === 'keydown' && bb.key === key && bb.ctrlKey === ctrlKey &&
    bb.altKey === ev.altKey && bb.shiftKey === ev.shiftKey);
  return found ? found.action : 'none';
};
const expectAction = (name: string, ev: PressedKeys, expected: string, apple: boolean = true) => {
  check(name, actionOf(ev, apple) === expected, `${actionOf(ev, apple)}, expected ${expected}`);
};
expectAction('B1 Command+C copies', press('c', 67, 'KeyC', cmd), 'copy');
expectAction('B2 Command+V pastes', press('v', 86, 'KeyV', cmd), 'paste');
expectAction('B3 Command+Z undoes', press('z', 90, 'KeyZ', cmd), 'undo');
expectAction('B4 Command+3 makes a tuplet', press('3', 51, 'Digit3', cmd), 'makeTuplet');
expectAction('B5 Command+0 unmakes a tuplet', press('0', 48, 'Digit0', cmd), 'unmakeTuplet');
expectAction('B6 Command+I adds a measure', press('i', 73, 'KeyI', cmd), 'addMeasure');
expectAction('B7 Command+Shift+I adds a measure', press('i', 73, 'KeyI', { ...cmd, ...shift }), 'addMeasure');
expectAction('B8 Command+D deletes the note', press('d', 68, 'KeyD', cmd), 'deleteNote');
expectAction('B9 Command+right moves a measure on', press('ArrowRight', 39, 'ArrowRight', cmd), 'moveSelectionRightMeasure');
expectAction('B10 Command+Shift+right grows the selection by a measure', press('ArrowRight', 39, 'ArrowRight', { ...cmd, ...shift }), 'growSelectionRightMeasure');
expectAction('B11 Option+G removes a grace note', press('©', 71, 'KeyG', alt), 'removeGraceNote');
expectAction('B12 Option+right goes to the next modifier', press('ArrowRight', 39, 'ArrowRight', alt), 'advanceModifierSelection');
expectAction('B13 the delete key of a Mac deletes the note', press('Backspace', 8, 'Backspace'), 'deleteNote');
expectAction('B14 Backspace deletes the note elsewhere too', press('Backspace', 8, 'Backspace'), 'deleteNote', false);
expectAction('B15 the plain c is still a pitch', press('c', 67, 'KeyC'), 'setPitch');
expectAction('B16 the plain r is still a rest', press('r', 82, 'KeyR'), 'makeRest');
expectAction('B17 Command+R is not ours', press('r', 82, 'KeyR', cmd), 'none');
expectAction('B18 Command+A is not ours', press('a', 65, 'KeyA', cmd), 'none');
expectAction('B19 Command+L is not ours', press('l', 76, 'KeyL', cmd), 'none');
expectAction('B20 elsewhere, the Windows key with C is the plain c', press('c', 67, 'KeyC', cmd), 'setPitch', false);
expectAction('B21 elsewhere, Ctrl+C copies', press('c', 67, 'KeyC', ctrl), 'copy', false);

// ---- L: labels ----
const expectLabel = (name: string, text: string, apple: boolean, expected: string) => {
  check(name, keyLabel(text, apple) === expected, `${keyLabel(text, apple)}, expected ${expected}`);
};
expectLabel('L1 Alt-f is ⌥F', 'Alt-f', true, '⌥F');
expectLabel('L2 Ctrl-3 is ⌘3', 'Ctrl-3', true, '⌘3');
expectLabel('L3 Ctrl+3 is ⌘3', 'Ctrl+3', true, '⌘3');
expectLabel('L4 Shift+Ctrl+I is Shift+⌘I', 'Shift+Ctrl+I', true, 'Shift+⌘I');
expectLabel('L5 a key that is a word keeps its letters', 'Alt-left arrow', true, '⌥left arrow');
expectLabel('L6 Shift stays a word', 'Shift+E', true, 'Shift+E');
expectLabel('L7 a text without key names is unchanged', 'Select Part ?', true, 'Select Part ?');
expectLabel('L8 key names in html',
  'typing <strong>Ctrl+3</strong>, <strong>Ctrl+5</strong> or <strong>Ctrl+7</strong>, or <strong>Ctrl+B</strong>', true,
  'typing <strong>⌘3</strong>, <strong>⌘5</strong> or <strong>⌘7</strong>, or <strong>⌘B</strong>');
['Alt-f', 'Ctrl-3', 'Shift+Ctrl+I', 'Alt-left arrow', '<strong>Ctrl+3</strong>'].forEach((text, index) => {
  expectLabel(`L${10 + index} elsewhere, ${text} is unchanged`, text, false, text);
});

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
