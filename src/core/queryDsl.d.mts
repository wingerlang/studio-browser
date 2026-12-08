import { parseConceptDsl } from './dslGrammar.mjs';
/** Returnerar `{year, month, day, hour, minute, second, isoDate, dow}` i `Europe/Stockholm` (`dow`: 1=Mån..7=Sön). */
export declare function getStockholmDateParts(ms?: number): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    second: number;
    isoDate: string;
    dow: number;
};
/** Konverterar lokal `Europe/Stockholm`-tid till exakt UTC-millisekunder (inkl. sommar-/vintertid). */
export declare function stockholmLocalToUtcMs(year: any, month: any, day: any, hour?: number, minute?: number, second?: number, ms?: number): number;
/**
 * Löser ett tidsfönster från AST till `{fromMs, toMs}` i `Europe/Stockholm` med måndag som veckostart.
 * @param {Record<string, any>} tw
 * @param {number} [now]
 */
export declare function resolveStockholmTimeWindow(tw: Record<string, any>, now?: number): {
    fromMs: number;
    toMs: number;
} | null;
/**
 * Strikt Zero-Leak-filtrering som alltid körs FÖRE matchning, gruppering, autocomplete och count().
 * `invisible` / obehörig `privat` → 0 bytes, 0 i `totalCount`. `redacted` → innehållslös stubb.
 * @param {Record<string, any>[]} items
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean }} [ctx]
 */
export declare function filterAccessibleItems(items: Record<string, any>[], ctx?: {
    viewerPrincipalId?: string;
    graph?: any;
    directory?: any;
    labelRegistry?: any;
    audienceView?: boolean;
}): {
    accessible: Record<string, any>[];
    redactedStubs: {
        id: string;
        kind: string;
        appType: any;
        redacted: boolean;
        labelHint: any;
    }[];
};
/**
 * Exekverar en 3-lagers Concept-DSL-fråga med Zero-Leak-filtrering före matchning, gruppering och count().
 * @param {Record<string, any>[]} items
 * @param {string | ReturnType<typeof parseConceptDsl>} dslInput
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, includeRedactedStubs?: boolean, now?: number | string, plainSwedish?: boolean, knownPeople?: Array<{ handle: string, name?: string }> }} [ctx]
 */
export declare function executeQueryDsl(items: Record<string, any>[], dslInput?: string | ReturnType<typeof parseConceptDsl>, ctx?: {
    viewerPrincipalId?: string;
    graph?: any;
    directory?: any;
    labelRegistry?: any;
    audienceView?: boolean;
    includeRedactedStubs?: boolean;
    now?: number | string;
    plainSwedish?: boolean;
    knownPeople?: Array<{
        handle: string;
        name?: string;
    }>;
}): {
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
/**
 * Genererar autocomplete-förslag enbart från behöriga poster (0 count-leak & 0 hemliga förslag).
 * @param {Record<string, any>[]} items
 * @param {string} [prefix]
 * @param {{ viewerPrincipalId?: string, graph?: any, directory?: any, labelRegistry?: any, audienceView?: boolean, limit?: number }} [ctx]
 */
export declare function suggestDslCompletions(items: Record<string, any>[], prefix?: string, ctx?: {
    viewerPrincipalId?: string;
    graph?: any;
    directory?: any;
    labelRegistry?: any;
    audienceView?: boolean;
    limit?: number;
}): any[];
