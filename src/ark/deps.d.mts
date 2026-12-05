/**
 * Extraherar celler och namngivna intervall som `key` direkt beror av (precedents).
 * Returnerar både celler på samma blad (`sameSheetKeys`) och korsbladsreferenser (`crossSheetRefs`).
 */
export declare function extractCellPrecedents(doc: any, sheetId: any, key: any): {
    sameSheetKeys: any[];
    crossSheetRefs: {
        ref: string;
        sheetName: string;
        addr: string;
        colorIdx: any;
    }[];
    tokens: {
        ref: string;
        start: number;
        end: number;
        colorIdx: any;
    }[];
};
/** Bygger dubbelriktad beroendegraf (precedents + dependents) för ett kalkylblad. */
export declare function buildSheetDependencyGraph(doc: any, sheetId: any): {
    precedents: Map<any, any>;
    dependents: Map<any, any>;
    crossSheet: Map<any, any>;
    formulaKeys: Set<any>;
};
/**
 * Spårar hela beroendekedjan (uppströms källor & nedströms konsumenter) runt en cell.
 * Tar fram automatiska `inputCandidates` för Målsökning.
 */
export declare function traceCellLineage(doc: any, sheetId: any, targetKey: any, { maxDepth }?: {
    maxDepth?: number | undefined;
}): {
    key: string;
    directPrecedents: any[];
    precedents: any[];
    directDependents: any[];
    dependents: any[];
    crossSheetRefs: any;
    edges: {
        from: any;
        to: string;
        kind: string;
        direct: boolean;
        colorIdx: any;
    }[];
    chainNodes: string[];
    nodeColors: {};
    nodeRoles: {};
    inputCandidates: {
        key: any;
        label: any;
        value: any;
    }[];
};
/** Kopplar Concept Graph ("Var används detta?") till en cell eller dess omgivande namngivna område. */
export declare function getExternalUsageBadges(doc: any, sheetId: any, key: any, externalConsumers?: any[]): any[];
/**
 * Sprider säkerhetsetiketter och taint transitivt från skyddade indataceller till beroende formler
 * (t.ex. `SUM(C1:C9)` eller kedjade formler), men stannar vid celler i `declassifiedKeys`.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, { labels?: string[], rules?: any[], inheritParent?: boolean, denyMode?: 'invisible' | 'redacted' }>} [cellSecurityByKey]
 * @param {{ declassifiedKeys?: Iterable<string> }} [opts]
 */
export declare function computeFormulaTaint(doc: Record<string, any>, sheetId: string, cellSecurityByKey?: Record<string, {
    labels?: string[];
    rules?: any[];
    inheritParent?: boolean;
    denyMode?: 'invisible' | 'redacted';
}>, { declassifiedKeys }?: {
    declassifiedKeys?: Iterable<string>;
}): {
    byKey: {};
    taintedKeys: Set<any>;
};
/**
 * Evaluerar ett Ark-blad på servern och projicerar celler för `principalId` med formel-taint.
 * Obehöriga eller tainted celler skickar 0 bytes av råvärde eller formel, och `taintedKeys` röjer aldrig dolda celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {string} principalId
 * @param {Record<string, { labels?: string[], rules?: any[], inheritParent?: boolean, denyMode?: 'invisible' | 'redacted' }>} [cellSecurityByKey]
 * @param {{ directory?: any, labelRegistry?: any, declassifiedKeys?: Iterable<string>, sheetAccessAllowed?: boolean }} [opts]
 */
export declare function projectArkSheetForPrincipal(doc: Record<string, any>, sheetId: string, principalId: string, cellSecurityByKey?: Record<string, {
    labels?: string[];
    rules?: any[];
    inheritParent?: boolean;
    denyMode?: 'invisible' | 'redacted';
}>, { directory, labelRegistry, declassifiedKeys, sheetAccessAllowed }?: {
    directory?: any;
    labelRegistry?: any;
    declassifiedKeys?: Iterable<string>;
    sheetAccessAllowed?: boolean;
}): {
    id: any;
    name: any;
    cells: {};
    taintedKeys: any[];
    cellHistory: {};
    cellSecurity: {};
    declassifiedKeys: any;
    scenarios?: any;
    cellMeta?: {} | undefined;
    rowMeta?: {} | undefined;
};
/**
 * Beräknar riktade impuls-kanter nedströms när en eller flera celler ändras
 * (för live animerad spänningsimpuls längs beroendepilar, inkl. transitiva kedjor som A1 -> B2 -> C3).
 */
export declare function computeImpulseEdges(doc: any, sheetId: any, changedKeys?: any[], prevEvalCells?: null, nextEvalCells?: null, { maxDepth, maxEdges }?: {
    maxDepth?: number | undefined;
    maxEdges?: number | undefined;
}): {
    sourceKeys: string[];
    targetKeys: any[];
    edges: {
        from: any;
        to: any;
        depth: any;
        changed: boolean;
    }[];
};
/**
 * Inspekterar målceller framåt innan mönsterfyllning appliceras:
 * upptäcker ev. lucka fram till befintliga data (t.ex. 1, 2, 4, 8, <lucka>, <lucka>, 128)
 * samt hur många celler som annars skulle skrivas över med +defaultCount.
 */
export declare function inspectPatternFillAhead(sheet: any, evalCells: {} | undefined, bounds: any, pat: any, { defaultCount, maxScan }?: {
    defaultCount?: number | undefined;
    maxScan?: number | undefined;
}): {
    gapCount: null;
    hasDataAhead: boolean;
    blockerKey: string;
    blockerRaw: string;
    overwriteKeys: never[];
    wouldOverwriteCount: number;
    safeCount: number;
    needsConfirmation: boolean;
    targetStartKey?: undefined;
} | {
    gapCount: number | null;
    hasDataAhead: boolean;
    blockerKey: string;
    blockerRaw: string;
    overwriteKeys: {
        key: any;
        raw: string;
    }[];
    wouldOverwriteCount: number;
    safeCount: number | null;
    needsConfirmation: boolean;
    targetStartKey: any;
};
/**
 * Avgör om piltangenter i en formeleditor just nu kan peka/välja en cellreferens
 * (t.ex. direkt efter `=`, operator, `;`, `,`, `(` eller medan en pilvald referens redan är aktiv).
 * När `editMode` är aktivt eller markören står direkt före en befintlig identifierare/referens får piltangenterna flytta textmarkören fritt.
 */
export declare function canArrowPickFormulaRef(value: any, cursorPos: any, hasActivePick?: boolean, { editMode }?: {
    editMode?: boolean | undefined;
}): boolean;
/**
 * Beräknar böjda Bézier-banor för spårpilar och impulser så att parallella/kollinjära
 * pilar längs samma rad eller kolumn böjer runt varandra med egna spår (lanes) utan att klippas under rubriken.
 */
export declare function computeRoutedArrowPaths(edges: any, boxes: any, { colHdrH, rowHdrW, width, height }?: {
    colHdrH?: number | undefined;
    height?: number | undefined;
    rowHdrW?: number | undefined;
    width?: number | undefined;
}): {
    edge: any;
    p1: {
        x: any;
        y: number;
    } | {
        x: number;
        y: any;
    };
    p2: {
        x: any;
        y: number;
    } | {
        x: number;
        y: any;
    };
    mx: number;
    my: number;
    lane: number;
    d: string;
}[];
