/** Tolka svenskt/internationellt talformat ('1 250,50', '42.5', '15%', '1200 kr', '150 km', '8 h'). */
export declare function parseNumericInput(raw: any): {
    numeric: number;
    kind: string;
    unit?: any;
} | null;
/** Formatera beräknat cellvärde enligt kolumntyp och metadata. */
export declare function formatCellValue(value: any, colType?: string, colMeta?: {}): any;
/**
 * Tolkar Inline Multiversum (`100k | 160k`, `12,5 % | 18,5 %`, `120 kr | 180 kr`, `Bas | Hög`).
 * Returnerar `null` för formler (`=...`), smarta objekt (`[[...]]`/`{{...}}`) och vanliga celler.
 * @param {unknown} raw
 * @returns {import('../types/ark.d.mts').MultiverseSpec & { currency?: string } | null}
 */
export declare function parseMultiverseSpec(raw: unknown): (import('../types/ark.d.mts').MultiverseSpec & {
    currency?: string;
}) | null;
