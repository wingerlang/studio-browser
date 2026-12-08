export declare const MINDMAP_ARK_COLUMNS: readonly {
    key: string;
    title: string;
    type: string;
    width: number;
}[];
/** Utvärderar strikt Zero-Leak ReBAC för en Mindmap-nod. */
export declare function resolveMindmapNodeVisibility(node: any, mindmapDoc?: null, principalCtx?: null, parentVis?: null): {
    allowed: boolean;
    denyMode: any;
    labelHint: any;
};
/** Extraherar numeriskt värde från en Mindmap-nod (`value`, `budget`, `effort` eller tal i text). */
export declare function extractMindmapNodeValue(node: any): number | null;
/** Bygger `=SUMMA(...)` över en föräldranods direkta barnrader utan att dubbelräkna barnbarn. */
export declare function buildDirectChildrenSumFormula(colLetter: any, childSheetRows?: any[]): string;
export declare function sortMindmapChildren(nodes: any, parentId: any): any[];
export declare function buildMindmapColumnsMeta(): {};
export declare function isNodeDescendant(nodes: any, ancestorId: any, candidateId: any): boolean;
export declare function nodeDepth(nodes: any, id: any): number;
export declare function findPrecedingParentByDepth(rowToEntity: any, nodes: any, beforeRow: any, desiredDepth: any, excludeId?: string): any;
export declare function shouldApplySourceMindmapOp(doc: any, op: any): boolean;
export declare function shouldApplySourceArkOp(doc: any, sheetId: any, op: any): any;
