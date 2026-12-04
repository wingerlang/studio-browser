export declare const GRAPH_BLOCKED_LABEL = "\uD83D\uDD12 Intern data";
/** Löser upp inbyggda datum- och tidskonstanter (`@const.man`, `@hh:mm`, `@hh:mm:ss`, `@tid`, `@datum` osv.). */
export declare function resolveBuiltinConst(rawKey: any, nowInput?: number): {
    id: string;
    key: string;
    value: any;
    unit: string;
    visibility: string;
    builtin: boolean;
} | null;
/** Returnerar inbyggda datum- och tidskonstanter för `@`- och `{{`-väljaren. */
export declare function listBuiltinConstCatalogEntries(nowInput?: number): {
    kind: string;
    id: string;
    key: string;
    value: any;
    unit: string;
    visibility: string;
    builtin: boolean;
    label: string;
    insertText: string;
    formulaToken: string;
    detail: string;
}[];
export declare function isGuestActor(actor: any): boolean;
export declare function formatStableArkRef({ docId, rangeId, docTitle, rangeName }: {
    docId: any;
    docTitle?: string | undefined;
    rangeId: any;
    rangeName?: string | undefined;
}): string;
export declare function formatStableConstRef({ id, key }: {
    id: any;
    key: any;
}): string;
export declare function formatStableStreamRef({ id, slug, field, title }: {
    field?: string | undefined;
    id: any;
    slug?: string | undefined;
    title?: string | undefined;
}): string;
/** Tolkar en enskild stabil- eller mänsklig referenssträng till strukturerad referens. */
export declare function parseGraphRefToken(raw: any): {
    label?: undefined;
    kind: string;
    docId: string;
    rangeId: string;
    docName: string;
    rangeName: string;
    raw: string;
    constId?: undefined;
    constKey?: undefined;
    streamId?: undefined;
    field?: undefined;
    slug?: undefined;
    addr?: undefined;
} | {
    docId?: undefined;
    label?: undefined;
    rangeId?: undefined;
    rangeName?: undefined;
    kind: string;
    constId: string;
    constKey: string;
    raw: string;
    streamId?: undefined;
    field?: undefined;
    slug?: undefined;
    docName?: undefined;
    addr?: undefined;
} | {
    docId?: undefined;
    rangeId?: undefined;
    rangeName?: undefined;
    constId?: undefined;
    constKey?: undefined;
    kind: string;
    streamId: string;
    field: string;
    slug: string;
    label: string;
    raw: string;
    docName?: undefined;
    addr?: undefined;
} | {
    kind: string;
    entraId: string;
    expr: string;
    handle: string;
    raw: string;
} | {
    docId?: undefined;
    label?: undefined;
    rangeId?: undefined;
    rangeName?: undefined;
    constId?: undefined;
    constKey?: undefined;
    kind: string;
    streamId: string;
    field: string;
    slug: string;
    raw: string;
    docName?: undefined;
    addr?: undefined;
} | {
    label?: undefined;
    rangeId?: undefined;
    rangeName?: undefined;
    constId?: undefined;
    constKey?: undefined;
    streamId?: undefined;
    field?: undefined;
    slug?: undefined;
    kind: string;
    docId: string;
    docName: string;
    addr: string;
    raw: string;
} | null;
/** Extrahera alla Concept Graph-referenser i en textsträng eller cellformel. */
export declare function extractGraphRefs(text: any): any[];
export declare function createGraphFormulaResolver(ctx?: {}): {
    resolveGraphReference: (rawOrParsed: any, overrideCtx?: null) => any;
};
/** Utvärdera ett enskilt uttryck eller referens mot Concept Graph. */
export declare function evaluateGraphExpression(expr: any, ctx?: {}): any;
/**
 * Utvärderar rena matematik-/stränguttryck och inbyggda datum-/tidskonstanter synkront utan serveranrop.
 */
export declare function evaluateSyncMathOrBuiltin(expr: any, ctx?: {}): any;
/** Returnerar uppdateringsintervall ('second' | 'minute' | null) för live-tid/datum-tokens. */
export declare function getLiveClockCadence(raw: any): string | null;
/**
 * Löser upp alla {{...}}-uttryck, [[ref:...]]-taggar och fristående @konst.* / @hh:mm / @tid / @datum / @vecka i valfri text
 * med säkerhet (org vs QR-gäst) och utan att röra vanliga Deck-tokens som {{office.name}}.
 */
export declare function resolveGraphText(text: any, ctx?: {}): {
    text: string;
    refs: any[];
};
/** Bygger den sökbara referenskatalogen för @- och {{-väljaren (respekterar gästbehörighet). */
export declare function buildGraphCatalog(records?: any[], constants?: any[], { actor, entraDoc, streams, now }?: {
    actor?: null | undefined;
    entraDoc?: null | undefined;
    now?: number | undefined;
    streams?: never[] | undefined;
}): {
    constants: ({
        kind: string;
        id: string;
        key: string;
        value: any;
        unit: string;
        visibility: string;
        builtin: boolean;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    } | {
        kind: string;
        id: any;
        key: any;
        value: any;
        unit: any;
        labelText: any;
        category: any;
        sourceNote: any;
        visibility: any;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    })[];
    ranges: {
        kind: string;
        docId: any;
        docTitle: any;
        sheetId: any;
        sheetName: any;
        rangeId: any;
        rangeName: any;
        range: any;
        visibility: any;
        label: string;
        insertText: string;
        countSnippet: string;
        detail: string;
    }[];
    entra: ({
        kind: string;
        id: any;
        handle: string;
        displayName: string;
        office: string;
        visibility: string;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    } | {
        handle?: undefined;
        displayName?: undefined;
        office?: undefined;
        kind: string;
        id: string;
        visibility: string;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    })[];
    streams: ({
        kind: string;
        id: string;
        streamId: string;
        slug: string;
        field: string;
        isTable: boolean;
        scope: any;
        visibility: any;
        status: any;
        cachedAt: any;
        title: string;
        label: string;
        insertText: string;
        formulaToken: string;
        countSnippet: string;
        detail: string;
    } | {
        kind: string;
        id: string;
        streamId: string;
        slug: string;
        field: string;
        value: any;
        unit: any;
        scope: any;
        visibility: any;
        status: any;
        cachedAt: any;
        title: string;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    } | {
        kind: string;
        id: string;
        streamId: string;
        slug: string;
        field: string;
        value: any;
        unit: any;
        scope: any;
        visibility: any;
        status: any;
        cachedAt: any;
        title: string;
        labelText: any;
        label: string;
        insertText: string;
        formulaToken: string;
        detail: string;
    })[];
};
/** Indexerar "Var används detta?" för ett namngivet Ark-område, @konst.* eller @person/@offices tvärs över hela sviten. */
export declare function findWhereUsed(records?: any[], targetQuery?: string): {
    target: string;
    count: number;
    usages: {
        docId: any;
        tool: any;
        title: any;
        anchor: any;
        raw: any;
        ref: any;
    }[];
};
/** Returnerar öppna rums-ID:n som refererar till ett ändrat Ark-dokument, Entra eller en ändrad konstant. */
export declare function findDependentRoomEvaluations(activeRooms?: any[], changed?: {}, ctx?: {}): {
    roomId: any;
    doc: any;
    snippets: any[];
}[];
