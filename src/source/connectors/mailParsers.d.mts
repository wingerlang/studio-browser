/**
 * Synkron webbläsarsäker SHA-256 (hex) för idempotensnycklar utan `node:crypto`.
 * @param {unknown} input
 * @returns {string}
 */
export declare function sha256Hex(input: unknown): string;
/** Avkodar RFC 2047-kodade mejlhuvuden (`=?UTF-8?Q?...?=` / `=?UTF-8?B?...?=`). */
export declare function decodeRfc2047(text: any): string;
/**
 * Parsar ett `.eml`-dokument (RFC 5322 / MIME) till normaliserat mejlobjekt med SHA-256-idempotens.
 * @param {string} rawEml
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', now?: number }} [opts]
 */
export declare function parseEmlMessage(rawEml: string, { ownerPrincipalId, defaultPartition, now }?: {
    ownerPrincipalId?: string;
    defaultPartition?: 'private' | 'office' | 'shared';
    now?: number;
}): {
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
/**
 * Parsar RFC 5545 `.ics`-innehåll till normaliserade händelser med `iCalUId`-deduplicering & `isCancelled`-tombstones.
 * @param {string} rawIcs
 * @param {{ ownerPrincipalId?: string, defaultPartition?: 'private' | 'office' | 'shared', now?: number }} [opts]
 */
export declare function parseIcsEvents(rawIcs: string, { ownerPrincipalId, defaultPartition, now }?: {
    ownerPrincipalId?: string;
    defaultPartition?: 'private' | 'office' | 'shared';
    now?: number;
}): {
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
