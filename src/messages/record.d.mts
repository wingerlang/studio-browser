export declare const MESSAGE_CHANNELS: readonly string[];
export declare const MESSAGE_DIRECTIONS: readonly string[];
export declare const MESSAGE_PARTITIONS: readonly string[];
export declare const clampStr: (s: any, max?: number) => string;
export declare const clampBody: (s: any, max?: number) => string;
export declare const isMessageId: (id: any) => boolean;
export declare const isConceptBindId: (id: any) => boolean;
export declare function actorIdentityId(actor: any): string;
/** Skapar ett normaliserat `MessageRecord` (deterministisk form utan osäker HTML). */
export declare function makeMessageRecord(raw?: {}, fallbackId?: string, now?: number): {
    id: any;
    sourceObjectId: any;
    channel: any;
    direction: any;
    visibilityPartition: any;
    ownerPrincipalId: string | null;
    threadId: any;
    subject: string;
    preview: string;
    bodyText: string;
    sanitizedHtml?: string | undefined;
    blockedExternalImages?: number | undefined;
    from: {
        principalId?: string | undefined;
        name: string;
        email?: string | undefined;
        role: any;
    };
    to: {
        principalId?: string | undefined;
        name: string;
        email?: string | undefined;
        role: any;
    }[];
    cc?: {
        principalId?: string | undefined;
        name: string;
        email?: string | undefined;
        role: any;
    }[] | undefined;
    occurredAt: number;
    boundConceptId: any;
    sourceRoomUuid: string | null;
    sourceAnchor: string | null;
    status: any;
    visibility: any;
    tags: any[];
    attachments: ({
        blobId?: any;
        filename: string;
        mime: string;
        sizeBytes?: number | undefined;
        url?: string | undefined;
        cid?: string | undefined;
    } | null)[];
    readStateByActor: any;
    provenance: {
        provider: string;
        externalId: string;
        internetMessageId?: string | undefined;
        conversationId?: string | undefined;
        inReplyTo?: string | undefined;
        references?: any;
        fingerprintSha256: string;
    };
    createdAt: number;
    updatedAt: number;
};
/** Konverterar ett `MessageRecord` till ett bakåtkompatibelt `SourceObject` (enifierad lagring). */
export declare function messageRecordToSourceObject(msg: any): {
    id: any;
    kind: any;
    title: string;
    summary: string;
    body: string;
    category: string;
    tags: string[];
    fields: {};
    media: ({
        blobId: any;
        url: string;
        thumbUrl: string;
        mime: string;
        filename: string;
        width: number | null;
        height: number | null;
    } | null)[];
    parentId: any;
    status: any;
    visibility: any;
    visibilityPartition: any;
    ownerPrincipalId: string | null;
    occurredAt: number | null;
    boundConceptId: any;
    starred: boolean;
    manualCurated: boolean;
    sourceRef: {
        sourceId: string;
        connectorId: string;
        externalId: string;
        fingerprint: string;
        syncedAt: number;
    } | null;
    createdAt: number;
    updatedAt: number;
    createdBy: string;
    appliedByRuleId?: any;
    appliedByRuleIds?: any;
    ruleSnapshots?: any;
    ruleSuggestions?: any;
    dismissedRuleIds?: any;
    meta?: import("../types/core.mjs").ItemMeta | undefined;
};
/** Projicerar ett lagrat objekt (`SourceObject` eller `MessageRecord`) till kanoniskt `MessageRecord`. */
export declare function sourceObjectToMessageRecord(obj: any, readStateByActor?: {}): any;
/** Kontrollerar om `actor` får läsa `rec` (strikt Zero-Leak inkl. `audienceView`). */
export declare function canSeeMessageRecord(rec: any, actor: any, { audienceView }?: {
    audienceView?: boolean | undefined;
}): boolean;
/**
 * Strikt Zero-Leak-projektion av `MessagesDocState`:
 * - `private` filtreras bort för andra aktörer, gäster och i `audienceView: true`.
 * - `readStateByActor` lämnar bara ut aktörens egen nyckel filtrerad till synliga meddelanden.
 * - `counts` räknas EFTER filtrering (0 count-leak).
 * @param {Record<string, any>} state
 * @param {Record<string, any> | null} [actor]
 * @param {{ audienceView?: boolean }} [opts]
 * @returns {Record<string, any>}
 */
export declare function projectMessagesState(state: Record<string, any>, actor?: Record<string, any> | null, { audienceView }?: {
    audienceView?: boolean;
}): Record<string, any>;
