export declare const GUIDE_DEFAULT_NOW = "2026-12-10T10:00:00Z";
export declare const LIVE_GUIDE_CSS = ".sg-wrap{display:flex;flex-direction:column;gap:12px;color:var(--c-ink,#f3f5f8);font:400 13px/1.45 system-ui,-apple-system,sans-serif}.sg-wrap.is-light,:host([data-theme-mode=\"light\"]) .sg-wrap,[data-theme-mode=\"light\"] .sg-wrap{--c-bg:#f8f9fb;--c-surface:#ffffff;--c-surface-2:#f1f4f8;--c-ink:#0f172a;--c-muted:#475569;--c-line:rgba(15,23,42,.14);--c-accent:#0369a1;color:#0f172a}.sg-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.sg-title{margin:0;font-size:16px;font-weight:700;letter-spacing:-.015em}.sg-sub{margin:2px 0 0;font-size:12px;color:var(--c-muted,#96a2b5)}.sg-badge-row,.sg-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.sg-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:4px;font-size:11px;font-weight:600;border:1px solid var(--c-line,rgba(226,232,240,.14));background:var(--c-surface-2,rgba(22,28,42,.86));color:var(--c-ink,#f3f5f8)}.sg-pill.is-accent{border-color:color-mix(in srgb,var(--c-accent,#7ab8ff) 55%,transparent);background:color-mix(in srgb,var(--c-accent,#7ab8ff) 14%,transparent);color:var(--c-accent,#7ab8ff)}.sg-tabs{display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--c-line,rgba(226,232,240,.12));padding-bottom:8px}.sg-tab,.sg-btn,.sg-chip{cursor:pointer;border:1px solid var(--c-line,rgba(226,232,240,.14));background:var(--c-surface-2,rgba(22,28,42,.82));color:var(--c-ink,#f3f5f8);border-radius:4px;padding:5px 10px;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;transition:border-color 150ms ease-out,background-color 150ms ease-out}.sg-tab:hover,.sg-btn:hover,.sg-chip:hover{border-color:var(--c-accent,#7ab8ff)}.sg-tab.is-active,.sg-chip.is-active,.sg-btn.is-primary{border-color:var(--c-accent,#7ab8ff);background:color-mix(in srgb,var(--c-accent,#7ab8ff) 18%,transparent)}.sg-card{border:1px solid var(--c-line,rgba(226,232,240,.13));background:var(--c-surface,rgba(16,20,31,.90));border-radius:6px;padding:12px;display:flex;flex-direction:column;gap:8px;transition:border-color 160ms ease-out}.sg-card:hover{border-color:var(--c-accent,#7ab8ff)}.sg-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}.sg-input{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:4px;border:1px solid var(--c-line,rgba(226,232,240,.18));background:var(--c-bg,rgba(7,9,15,.84));color:var(--c-ink,#f3f5f8);font:inherit}.sg-code{font-family:ui-monospace,Consolas,monospace;font-size:11.5px;padding:3px 6px;border-radius:4px;background:var(--c-bg,rgba(7,9,15,.86));border:1px solid var(--c-line,rgba(226,232,240,.14))}.sg-hits{display:flex;flex-direction:column;gap:6px;max-height:190px;overflow:auto}.sg-hit{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;border:1px solid var(--c-line,rgba(226,232,240,.11));background:var(--c-surface-2,rgba(22,28,42,.72))}";
export declare function getDslSyntaxCatalog(): {
    layers: {
        id: string;
        label: string;
        desc: string;
    }[];
    scopes: {
        token: any;
        key: any;
    }[];
    types: {
        token: string;
        value: any;
    }[];
    sources: {
        token: string;
        value: any;
    }[];
    statuses: {
        token: string;
        value: any;
    }[];
    boolFlags: string[];
    timeTokens: {
        token: string;
        label: string;
    }[];
    aggregates: any[];
    sortFields: any[];
    views: any[];
    pipes: {
        syntax: string;
        desc: string;
        example: string;
    }[];
    rulesExample: string;
};
/** Realistisk svensk exempelarbetsyta med både kontorsposter och privata poster för Zero-Leak-testning. */
export declare const GUIDE_SAMPLE_WORKSPACE: readonly ({
    id: string;
    itemType: string;
    title: string;
    summary: string;
    tags: string[];
    status: string;
    visibilityPartition: string;
    ownerPrincipalId: string;
    participants: string[];
    occurredAt: string;
    dueAt?: undefined;
    source?: undefined;
    unbound?: undefined;
} | {
    id: string;
    itemType: string;
    title: string;
    summary: string;
    tags: string[];
    status: string;
    visibilityPartition: string;
    ownerPrincipalId: string;
    participants: string[];
    dueAt: string;
    occurredAt: string;
    source?: undefined;
    unbound?: undefined;
} | {
    dueAt?: undefined;
    id: string;
    itemType: string;
    title: string;
    summary: string;
    tags: string[];
    status: string;
    source: string;
    visibilityPartition: string;
    ownerPrincipalId: string;
    participants: string[];
    occurredAt: string;
    unbound?: undefined;
} | {
    dueAt?: undefined;
    source?: undefined;
    id: string;
    itemType: string;
    title: string;
    summary: string;
    tags: string[];
    status: string;
    unbound: boolean;
    visibilityPartition: string;
    ownerPrincipalId: string;
    participants: string[];
    occurredAt: string;
})[];
/** Kör ett live-sökexempel mot exempelarbetsytan med Klartext-svenska + Zero-Leak. */
export declare function evaluateGuideSearchExample(query?: string, { now, audienceView }?: {
    audienceView?: boolean | undefined;
    now?: string | undefined;
}): {
    query: string;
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
                    filter?: ReturnType<typeof import("../core/dslGrammar.mjs").parseDslFilter>;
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
                target?: undefined;
            } | {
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
                target?: undefined;
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            } | {
                unit?: undefined;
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
            })[];
            rule: null;
        };
    };
    items: Record<string, any>[];
    totalCount: number;
    count: number;
    groups: {
        key: any;
        count: any;
        items: any;
    }[] | null;
    goal: {
        target: number | undefined;
        current: number;
        unit: string;
        pct: number;
        met: boolean;
    } | null;
    view: any;
    elapsedMs: number;
};
/** Parsar valfri live-widget / @namn live mot den riktiga tokenskannern. */
export declare function evaluateGuideWidgetExample(tokenText?: string): {
    input: string;
    tokens: ({
        raw: string;
        kind: string;
        summary: string;
        parsed: {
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
        };
    } | {
        raw: string;
        kind: string;
        summary: string;
        parsed: {
            handle: string;
        };
    } | {
        raw: string;
        kind: string;
        summary: string;
        parsed: null;
    })[];
    matched: boolean;
};
/** Skapar exempel-Ark-bok och räknar ut valfri formel live med riktiga Ark-motorn. */
export declare function evaluateGuideFormulaExample(formulaText?: string): {
    formula: string;
    inputs: {
        A1: string;
        A2: string;
        A3: string;
        B1: string;
    };
    ok: boolean;
    display: any;
    value: any;
    error: any;
};
/** Bygger komplett kodgenererad guide-data ur alla levande register i `@emergens/tools`. */
export declare function buildLiveGuideData({ now, tool }?: {
    now?: string | undefined;
    tool?: string | undefined;
}): {
    generatedFromCode: boolean;
    now: string;
    tool: string;
    stats: {
        plainRules: number;
        widgets: number;
        formulas: number;
        primaryFormulas: number;
        slashCommands: number;
        demos: number;
    };
    workflows: {
        step: string;
        title: string;
        desc: string;
    }[];
    searchExamples: readonly {
        query: string;
        title: string;
        summary: string;
    }[];
    widgetExamples: readonly {
        token: string;
        title: string;
        note: string;
    }[];
    formulaExamples: readonly {
        formula: string;
        title: string;
        note: string;
    }[];
    reference: {
        plainSwedish: readonly {
            id: string;
            category: 'Omfång & Person' | 'Typ av innehåll' | 'Status' | 'Tid' | 'Summering & Vy';
            label: string;
            phrases: ReadonlyArray<string>;
            dslToken: string;
            kind: 'scope' | 'mine' | 'type' | 'status' | 'unbound' | 'time' | 'pipe';
            convoPhrase?: boolean;
            pipe?: boolean;
        }[];
        dslSyntax: {
            layers: {
                id: string;
                label: string;
                desc: string;
            }[];
            scopes: {
                token: any;
                key: any;
            }[];
            types: {
                token: string;
                value: any;
            }[];
            sources: {
                token: string;
                value: any;
            }[];
            statuses: {
                token: string;
                value: any;
            }[];
            boolFlags: string[];
            timeTokens: {
                token: string;
                label: string;
            }[];
            aggregates: any[];
            sortFields: any[];
            views: any[];
            pipes: {
                syntax: string;
                desc: string;
                example: string;
            }[];
            rulesExample: string;
        };
        widgets: {
            kind: string;
            crdtClass: string;
            category: string;
            icon: string;
            trigger: string;
            label: string;
            detail: string;
            aliases: string[];
            example: string;
        }[];
        formulas: ({
            name: string;
            syntax: string;
            desc: string;
            category: string;
            popular: boolean;
            aliasOf?: undefined;
            aliases: string[];
        } | {
            popular?: undefined;
            name: string;
            syntax: string;
            desc: string;
            category: string;
            aliasOf: string;
            aliases: string[];
        } | {
            popular?: undefined;
            aliasOf?: undefined;
            name: string;
            syntax: string;
            desc: string;
            category: string;
            aliases: string[];
        })[];
        slashCommands: {
            id: string;
            trigger: string;
            icon: string;
            label: string;
            category: string;
            desc: string;
            syntax: string;
        }[];
        shortcuts: {
            id: string;
            title: string;
            items: {
                keys: string;
                label: string;
            }[];
        }[];
        demos: {
            id: string;
            title: string;
            subtitle: string;
            description: string;
            category: string;
            icon: string;
            primaryTool: import("../types/core.mjs").ConceptToolKind;
            tools: import("../types/core.mjs").ConceptToolKind[];
            tags: string[];
            stepCount: number;
        }[];
    };
};
/**
 * Verifierar att guiden täcker 100 % av alla registrerade formler, widgets, kommandon, demos & DSL-tabeller
 * samt att vartenda live-exempel exekverar utan fel.
 */
export declare function auditGuideCompleteness({ now }?: {
    now?: string | undefined;
}): {
    ok: boolean;
    missingFormulas: string[];
    missingWidgets: string[];
    missingSlashCommands: string[];
    missingDemos: string[];
    missingDslSections: string[];
    failedExamples: string[];
};
