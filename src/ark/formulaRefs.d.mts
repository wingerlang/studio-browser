/** Skriver om bladsreferenser ('Gammalt namn'! / GammaltNamn!) i en formel vid bladnamnbyte. */
export declare function rewriteFormulaSheetRename(formula: any, oldNames: any, newName: any): string;
/**
 * Skifta relativa cellreferenser i en formel utan att röra absoluta ($) eller strängliteraler.
 * Om `fromCol`/`fromRow` anges skiftas endast referenser på eller efter den positionen (t.ex. vid rad/kolumn-infogning).
 */
export declare function shiftFormulaReferences(formula: any, dCol?: number, dRow?: number, { minCol, minRow, ignoreAbsolute, targetSheetNames, includeUnqualified }?: {
    ignoreAbsolute?: boolean | undefined;
    includeUnqualified?: boolean | undefined;
    minCol?: number | undefined;
    minRow?: number | undefined;
    targetSheetNames?: null | undefined;
}): string;
/**
 * Växlar $A$1-låsning (F4) på cell- eller kolumnreferensen vid markörpositionen i en formel.
 * Cyklar: A1 -> $A$1 -> A$1 -> $A1 -> A1 respektive D -> $D -> D.
 */
export declare function cycleRefLockAtCursor(formula: any, cursorPos?: number): {
    value: string;
    cursorStart: number;
    cursorEnd: number;
};
/** Hitta cell- och områdesreferenser i en formelsträng med stabil färgindex för visuell markering. */
export declare function extractFormulaRefTokens(formula: any): {
    ref: string;
    start: number;
    end: number;
    colorIdx: any;
}[];
