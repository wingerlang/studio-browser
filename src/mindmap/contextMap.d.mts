/**
 * Skapar en deterministisk live sammanhangskarta (Mindmap-dokument + op-lista) från valfri Concept-DSL-lins med Zero-Leak.
 * @param {{
 *  dsl?: string,
 *  title?: string,
 *  rootLabel?: string,
 *  mindmapId?: string,
 *  layoutMode?: 'radial' | 'bilateral' | 'tree' | 'tree-v' | 'free',
 *  workspace?: Array<Record<string, unknown>> | Record<string, unknown> | null,
 *  items?: Array<Record<string, unknown>> | null,
 *  graph?: unknown,
 *  partitionStore?: Map<string, unknown> | null,
 *  directory?: unknown,
 *  labelRegistry?: unknown,
 *  legacyRecords?: Array<Record<string, unknown>>,
 *  sourceDocs?: Array<Record<string, unknown>>,
 *  actions?: Array<Record<string, unknown>>,
 *  calendarCache?: unknown,
 *  attendanceStore?: unknown,
 *  entraPeople?: Array<Record<string, unknown>>,
 *  viewerPrincipalId?: string,
 *  audienceView?: boolean,
 *  goalSpec?: string | Record<string, unknown> | null,
 *  maxPerBranch?: number,
 *  now?: number | string
 * }} [opts]
 */
export declare function buildContextMapFromDsl(opts?: {
    dsl?: string;
    title?: string;
    rootLabel?: string;
    mindmapId?: string;
    layoutMode?: 'radial' | 'bilateral' | 'tree' | 'tree-v' | 'free';
    workspace?: Array<Record<string, unknown>> | Record<string, unknown> | null;
    items?: Array<Record<string, unknown>> | null;
    graph?: unknown;
    partitionStore?: Map<string, unknown> | null;
    directory?: unknown;
    labelRegistry?: unknown;
    legacyRecords?: Array<Record<string, unknown>>;
    sourceDocs?: Array<Record<string, unknown>>;
    actions?: Array<Record<string, unknown>>;
    calendarCache?: unknown;
    attendanceStore?: unknown;
    entraPeople?: Array<Record<string, unknown>>;
    viewerPrincipalId?: string;
    audienceView?: boolean;
    goalSpec?: string | Record<string, unknown> | null;
    maxPerBranch?: number;
    now?: number | string;
}): {
    ok: boolean;
    dsl: string;
    title: string;
    mindmapDoc: {
        kind: string;
        id: string;
        title: string;
        createdAt: number;
        seq: number;
        closedAt: null;
        theme: string;
        layoutMode: string;
        detailMode: string;
        permissions: {
            editMode: string;
            allowVotes: boolean;
        };
        timer: null;
        watermark: null;
        liveWidgets: {};
        rootId: string;
        people: {};
        nodes: {
            root: {
                id: string;
                parentId: null;
                text: string;
                description: string;
                hiddenNotes: string;
                tags: never[];
                color: string;
                collapsed: boolean;
                votes: never[];
                order: number;
                dx: number;
                dy: number;
                authorId: string;
                authorName: string;
                createdAt: number;
            };
        };
    };
    ops: Record<string, any>[];
    summary: {
        dsl: string;
        totalItems: number;
        concepts: number;
        decisions: number;
        goals: number;
        participants: number;
        events: number;
        goalEval: {
            current: number;
            target: number;
            uniqueParticipants: number;
            summaryText: string;
        } | null;
        audienceView: boolean;
        generatedAt: number;
    };
};
/** Alias för 1-klicks skapande av nytt Mindmap-dokument från valfri Concept-DSL-lins. */
export declare const createContextMapFromDsl: typeof buildContextMapFromDsl;
/**
 * Applicerar en genererad sammanhangskarta på ett befintligt Mindmap-dokument via `applyMindmapOp`.
 * Rensar tidigare `ctx_*`-grenar idempotent innan nya grenar läggs in.
 */
export declare function applyContextMapToMindmap(mindmapDoc: any, contextResultOrOpts: any, actor?: {
    id: string;
    name: string;
    role: string;
}, now?: number): {
    ok: boolean;
    state: any;
    summary: any;
    ops: any;
};
