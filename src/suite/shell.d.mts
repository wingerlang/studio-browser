export declare const DEFAULT_PINNED_TOOLS: readonly string[];
export declare const INSPECTOR_TABS: readonly string[];
/**
 * Beräknar vänsterpanelens tre appzoner så muskelminnet alltid bevaras:
 * - `stableZone`: behåller exakt ordning av `pinnedTools` (aldrig omkastad av användningsdata)
 * - `adaptiveZone`: lyfter upp de mest relevanta övriga apparna för aktivt Koncept & nylig användning
 * - `overflowTools`: resterande appar som nås via `Cmd+K` / "Fler appar"
 * @param {{
 *  pinnedTools?: readonly string[],
 *  allTools?: readonly string[] | null,
 *  usageStats?: Record<string, { recentCount?: number, recencyBoost?: number }>,
 *  activeConceptAppTypes?: readonly string[],
 *  adaptiveLimit?: number
 * }} [opts]
 */
export declare function computeAppZones({ pinnedTools, allTools, usageStats, activeConceptAppTypes, adaptiveLimit }?: {
    pinnedTools?: readonly string[];
    allTools?: readonly string[] | null;
    usageStats?: Record<string, {
        recentCount?: number;
        recencyBoost?: number;
    }>;
    activeConceptAppTypes?: readonly string[];
    adaptiveLimit?: number;
}): {
    stableZone: {
        id: any;
        label: string;
        pinned: boolean;
        inConcept: boolean;
        score: number;
    }[];
    adaptiveZone: {
        id: any;
        label: string;
        pinned: boolean;
        inConcept: boolean;
        score: number;
    }[];
    overflowTools: {
        id: any;
        label: string;
        pinned: boolean;
        inConcept: boolean;
        score: number;
    }[];
};
/**
 * Anpassar den tunna footerns densitet utifrån skärmbredd (`mobile` / `compact` / `desktop`).
 * @param {number} [viewportWidth]
 */
export declare function computeFooterDensity(viewportWidth?: number): {
    mode: string;
    heightPx: number;
    showShortcuts: boolean;
    showParticipants: boolean;
    showSaveDot: boolean;
};
/**
 * Returnerar kanonisk container-maxbredd per C3-vy (`null` för fullbredds dokumentyta).
 * @param {string | null | undefined} viewMode
 * @returns {number | null}
 */
export declare function computeWorkspaceContainerWidth(viewMode: string | null | undefined): number | null;
/**
 * Globala `+ Nytt` i skalets toppbar visas bara utanför aktiva dokument så dubbletter försvinner i `room`.
 * @param {string | null | undefined} viewMode
 * @returns {boolean}
 */
export declare function shouldShowGlobalCreateInHeader(viewMode: string | null | undefined): boolean;
/**
 * Beräknar kontextuella urvals- och historikåtgärder för slimmad tool-footer (T-1935).
 * @param {{
 *  selectionCount?: number,
 *  numericCount?: number,
 *  hasFormula?: boolean,
 *  hasMultiCell?: boolean,
 *  canMerge?: boolean,
 *  canSmartMergePick?: boolean,
 *  canUnmerge?: boolean,
 *  canChart?: boolean,
 *  canTable?: boolean,
 *  canNameRange?: boolean,
 *  hasHistory?: boolean,
 *  historySteps?: number,
 *  isTimeTraveling?: boolean,
 *  isEditing?: boolean,
 *  isReadOnly?: boolean,
 *  audienceView?: boolean
 * }} [opts]
 * @returns {{
 *  mode: 'idle' | 'single' | 'numeric' | 'multi-cell',
 *  actions: Array<{ id: string, label: string, icon: string, action: string, primary?: boolean, disabled?: boolean, title: string }>,
 *  showStats: boolean,
 *  showHistoryTrigger: boolean,
 *  historySteps: number
 * }}
 */
export declare function computeContextualFooterModel({ selectionCount, numericCount, hasFormula, hasMultiCell, canMerge, canSmartMergePick, canUnmerge, canChart, canTable, canNameRange, hasHistory, historySteps, isTimeTraveling, isEditing, isReadOnly, audienceView }?: {
    selectionCount?: number;
    numericCount?: number;
    hasFormula?: boolean;
    hasMultiCell?: boolean;
    canMerge?: boolean;
    canSmartMergePick?: boolean;
    canUnmerge?: boolean;
    canChart?: boolean;
    canTable?: boolean;
    canNameRange?: boolean;
    hasHistory?: boolean;
    historySteps?: number;
    isTimeTraveling?: boolean;
    isEditing?: boolean;
    isReadOnly?: boolean;
    audienceView?: boolean;
}): {
    mode: 'idle' | 'single' | 'numeric' | 'multi-cell';
    actions: Array<{
        id: string;
        label: string;
        icon: string;
        action: string;
        primary?: boolean;
        disabled?: boolean;
        title: string;
    }>;
    showStats: boolean;
    showHistoryTrigger: boolean;
    historySteps: number;
};
/**
 * Bygger flikraden (Översikt + synliga facets) inne i ett aktivt Koncept utan att röja `redacted`-noder.
 */
export declare function buildConceptFacetBar(conceptNode: any, facets?: any[], activeNodeId?: null): {
    id: any;
    label: string;
    appType: string;
    active: boolean;
    ariaSelected: boolean;
}[];
/**
 * Skapar datamodell för den delade tunna headern (`tema`, `spara`, `nytt`, `byt/Cmd+K`, `öppna`, `delning`, `live`, `inspector`).
 */
export declare function buildShellHeaderModel({ brand, activeConcept, activeFacet, saveStatus, accessSummary, liveSession, facilitate, theme, inspectorOpen, leftNavMode }?: {
    accessSummary?: null | undefined;
    activeConcept?: null | undefined;
    activeFacet?: null | undefined;
    brand?: {
        suite: string;
        separator: string;
        workspace: string;
        workspaceShort: string;
        finder: string;
        tools: Record<string, {
            name?: string;
            tagline?: string;
        }>;
    } | undefined;
    facilitate?: null | undefined;
    inspectorOpen?: boolean | undefined;
    leftNavMode?: string | undefined;
    liveSession?: null | undefined;
    saveStatus?: string | undefined;
    theme?: string | undefined;
}): {
    suiteTitle: string;
    appTitle: string;
    breadcrumb: any;
    saveStatus: string;
    saveLabel: any;
    accessPill: {
        mode: string;
        icon: string;
        label: string;
    };
    liveBadge: {
        active: boolean;
        joinCode: any;
        participantCount: any;
        audienceViewActive: boolean;
        label: string;
    };
    facilitateBadge: {
        active: boolean;
        locked: boolean;
        icon: string;
        label: string;
        title: string;
    };
    theme: string;
    inspectorOpen: boolean;
    leftNavMode: string;
    controls: ({
        id: string;
        label: string;
        shortcut: string;
    } | {
        shortcut?: undefined;
        id: string;
        label: any;
    })[];
};
/**
 * Skapar datamodell för den 4-tabbiga höger-inspectorn (`Actions`, `Delning & Lås`, `Tillägg & Historik`, `Live`).
 */
export declare function buildInspectorModel({ activeTab, activeNode, actions, unlockedActionIds, sharingOverview, contributionsOnly, revisions, canUndo, canRedo, liveSession }?: {
    actions?: never[] | undefined;
    activeNode?: null | undefined;
    activeTab?: string | undefined;
    canRedo?: boolean | undefined;
    canUndo?: boolean | undefined;
    contributionsOnly?: boolean | undefined;
    liveSession?: null | undefined;
    revisions?: never[] | undefined;
    sharingOverview?: null | undefined;
    unlockedActionIds?: never[] | undefined;
}): {
    activeTab: string;
    tabs: {
        id: string;
        label: any;
        active: boolean;
    }[];
    actions: {
        actionable: any[];
        unlocked: any[];
        waiting: any[];
        counts: {
            actionable: number;
            unlocked: number;
            waiting: number;
        };
    };
    sharing: {
        activeNodeId: any;
        activeNodeLabels: any;
        activeNodeRules: any;
        overviewItems: any;
    };
    contributions: {
        contributionsOnly: boolean;
        canUndo: boolean;
        canRedo: boolean;
        revisions: any[];
    };
    live: {
        active: boolean;
        sessionId: any;
        joinCode: any;
        participantCount: any;
        audienceViewActive: boolean;
        mobileView: any;
    };
};
/**
 * Renderar deterministisk, XSS-säker HTML för hela Concept Shell.
 */
export declare function renderConceptShellMarkup(viewState: any): string;
/**
 * Skapar en reaktiv controller för `Concept Shell` som fungerar både headless i tester och monterad i DOM.
 */
export declare function createConceptShellController(options?: {}): {
    getState: () => {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    update(patch?: {}): {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    toggleLeftNav: () => {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    setInspectorOpen(open: any): {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    setInspectorTab: (tab: any) => {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    toggleContributionsOnly: () => {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    setViewportWidth(width: any): {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    setFacilitateState(nextFac: any): {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    getFacilitateController: () => any;
    handleAction: (action: any, payload?: {}) => {
        leftNavMode: string;
        inspectorOpen: boolean;
        inspectorTab: any;
        contributionsOnly: boolean;
        viewportWidth: number;
        theme: any;
        saveStatus: any;
        pinnedTools: any;
        usageStats: any;
        pinnedNodes: any;
        concepts: any;
        activeConcept: any;
        facets: any;
        activeFacet: any;
        accessSummary: any;
        actions: any;
        unlockedActionIds: any;
        sharingOverview: any;
        revisions: any;
        canUndo: boolean;
        canRedo: boolean;
        liveSession: any;
        facilitate: import("../types/core.mjs").FacilitateState | null;
        mainHtml: any;
        zones: {
            stableZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            adaptiveZone: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
            overflowTools: {
                id: any;
                label: string;
                pinned: boolean;
                inConcept: boolean;
                score: number;
            }[];
        };
        header: {
            suiteTitle: string;
            appTitle: string;
            breadcrumb: any;
            saveStatus: string;
            saveLabel: any;
            accessPill: {
                mode: string;
                icon: string;
                label: string;
            };
            liveBadge: {
                active: boolean;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                label: string;
            };
            facilitateBadge: {
                active: boolean;
                locked: boolean;
                icon: string;
                label: string;
                title: string;
            };
            theme: string;
            inspectorOpen: boolean;
            leftNavMode: string;
            controls: ({
                id: string;
                label: string;
                shortcut: string;
            } | {
                shortcut?: undefined;
                id: string;
                label: any;
            })[];
        };
        facetBar: {
            id: any;
            label: string;
            appType: string;
            active: boolean;
            ariaSelected: boolean;
        }[];
        inspector: {
            activeTab: string;
            tabs: {
                id: string;
                label: any;
                active: boolean;
            }[];
            actions: {
                actionable: any[];
                unlocked: any[];
                waiting: any[];
                counts: {
                    actionable: number;
                    unlocked: number;
                    waiting: number;
                };
            };
            sharing: {
                activeNodeId: any;
                activeNodeLabels: any;
                activeNodeRules: any;
                overviewItems: any;
            };
            contributions: {
                contributionsOnly: boolean;
                canUndo: boolean;
                canRedo: boolean;
                revisions: any[];
            };
            live: {
                active: boolean;
                sessionId: any;
                joinCode: any;
                participantCount: any;
                audienceViewActive: boolean;
                mobileView: any;
            };
        };
        footer: {
            mode: string;
            heightPx: number;
            showShortcuts: boolean;
            showParticipants: boolean;
            showSaveDot: boolean;
        };
    };
    handleKeyDown: (ev: any) => boolean;
    mount: (targetEl: any) => void;
    render: () => string;
    subscribe(fn: any): () => boolean;
    destroy(): void;
};
