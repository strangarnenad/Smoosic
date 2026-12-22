import { ButtonDefinition } from "../../buttons/button";
import { RibbonLayout } from "../../common";
/**
 * @internal
 */
export declare class defaultRibbonLayout {
    static get ribbons(): RibbonLayout;
    static get ribbonButtons(): ButtonDefinition[];
    static get leftRibbonIds(): string[];
    static get debugIds(): string[];
    static get displayIds(): string[];
    /**
     * The toolbar under the top ribbon: groups of command ids (see SuiCommands).  A line is drawn
     * between two groups.
     */
    static get toolbar(): string[][];
    static get displayButtons(): ButtonDefinition[];
    static get debugRibbonButtons(): ButtonDefinition[];
    static get leftRibbonButtons(): ButtonDefinition[];
}
