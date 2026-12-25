// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2026.
/**
 * The toolbar: a row of buttons that run commands.
 * @module /ui/buttons/toolbar
 */
import { createApp } from 'vue';
import { getDomContainer } from '../../common/htmlHelpers';
import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
import { replaceVueRoot } from '../common';
import { default as toolbarApp } from '../components/buttons/toolbar.vue';

/**
 * Show a toolbar of command buttons.  Which buttons is configuration: see
 * {@link SmoConfiguration.toolbarLayout}.
 * @param container the element the toolbar goes in, or its id
 * @param groups groups of command ids (see {@link SuiCommands}); a line is drawn between two groups.
 *   An id that is not a command is left out.  With no groups there is no toolbar.
 * @param view what the commands act on
 * @category SuiButton
 */
export const createToolbar = (container: string | HTMLElement, groups: string[][], view: SuiScoreViewOperations) => {
  const element = getDomContainer(container);
  if (!element || groups.length === 0) {
    return;
  }
  const domId = replaceVueRoot(element);
  createApp(toolbarApp as any, { domId, label: 'Note value and voice', groups, context: { view } }).mount('#' + domId);
};
