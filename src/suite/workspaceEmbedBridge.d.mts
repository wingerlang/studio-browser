export declare const MAX_WORKSPACE_EMBED_DEPTH = 1;
/**
 * Skapar en säker `roomContext` med `resolveGoal`, `resolveView`, `maxEmbedDepth = 1` och `visitedIds`-cykelvakt
 * för Deck, Notes, Board, Ark och Mindmap.
 * @param {Record<string, unknown> & { doc?: Record<string, unknown> | null, viewerPrincipalId?: string, actorId?: string, audienceView?: boolean, embedDepth?: number, visitedIds?: Set<string> | string[], trackDocCycle?: boolean, graph?: unknown, directory?: unknown, labelRegistry?: unknown, now?: string | number, scopeId?: string, workspace?: unknown, attendanceStore?: unknown, entraPeople?: unknown, resolveGoal?: (dsl: string, parsed?: unknown) => Record<string, unknown>, resolveView?: (dsl: string, nextCtx?: Record<string, unknown>) => Record<string, unknown>, onlineCount?: number }} [baseCtx]
 * @param {(Record<string, unknown> & { doc?: Record<string, unknown> | null, me?: { id?: string, principalId?: string } | null, audienceView?: boolean, presentWithAudienceView?: boolean, workspaceGraph?: unknown, workspaceDirectory?: unknown, workspaceLabelRegistry?: unknown, workspace?: unknown, getWorkspaceItems?: () => unknown, attendanceStore?: unknown, entraPeople?: unknown }) | null} [host]
 */
export declare function buildWorkspaceEmbedContext(baseCtx?: Record<string, unknown> & {
    doc?: Record<string, unknown> | null;
    viewerPrincipalId?: string;
    actorId?: string;
    audienceView?: boolean;
    embedDepth?: number;
    visitedIds?: Set<string> | string[];
    trackDocCycle?: boolean;
    graph?: unknown;
    directory?: unknown;
    labelRegistry?: unknown;
    now?: string | number;
    scopeId?: string;
    workspace?: unknown;
    attendanceStore?: unknown;
    entraPeople?: unknown;
    resolveGoal?: (dsl: string, parsed?: unknown) => Record<string, unknown>;
    resolveView?: (dsl: string, nextCtx?: Record<string, unknown>) => Record<string, unknown>;
    onlineCount?: number;
}, host?: (Record<string, unknown> & {
    doc?: Record<string, unknown> | null;
    me?: {
        id?: string;
        principalId?: string;
    } | null;
    audienceView?: boolean;
    presentWithAudienceView?: boolean;
    workspaceGraph?: unknown;
    workspaceDirectory?: unknown;
    workspaceLabelRegistry?: unknown;
    workspace?: unknown;
    getWorkspaceItems?: () => unknown;
    attendanceStore?: unknown;
    entraPeople?: unknown;
}) | null): {
    actorId?: string;
    trackDocCycle?: boolean;
    graph?: unknown;
    directory?: unknown;
    labelRegistry?: unknown;
    now?: string | number;
    scopeId?: string;
    workspace?: unknown;
    attendanceStore?: unknown;
    entraPeople?: unknown;
    onlineCount?: number;
    doc: (Record<string, unknown> & {
        id?: string;
        liveWidgets?: Record<string, unknown>;
        audienceView?: boolean;
    }) | null;
    viewerPrincipalId: string;
    audienceView: boolean;
    embedDepth: number;
    maxEmbedDepth: number;
    visitedIds: Set<string>;
    resolveGoal: (dsl: any, parsed?: null) => Record<string, unknown>;
    resolveView: (dsl: any, nextCtx?: {}) => Record<string, unknown>;
};
/**
 * Evaluerar en fristående `{{mål:...}}`- eller `{{vy:...}}`-token deterministiskt med `maxEmbedDepth = 1` + `visitedIds` + Zero-Leak.
 * @param {string} rawToken
 * @param {Parameters<typeof buildWorkspaceEmbedContext>[0]} [ctx]
 * @param {Parameters<typeof buildWorkspaceEmbedContext>[1]} [host]
 */
export declare function evaluateWorkspaceEmbedToken(rawToken: string, ctx?: Parameters<typeof buildWorkspaceEmbedContext>[0], host?: Parameters<typeof buildWorkspaceEmbedContext>[1]): {
    blocked: boolean;
    reason: string;
    items: any;
    count: any;
    viewMode: any;
    dsl: any;
    display: string;
    kind: string;
    id: string;
} | {
    current: number;
    target: number;
    unit: string;
    percent: number;
    ratio: number;
    label: string;
    display: string;
    dsl: any;
    kind: string;
    id: string;
    blocked: boolean;
} | null;
/**
 * Monterar en enhetlig, Zero-Leak inbäddad redigeringsram (t.ex. Ark inuti Notes eller Board)
 * som återanvänder `toolAddonHost` på surface `'embeddedBar'` med `maxEmbedDepth = 1` och cykelvakt.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  embeddedTool?: string,
 *  hostTool?: string,
 *  documentId?: string,
 *  title?: string,
 *  doc?: Record<string, unknown> | null,
 *  hostDoc?: Record<string, unknown> | null,
 *  embedDepth?: number,
 *  visitedIds?: Set<string> | string[],
 *  canView?: boolean,
 *  canEdit?: boolean,
 *  audienceView?: boolean,
 *  capabilities?: ReadonlyArray<string>,
 *  activeAddonIds?: ReadonlyArray<string>,
 *  themeMode?: 'dark' | 'light',
 *  registry?: import('../types/suite.d.mts').ConceptToolAddonHostOptions['registry'],
 *  dispatchOp?: ((op: Record<string, unknown>) => unknown | Promise<unknown>) | null,
 *  onOpenFull?: ((documentId: string, tool: string) => void) | null,
 *  toast?: ((msg: string) => void) | null
 * }} [opts]
 */
export declare function mountEmbeddedToolSurface(mountEl: HTMLElement | ShadowRoot | null, opts?: {
    embeddedTool?: string;
    hostTool?: string;
    documentId?: string;
    title?: string;
    doc?: Record<string, unknown> | null;
    hostDoc?: Record<string, unknown> | null;
    embedDepth?: number;
    visitedIds?: Set<string> | string[];
    canView?: boolean;
    canEdit?: boolean;
    audienceView?: boolean;
    capabilities?: ReadonlyArray<string>;
    activeAddonIds?: ReadonlyArray<string>;
    themeMode?: 'dark' | 'light';
    registry?: import('../types/suite.d.mts').ConceptToolAddonHostOptions['registry'];
    dispatchOp?: ((op: Record<string, unknown>) => unknown | Promise<unknown>) | null;
    onOpenFull?: ((documentId: string, tool: string) => void) | null;
    toast?: ((msg: string) => void) | null;
}): {
    update: () => void;
    getAddonHost: () => null;
    destroy: () => void;
} | {
    update(patch?: {}): void;
    getAddonHost: () => import("../types/suite.d.mts").ConceptToolAddonHostHandle;
    destroy(): void;
};
