export declare const LIVE_PROJECTION_COLUMNS: readonly {
    key: string;
    title: string;
    type: string;
    width: number;
}[];
export declare function rememberOpId(seenOpIds: any, opId: any, limit?: number): void;
export declare function invertEntityMap(entityMap?: {}): Map<any, any>;
export declare function remapFormulaRowRefs(rawFormula: any, rowRemap: any): string;
export declare function sanitizeToneOrBg(color: any): string;
export declare function buildSectionOrder(sections: any, prevEntityMap: any, tabId: any): any[];
export declare function buildNotesOrder(notesList: any, prevEntityMap: any): any[];
export declare function resolveFormulaCell(prevSheet: any, col: any, oldRow: any, rowRemap: any, fallbackRaw?: string): string;
/** Bygger kolumnmetadata enbart från tillåtna/synliga sektioner (Zero-Leak). */
export declare function buildColumnsMeta(allowedSections: any): {};
export declare function applyRowMetaEntry(rowMeta: any, cellMeta: any, rowIdx: any, meta: any): void;
export declare function reconcileSectionBudgetLimits(boardDoc: any, arkDoc: any, sheetId: any, binding: any, overLimitTargets: any, extractNumFn: any): void;
export declare function buildBoardLimitOps(boardDoc: any, overLimitTargets: any, projectionId: any, sourceOpId: any): {
    type: string;
    id: any;
    patch: {
        overLimit: boolean;
        limitBadge: any;
    } | {
        limitBadge?: undefined;
        overLimit: boolean;
    };
    sourceProjectionId: any;
    sourceOpId: any;
}[];
export declare function computeDropCoordsInSection(boardDoc: any, section: any, excludeId: any, note?: null): {
    x: number;
    y: number;
};
export declare function resolveArkMetaOpRow(arkOp: any): number | null;
/** Returnerar berörda cellnycklar för riktade Ark-operationer (`null` = full radsynk). */
export declare function extractTouchedKeysFromArkOp(arkOp: any): Set<any> | null;
