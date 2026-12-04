export declare const INTERACTION_MODES: readonly string[];
export declare const STAGE_TRANSITIONS: readonly string[];
export declare const SESSION_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** Genererar en entydig 6-teckens sessionskod utan förväxlingsbara tecken (0/O/1/I/L). */
export declare function generateSessionJoinCode(length?: number, rng?: () => number): string;
/**
 * Skapar en fristående Live-session som äger rummet oberoende av enskild app.
 * @param {{
 *  id?: string,
 *  contextNodeId?: string | null,
 *  hostPrincipalId: string,
 *  audiencePrincipalId?: string,
 *  stageNodeIds?: string[],
 *  activeNodeId?: string | null,
 *  subTargetId?: string | null,
 *  interactionMode?: 'present' | 'collaborate',
 *  transition?: 'twist' | 'zoom' | 'fade' | 'instant',
 *  joinCode?: string | null,
 *  allowAnonymous?: boolean,
 *  presentWithAudienceView?: boolean,
 *  now?: number | string
 * }} spec
 */
export declare function createSession(spec: {
    id?: string;
    contextNodeId?: string | null;
    hostPrincipalId: string;
    audiencePrincipalId?: string;
    stageNodeIds?: string[];
    activeNodeId?: string | null;
    subTargetId?: string | null;
    interactionMode?: 'present' | 'collaborate';
    transition?: 'twist' | 'zoom' | 'fade' | 'instant';
    joinCode?: string | null;
    allowAnonymous?: boolean;
    presentWithAudienceView?: boolean;
    now?: number | string;
}): {
    id: string;
    contextNodeId: string | null;
    hostPrincipalId: string;
    audiencePrincipalId: string;
    joinCode: string;
    allowAnonymous: boolean;
    presentWithAudienceView: boolean;
    stageNodeIds: string[];
    participants: Map<any, any>;
    returnStack: never[];
    active: {
        nodeId: string | null;
        embeddedFromRefId: null;
        subTargetId: string | null;
        interactionMode: "collaborate" | "present" | undefined;
        transition: "fade" | "instant" | "twist" | "zoom" | undefined;
        switchedAt: string;
    };
    status: string;
    createdAt: string;
    closedAt: null;
};
/**
 * Ansluter en deltagare (t.ex. via QR-kod) och landar direkt i aktuellt läge.
 */
export declare function joinSession(session: any, { id, principalId, name, isGuest, now }?: {
    id?: undefined;
    isGuest?: boolean | undefined;
    name?: string | undefined;
    now?: number | undefined;
    principalId?: null | undefined;
}): {
    participant: {
        id: string;
        principalId: string;
        name: string;
        isGuest: boolean;
        joinedAt: string;
    };
    landedAt: any;
};
/** Tar bort en deltagare ur sessionen. */
export declare function leaveSession(session: any, participantId: any): any;
/**
 * Växlar aktiv app/nod (t.ex. via Alt-Tab-rutnätet) med vald övergång.
 */
export declare function switchStage(session: any, targetNodeId: any, { subTargetId, transition, interactionMode, clearReturnStack, now }?: {
    clearReturnStack?: boolean | undefined;
    interactionMode?: null | undefined;
    now?: number | undefined;
    subTargetId?: null | undefined;
    transition?: string | undefined;
}): any;
/** Stegar framåt i sessionens linjära körschema (`stageNodeIds`). */
export declare function nextInRunOrder(session: any, { transition, now }?: {
    now?: number | undefined;
    transition?: string | undefined;
}): {
    ok: boolean;
    reason: string;
    active?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    active: any;
};
/** Stegar bakåt i sessionens linjära körschema (`stageNodeIds`). */
export declare function prevInRunOrder(session: any, { transition, now }?: {
    now?: number | undefined;
    transition?: string | undefined;
}): {
    active?: undefined;
    ok: boolean;
    reason: string;
} | {
    reason?: undefined;
    ok: boolean;
    active: any;
};
/**
 * Kliver in i en inbäddad nod (t.ex. Board-som-slide via RefNode) och sparar återhopp i `returnStack`.
 */
export declare function enterEmbeddedNode(session: any, refOrNodeId: any, { graph, subTargetId, interactionMode, transition, now }?: {
    graph?: null | undefined;
    interactionMode?: string | undefined;
    now?: number | undefined;
    subTargetId?: null | undefined;
    transition?: string | undefined;
}): any;
/** Lämnar den inbäddade vyn och återgår sömlöst till föregående scen (t.ex. Deck-sliden). */
export declare function exitEmbeddedNode(session: any, { transition, now }?: {
    now?: number | undefined;
    transition?: string | undefined;
}): {
    active?: undefined;
    ok: boolean;
    reason: string;
} | {
    reason?: undefined;
    ok: boolean;
    active: any;
};
/** Växlar mellan presentationsläge (`present`) och publikinteraktivt läge (`collaborate`). */
export declare function setInteractionMode(session: any, mode: any, { now }?: {
    now?: number | undefined;
}): any;
/** Slår på/av "Present with Audience View" för storskärmen. */
export declare function setAudienceViewMode(session: any, enabled: any): any;
/** Stänger live-sessionen utan att röra eller ta bort några bakomliggande Koncept-noder. */
export declare function closeSession(session: any, { now }?: {
    now?: number | undefined;
}): any;
/** Mappar aktiv applikation och interaktionsläge till deltagarens mobilvy. */
export declare function mobileViewForAppType(appType: any, interactionMode?: string): string;
/**
 * Projicerar sessionens aktuella tillstånd för en betraktare (storskärm eller deltagarmobil).
 * Vid `isBigScreen && session.presentWithAudienceView` används alltid `audiencePrincipalId`
 * så chefens låsta celler eller styrelseslides aldrig läcker på projektorn.
 * @param {ReturnType<typeof createSession>} session
 * @param {object} graph
 * @param {string} viewerParticipantIdOrPrincipal
 * @param {{ directory?: object | null, labelRegistry?: object | null, partitionStore?: object | null, isBigScreen?: boolean, demoAnonymize?: boolean, demoSeed?: string | null }} [opts]
 */
export declare function projectSessionForViewer(session: ReturnType<typeof createSession>, graph: object, viewerParticipantIdOrPrincipal: string, { directory, labelRegistry, partitionStore, isBigScreen, demoAnonymize, demoSeed }?: {
    directory?: object | null;
    labelRegistry?: object | null;
    partitionStore?: object | null;
    isBigScreen?: boolean;
    demoAnonymize?: boolean;
    demoSeed?: string | null;
}): {
    sessionId: string;
    status: string;
    active: null;
    activeNode: null;
    stageCards: never[];
    mobileView: string;
    contextNodeId?: undefined;
    joinCode?: undefined;
    effectivePrincipalId?: undefined;
    audienceViewActive?: undefined;
    canReturnFromEmbed?: undefined;
} | {
    sessionId: string;
    contextNodeId: string | null;
    joinCode: string;
    status: string;
    effectivePrincipalId: any;
    audienceViewActive: boolean;
    active: {
        nodeId: string | null;
        embeddedFromRefId: null;
        subTargetId: string | null;
        interactionMode: "collaborate" | "present" | undefined;
        transition: "fade" | "instant" | "twist" | "zoom" | undefined;
        switchedAt: string;
    };
    activeNode: {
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
    } | null;
    stageCards: ({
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
    })[];
    canReturnFromEmbed: boolean;
    mobileView: string;
};
