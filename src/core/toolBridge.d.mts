import { getNode } from './node.mjs';
export declare const SUPPORTED_CONCEPT_TOOLS: readonly string[];
/**
 * Normaliserar alias (`board` -> `whiteboard`, `mind` -> `mindmap`, `space` -> `studio`).
 * @param {string} appType
 */
export declare function normalizeConceptTool(appType: string): any;
/**
 * Lindar in ett befintligt verktygsdokument (Board, Deck, Ark, Notes, Source, Pulse, Mind, Space)
 * som en `facet`-nod under ett Koncept utan att mutera eller förstöra dokumentets ursprungliga struktur.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string | null} conceptNodeId
 * @param {{ id?: string, appType?: string, title?: string, doc?: Record<string, any>, security?: unknown, tags?: string[], actorId?: string, now?: number, partitionStore?: Map<string, unknown> | null }} [opts]
 */
export declare function wrapToolDocumentAsFacet(graph: Parameters<typeof getNode>[0], conceptNodeId: string | null, { id, appType, title, doc, security, tags, actorId, now, partitionStore }?: {
    id?: string;
    appType?: string;
    title?: string;
    doc?: Record<string, any>;
    security?: unknown;
    tags?: string[];
    actorId?: string;
    now?: number;
    partitionStore?: Map<string, unknown> | null;
}): any;
/**
 * Hämtar ärvda egenskaper från nodens Koncept/Koncern-ancestorer i normaliserat kontextformat
 * som kan användas direkt av t.ex. `getDeckContext` / `resolveDeckTokens`.
 */
export declare function resolveToolContextProperties(graph: any, nodeId: any): {
    officeName: string;
    meetingDate: string;
    meetingTime: string;
    periodStart: string;
    periodEnd: string;
};
/**
 * Tvärgående **"våra tillägg"**-filter över alla 8 Concept-verktyg.
 * Returnerar endast matchande id:n samt en filtrerad klon av verktygsdokumentet utan att mutera originalet.
 * @param {string} appType
 * @param {Record<string, any>} toolDoc
 * @param {string} principalId
 */
export declare function filterContributions(appType: string, toolDoc: Record<string, any>, principalId: string): {
    appType: any;
    principalId: string;
    matchedIds: any[];
    count: number;
    filteredDoc: Record<string, any>;
};
/**
 * Projicerar en verktygs-facet för `principalId` med cellnivå-/formel-taint i Ark, talarmanusskydd + inbäddad RefNode
 * i Deck, samt valfri filtrering på **"våra tillägg"**.
 */
export declare function projectToolFacetForPrincipal(graph: any, facetNodeId: any, principalId: any, { directory, labelRegistry, partitionStore, filterContributionsByPrincipalId, cellSecurityBySheet, declassifiedKeysBySheet, audienceView, demoAnonymize, demoSeed }?: {
    audienceView?: boolean | undefined;
    cellSecurityBySheet?: null | undefined;
    declassifiedKeysBySheet?: null | undefined;
    demoAnonymize?: boolean | undefined;
    demoSeed?: null | undefined;
    directory?: null | undefined;
    filterContributionsByPrincipalId?: null | undefined;
    labelRegistry?: null | undefined;
    partitionStore?: null | undefined;
}): {
    id: any;
    kind: any;
    appType: any;
    redacted: boolean;
    labelHint: any;
} | {
    id: any;
    kind: any;
    appType: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    payload: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    pinned: boolean;
    lastOpenedAt: any;
    redacted: boolean;
} | {
    id: any;
    kind: any;
    redacted: boolean;
    labelHint: any;
    appType: any;
    inheritedProperties: {
        officeName: string;
        meetingDate: string;
        meetingTime: string;
        periodStart: string;
        periodEnd: string;
    };
    payload: any;
    contributions?: {
        principalId: string;
        count: number;
        matchedIds: any[];
    } | undefined;
} | {
    id: any;
    kind: any;
    parentId: any;
    collectionIds: any[];
    tags: any[];
    title: any;
    properties: any;
    provenance: any;
    securitySummary: {
        labels: any[];
        declassifiedAggregate: boolean;
    };
    pinned: boolean;
    lastOpenedAt: any;
    redacted: boolean;
    appType: any;
    inheritedProperties: {
        officeName: string;
        meetingDate: string;
        meetingTime: string;
        periodStart: string;
        periodEnd: string;
    };
    payload: any;
    contributions?: {
        principalId: string;
        count: number;
        matchedIds: any[];
    } | undefined;
} | null;
/**
 * Skapar en "Board-som-slide" (eller godtyckligt verktyg som live-slide i ett Deck) via en `RefNode`
 * så samma scen kan presenteras sömlöst och växlas till `collaborate` i Session-motorn.
 */
export declare function createEmbeddedToolSlide(graph: any, { deckFacetId, targetNodeId, slideId, title, transition, interactionMode, actorId, now }: {
    actorId?: string | undefined;
    deckFacetId: any;
    interactionMode?: string | undefined;
    now?: number | undefined;
    slideId?: undefined;
    targetNodeId: any;
    title?: string | undefined;
    transition?: string | undefined;
}): {
    refNode: any;
    slide: {
        id: string;
        layout: string;
        title: string;
        embedTool: any;
        embedRoomId: any;
        coreRefNodeId: any;
        transition: string;
        interactionMode: string;
    };
};
/**
 * Skannar ett verktygs dokument (`notes`, `whiteboard`, `deck`, `ark`, `mindmap`, `studio`) efter `!@person` / `@action`
 * och synkar in unika `ActionItem` till `actionStore`, kopplade till facet-noden (och därmed föräldra-Konceptet).
 */
export declare function syncToolActionsIntoStore(graph: any, actionStore: any, facetNodeId: any, { actorId, now, partitionStore, entraDoc }?: {
    actorId?: string | undefined;
    entraDoc?: null | undefined;
    now?: number | undefined;
    partitionStore?: null | undefined;
}): {
    created: {
        id: string;
        sourceNodeId: string;
        conceptNodeId: string | null;
        ownerPrincipalId: string | null;
        sourceAnchor: any;
        title: string;
        assignees: string[];
        dueAt: string | null;
        weight: number | null;
        status: string;
        blockedBy: ({
            kind: string;
            until: string;
            resolved: boolean;
            actionId?: undefined;
        } | {
            until?: undefined;
            kind: string;
            actionId: string;
            resolved: boolean;
        } | {
            until?: undefined;
            actionId?: undefined;
            kind: string;
            principalId: string;
            note?: string | undefined;
            resolved: boolean;
        } | {
            until?: undefined;
            actionId?: undefined;
            kind: string;
            nodeId: string;
            condition?: string | undefined;
            resolved: boolean;
        } | null)[];
        isActionable: boolean;
        createdAt: string;
        updatedAt: string;
        completedAt: string | null;
    }[];
    skipped: number;
    total: number;
};
