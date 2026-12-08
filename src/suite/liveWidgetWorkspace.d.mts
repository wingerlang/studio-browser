export declare const DECISION_STATUSES: readonly string[];
/** Beräknar dokumentprogress (`done/total klara`) från `ctx.docProgress` eller `extractDocumentReferences(ctx.doc)`. */
export declare function computeProgressDisplay(_rawToken?: string, ctx?: {}): {
    done: number;
    total: number;
    label: string;
};
/** Beräknar antal aktiva användare för `@online`. */
export declare function computeOnlineDisplay(ctx?: {}): {
    count: number;
    label: string;
};
/** Validerar QR-mål mot XSS (`javascript:`, `data:` etc.). */
export declare function sanitizeQrTarget(rawTarget: any): string;
/** Tolkar `[[qr:<target>|<label>]]`. */
export declare function parseQrToken(rawToken: any, opts?: {}): {
    rawTarget: string;
    safeTarget: string;
    isCurrentRoom: boolean;
    valid: boolean;
    label: string;
} | null;
/** Extraherar en ensam giltig `[[qr:...]]`-token när hela texten enbart består av en QR-token. */
export declare function extractSingleQrToken(rawText: any, opts?: {}): {
    rawTarget: string;
    safeTarget: string;
    isCurrentRoom: boolean;
    valid: boolean;
    label: string;
    raw: string;
} | null;
/** Skapar `[[qr:<target>|<label>]]`-token om målet är säkert. */
export declare function createQrToken(rawTarget: any, label?: string): string;
/** Renderar SVG-sträng för säker QR-måladdress. */
export declare function renderQrWidgetSvg(rawTarget: any, opts?: {}): string;
/** Tolkar `{{todo:Titel !@Anna @fredag}}` / `{{attgöra:...}}`. */
export declare function parseTodoToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    assignees: any[];
    due: string;
    weight: number | null;
    blockedBy: ({
        kind: string;
        until: string;
        resolved: boolean;
        actionId?: undefined;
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
    tag: string;
    raw: string;
} | null;
/** Beräknar visning för `{{todo:...}}`. */
export declare function computeTodoDisplay(parsed: any, state: any): {
    done: boolean;
    blocked: any;
    status: string;
    title: string;
    assignees: any;
    due: string;
    display: string;
};
/** Tolkar `{{beslut:Vi kör alternativ B !@Eva}}` / `{{decision:...}}`. */
export declare function parseDecisionToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    owner: any;
    initialStatus: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar visning för `{{beslut:...}}`. */
export declare function computeDecisionDisplay(parsed: any, state: any): {
    status: string;
    statusLabel: any;
    decided: boolean;
    title: string;
    owner: string;
    decidedAt: any;
    decidedBy: any;
    display: string;
};
/** Tolkar `{{checka-in:Friskvård Padel}}` / `{{checkin:...}}`. */
export declare function parseCheckinToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar antal incheckade och egen incheckning (Per-Actor CRDT Map). */
export declare function computeCheckinDisplay(parsed: any, state: any, actorId?: string): {
    count: number;
    myCheckedIn: boolean;
    entries: any[];
    names: string[];
    checkins: any;
    title: string;
    display: string;
};
/** Tolkar `{{mål:#Friskvård 2026 | mål 10}}` / `{{goal:...}}` (bevarar `|` som DSL-pipe). */
export declare function parseGoalToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    dsl: string;
    target: number;
    unit: string;
    raw: string;
} | null;
/** Projicerar `{{mål:...}}` statuslöst mot DSL-upplösning eller kontext. */
export declare function computeGoalDisplay(parsed: any, state: any, ctx?: {}): {
    current: number;
    target: number;
    unit: string;
    percent: number;
    ratio: number;
    label: string;
    display: string;
    dsl: any;
};
/** Tolkar `{{vy:typ:beslut status:öppen | visa kort}}` / `{{view:...}}` (bevarar `|` som DSL-pipe). */
export declare function parseViewToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    dsl: string;
    viewMode: string;
    raw: string;
} | null;
/** Projicerar `{{vy:...}}` med `maxEmbedDepth = 1` och `visitedIds`-cykelvakt. */
export declare function computeViewDisplay(parsed: any, ctx?: {}): {
    blocked: boolean;
    reason: string;
    items: any;
    count: any;
    viewMode: any;
    dsl: any;
    display: string;
};
/** Tolkar `{{signera:@Eva; Godkänn budget}}` / `{{approve:...}}`. */
export declare function parseApproveToken(rawToken: any, { scopeId }?: {
    scopeId?: string | undefined;
}): {
    kind: string;
    id: string;
    requiredSigners: string[];
    label: string;
    tag: string;
    raw: string;
} | null;
/** Beräknar signeringsstatus (Per-Actor CRDT Map) kopplad till provenance & befordran. */
export declare function computeApproveDisplay(parsed: any, state: any): {
    requiredSigners: any;
    signatures: any;
    approvedCount: number;
    rejectedCount: number;
    isFullySigned: any;
    promoteReady: any;
    label: string;
    signerNames: any[];
    display: string;
};
/** Reducerar arbetsflödes-widgets (`todo`, `decision`, `checkin`, `approve`). */
export declare function applyWorkspaceWidgetUpdate(kind: any, cur: any, id: any, p: any, action: any, actorId: any, actorName: any, nowMs: any, updatedBy: any): {
    ok: boolean;
    widget: any;
    error?: undefined;
} | {
    widget?: undefined;
    ok: boolean;
    error: string;
};
