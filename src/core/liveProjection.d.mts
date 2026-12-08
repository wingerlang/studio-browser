import { LIVE_PROJECTION_COLUMNS } from './liveProjectionHelpers.mjs';
import { buildNoteEffectiveMeta, extractNoteNumericValue, extractOverLimitTargets, resolveBoardEntityVisibility } from './liveProjectionSecurity.mjs';
export { LIVE_PROJECTION_COLUMNS, buildNoteEffectiveMeta, extractNoteNumericValue, extractOverLimitTargets, resolveBoardEntityVisibility };
export type LiveProjectionBinding = import('../types/core.d.mts').LiveProjectionBinding;
export type PrincipalContext = import('../types/core.d.mts').PrincipalContext;
/** Skapar en additiv 1:1-bindning mellan ett Board-rum och ett Ark-blad. */
export declare function createLiveProjectionBinding({ id, boardId, arkId, sheetId, tabId, direction, now }: {
    arkId: any;
    boardId: any;
    direction?: string | undefined;
    id?: string | undefined;
    now?: number | undefined;
    sheetId?: string | undefined;
    tabId?: string | undefined;
}): LiveProjectionBinding;
/** Returnerar `true` om operationen är ett eko från samma projektion eller redan sedd `sourceOpId`. */
export declare function isProjectionEcho(op: any, bindingId: any, seenOpIds?: null): boolean;
/**
 * Projicerar Board-sektioner och lappar 1:1 till Ark-rader med Zero-Leak ReBAC och beroendeimpuls.
 * @param {Record<string, any>} boardDoc
 * @param {Record<string, any>} arkDoc
 * @param {LiveProjectionBinding} binding
 * @param {{ sheetId?: string, principalCtx?: PrincipalContext | null, sourceOp?: Record<string, any> | null, sourceOpId?: string, seenOpIds?: Set<string> | null, now?: number }} [opts]
 */
export declare function projectBoardToArk(boardDoc: Record<string, any>, arkDoc: Record<string, any>, binding: LiveProjectionBinding, opts?: {
    sheetId?: string;
    principalCtx?: PrincipalContext | null;
    sourceOp?: Record<string, any> | null;
    sourceOpId?: string;
    seenOpIds?: Set<string> | null;
    now?: number;
}): {
    ok: boolean;
    skipped: boolean;
    reason: any;
    arkDoc: any;
    binding: any;
    sheetId: any;
    changedKeys: never[];
    movedEntities: never[];
    impulse: {
        sourceKeys: never[];
        targetKeys: never[];
        edges: never[];
    };
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    boardLimitOps: never[];
} | {
    ok: boolean;
    skipped: boolean;
    arkDoc: any;
    binding: {
        id: string;
        sourceTool: import("../types/core.d.mts").ConceptToolKind;
        sourceRoomId: string;
        sourceSubId?: string | null;
        targetTool: import("../types/core.d.mts").ConceptToolKind;
        targetRoomId: string;
        targetSubId?: string | null;
        direction?: 'two-way' | 'one-way';
        lastTargetOpId?: string | null;
        paused?: boolean;
        createdAt?: number;
        entityMap: {};
        lastSourceOpId: string;
        updatedAt: number;
    };
    sheetId: any;
    sheetPatch: {
        columns: any;
        cells: {};
        rowMeta: {};
        cellMeta: {};
        cellSecurity: {};
        rowCount: number;
        colCount: number;
        frozenRows: number;
    };
    sourceOpId: string;
    changedKeys: any[];
    movedEntities: any[];
    impulse: {
        sourceKeys: string[];
        targetKeys: any[];
        edges: {
            from: any;
            to: any;
            depth: any;
            changed: boolean;
        }[];
    };
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    boardLimitOps: {
        type: string;
        id: any;
        patch: {
            overLimit: boolean;
            limitBadge: any;
        } | {
            limitBadge?: undefined;
            overLimit: boolean;
        };
        sourceProjectionId: any;
        sourceOpId: any;
    }[];
};
/**
 * Projicerar ändringar i Ark (celler, status/sektion, ansvarig, värde, itemMeta och gränsvarningar) 1:1 till Board.
 * @param {Record<string, any>} arkDoc
 * @param {Record<string, any>} boardDoc
 * @param {LiveProjectionBinding} binding
 * @param {{ sheetId?: string, arkOp?: Record<string, any> | null, sourceOpId?: string, seenOpIds?: Set<string> | null, actor?: Record<string, any> | null, now?: number }} [opts]
 */
export declare function projectArkToBoard(arkDoc: Record<string, any>, boardDoc: Record<string, any>, binding: LiveProjectionBinding, opts?: {
    sheetId?: string;
    arkOp?: Record<string, any> | null;
    sourceOpId?: string;
    seenOpIds?: Set<string> | null;
    actor?: Record<string, any> | null;
    now?: number;
}): {
    ok: boolean;
    skipped: boolean;
    reason: string;
    boardDoc: Record<string, any>;
    binding: import("../types/core.d.mts").LiveProjectionBinding;
    ops: never[];
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    sourceOpId?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    boardDoc: Record<string, any>;
    binding: {
        id: string;
        sourceTool: import("../types/core.d.mts").ConceptToolKind;
        sourceRoomId: string;
        sourceSubId?: string | null;
        targetTool: import("../types/core.d.mts").ConceptToolKind;
        targetRoomId: string;
        targetSubId?: string | null;
        direction?: 'two-way' | 'one-way';
        entityMap?: Record<string, string>;
        lastSourceOpId?: string | null;
        paused?: boolean;
        createdAt?: number;
        lastTargetOpId: string;
        updatedAt: number;
    };
    sourceOpId: string;
    ops: ({
        type: string;
        id: any;
        patch: {
            overLimit: boolean;
            limitBadge: any;
        } | {
            limitBadge?: undefined;
            overLimit: boolean;
        };
        sourceProjectionId: any;
        sourceOpId: any;
    } | {
        id: any;
        noteId: any;
        targetId: any;
        sourceProjectionId: string;
        sourceOpId: string;
        type?: undefined;
        patch?: undefined;
    } | {
        type: string;
        id: string;
        patch: {};
        sourceProjectionId: string;
        sourceOpId: string;
    })[];
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
};
/** Kör ett symmetriskt synksteg mellan Board och Ark med strikt anti-loop. */
export declare function syncLiveProjectionStep({ direction, boardDoc, arkDoc, binding, op, actor, principalCtx, seenOpIds }: {
    actor?: Readonly<{
        id: "system:projection";
        name: "Live-projektion";
        role: "admin";
    }> | undefined;
    arkDoc: any;
    binding: any;
    boardDoc: any;
    direction: any;
    op?: null | undefined;
    principalCtx?: null | undefined;
    seenOpIds?: null | undefined;
}): {
    ok: boolean;
    skipped: boolean;
    reason: any;
    arkDoc: any;
    binding: any;
    sheetId: any;
    changedKeys: never[];
    movedEntities: never[];
    impulse: {
        sourceKeys: never[];
        targetKeys: never[];
        edges: never[];
    };
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    boardLimitOps: never[];
} | {
    ok: boolean;
    skipped: boolean;
    arkDoc: any;
    binding: {
        id: string;
        sourceTool: import("../types/core.d.mts").ConceptToolKind;
        sourceRoomId: string;
        sourceSubId?: string | null;
        targetTool: import("../types/core.d.mts").ConceptToolKind;
        targetRoomId: string;
        targetSubId?: string | null;
        direction?: 'two-way' | 'one-way';
        lastTargetOpId?: string | null;
        paused?: boolean;
        createdAt?: number;
        entityMap: {};
        lastSourceOpId: string;
        updatedAt: number;
    };
    sheetId: any;
    sheetPatch: {
        columns: any;
        cells: {};
        rowMeta: {};
        cellMeta: {};
        cellSecurity: {};
        rowCount: number;
        colCount: number;
        frozenRows: number;
    };
    sourceOpId: string;
    changedKeys: any[];
    movedEntities: any[];
    impulse: {
        sourceKeys: string[];
        targetKeys: any[];
        edges: {
            from: any;
            to: any;
            depth: any;
            changed: boolean;
        }[];
    };
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    boardLimitOps: {
        type: string;
        id: any;
        patch: {
            overLimit: boolean;
            limitBadge: any;
        } | {
            limitBadge?: undefined;
            overLimit: boolean;
        };
        sourceProjectionId: any;
        sourceOpId: any;
    }[];
} | {
    ok: boolean;
    skipped: boolean;
    reason: string;
    boardDoc: Record<string, any>;
    binding: import("../types/core.d.mts").LiveProjectionBinding;
    ops: never[];
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
    sourceOpId?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    boardDoc: Record<string, any>;
    binding: {
        id: string;
        sourceTool: import("../types/core.d.mts").ConceptToolKind;
        sourceRoomId: string;
        sourceSubId?: string | null;
        targetTool: import("../types/core.d.mts").ConceptToolKind;
        targetRoomId: string;
        targetSubId?: string | null;
        direction?: 'two-way' | 'one-way';
        entityMap?: Record<string, string>;
        lastSourceOpId?: string | null;
        paused?: boolean;
        createdAt?: number;
        lastTargetOpId: string;
        updatedAt: number;
    };
    sourceOpId: string;
    ops: ({
        type: string;
        id: any;
        patch: {
            overLimit: boolean;
            limitBadge: any;
        } | {
            limitBadge?: undefined;
            overLimit: boolean;
        };
        sourceProjectionId: any;
        sourceOpId: any;
    } | {
        id: any;
        noteId: any;
        targetId: any;
        sourceProjectionId: string;
        sourceOpId: string;
        type?: undefined;
        patch?: undefined;
    } | {
        type: string;
        id: string;
        patch: {};
        sourceProjectionId: string;
        sourceOpId: string;
    })[];
    overLimitTargets: {
        sections: Map<any, any>;
        notes: Map<any, any>;
    };
};
