/**
 * Normaliserar ämnesrader genom att strippa upprepade svar-/vidarebefordransprefix (`Re:`, `Sv:`, `Fwd:`, `Vb:`, `AW:`).
 * @param {unknown} subject
 */
export declare function normalizeThreadSubject(subject: unknown): string;
/**
 * Beräknar ett deterministiskt 64-bitars hex-fingeravtryck (dubbel FNV-1a) utan `node:crypto`.
 * @param {unknown} input
 */
export declare function computeMessageFingerprint(input: unknown): string;
/**
 * Löser upp `threadId` deterministiskt inom samma säkerhetspartition:
 * 1) explicit `threadId` (om den inte kolliderar med annan partition) eller `conversationId`,
 * 2) RFC 5322 `inReplyTo` / `references` mot `internetMessageId`,
 * 3) normaliserat ämne inom tidsfönstret (`30` dagar),
 * 4) ny tråd `thr_<msg.id>`.
 * @param {Record<string, any>} msg
 * @param {Iterable<Record<string, any>>} existingRecords
 * @param {{ windowMs?: number }} [opts]
 */
export declare function resolveThreadId(msg: Record<string, any>, existingRecords?: Iterable<Record<string, any>>, { windowMs }?: {
    windowMs?: number;
}): any;
/**
 * Grupperar redan säkerhetsfiltrerade `MessageRecord`-poster i deterministiska trådar.
 * @param {Array<Record<string, any>>} records
 * @param {{ actorId?: string, sortBy?: 'newest' | 'oldest' | 'unread' }} [opts]
 */
export declare function buildMessageThreads(records?: Array<Record<string, any>>, { actorId, sortBy }?: {
    actorId?: string;
    sortBy?: 'newest' | 'oldest' | 'unread';
}): {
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
