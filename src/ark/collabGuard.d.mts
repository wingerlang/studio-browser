/**
 * Sant om raden inte har något råinnehåll i någon cell.
 * @param {Record<string, any>} sheet
 * @param {number} row
 */
export declare function isRowCompletelyEmpty(sheet: Record<string, any>, row: number): boolean;
/**
 * Hittar första helt tomma rad från `startRow` och framåt (respekterar frysta rader).
 * @param {Record<string, any>} sheet
 * @param {number} [startRow]
 */
export declare function findNextEmptyRow(sheet: Record<string, any>, startRow?: number): number;
/**
 * Returnerar aktiv redigerande kollega på cell `key` om låset fortfarande lever (< 15 s).
 * @param {Map<string, any> | null} remoteCursors
 * @param {string} sheetId
 * @param {string} key
 * @param {number} [now]
 */
export declare function findPeerEditingCell(remoteCursors: Map<string, any> | null, sheetId: string, key: string, now?: number): {
    name: string;
    color: string;
    key: any;
} | null;
/**
 * Vid samtidig redigering av en ursprungligen tom cell (`expectedPrevRaw === ''` och `autoShiftEmptyRow: true`),
 * glid ned till första tomma rad i samma kolumn om en annan användare hann före.
 *
 * @param {Record<string, any>} sheet
 * @param {Record<string, any>} op
 * @param {Record<string, any>} actor
 * @returns {{ shifted: boolean, targetKey?: string, emptyRow?: number, col?: number }}
 */
export declare function resolveEmptyCellCollision(sheet: Record<string, any>, op: Record<string, any>, actor: Record<string, any>): {
    shifted: boolean;
    targetKey?: string;
    emptyRow?: number;
    col?: number;
};
