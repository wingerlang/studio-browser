export declare const BLOCKER_KINDS: readonly string[];
export declare const ACTION_STATUSES: readonly string[];
/**
 * Tolkar kompakt action-syntax ur fritext, tabellceller eller checklistor:
 * `!@person`, `@action`, `due:YYYY-MM-DD` / `@YYYY-MM-DD`, `w:1..5` / `weight:1..5`,
 * `blocked-by:YYYY-MM-DD`, `blocked-by:action:<id>`, `blocked-by:event:<nodeId>`, `waiting:@person`.
 * @param {string} text
 * @param {{ forceAction?: boolean }} [opts]
 */
export declare function parseActionSyntax(text: string, { forceAction }?: {
    forceAction?: boolean;
}): {
    isAction: boolean;
    done: boolean;
    title: string;
    assignees: any[];
    dueAt: string | null;
    weight: number | null;
    blockedBy: ({
        actionId?: undefined;
        kind: string;
        until: string;
        resolved: boolean;
        nodeId?: undefined;
        principalId?: undefined;
    } | {
        until?: undefined;
        kind: string;
        actionId: string;
        resolved: boolean;
        nodeId?: undefined;
        principalId?: undefined;
    } | {
        until?: undefined;
        actionId?: undefined;
        kind: string;
        nodeId: string;
        resolved: boolean;
        principalId?: undefined;
    } | {
        until?: undefined;
        actionId?: undefined;
        nodeId?: undefined;
        kind: string;
        principalId: string;
        resolved: boolean;
    })[];
};
/**
 * Skapar en behållare för strukturerade ActionItems.
 * @param {Array<Record<string, any>>} [initialActions]
 */
export declare function createActionStore(initialActions?: Array<Record<string, any>>): {
    actions: Map<any, any>;
    seq: number;
};
/**
 * Kontrollerar om en enskild blocker fortfarande är aktiv vid tidpunkten `now`.
 * @param {Record<string, any>} blocker
 * @param {ReturnType<typeof createActionStore>} store
 * @param {{ now?: number | string }} [opts]
 */
export declare function isBlockerActive(blocker: Record<string, any>, store: ReturnType<typeof createActionStore>, { now }?: {
    now?: number | string;
}): boolean;
/**
 * Kontrollerar om `actionId` blockerad av `depActionId` skulle skapa en cykel i beroendegrafen.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {string} depActionId
 */
export declare function wouldCreateActionCycle(store: ReturnType<typeof createActionStore>, actionId: string, depActionId: string): boolean;
/**
 * Utvärderar status och `isActionable` deterministiskt utifrån aktiva blockers.
 * @param {Record<string, any>} action
 * @param {ReturnType<typeof createActionStore>} store
 * @param {{ now?: number | string }} [opts]
 */
export declare function evaluateActionState(action: Record<string, any>, store: ReturnType<typeof createActionStore>, { now }?: {
    now?: number | string;
}): {
    status: string;
    isActionable: boolean;
    activeBlockers: any;
};
/**
 * Skapar en ny ActionItem i store med cykelskydd och beräknad `isActionable`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {Record<string, any>} input
 * @param {{ now?: number | string }} [opts]
 */
export declare function createAction(store: ReturnType<typeof createActionStore>, input: Record<string, any>, { now }?: {
    now?: number | string;
}): {
    id: string;
    sourceNodeId: string;
    conceptNodeId: string | null;
    ownerPrincipalId: string | null;
    sourceAnchor: any;
    title: string;
    assignees: string[];
    dueAt: string | null;
    weight: number | null;
    status: string;
    blockedBy: ({
        kind: string;
        until: string;
        resolved: boolean;
        actionId?: undefined;
    } | {
        until?: undefined;
        kind: string;
        actionId: string;
        resolved: boolean;
    } | {
        until?: undefined;
        actionId?: undefined;
        kind: string;
        principalId: string;
        note?: string | undefined;
        resolved: boolean;
    } | {
        until?: undefined;
        actionId?: undefined;
        kind: string;
        nodeId: string;
        condition?: string | undefined;
        resolved: boolean;
    } | null)[];
    isActionable: boolean;
    createdAt: string;
    updatedAt: string;
    completedAt: string | null;
};
/**
 * Lägger till en blockerare på en befintlig ActionItem (med cykelskydd).
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {Record<string, any>} rawBlocker
 * @param {{ now?: number | string }} [opts]
 */
export declare function addBlocker(store: ReturnType<typeof createActionStore>, actionId: string, rawBlocker: Record<string, any>, { now }?: {
    now?: number | string;
}): any;
/**
 * Markerar en ActionItem som klar och låser upp nedströms uppgifter (emittar `action.unlocked`).
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {{ now?: number | string }} [opts]
 */
export declare function completeAction(store: ReturnType<typeof createActionStore>, actionId: string, { now }?: {
    now?: number | string;
}): {
    action: any;
    unlockedEvents: {
        type: string;
        actionId: any;
        sourceNodeId: any;
        title: any;
        assignees: any[];
        reason: string;
        triggerId: string | null;
        at: string;
    }[];
};
/**
 * Återöppnar en avklarad ActionItem och sätter nedströms beroende actions tillbaka till `blocked`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {{ now?: number | string }} [opts]
 */
export declare function reopenAction(store: ReturnType<typeof createActionStore>, actionId: string, { now }?: {
    now?: number | string;
}): any;
/**
 * Löser upp en specifik blocker (t.ex. `principal` eller `event`) och returnerar ev. `action.unlocked`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {(blocker: any) => boolean} matcher
 * @param {{ now?: number | string }} [opts]
 */
export declare function resolveBlocker(store: ReturnType<typeof createActionStore>, actionId: string, matcher: (blocker: any) => boolean, { now }?: {
    now?: number | string;
}): {
    action: any;
    unlockedEvents: {
        type: string;
        actionId: any;
        sourceNodeId: any;
        title: any;
        assignees: any[];
        reason: string;
        triggerId: string | null;
        at: string;
    }[];
};
/**
 * Utvärderar alla datum-blockers mot `now` och låser upp de som passerat sitt datum.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {number | string} [now]
 */
export declare function tickDateBlockers(store: ReturnType<typeof createActionStore>, now?: number | string): {
    unlockedEvents: {
        type: string;
        actionId: any;
        sourceNodeId: any;
        title: any;
        assignees: any[];
        reason: string;
        triggerId: string | null;
        at: string;
    }[];
};
/**
 * Signalerar en koncept-händelse (t.ex. "efter Månadsmöte Dec") så matchande event-blockers låses upp.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} nodeId
 * @param {string | null} [condition]
 * @param {{ now?: number | string }} [opts]
 */
export declare function emitEvent(store: ReturnType<typeof createActionStore>, nodeId: string, condition?: string | null, { now }?: {
    now?: number | string;
}): {
    unlockedEvents: {
        type: string;
        actionId: any;
        sourceNodeId: any;
        title: any;
        assignees: any[];
        reason: string;
        triggerId: string | null;
        at: string;
    }[];
};
/**
 * Beräknar kombinerad prioritetspoäng utifrån `weight` (1–5), `dueAt` och om den är actionable.
 * @param {Record<string, any>} action
 * @param {{ now?: number | string }} [opts]
 */
export declare function computePriorityScore(action: Record<string, any>, { now }?: {
    now?: number | string;
}): number;
/**
 * Returnerar endast actions vars källnod användaren har behörighet att läsa, rankade efter prioritet.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {any} graph
 * @param {string} principalId
 * @param {{
 *  directory?: any,
 *  labelRegistry?: any,
 *  assignee?: string | null,
 *  onlyActionable?: boolean,
 *  includeDone?: boolean,
 *  now?: number | string
 * }} [opts]
 */
export declare function listActionsForPrincipal(store: ReturnType<typeof createActionStore>, graph: any, principalId: string, { directory, labelRegistry, assignee, onlyActionable, includeDone, now }?: {
    directory?: any;
    labelRegistry?: any;
    assignee?: string | null;
    onlyActionable?: boolean;
    includeDone?: boolean;
    now?: number | string;
}): any[];
/**
 * Aggregerar synliga actions uppåt på en Koncept- eller org-nod (tightast deadline, max weight, antal).
 * Beräknas strikt över källnoder som `principalId` får läsa.
 */
export declare function computeNodeActionRollup(store: any, graph: any, nodeId: any, principalId: any, { directory, labelRegistry, includeDescendants, now }?: {
    directory?: null | undefined;
    includeDescendants?: boolean | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
}): {
    nodeId: any;
    totalCount: number;
    openCount: number;
    actionableCount: number;
    blockedCount: number;
    doneCount: number;
    tightestDeadline: any;
    maxWeight: any;
    topPriorityScore: number;
};
/**
 * Beräknar statistik per person, koncept eller blocker-typ över behörighetsfiltrerade actions.
 */
export declare function computeActionStats(store: any, graph: any, principalId: any, { directory, labelRegistry, groupBy, now }?: {
    directory?: null | undefined;
    groupBy?: string | undefined;
    labelRegistry?: null | undefined;
    now?: number | undefined;
}): {
    total: number;
    openCount: number;
    actionableCount: number;
    blockedCount: number;
    doneCount: number;
    completionRate: number;
    avgLeadTimeMs: number | null;
    bottlenecks: {};
    groups: any[];
};
