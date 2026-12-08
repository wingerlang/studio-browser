import { parseMultiverseSpec } from './formulaFormat.mjs';
export { parseMultiverseSpec };
/**
 * Hittar alla icke-redigerade multiversum-celler (`A | B`) i arbetsboken.
 * @param {Record<string, any>} doc
 */
export declare function findMultiverseInputs(doc: Record<string, any>): {
    sheetId: string;
    key: string;
    fullId: string;
    spec: import('../types/ark.d.mts').MultiverseSpec;
}[];
/**
 * Utvärderar Värld A och Värld B via befintlig formelmotor och beräknar exakt `diffKeys`
 * så enbart celler vars faktiska värde ändras markeras för dubbellager.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [opts]
 */
export declare function evaluateMultiverseWorkbook(doc: Record<string, any>, opts?: Record<string, any>): {
    hasMultiverse: boolean;
    inputs: never[];
    diffKeysBySheet: Record<string, Set<string>>;
    bySheet: Record<string, Record<string, any>>;
    byFullId: Map<string, any>;
    worldA: null;
    worldB: null;
} | {
    hasMultiverse: boolean;
    inputs: {
        sheetId: string;
        key: string;
        fullId: string;
        spec: import('../types/ark.d.mts').MultiverseSpec;
    }[];
    diffKeysBySheet: Record<string, Set<string>>;
    bySheet: Record<string, Record<string, any>>;
    byFullId: Map<string, any>;
    worldA: {
        sheets: {};
    };
    worldB: {
        sheets: {};
    };
};
/**
 * 1-klicksfällning av en multiversum-cell (eller hela bladets `*`) till vald värld (`'a'` eller `'b'`).
 * @param {Record<string, any>} doc
 * @param {string | null} sheetId
 * @param {string | null} key
 * @param {'a' | 'b'} [branch]
 * @param {{ id?: string, name?: string } | null} [actor]
 */
export declare function collapseMultiverseToWorld(doc: Record<string, any>, sheetId: string | null, key: string | null, branch?: 'a' | 'b', actor?: {
    id?: string;
    name?: string;
} | null): {
    ok: boolean;
    doc: Record<string, any>;
    error: string;
    collapsedKeys: never[];
    raw?: undefined;
    op?: undefined;
    branch?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    doc: Record<string, any>;
    op: {
        type: string;
        sheetId: any;
        key: string;
        raw: string;
        changes?: undefined;
    } | {
        key?: undefined;
        raw?: undefined;
        type: string;
        sheetId: any;
        changes: {
            key: string;
            raw: string;
        }[];
    };
    branch: string;
    raw: string | null;
    collapsedKeys: string[];
};
/**
 * Bygger skuggserier (Värld B) ovanpå ett extraherat diagram-dataset för berörda celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any>} dataset
 * @param {ReturnType<typeof evaluateMultiverseWorkbook> | null} [mvEval]
 */
export declare function applyMultiverseToChartDataset(doc: Record<string, any>, sheetId: string, dataset: Record<string, any>, mvEval?: ReturnType<typeof evaluateMultiverseWorkbook> | null): Record<string, any>;
/**
 * Renderar streckade/translucent Värld B-skuggserier för SVG-diagram i `ark/charts.mjs`.
 * @param {Record<string, any>} dataset
 * @param {Record<string, any>} ctx
 * @returns {string}
 */
export declare function renderChartShadowSvg(dataset: Record<string, any>, ctx: Record<string, any>): string;
