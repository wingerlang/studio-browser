export declare const GOAL_ACCESS_ERROR = "#\u00C5TKOMST!";
/** Returnerar kanoniskt formelnamn (`LINS` | `HÄNDELSER` | `DELTAGARE`) eller `null`. */
export declare function normalizeGoalFormulaName(rawName: any): any;
/** Returnerar `true` om funktionsnamnet tillhör mål-/linsformlerna. */
export declare function isGoalFormulaName(rawName: any): boolean;
/** Samlar behörighetsfiltrerade arbetsplatsposter från `ctx` / `evalOpts`. */
export declare function collectWorkspaceItemsFromContext(ctx?: {}, viewerMeta?: {}): any;
/**
 * Utvärderar `=LINS` / `=LENS`, `=HÄNDELSER` / `=EVENTS` och `=DELTAGARE` / `=PARTICIPANTS` / `=ATTENDEES`.
 * @param {string} rawName
 * @param {Array<unknown>} evalArgNodesOrArgs
 * @param {Record<string, unknown>} [ctx]
 */
export declare function evalGoalFormula(rawName: string, evalArgNodesOrArgs?: Array<unknown>, ctx?: Record<string, unknown>): string | number | {
    __table: boolean;
    headers: string[];
    rows: any;
    cols: number;
    tableRows: any;
    objects: any;
    matrix: any;
    values: any;
};
