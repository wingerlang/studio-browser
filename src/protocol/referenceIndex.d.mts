/** Bygger en toggling-rad vid 2-vägs uppdatering (100% round-trip för TODO och [ ] / ✅). */
export declare function toggleTodoLineText(line: any, nextDone: any): string;
/**
 * Extraherar alla @person-omnämnanden och @person-todos ur ett enskilt Concept-dokument.
 */
export declare function extractDocumentReferences(record: any, { entraDoc, tool }?: {
    entraDoc?: null | undefined;
    tool?: string | undefined;
}): {
    mentions: {
        id: string;
        docId: any;
        docTitle: string;
        tool: any;
        anchor: any;
        snippet: any;
        handle: any;
        entraId: any;
        displayName: any;
        email: any;
        updatedAt: number;
    }[];
    todos: {
        id: string;
        docId: any;
        docTitle: string;
        tool: any;
        anchor: any;
        text: any;
        summary: any;
        done: boolean;
        assignees: any[];
        location: {
            kind: any;
            pageId: any;
            blockId: any;
            noteId: any;
            itemId: any;
            itemIndex: any;
        };
        updatedAt: number;
    }[];
};
/**
 * Skapar nativa Concept-operationer som bockar av eller återöppnar en Todo
 * direkt i originaldokumentet (Deck, Notes, Board, Mind, Ark).
 */
export declare function buildToggleTodoOp(doc: any, todo: any, nextDone: any): {
    ok: boolean;
    error: string;
    done?: undefined;
    ops?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        pageId: any;
        blockId: any;
        itemId: any;
        done: boolean;
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        id: any;
        patch: {
            items: any;
        };
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        slideId: any;
        patch: {
            [x: number]: any;
        };
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        pageId: any;
        blockId: any;
        text: any;
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        id: any;
        patch: {
            text: any;
        };
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        id: any;
        text: any;
    }[];
} | {
    error?: undefined;
    ok: boolean;
    done: boolean;
    ops: {
        type: string;
        sheetId: any;
        key: any;
        raw: string;
    }[];
};
/**
 * In-memory globalt referensindex över alla laddade dokument för snabb inkorgsfiltrering.
 */
export declare function createReferenceIndex(): {
    reindexDocument(record: any, { entraDoc, tool }?: {
        entraDoc?: null | undefined;
        tool?: string | undefined;
    }): {
        mentions: {
            id: string;
            docId: any;
            docTitle: string;
            tool: any;
            anchor: any;
            snippet: any;
            handle: any;
            entraId: any;
            displayName: any;
            email: any;
            updatedAt: number;
        }[];
        todos: {
            id: string;
            docId: any;
            docTitle: string;
            tool: any;
            anchor: any;
            text: any;
            summary: any;
            done: boolean;
            assignees: any[];
            location: {
                kind: any;
                pageId: any;
                blockId: any;
                noteId: any;
                itemId: any;
                itemIndex: any;
            };
            updatedAt: number;
        }[];
    };
    rebuildAll(records?: any[], { entraDoc }?: {
        entraDoc?: null | undefined;
    }): void;
    removeDocument(docId: any): void;
    findTodoById(todoId: any): any;
    queryForUser(userQuery: any, { entraDoc, readIds, allowedDocIds }?: {
        allowedDocIds?: null | undefined;
        entraDoc?: null | undefined;
        readIds?: null | undefined;
    }): {
        blocked: boolean;
        todos: any[];
        mentions: any[];
        openTodoCount: number;
        unreadCount: number;
    };
};
/**
 * Additiv brygga för Concept Core 1C: extraherar strukturerade ActionItems (!@person, datum, weight, blockedBy)
 * ur befintliga Concept-dokument (Deck, Notes, Board, Mind, Ark) utan att ändra extractDocumentReferences.
 */
export declare function extractStructuredActions(record: any, { entraDoc, tool, now }?: {
    entraDoc?: null | undefined;
    now?: number | undefined;
    tool?: string | undefined;
}): any[];
