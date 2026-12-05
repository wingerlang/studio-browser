export declare const ORGANIZE_MODES: readonly string[];
export declare const ORGANIZE_MODE_LABELS: Readonly<{
    'compact-table': "Kompakt tabell";
    pairs: "Nyckel/Värde-par";
    group: "Semantiska grupper";
    transpose: "Transponerad";
}>;
export declare function nextOrganizeCycleMode(currentMode: any): string;
export declare function parseKeyValueCell(raw: any): {
    label: string;
    value: string;
} | null;
export declare function classifyCellSemanticType(raw: any, evalRec?: null, colMeta?: {}, headerText?: string): "checkbox" | "currency" | "date" | "email" | "empty" | "formula" | "kv-pair" | "number" | "percent" | "summary" | "text" | "unit";
/**
 * Skriver om cellreferenser i en formel enligt oldKey -> newKey och bevarar $-lås samt strängar.
 */
export declare function rewriteFormulaCellMap(formula: any, keyMap: any): string;
export declare function detectOrganizeIntent(sheet: any, bounds: any, evalCells?: {}): "compact-table" | "group" | "pairs";
/**
 * Planerar semantisk strukturering av ett urval som en atomisk reducer-batch + uppdaterade formler.
 */
export declare function planSemanticOrganize(doc: any, sheetId: any, bounds: any, { mode, evalCells }?: {
    evalCells?: null | undefined;
    mode?: string | undefined;
}): {
    mode?: undefined;
    label?: undefined;
    ops?: undefined;
    ok: boolean;
    reason: string;
    nextMode?: undefined;
    targetBounds?: undefined;
    movedCount?: undefined;
    movedKeys?: undefined;
    rewrittenFormulaCount?: undefined;
    suggestTable?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    mode: string;
    label: any;
    nextMode: string;
    ops: {
        type: string;
        sheetId: any;
        changes: any[];
    }[];
    targetBounds: {
        c1: any;
        r1: any;
        c2: any;
        r2: number;
    };
    movedCount: number;
    movedKeys: any[];
    rewrittenFormulaCount: number;
    suggestTable: boolean;
};
