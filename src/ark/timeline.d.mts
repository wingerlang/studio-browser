export declare const MAX_EDIT_LOG_ENTRIES = 150;
export declare const MAX_EDIT_LOG_BYTES = 450000;
export declare const TIMELINE_SKIP_OPS: Set<string>;
/** @param {any} op @returns {boolean} */
export declare function isTimelineTrackedOp(op: any): boolean;
/** @param {any} doc @returns {any} */
export declare function stripDocForTimelineBase(doc: any): any;
/** @param {any} doc @returns {any} */
export declare function stripEditLogFromDoc(doc: any): any;
/**
 * Normaliserar en operation och låser genererade ID:n/frön från nextDoc för 100 % deterministisk omspelning.
 * @param {any} op
 * @param {any} prevDoc
 * @param {any} nextDoc
 * @returns {any}
 */
export declare function normalizeOpForEditLog(op: any, prevDoc: any, nextDoc: any): any;
/**
 * Extraherar upp till 60 berörda cellnycklar från en operation för visuell markering under tidsresa.
 * @param {any} op
 * @param {any} [prevDoc]
 * @returns {string[]}
 */
export declare function extractChangedKeysForOp(op: any, prevDoc?: any): string[];
/**
 * Skapar en kortfattad svensk sammanfattning av en Ark-redigering för tidslinjen.
 * @param {any} op
 * @param {any} [prevDoc]
 * @param {any} [nextDoc]
 * @returns {string}
 */
export declare function describeArkEditOp(op: any, prevDoc?: any, nextDoc?: any): string;
/**
 * Lägger till en operation i arbetsbokens redigeringslogg och trimmar vid behov mot tak.
 * @param {any} prevDoc
 * @param {any} nextDoc
 * @param {any} op
 * @param {any} actor
 * @param {(doc: any, op: any, actor: any, options?: { skipEditLog?: boolean }) => any} applyFn
 */
export declare function appendArkEditLog(prevDoc: any, nextDoc: any, op: any, actor: any, applyFn: (doc: any, op: any, actor: any, options?: {
    skipEditLog?: boolean;
}) => any): void;
/**
 * Returnerar antalet loggade steg i `doc.editLog` oavsett lagringsformat (`{base, entries}` eller legacy-array).
 * Returnerar 0 om `editLog` saknas/strippats (bevarar Zero-Leak utan fallback till `cellHistory`).
 * @param {any} doc
 * @returns {number}
 */
export declare function getArkEditLogLength(doc: any): number;
/**
 * Returnerar sant om dokumentet har synlig tidslinjehistorik i `doc.editLog`.
 * @param {any} doc
 * @returns {boolean}
 */
export declare function hasArkEditLog(doc: any): boolean;
/**
 * Returnerar komplett tidslinje för ett Ark-dokument (editLog i första hand, cellHistory som fallback).
 * @param {any} doc
 * @returns {{ source: 'editLog' | 'cellHistory' | 'none', base: any, entries: any[], totalSteps: number }}
 */
export declare function getArkTimeline(doc: any): {
    source: 'editLog' | 'cellHistory' | 'none';
    base: any;
    entries: any[];
    totalSteps: number;
};
/**
 * Återuppbygger arbetsbokens fullständiga tillstånd vid ett exakt tidslinjestege (0..totalSteps).
 * @param {any} doc
 * @param {number} stepIndex
 * @param {(doc: any, op: any, actor: any, options?: { skipEditLog?: boolean }) => any} applyFn
 * @param {{ docRef: any, states: Map<number, any> } | null} [stepCache]
 * @returns {{ doc: any, stepIndex: number, totalSteps: number, entry: any | null, changedKeys: string[], sheetId: string | null }}
 */
export declare function reconstructArkStateAtStep(doc: any, stepIndex: number, applyFn: (doc: any, op: any, actor: any, options?: {
    skipEditLog?: boolean;
}) => any, stepCache?: {
    docRef: any;
    states: Map<number, any>;
} | null): {
    doc: any;
    stepIndex: number;
    totalSteps: number;
    entry: any | null;
    changedKeys: string[];
    sheetId: string | null;
};
