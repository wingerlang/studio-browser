export declare const SLASH_WIDGET_CATEGORIES: readonly string[];
export declare const WORKFLOW_CHIP_ICONS: Readonly<{
    todo: "☑";
    decision: "⚖";
    checkin: "📍";
    goal: "🎯";
    view: "🔎";
    counter: "🔢";
    rating: "★";
    coin: "🪙";
    wheel: "🎡";
    rag: "🚦";
    stopwatch: "⏱";
    pomodoro: "🍅";
    approve: "✍";
}>;
/** Kontrollerar om ett inre `{{...}}`-uttryck börjar med ett registrerat widgetprefix. */
export declare function isRegisteredWidgetInner(inner: any): boolean;
/** Deterministisk tecken-för-tecken djup-räknande skanner för `{{...}}` (balanserar nästade `{{...}}` och `"..."`). */
export declare function scanBalancedMustacheSpans(text: any): {
    start: number;
    end: number;
    raw: string;
    inner: string;
}[];
/** Skannar blandad text deterministiskt till balanserade `{{...}}`, `[[...]]`, `[@...]` och `@...`-tokens (0 ReDoS). */
export declare function scanConceptTokens(text: any): {
    start: number;
    end: number;
    raw: string;
}[];
/** Tolkar valfri av de 22 live-widgets (`[[...]]`, `{{...}}`, `@timer`, `@online`). */
export declare function parseLiveWidgetToken(rawToken: any, opts?: {}): {
    kind: string;
    id: string;
    label: string;
    tag: string;
    raw: string;
} | {
    kind: string;
    id: string;
    count: number;
    sides: number;
    spec: string;
    tag: string;
    raw: string;
} | {
    kind: string;
    id: string;
    options: any;
    tag: string;
    raw: string;
} | {
    kind: string;
    id: string;
    title: string;
    tag: string;
    raw: string;
} | {
    kind: string;
    id: string;
    dsl: string;
    target: number;
    unit: string;
    raw: string;
} | {
    kind: string;
    id: string;
    dsl: string;
    viewMode: string;
    raw: string;
} | {
    isRoomTimer: boolean;
    id: string;
    spec: string;
    label: string;
    specInfo: {
        label: string;
    } | {
        kind: string;
        targetHhMm: string;
        specText: string;
        durationMs: number;
        label: string;
    } | {
        targetHhMm?: undefined;
        kind: string;
        specText: string;
        durationMs: number;
        label: string;
    };
    kind: string;
    raw: string;
} | {
    id?: string | undefined;
    spec?: string | undefined;
    targetMs?: number | undefined;
    label?: string | undefined;
    kind: string;
    raw: string;
} | {
    id?: string | undefined;
    initialState?: string | undefined;
    label?: string | undefined;
    kind: string;
    raw: string;
} | {
    id?: string | undefined;
    options?: string[] | undefined;
    kind: string;
    raw: string;
} | {
    id?: string | undefined;
    mode?: string | undefined;
    label?: string | undefined;
    kind: string;
    raw: string;
} | {
    rawTarget?: string | undefined;
    safeTarget?: string | undefined;
    isCurrentRoom?: boolean | undefined;
    valid?: boolean | undefined;
    label?: string | undefined;
    kind: string;
    id: string;
    raw: string;
} | null;
export declare const LIVE_WIDGET_CATALOG: readonly {
    kind: string;
    crdtClass: string;
    category: string;
    icon: string;
    trigger: string;
    label: string;
    detail: string;
    aliases: string[];
    createDefaultToken: (arg?: string) => string;
}[];
/** Returnerar kategoriserad svensk `/`-katalog för samtliga 8 appar. */
export declare function buildSlashWidgetCatalog({ query }?: {
    query?: string | undefined;
}): {
    kind: string;
    category: string;
    trigger: string;
    label: string;
    detail: string;
    icon: string;
    aliases: string[];
    insertText: string;
    createInsertText: () => string;
}[];
export declare const WORKFLOW_SLASH_MODES: Set<string>;
/** Bygger `/<widget> <args>`-förslag i `refPicker`. */
export declare function buildWorkflowSlashSuggestions(mode: any, rawQuery: any): {
    kind: string;
    label: string;
    detail: string;
    insertText: string;
    createInsertText: () => string;
}[];
/** Klassificerar de 12 nya arbetsflödeswidgetarna till ConceptChip. */
export declare function classifyWorkflowWidgetChip(raw: any, { getWidgetState, getRoomContext, widgetScope, now }?: {
    getRoomContext?: null | undefined;
    getWidgetState?: null | undefined;
    now?: number | undefined;
    widgetScope?: string | undefined;
}): {
    kind: string;
    raw: any;
    id: string | undefined;
    done: boolean;
    running: boolean;
    rolled: boolean;
    status: any;
    statusKey: string | undefined;
    count: any;
    value: any;
    step: any;
    min: any;
    max: any;
    options: any;
    winner: {
        name: any;
    } | null;
    display: any;
    plain: any;
    meta: {
        kind: string;
        id: string;
        label: string;
        tag: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        kind: string;
        id: string;
        count: number;
        sides: number;
        spec: string;
        tag: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        kind: string;
        id: string;
        options: any;
        tag: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        kind: string;
        id: string;
        title: string;
        tag: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        kind: string;
        id: string;
        dsl: string;
        target: number;
        unit: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        kind: string;
        id: string;
        dsl: string;
        viewMode: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        isRoomTimer: boolean;
        id: string;
        spec: string;
        label: string;
        specInfo: {
            label: string;
        } | {
            kind: string;
            targetHhMm: string;
            specText: string;
            durationMs: number;
            label: string;
        } | {
            targetHhMm?: undefined;
            kind: string;
            specText: string;
            durationMs: number;
            label: string;
        };
        kind: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        id?: string | undefined;
        spec?: string | undefined;
        targetMs?: number | undefined;
        label?: string | undefined;
        kind: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        id?: string | undefined;
        initialState?: string | undefined;
        label?: string | undefined;
        kind: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        id?: string | undefined;
        options?: string[] | undefined;
        kind: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        id?: string | undefined;
        mode?: string | undefined;
        label?: string | undefined;
        kind: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    } | {
        rawTarget?: string | undefined;
        safeTarget?: string | undefined;
        isCurrentRoom?: boolean | undefined;
        valid?: boolean | undefined;
        label?: string | undefined;
        kind: string;
        id: string;
        raw: string;
        state: any;
        disp: Record<string, any>;
    };
} | null;
/** Renderar valfri av de 12 nya widgetarna till läsbar svensk klartext. */
export declare function renderWorkflowWidgetPlainText(raw: any, ctx?: {}): any;
/** Bygger hovringskortsdelar för de 12 nya arbetsflödeswidgetarna. */
export declare function buildWorkflowHoverCardParts(info: any, { editable, pollVotable, onWidgetAction }: {
    editable: any;
    onWidgetAction: any;
    pollVotable: any;
}): {
    headerBadge: any;
    titleText: any;
    metaLines: never[];
    primaryBtn: string;
    viewsHtml: string;
} | null;
