/**
 * Samlar upp alla icke-tomma celler i radordning inom sammanslagningsområdet.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {Record<string, any> | null} [evalCells]
 */
export declare function collectMergeCells(sheet: any, bounds: {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
}, evalCells?: Record<string, any> | null): any[];
/**
 * Krymper ett markerat cellområde till den minsta rektangeln som omsluter alla icke-tomma celler.
 * Returnerar `null` om inga eller färre än två icke-tomma celler finns, eller om inget tomt yttre område finns att skära bort.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @returns {{c1: number, r1: number, c2: number, r2: number} | null}
 */
export declare function computePopulatedMergeBounds(sheet: any, bounds: {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
}): {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
} | null;
/**
 * Analyserar ett markerat område inför sammanslagning: avgör datatyp/kontext,
 * tar fram den smartaste rekommendationen och bygger valbara alternativ med förhandsvisning.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {Record<string, any> | null} [evalCells]
 */
export declare function analyzeMergeSelection(sheet: any, bounds: {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
}, evalCells?: Record<string, any> | null): {
    items: any[];
    nonEmptyCount: number;
    hasChoice: boolean;
    contextKind: string;
    contextLabel: string;
    recommendedId: string;
    options: {
        id: string;
        label: string;
        previewRaw: any;
        previewDisplay: any;
        recommended: boolean;
    }[];
};
/**
 * Beräknar det färdiga råvärdet för ursprungscellen vid `cell:merge`.
 * Vid 0 eller 1 icke-tom cell returneras det ensamma värdet utan ändring.
 * @param {any} sheet
 * @param {{c1: number, r1: number, c2: number, r2: number}} bounds
 * @param {{strategy?: string, separator?: string, evalCells?: Record<string, any> | null}} [opts]
 * @returns {string}
 */
export declare function computeMergedCellRaw(sheet: any, bounds: {
    c1: number;
    r1: number;
    c2: number;
    r2: number;
}, { strategy, separator, evalCells }?: {
    strategy?: string;
    separator?: string;
    evalCells?: Record<string, any> | null;
}): string;
