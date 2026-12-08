import { decodeRfc2047, parseEmlMessage, parseIcsEvents, sha256Hex } from './mailParsers.mjs';
export { decodeRfc2047, parseEmlMessage, parseIcsEvents, sha256Hex };
/**
 * Bygger kanonisk idempotensnyckel `(sourceKind, externalId || iCalUId || sha256)`.
 * @param {{ sourceKind?: string, externalId?: string, iCalUId?: string, sha256?: string }} [input]
 */
export declare function buildSignalIdempotencyKey({ sourceKind, externalId, iCalUId, sha256 }?: {
    sourceKind?: string;
    externalId?: string;
    iCalUId?: string;
    sha256?: string;
}): {
    sourceKind: string;
    keyId: string;
    compositeKey: string;
};
/**
 * Skapar en lokal minnescache för Graph Mail `/me/mailFolders/{folderId}/messages/delta`.
 * @param {{ ownerPrincipalId?: string, folderId?: string, defaultPartition?: 'private' | 'office' | 'shared', staleMs?: number }} [opts]
 */
export declare function createMailDeltaCache({ ownerPrincipalId, folderId, defaultPartition, staleMs }?: {
    ownerPrincipalId?: string;
    folderId?: string;
    defaultPartition?: 'private' | 'office' | 'shared';
    staleMs?: number;
}): {
    ownerPrincipalId: string;
    folderId: string;
    defaultPartition: "office" | "private" | "shared";
    staleMs: number;
    /** @type {Map<string, Record<string, unknown>>} */
    messagesById: Map<string, Record<string, unknown>>;
    /** @type {Map<string, string>} */
    byIdempotencyKey: Map<string, string>;
    /** @type {Set<string>} */
    tombstones: Set<string>;
    deltaLink: null;
    lastSyncedAt: null;
};
/**
 * Normaliserar ett Microsoft Graph Mail delta-objekt (inkl. `@removed` / `isCancelled` tombstones).
 * @param {Record<string, unknown>} raw
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export declare function normalizeGraphMailMessage(raw: Record<string, unknown>, { ownerPrincipalId, defaultPartition, entraPeople, now }?: {
    ownerPrincipalId?: string;
    defaultPartition?: 'private' | 'office' | 'shared';
    entraPeople?: Array<Record<string, unknown>>;
    now?: number;
}): {
    removed: boolean;
    isCancelled: boolean;
    sourceKind: string;
    externalId: string;
    iCalUId: string | null;
    idempotencyKey: string;
} | {
    isCancelled?: undefined;
    kind: string;
    sourceKind: string;
    externalId: string;
    internetMessageId: string;
    conversationId: string;
    iCalUId: string;
    sha256: string;
    idempotencyKey: string;
    subject: string;
    preview: string;
    bodyText: string;
    sanitizedHtml?: string | undefined;
    blockedExternalImages?: number | undefined;
    from: {
        name: string;
        email?: string | undefined;
        principalId?: string | undefined;
    };
    to: ({
        name: string;
        email?: string | undefined;
    } | null)[];
    cc: ({
        name: string;
        email?: string | undefined;
    } | null)[];
    occurredAt: number;
    isRead: boolean;
    hasAttachments: boolean;
    attachments: any[];
    sensitivity: string;
    status?: string | undefined;
    visibilityPartition: string;
    visibility: string;
    ownerPrincipalId: {} | null;
    tags: any[];
    removed: boolean;
} | null;
/**
 * Applicerar ett Graph Mail delta-svar (upserts & `@removed` tombstones) på cachen.
 * @param {ReturnType<typeof createMailDeltaCache>} cache
 * @param {Record<string, unknown>} deltaPayload
 * @param {{ entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export declare function applyMailDelta(cache: ReturnType<typeof createMailDeltaCache>, deltaPayload: Record<string, unknown>, { entraPeople, now }?: {
    entraPeople?: Array<Record<string, unknown>>;
    now?: number;
}): {
    upserted: number;
    removed: number;
    removedKeys: string[];
    deltaLink: null;
    nextLink: string | null;
    totalCached: number;
};
/**
 * Kör inkrementell `/me/mailFolders/{folderId}/messages/delta`-synk via injicerad `fetcher`.
 * @param {ReturnType<typeof createMailDeltaCache>} cache
 * @param {{ fetcher?: (url: string, init?: RequestInit) => Promise<unknown>, accessToken?: string, folderId?: string, maxPages?: number, entraPeople?: Array<Record<string, unknown>>, now?: number }} [opts]
 */
export declare function syncOutlookMailDelta(cache: ReturnType<typeof createMailDeltaCache>, { fetcher, accessToken, folderId, maxPages, entraPeople, now }?: {
    fetcher?: (url: string, init?: RequestInit) => Promise<unknown>;
    accessToken?: string;
    folderId?: string;
    maxPages?: number;
    entraPeople?: Array<Record<string, unknown>>;
    now?: number;
}): Promise<{
    pages: number;
    upserted: number;
    removed: number;
    removedKeys: string[];
    deltaLink: null;
    totalCached: number;
    lastSyncedAt: null;
}>;
/**
 * Hanterar Microsoft Graph Mail Webhook handshake (`?validationToken=...`) & `changeNotifications`.
 * @param {{ query?: Record<string, unknown>, body?: Record<string, unknown> | null, expectedClientState?: string }} [opts]
 */
export declare function handleMailWebhookNotification({ query, body, expectedClientState }?: {
    query?: Record<string, unknown>;
    body?: Record<string, unknown> | null;
    expectedClientState?: string;
}): {
    handshake: boolean;
    status: number;
    text: string;
    valid: boolean;
    matchedNotifications: never[];
    shouldTriggerDeltaSync: boolean;
} | {
    text?: undefined;
    handshake: boolean;
    status: number;
    valid: boolean;
    matchedNotifications: {
        subscriptionId: string;
        changeType: string;
        resource: string;
    }[];
    shouldTriggerDeltaSync: boolean;
};
/** Konverterar ett normaliserat mejl till enhetligt `SourceObject`. */
export declare function mailItemToSourceObject(normMail: any, { sourceId, connectorId, ownerPrincipalId, now }?: {
    connectorId?: string | undefined;
    now?: number | undefined;
    ownerPrincipalId?: string | undefined;
    sourceId?: string | undefined;
}): {
    kind: string;
    title: any;
    summary: any;
    body: any;
    category: any;
    tags: any;
    status: any;
    visibility: any;
    visibilityPartition: any;
    ownerPrincipalId: any;
    occurredAt: any;
    participants: any[];
    fields: {
        sender: any;
        senderName: any;
        subject: any;
        direction: any;
        isRead: boolean;
        sensitivity: any;
        internetMessageId?: any;
        conversationId?: any;
        sanitizedHtml?: any;
        blockedExternalImages?: any;
        sha256: any;
        idempotencyKey: string;
    };
    media: any;
    sourceRef: {
        sourceId: string;
        connectorId: string;
        externalId: string;
        fingerprint: any;
        syncedAt: number;
    };
};
/** Konverterar en normaliserad `.ics`-händelse till `SourceObject` (`kind: 'event'`). */
export declare function icsEventToSourceObject(normEvent: any, { sourceId, connectorId, ownerPrincipalId, now }?: {
    connectorId?: string | undefined;
    now?: number | undefined;
    ownerPrincipalId?: string | undefined;
    sourceId?: string | undefined;
}): {
    kind: string;
    title: any;
    summary: string;
    body: any;
    category: any;
    tags: any;
    status: string;
    visibility: string;
    visibilityPartition: any;
    ownerPrincipalId: any;
    occurredAt: any;
    participants: any[];
    fields: {
        date: any;
        startsAt: any;
        endsAt: any;
        location: any;
        organizer: any;
        iCalUId: any;
        isPrivateInCalendar: boolean;
        sha256: any;
        idempotencyKey: string;
    };
    sourceRef: {
        sourceId: string;
        connectorId: string;
        externalId: string;
        fingerprint: any;
        syncedAt: number;
    };
};
/**
 * Bygger idempotenta `source.upsertBatch` + `source.delete` (tombstone) operationer från mejl/händelser.
 * @param {Array<Record<string, unknown>>} items
 * @param {{ currentState?: Record<string, unknown> | null, sourceId?: string, connectorId?: string, ownerPrincipalId?: string, now?: number }} [opts]
 */
export declare function buildMailSourceOps(items: Array<Record<string, unknown>>, { currentState, sourceId, connectorId, ownerPrincipalId, now }?: {
    currentState?: Record<string, unknown> | null;
    sourceId?: string;
    connectorId?: string;
    ownerPrincipalId?: string;
    now?: number;
}): {
    ops: ({
        objects?: undefined;
        type: string;
        ids: any[];
    } | {
        ids?: undefined;
        type: string;
        objects: any[];
    })[];
    upserts: any[];
    deleteIds: any[];
    tombstones: string[];
};
/** Parsar `.eml` och producerar idempotenta Source-operationer (inkl. ev. inbäddad `.ics`). */
export declare function importEmlToSourceOps(rawEml: any, opts?: {}): {
    ops: ({
        objects?: undefined;
        type: string;
        ids: any[];
    } | {
        ids?: undefined;
        type: string;
        objects: any[];
    })[];
    upserts: any[];
    deleteIds: any[];
    tombstones: string[];
    mail: {
        kind: string;
        sourceKind: string;
        externalId: string;
        internetMessageId: string;
        inReplyTo: string;
        references: string[];
        sha256: string;
        idempotencyKey: string;
        subject: string;
        preview: string;
        bodyText: string;
        sanitizedHtml?: string | undefined;
        blockedExternalImages?: number | undefined;
        from: {
            name: string;
            email?: string | undefined;
        };
        to: {
            name: string;
            email?: string | undefined;
        }[];
        cc: {
            name: string;
            email?: string | undefined;
        }[];
        occurredAt: number;
        attachments: never[];
        icsEvents: {
            kind: string;
            sourceKind: string;
            externalId: string;
            iCalUId: string;
            sha256: string;
            idempotencyKey: string;
            subject: string;
            description: string;
            location: string;
            startsAt: string;
            endsAt: string;
            occurredAt: any;
            organizer: any;
            attendees: never[];
            status: string;
            isCancelled: boolean;
            removed: boolean;
            isPrivateInCalendar: boolean;
            visibilityPartition: any;
            visibility: string;
            ownerPrincipalId: any;
            tags: string[];
        }[];
        sensitivity: string;
        visibilityPartition: "office" | "private" | "shared";
        visibility: string;
        ownerPrincipalId: string | null;
        tags: string[];
        removed: boolean;
    };
};
/** Parsar `.ics` och producerar idempotenta Source-operationer (inkl. `isCancelled` tombstones). */
export declare function importIcsToSourceOps(rawIcs: any, opts?: {}): {
    ops: ({
        objects?: undefined;
        type: string;
        ids: any[];
    } | {
        ids?: undefined;
        type: string;
        objects: any[];
    })[];
    upserts: any[];
    deleteIds: any[];
    tombstones: string[];
    events: {
        kind: string;
        sourceKind: string;
        externalId: string;
        iCalUId: string;
        sha256: string;
        idempotencyKey: string;
        subject: string;
        description: string;
        location: string;
        startsAt: string;
        endsAt: string;
        occurredAt: any;
        organizer: any;
        attendees: never[];
        status: string;
        isCancelled: boolean;
        removed: boolean;
        isPrivateInCalendar: boolean;
        visibilityPartition: any;
        visibility: string;
        ownerPrincipalId: any;
        tags: string[];
    }[];
};
/** Synkar Graph Mail delta-payload direkt mot ett `Source`-dokument via `applySourceOp`. */
export declare function applyMailDeltaToSourceState(sourceDoc: any, deltaPayload: any, actor: any, opts?: {}): any;
