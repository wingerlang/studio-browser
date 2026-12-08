import { executeQueryDsl, suggestDslCompletions } from './queryDsl.mjs';
/**
 * Webbläsarsäker inkapsling av ett legacy-rum till virtuell Concept-nod med ReBAC-regler.
 * @param {Record<string, any>} record
 */
export declare function wrapLegacyRoomAsIndexItem(record: Record<string, any>): {
    id: string;
    roomId: string;
    sourceKind: string;
    kind: string;
    itemType: string;
    appType: string;
    title: string;
    summary: string;
    text: string;
    tags: any;
    collectionIds: any[];
    visibilityPartition: string;
    ownerPrincipalId: any;
    participants: any;
    sharedWith: any;
    status: string;
    unbound: boolean;
    conceptId: any;
    createdAt: any;
    updatedAt: any;
    security: {
        inheritParent: boolean;
        rules: {
            principalId: string;
            effect: string;
            actions: string[];
        }[];
        labels: any;
        denyMode: any;
    };
    legacyRecord: boolean;
    ref: {
        tool: string;
        roomId: string;
    };
} | null;
/**
 * Projicerar Source-objekt (`Source | Messages`) med strikt `visibilityPartition` och Zero-Leak.
 * @param {Record<string, any>} sourceDoc
 * @param {string} [roomId]
 */
export declare function projectSourceDocItems(sourceDoc: Record<string, any>, roomId?: string): {
    id: string;
    sourceObjectId: any;
    sourceKind: any;
    kind: any;
    itemType: any;
    appType: string;
    title: string;
    summary: string;
    text: string;
    tags: any;
    collectionIds: any[];
    conceptId: any;
    visibilityPartition: any;
    visibility: any;
    ownerPrincipalId: any;
    participants: any;
    status: any;
    hidden: boolean;
    unbound: boolean;
    occurredAt: any;
    updatedAt: any;
    createdAt: any;
    hasAttachment: boolean;
    channel: any;
    senderName?: string | undefined;
    ref: {
        tool: string;
        roomId: any;
        entityId: any;
        iCalUId?: string | undefined;
        externalId?: string | undefined;
    };
}[];
/**
 * Bygger komplett Zero-Leak `WorkspaceIndex` ovanpå `coreStore`-noder, legacy-rum, Source, actions och kalender.
 * @param {{
 *  graph?: any,
 *  legacyRecords?: Record<string, any>[],
 *  sourceDocs?: Array<{ roomId?: string, doc: Record<string, any> } | Record<string, any>>,
 *  actions?: Record<string, any>[],
 *  calendarCache?: any,
 *  calendarOpts?: Record<string, unknown>,
 *  items?: Record<string, any>[],
 *  partitionStore?: Map<string, unknown> | null,
 *  viewerPrincipalId?: string,
 *  directory?: any,
 *  labelRegistry?: any,
 *  audienceView?: boolean,
 *  now?: number | string
 * }} [input]
 */
export declare function buildWorkspaceIndex(input?: {
    graph?: any;
    legacyRecords?: Record<string, any>[];
    sourceDocs?: Array<{
        roomId?: string;
        doc: Record<string, any>;
    } | Record<string, any>>;
    actions?: Record<string, any>[];
    calendarCache?: any;
    calendarOpts?: Record<string, unknown>;
    items?: Record<string, any>[];
    partitionStore?: Map<string, unknown> | null;
    viewerPrincipalId?: string;
    directory?: any;
    labelRegistry?: any;
    audienceView?: boolean;
    now?: number | string;
}): {
    items: Record<string, any>[];
    redactedStubs: {
        id: string;
        kind: string;
        appType: any;
        redacted: boolean;
        labelHint: any;
    }[];
    builtAt: number;
};
/**
 * Söker direkt i ett `WorkspaceIndex` (eller bygger det först) med `executeQueryDsl`.
 * @param {ReturnType<typeof buildWorkspaceIndex> | Parameters<typeof buildWorkspaceIndex>[0]} indexOrInput
 * @param {string} [dslQuery]
 * @param {Parameters<typeof executeQueryDsl>[2]} [ctx]
 */
export declare function searchWorkspaceIndex(indexOrInput: ReturnType<typeof buildWorkspaceIndex> | Parameters<typeof buildWorkspaceIndex>[0], dslQuery?: string, ctx?: Parameters<typeof executeQueryDsl>[2]): {
    ast: {
        layer: number;
        raw: string;
        normalized: string;
        filter: {
            raw: string;
            groups: {
                mineOnly: null;
                unbound: null;
                recurring: null;
                unread: null;
                hasAttachment: null;
            }[];
            chips: any[];
        };
        pipes: never[];
        rule: {
            kind: string;
            raw: string;
            whenRaw: string;
            thenRaw: string;
            when: import("../types/core.mjs").FacilitateCondition & {
                filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
                widget?: string;
            };
            actions: string[];
        };
    } | {
        layer: number;
        raw: string;
        normalized: string;
        filter: {
            raw: string;
            groups: {
                mineOnly: null;
                unbound: null;
                recurring: null;
                unread: null;
                hasAttachment: null;
            }[];
            chips: any[];
        };
        pipes: ({
            kind: string;
            target: number;
            unit: string;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            mode?: undefined;
        } | {
            kind: string;
            mode: string;
            field: null;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            unit?: undefined;
        } | {
            kind: string;
            mode: string;
            field: string;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            unit?: undefined;
        } | {
            kind: string;
            op: any;
            field: string;
            raw: string;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            kind: string;
            dimension: string;
            raw: string;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            dimension?: undefined;
            kind: string;
            by: string;
            raw: string;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            kind: string;
            field: any;
            direction: string;
            raw: string;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            kind: string;
            limit: number;
            raw: string;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            kind: string;
            view: any;
            raw: string;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        } | {
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            kind: string;
            raw: string;
            target?: undefined;
            mode?: undefined;
            unit?: undefined;
        })[];
        rule: null;
    };
    translated: {
        raw: string;
        dsl: string;
        usedPlainSwedish: boolean;
        chips: any;
        freeTerms: any[];
        pipes: string[];
        explanation: string;
        ast: {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: never[];
            rule: {
                kind: string;
                raw: string;
                whenRaw: string;
                thenRaw: string;
                when: import("../types/core.mjs").FacilitateCondition & {
                    filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
                    widget?: string;
                };
                actions: string[];
            };
        } | {
            layer: number;
            raw: string;
            normalized: string;
            filter: {
                raw: string;
                groups: {
                    mineOnly: null;
                    unbound: null;
                    recurring: null;
                    unread: null;
                    hasAttachment: null;
                }[];
                chips: any[];
            };
            pipes: ({
                kind: string;
                target: number;
                unit: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                mode?: undefined;
            } | {
                kind: string;
                mode: string;
                field: null;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                mode: string;
                field: string;
                raw: string;
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                unit?: undefined;
            } | {
                kind: string;
                op: any;
                field: string;
                raw: string;
                dimension?: undefined;
                by?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                kind: string;
                dimension: string;
                raw: string;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                kind: string;
                by: string;
                raw: string;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                kind: string;
                field: any;
                direction: string;
                raw: string;
                limit?: undefined;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                kind: string;
                limit: number;
                raw: string;
                view?: undefined;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                kind: string;
                view: any;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            } | {
                op?: undefined;
                dimension?: undefined;
                by?: undefined;
                field?: undefined;
                direction?: undefined;
                limit?: undefined;
                view?: undefined;
                kind: string;
                raw: string;
                target?: undefined;
                mode?: undefined;
                unit?: undefined;
            })[];
            rule: null;
        };
    } | null;
    items: Record<string, any>[];
    totalCount: number;
    count: number;
    aggregate: {
        op: any;
        field: any;
        value: number;
    } | null;
    goal: {
        target: number | undefined;
        current: number;
        unit: string;
        pct: number;
        met: boolean;
    } | null;
    groups: {
        key: any;
        count: any;
        items: any;
    }[] | null;
    buckets: {
        key: any;
        count: any;
        items: any;
    }[] | null;
    view: any;
    limit: number | null | undefined;
    redactedStubs: {
        id: string;
        kind: string;
        appType: any;
        redacted: boolean;
        labelHint: any;
    }[];
    elapsedMs: number;
};
export { suggestDslCompletions };
