export declare const TOOL_MODES: string[];
export declare const ENTITY_VISIBILITIES: string[];
/** Normalisera en EntityRef eller inbäddad referens till kanonisk form. */
export declare function normalizeEntityRef(input?: {}): {
    type: string;
    id: string;
    title: string;
    subtitle: string;
    mode: any;
    scope: string | null;
    visibility: any;
    snapshot: any;
    frozenAt: any;
    frozenBy: any;
};
/**
 * Avgör om en visare får se live-data, snapshot eller måste blockeras.
 * Org-interna entiteter exponeras aldrig för gäster (via === 'guest'/'name' eller role === 'guest').
 * @param {{visibility?: string, snapshot?: any}} ref
 * @param {{id?: string, role?: string, via?: string, isGuest?: boolean} | null} viewer
 */
export declare function resolveEntityAccess(ref: {
    visibility?: string;
    snapshot?: any;
}, viewer: {
    id?: string;
    role?: string;
    via?: string;
    isGuest?: boolean;
} | null): {
    allowed: boolean;
    reason: string;
    data: any;
};
/** Frys ner en levande entitet till en stillbild för mötet / rapporten. */
export declare function freezeEntitySnapshot(ref: any, data: any, actor?: null, at?: number): {
    type: string;
    id: string;
    title: string;
    subtitle: string;
    mode: any;
    scope: string | null;
    visibility: string;
    snapshot: any;
    frozenAt: number;
    frozenBy: string;
};
/** Lossa fryst snapshot tillbaka till live-visning (kräver giltig org/room-visibility). */
export declare function unfreezeEntity(ref: any, visibility?: string): {
    type: string;
    id: string;
    title: string;
    subtitle: string;
    mode: any;
    scope: string | null;
    visibility: string;
    snapshot: null;
    frozenAt: null;
    frozenBy: null;
};
/** Registrera en EntityProvider (t.ex. C3-helgdagar, kalkylblad, eller lokalt verktyg). */
export declare function registerEntityProvider(provider: any): {
    type: any;
    label: string;
    description: string;
    icon: string;
    visibility: any;
    resolve: any;
    search: any;
    renderSummary: any;
};
export declare function getEntityProvider(type: any): any;
export declare function listEntityProviders(): any[];
export declare function searchEntityProviders(query?: string, ctx?: {}): Promise<any[]>;
/** Slå samman huvudrapporten (t.ex. Live Board) med barnrapporter från inbäddade verktyg. */
export declare function buildCompositeReport(primaryReport: any, childReports?: any[]): any;
export declare function compositeToMarkdown(report: any): string;
export declare const SOURCE_BINDING_MODES: string[];
export declare const SOURCE_BINDING_LAYOUTS: string[];
/** Komprimerar ett Source-objekt för säker inbäddning i Deck/Board-snapshots. */
export declare function compactSourceBindingItem(obj?: {}): {
    id: string;
    kind: string;
    title: string;
    summary: string;
    category: string;
    tags: any;
    fields: any;
    media: any;
    updatedAt: number | null;
};
/** Skapa eller normalisera en SourceBinding (Live eller 1-klicks Snapshot) för inbäddning i Deck/Board. */
export declare function createSourceBinding(input?: {}): {
    sourceId: string;
    viewId: string;
    mode: any;
    layout: any;
    limit: number;
    filter: any;
    frozenAt: number | null;
    frozenBy: string | null;
    snapshotItems: any;
} | null;
/** 1-klicks frysning av en levande SourceBinding till en statisk ögonblicksbild. */
export declare function freezeSourceBinding(binding: any, items?: null, actor?: null, at?: number): {
    sourceId: string;
    viewId: string;
    layout: any;
    limit: number;
    filter: any;
    mode: string;
    frozenAt: number;
    frozenBy: string;
    snapshotItems: any;
} | null;
/** Lossa en fryst SourceBinding tillbaka till live-uppdatering från källan. */
export declare function unfreezeSourceBinding(binding: any): {
    sourceId: string;
    viewId: string;
    layout: any;
    limit: number;
    filter: any;
    snapshotItems: any;
    mode: string;
    frozenAt: null;
    frozenBy: null;
} | null;
