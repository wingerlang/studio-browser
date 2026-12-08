/**
 * Skyddar cell- och datavärden mot formelinjektion (`=`, `+`, `-`, `@`, `|`, `\t`, `\r` samt ledande kontrolltecken).
 * Numeriska belopp/antal får förbli tal endast när `allowNumber: true` och indatat är ett giltigt ändligt tal.
 * @param {unknown} value
 * @param {{ allowNumber?: boolean }} [opts]
 */
export declare function sanitizeFormulaCellValue(value: unknown, { allowNumber }?: {
    allowNumber?: boolean;
}): string | number;
/**
 * Bygger ett `ActionItem`-underlag kompatibelt med `createAction()` i `core/actions.mjs`.
 * @param {Record<string, any>} msg
 * @param {{ assignee?: string, dueAt?: string, title?: string, weight?: number }} [opts]
 */
export declare function buildActionFromMessage(msg: Record<string, any>, { assignee, dueAt, title, weight }?: {
    assignee?: string;
    dueAt?: string;
    title?: string;
    weight?: number;
}): {
    sourceNodeId: string;
    title: string;
    assignees: string[];
    dueAt?: string | undefined;
    weight: number;
    status: string;
    blockedBy: never[];
    boundConceptId: any;
};
/**
 * Bygger ett förstklassigt `DecisionItem`-förslag (`proposed`) kopplat till meddelande & Koncept.
 * @param {Record<string, any>} msg
 * @param {{ title?: string, owner?: string, conceptId?: string | null }} [opts]
 */
export declare function buildDecisionFromMessage(msg: Record<string, any>, { title, owner, conceptId }?: {
    title?: string;
    owner?: string;
    conceptId?: string | null;
}): {
    kind: string;
    status: string;
    title: string;
    owner: string | null;
    sourceMessageId: string;
    boundConceptId: any;
    excerpt: string;
    createdAt: number;
};
export declare function extractDataProposalFromMessage(msg: any, { key, label, category }?: {
    category?: string | undefined;
    key?: string | undefined;
    label?: string | undefined;
}): {
    sourceMessageId: string;
    suggestedKey: string;
    label: string;
    value: string | number;
    valueType: "date" | "number" | "text";
    unit?: string | undefined;
    currency?: string | undefined;
    category: string;
    sourceNote: string;
    extractedFields: {
        avsändare: string;
        belopp?: number | undefined;
        valuta?: string | undefined;
        deltagare?: number | undefined;
        fakturanummer?: string | undefined;
        datum?: string | undefined;
    };
};
/**
 * Konverterar ett `MessageExtractionProposal` till en atomisk `cell:batch`-operation för `Concept | Ark`.
 * Alla textsträngar går genom `sanitizeFormulaCellValue` så extern mejltext aldrig tolkas som Ark-formel.
 * @param {ReturnType<typeof extractDataProposalFromMessage>} proposal
 * @param {{ sheetId?: string, startRow?: number, startCol?: number, includeHeaders?: boolean }} [opts]
 */
export declare function proposalToArkCellBatch(proposal: ReturnType<typeof extractDataProposalFromMessage>, { sheetId, startRow, startCol, includeHeaders }?: {
    sheetId?: string;
    startRow?: number;
    startCol?: number;
    includeHeaders?: boolean;
}): {
    type: string;
    sheetId?: string | undefined;
    changes: ({
        key: string;
        raw: string;
        bold: boolean;
    } | {
        bold?: undefined;
        key: string;
        raw: string;
    })[];
};
/**
 * Build a safe embed payload when linking a message inside another Concept document.
 * Private messages embedded outside private scope are frozen as a minimal text snapshot
 * so raw body/attachments/sender email can never leak to co-editors or guests.
 * @param {Record<string, any>} message
 * @param {{ targetVisibility?: string, actor?: Record<string, any> | null, quote?: string }} [opts]
 * @returns {Record<string, any>}
 */
export declare function buildMessageEmbedPayload(message: Record<string, any>, { targetVisibility, actor, quote }?: {
    targetVisibility?: string;
    actor?: Record<string, any> | null;
    quote?: string;
}): Record<string, any>;
