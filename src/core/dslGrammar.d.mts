export declare const DSL_LAYER_KINDS: readonly string[];
/** Skannar balanserade inline-tokens (`{{...}}`, `[[...]]` och omgivande text) tecken för tecken. */
export declare function scanBalancedTokens(input: any): ({
    kind: string;
    raw: string;
    inner: string;
    start: number;
    end: number;
    closed?: undefined;
} | {
    kind: string;
    raw: string;
    inner: string;
    closed: boolean;
    start: number;
    end: number;
})[];
/** Delar sträng på toppnivå-separator (respekterar citattecken, `{{...}}`, `[[...]]` och `(...)`). */
export declare function splitTopLevel(input: any, separator: any): string[];
export declare const splitDslPipes: (input: any) => string[];
export declare const splitWidgetParams: (innerText: any) => string[];
/** Tokeniserar ett DSL-filtersegment tecken för tecken med citatstöd (`#"Fler ord"`, `samling:"Tech Lunch"`, `"exakt fras"`). */
export declare function tokenizeDslSegment(segment: any): {
    raw: string;
    text: string;
    quoted: boolean;
}[];
/** Tolkar tidsuttryck (`2026`, `i-år`, `idag`, `vecka`, `månad`, `kvartal`, `Q1`–`Q4`, `senaste-30d`, `YYYY-MM..YYYY-MM`). */
export declare function parseTimeToken(rawVal: any): {
    kind: any;
    raw: string;
    label: any;
    quarter?: undefined;
    year?: undefined;
    days?: undefined;
    from?: undefined;
    to?: undefined;
} | {
    kind: string;
    quarter: number;
    raw: string;
    label: string;
    year?: undefined;
    days?: undefined;
    from?: undefined;
    to?: undefined;
} | {
    quarter?: undefined;
    kind: string;
    year: number;
    raw: string;
    label: string;
    days?: undefined;
    from?: undefined;
    to?: undefined;
} | {
    quarter?: undefined;
    year?: undefined;
    kind: string;
    days: number;
    raw: string;
    label: string;
    from?: undefined;
    to?: undefined;
} | {
    quarter?: undefined;
    year?: undefined;
    days?: undefined;
    kind: string;
    from: string;
    to: string;
    raw: string;
    label: string;
} | null;
/** Parsar Lager 1 (filter & korthand) till OR-grupper och klickbara chips. */
export declare function parseDslFilter(filterText?: string): {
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
/** Parsar ett enskilt Lager 2-pipe-steg (`mål`, `räkna`, `summa`, `per`, `gruppera`, `sortera`, `begränsa`, `visa`). */
export declare function parseDslPipeStage(stageText: any): {
    kind: string;
    target: number;
    unit: string;
    raw: string;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    by?: undefined;
    field?: undefined;
    direction?: undefined;
    limit?: undefined;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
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
} | {
    target?: undefined;
    unit?: undefined;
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
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    kind: string;
    op: any;
    field: string;
    raw: string;
    dimension?: undefined;
    by?: undefined;
    direction?: undefined;
    limit?: undefined;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    kind: string;
    dimension: string;
    raw: string;
    by?: undefined;
    field?: undefined;
    direction?: undefined;
    limit?: undefined;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    kind: string;
    by: string;
    raw: string;
    field?: undefined;
    direction?: undefined;
    limit?: undefined;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    by?: undefined;
    kind: string;
    field: any;
    direction: string;
    raw: string;
    limit?: undefined;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    by?: undefined;
    field?: undefined;
    direction?: undefined;
    kind: string;
    limit: number;
    raw: string;
    view?: undefined;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    by?: undefined;
    field?: undefined;
    direction?: undefined;
    limit?: undefined;
    kind: string;
    view: any;
    raw: string;
} | {
    target?: undefined;
    unit?: undefined;
    mode?: undefined;
    op?: undefined;
    dimension?: undefined;
    by?: undefined;
    field?: undefined;
    direction?: undefined;
    limit?: undefined;
    view?: undefined;
    kind: string;
    raw: string;
};
/**
 * Delad Lager 3-villkorsparser för både `core/facilitateRules.mjs` och Concept-DSL-regler.
 * @param {string} rawText
 * @returns {import('../types/core.d.mts').FacilitateCondition & { filter?: ReturnType<typeof parseDslFilter>, widget?: string }}
 */
export declare function parseDslCondition(rawText: string): import('../types/core.d.mts').FacilitateCondition & {
    filter?: ReturnType<typeof parseDslFilter>;
    widget?: string;
};
/** Parsar hel Lager 3-regel (`när <villkor> → <åtgärd>`) med delad villkors-AST. */
export declare function parseDslRule(rawText: any): {
    kind: string;
    raw: string;
    whenRaw: string;
    thenRaw: string;
    when: import("../types/core.d.mts").FacilitateCondition & {
        filter?: ReturnType<typeof parseDslFilter>;
        widget?: string;
    };
    actions: string[];
} | null;
/** Parsar komplett 3-lagers Concept-DSL-sträng till entydig AST (Lager 1 filter, Lager 2 pipes, Lager 3 regel). */
export declare function parseConceptDsl(input?: string): {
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
        when: import("../types/core.d.mts").FacilitateCondition & {
            filter?: ReturnType<typeof parseDslFilter>;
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
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        by?: undefined;
        field?: undefined;
        direction?: undefined;
        limit?: undefined;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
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
    } | {
        target?: undefined;
        unit?: undefined;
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
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        kind: string;
        op: any;
        field: string;
        raw: string;
        dimension?: undefined;
        by?: undefined;
        direction?: undefined;
        limit?: undefined;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        kind: string;
        dimension: string;
        raw: string;
        by?: undefined;
        field?: undefined;
        direction?: undefined;
        limit?: undefined;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        kind: string;
        by: string;
        raw: string;
        field?: undefined;
        direction?: undefined;
        limit?: undefined;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        by?: undefined;
        kind: string;
        field: any;
        direction: string;
        raw: string;
        limit?: undefined;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        by?: undefined;
        field?: undefined;
        direction?: undefined;
        kind: string;
        limit: number;
        raw: string;
        view?: undefined;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        by?: undefined;
        field?: undefined;
        direction?: undefined;
        limit?: undefined;
        kind: string;
        view: any;
        raw: string;
    } | {
        target?: undefined;
        unit?: undefined;
        mode?: undefined;
        op?: undefined;
        dimension?: undefined;
        by?: undefined;
        field?: undefined;
        direction?: undefined;
        limit?: undefined;
        view?: undefined;
        kind: string;
        raw: string;
    })[];
    rule: null;
};
declare const DSL_T: Readonly<{
    SCOPE_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    SCOPE_LABELS: Readonly<{
        private: "@privat";
        office: "@kontoret";
        shared: "@delat";
        all: "omfång:alla";
    }>;
    TYPE_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    SOURCE_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    STATUS_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    AGG_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    SORT_FIELD_ALIASES: Readonly<{
        [k: string]: any;
    }>;
    VIEW_ALIASES: Readonly<{
        [k: string]: any;
    }>;
}>;
export { DSL_T as DSL_SYNTAX_TABLES };
