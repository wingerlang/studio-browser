export declare function normalizeColumnSecurityKey(rawKey: any): number;
export declare function normalizeRowSecurityKey(rawKey: any): number;
/** @param {import('../types/core.d.mts').LayerSecurityRule | null | undefined} rule */
export declare function evaluateLayerRule(rule: import('../types/core.d.mts').LayerSecurityRule | null | undefined, ctx?: {}): boolean;
/** @param {import('../types/core.d.mts').LayerSecurityRule | null | undefined} rule */
export declare function wouldLayerBeVisibleWithoutAudience(rule: import('../types/core.d.mts').LayerSecurityRule | null | undefined, ctx?: {}): boolean;
/** Förbereder effektiv cellSecurity & kolumn-/rad-skydd inför `computeFormulaTaint` / `projectArkSheetForPrincipal`. */
export declare function prepareArkLayerProjection(doc: any, sheetId: any, principalId: any, baseCellSecurity?: {}, opts?: {}): {
    effectiveCellSecurity: {};
    hiddenColumns: Set<any>;
    invisibleColumns: Set<any>;
    hiddenRows: Set<any>;
    colRules: Map<any, any>;
    rowRules: Map<any, any>;
    hiddenByAudienceCount: number;
    audienceView: boolean;
};
/** Strippar kolumnmeta och otillåtna/osynliga lagerregler från det projicerade arket (`0 bytes` läcka). */
export declare function finalizeArkLayerProjection(rawSheet: any, projResult: any, prepared: any): any;
/** Projicerar ett Notes-dokument med sid-/blocklager och `audienceView` (`0 bytes` vid dolda/invisible block). */
export declare function projectNotesDocForPrincipal(doc: any, principalId: any, opts?: {}): {
    doc: any;
    hiddenByAudienceCount: number;
};
/** Projicerar ett Deck-dokument med slide-lager och talaranteckningar. */
export declare function projectDeckDocForPrincipal(doc: any, principalId: any, opts?: {}): {
    doc: any;
    hiddenByAudienceCount: number;
};
/** Write-safe sammanslagning vid rumssparande: klientens sparande skriver aldrig över dolda kolumner, block eller säkerhetsregler. */
export declare function mergeProjectedRoomState(currentState: any, incomingState: any, principalId: any, opts?: {}): {
    state: any;
    preservedProtectedCount: number;
    rejectedProtectedAttempts: number;
};
/** @param {unknown} ruleOrTier @returns {{tier: string, label: string, shortLabel: string} | null} */
export declare function describeLayerBadge(ruleOrTier: unknown): {
    tier: string;
    label: string;
    shortLabel: string;
} | null;
/** @param {string | null | undefined} rawHash @returns {{sheetRef: string | null, cellKey: string, col: number, row: number} | null} */
export declare function parseArkCellHash(rawHash: string | null | undefined): {
    sheetRef: string | null;
    cellKey: string;
    col: number;
    row: number;
} | null;
