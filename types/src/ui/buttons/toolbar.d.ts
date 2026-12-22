import { SuiScoreViewOperations } from '../../render/sui/scoreViewOperations';
/**
 * Show a toolbar of command buttons.  Which buttons is configuration: see
 * {@link SmoConfiguration.toolbarLayout}.
 * @param container the element the toolbar goes in, or its id
 * @param groups groups of command ids (see {@link SuiCommands}); a line is drawn between two groups.
 *   An id that is not a command is left out.  With no groups there is no toolbar.
 * @param view what the commands act on
 * @category SuiButton
 */
export declare const createToolbar: (container: string | HTMLElement, groups: string[][], view: SuiScoreViewOperations) => void;
