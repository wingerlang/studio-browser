export declare const ACCESS_MODES: string[];
export declare const ACCESS_INVITE_ROLES: string[];
export declare const ACCESS_GUEST_ROLES: string[];
/** Skapar en ny additiv DocumentAccess-post. */
export declare function createDocumentAccess({ mode, ownerId, invites, publicSession }?: {
    invites?: never[] | undefined;
    mode?: string | undefined;
    ownerId?: string | undefined;
    publicSession?: null | undefined;
}): {
    mode: string;
    ownerId: string;
    invites: {
        userId?: string | undefined;
        email?: string | undefined;
        role: any;
        addedAt: number;
    }[];
    publicSession: {
        sessionId: string;
        code: string;
        openedAt: number;
        expiresAt: number | null;
        guestRole: any;
        allowAnonymous: boolean;
    } | null;
    legacy: boolean;
};
/** Normaliserar ett dokumentets `access`-fält; saknat fält ger bakåtkompatibelt legacy-läge. */
export declare function normalizeDocumentAccess(raw: any, { legacyDefaultMode }?: {
    legacyDefaultMode?: string | undefined;
}): {
    mode: any;
    ownerId: string;
    invites: {
        userId?: string | undefined;
        email?: string | undefined;
        role: any;
        addedAt: number;
    }[];
    publicSession: {
        sessionId: string;
        code: string;
        openedAt: number;
        expiresAt: number | null;
        guestRole: any;
        allowAnonymous: boolean;
    } | null;
    legacy: boolean;
};
/** Tänder publikt live-läge med ny sessionId (ogiltigförklarar automatiskt gamla gäst-JWT:er). */
export declare function openPublicSession(access: any, { sessionId, code, guestRole, allowAnonymous, expiresAt, now }?: {
    allowAnonymous?: boolean | undefined;
    code?: string | undefined;
    expiresAt?: null | undefined;
    guestRole?: string | undefined;
    now?: number | undefined;
    sessionId?: string | undefined;
}): {
    ownerId: string;
    invites: {
        userId?: string | undefined;
        email?: string | undefined;
        role: any;
        addedAt: number;
    }[];
    legacy: boolean;
    mode: string;
    publicSession: {
        sessionId: string;
        code: string;
        openedAt: number;
        expiresAt: number | null;
        guestRole: string;
        allowAnonymous: boolean;
    };
};
/** Stänger live-läget och nollställer publicSession medan dokumentet lever kvar orört. */
export declare function closePublicSession(access: any, { fallbackMode }?: {
    fallbackMode?: null | undefined;
}): {
    ownerId: string;
    invites: {
        userId?: string | undefined;
        email?: string | undefined;
        role: any;
        addedAt: number;
    }[];
    legacy: boolean;
    mode: string;
    publicSession: null;
};
/**
 * Kontrollerar om en identitet får ansluta till dokumentet och vilken roll den får.
 * Returnerar {allowed: boolean, role?: 'admin'|'member'|'viewer', reason?: string}.
 */
export declare function canAccessDocument(accessInput: any, { identity, isAdminKey, tokenSessionId, now }?: {
    identity?: null | undefined;
    isAdminKey?: boolean | undefined;
    now?: number | undefined;
    tokenSessionId?: null | undefined;
}): {
    allowed: boolean;
    reason: string;
    role?: undefined;
} | {
    reason?: undefined;
    allowed: boolean;
    role: any;
};
/** Returnerar en säker sammanfattning av åtkomsten för klientens Dokument-bar. */
export declare function summarizeAccessForClient(accessInput: any, { isAdmin, fallbackCode }?: {
    fallbackCode?: string | undefined;
    isAdmin?: boolean | undefined;
}): {
    mode: any;
    legacy: boolean;
    publicActive: boolean;
    code: string;
    guestRole: any;
    allowAnonymous: boolean;
    inviteCount: number;
    ownerId?: string | undefined;
    invites?: {
        userId?: string | undefined;
        email?: string | undefined;
        role: any;
        addedAt: number;
    }[] | undefined;
};
