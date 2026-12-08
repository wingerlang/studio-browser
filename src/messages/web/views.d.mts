export declare const MESSAGE_TABS: readonly {
    id: string;
    label: string;
    query: string;
}[];
export type MessageThreadView = {
    threadId: string;
    subject?: string;
    visibilityPartition?: string;
    channel?: string;
    unreadCount: number;
    latestOccurredAt?: number | string;
    participants?: Array<{
        name?: string;
    }>;
    messageCount: number;
    hasAttachments?: boolean;
    preview?: string;
    messageIds?: string[];
};
export type MessageItemView = {
    id: string;
    subject?: string;
    from?: {
        name?: string;
    };
    occurredAt?: number | string;
    sanitizedHtml?: string;
    blockedExternalImages?: number;
    bodyText?: string;
    preview?: string;
    attachments?: Array<{
        filename?: string;
    }>;
};
/**
 * @typedef {{
 *   threadId: string,
 *   subject?: string,
 *   visibilityPartition?: string,
 *   channel?: string,
 *   unreadCount: number,
 *   latestOccurredAt?: number | string,
 *   participants?: Array<{ name?: string }>,
 *   messageCount: number,
 *   hasAttachments?: boolean,
 *   preview?: string,
 *   messageIds?: string[]
 * }} MessageThreadView
 *
 * @typedef {{
 *   id: string,
 *   subject?: string,
 *   from?: { name?: string },
 *   occurredAt?: number | string,
 *   sanitizedHtml?: string,
 *   blockedExternalImages?: number,
 *   bodyText?: string,
 *   preview?: string,
 *   attachments?: Array<{ filename?: string }>
 * }} MessageItemView
 *
 * Uppdaterar `<emergens-messages>` inkrementellt så sökrutan aldrig tappar fokus vid skrivning.
 * @param {{
 *   doc: Document,
 *   host: ShadowRoot,
 *   state: {
 *     activeTab: string,
 *     query: string,
 *     audienceView: boolean,
 *     selectedThreadId: string | null,
 *     allowExternalImagesByMsg: Set<string>,
 *     threads: MessageThreadView[],
 *     messagesById: Record<string, MessageItemView>,
 *     chips: Array<{ key: string, label: string, raw: string }>,
 *     unreadCount: number,
 *     connectionStatus?: string,
 *     errorMessage?: string
 *   },
 *   handlers: {
 *     onSelectTab: (tabId: string) => void,
 *     onQueryInput: (val: string) => void,
 *     onToggleAudienceView: () => void,
 *     onSelectThread: (threadId: string) => void,
 *     onAction: (action: string, msg: MessageItemView, thread?: MessageThreadView | null) => void,
 *     onAllowImages: (msgId: string) => void,
 *     getRawHtml?: ((msg: MessageItemView) => string | null) | null
 *   }
 * }} ctx
 */
export declare function renderMessagesWorkspace({ doc, host, state, handlers }: {
    doc: Document;
    host: ShadowRoot;
    state: {
        activeTab: string;
        query: string;
        audienceView: boolean;
        selectedThreadId: string | null;
        allowExternalImagesByMsg: Set<string>;
        threads: MessageThreadView[];
        messagesById: Record<string, MessageItemView>;
        chips: Array<{
            key: string;
            label: string;
            raw: string;
        }>;
        unreadCount: number;
        connectionStatus?: string;
        errorMessage?: string;
    };
    handlers: {
        onSelectTab: (tabId: string) => void;
        onQueryInput: (val: string) => void;
        onToggleAudienceView: () => void;
        onSelectThread: (threadId: string) => void;
        onAction: (action: string, msg: MessageItemView, thread?: MessageThreadView | null) => void;
        onAllowImages: (msgId: string) => void;
        getRawHtml?: ((msg: MessageItemView) => string | null) | null;
    };
}): void;
