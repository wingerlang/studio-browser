/** Tokeniserar söksträng tecken-för-tecken med citatstöd (`#"Tech Lunch"`, `"exakt fras"`). */
export declare function tokenizeMessageQuery(raw: any): {
    text: string;
    quoted: boolean;
}[];
/**
 * Parsar en Concept-DSL-fråga för `Concept | Messages` till strukturerade filtergrupper och svenska UI-chips.
 * @param {string} queryStr
 */
export declare function parseMessageQuery(queryStr?: string): {
    normalizedQuery: string;
    groups: {
        channels: never[];
        notChannels: never[];
        unread: null;
        threadIds: never[];
        notThreadIds: never[];
        senders: never[];
        notSenders: never[];
        hasAttachment: null;
        scopes: never[];
        notScopes: never[];
        statuses: never[];
        notStatuses: never[];
        tags: never[];
        notTags: never[];
        conceptIds: never[];
        notConceptIds: never[];
        mineOnly: null;
        terms: never[];
        notTerms: never[];
    }[];
    chips: any[];
};
/**
 * Söker i `MessagesDocState` med Zero-Leak-garanti:
 * `projectMessagesState` körs ALLTID först så skyddade meddelanden varken matchas eller räknas.
 * @param {Record<string, any>} state
 * @param {string} [queryStr]
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean, tabQuery?: string, limit?: number, sortBy?: 'newest' | 'oldest' | 'unread', now?: number }} [opts]
 */
export declare function queryMessages(state: Record<string, any>, queryStr?: string, { actor, audienceView, tabQuery, limit, sortBy, now }?: {
    actor?: Record<string, any> | null;
    audienceView?: boolean;
    tabQuery?: string;
    limit?: number;
    sortBy?: 'newest' | 'oldest' | 'unread';
    now?: number;
}): {
    items: any[];
    threads: {
        threadId: any;
        subject: any;
        preview: any;
        channel: any;
        visibilityPartition: any;
        ownerPrincipalId: any;
        messageIds: any;
        latestMessageId: any;
        latestOccurredAt: number;
        messageCount: any;
        unreadCount: any;
        hasAttachments: any;
        participants: any[];
        boundConceptIds: any[];
        tags: any[];
    }[];
    totalCount: number;
    unreadCount: number;
    chips: any[];
    filters: {
        channels: never[];
        notChannels: never[];
        unread: null;
        threadIds: never[];
        notThreadIds: never[];
        senders: never[];
        notSenders: never[];
        hasAttachment: null;
        scopes: never[];
        notScopes: never[];
        statuses: never[];
        notStatuses: never[];
        tags: never[];
        notTags: never[];
        conceptIds: never[];
        notConceptIds: never[];
        mineOnly: null;
        terms: never[];
        notTerms: never[];
    }[];
};
