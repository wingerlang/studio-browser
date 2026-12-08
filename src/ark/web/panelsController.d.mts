/** Registrerar Ark-åtgärder och kapaciteter i den gemensamma kommandopaletten. */
export declare function handleCommandCollect(host: any, e: any): void;
export declare function getSearchPeople(host: any): {
    id: any;
    name: any;
}[];
export declare function getRoomTimerValue(host: any, id: any): any;
export declare function getRoomContextValue(host: any): {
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
export declare function handleLiveWidgetAction(host: any, act: any): any;
export declare function applySearchState(host: any): void;
export declare function focusSearchMatch(host: any, idx: any): void;
export declare function openFinder(host: any): void;
export declare function sendSelectionTo(host: any, targetTool: any, mode?: null): void;
/** Startar eller öppnar en 1:1 live-projektion mellan aktivt Ark-blad och Concept | Board. */
export declare function startLiveBoardProjection(host: any): Promise<any>;
/** Öppnar Concept Showcase Demo-galleriet (ren DOM). */
export declare function openDemoGallery(host: any): {
    backdrop: any;
    close: () => void;
    demos: {
        id: string;
        title: string;
        subtitle: string;
        description: string;
        category: string;
        icon: string;
        primaryTool: import("../../types/core.mjs").ConceptToolKind;
        tools: import("../../types/core.mjs").ConceptToolKind[];
        tags: string[];
        stepCount: number;
    }[];
} | null;
/** Startar ett isolerat offline-demo i Arks sandlåda utan att påverka användarens dokument. */
export declare function launchDemoSandbox(host: any, demoId: any): boolean;
/** Återställer aktivt demo till deterministiskt utgångsläge. */
export declare function resetDemoSandboxUi(host: any): boolean;
/** Avslutar demo-läget och återgår till användarens vanliga dokument. */
export declare function closeDemoSandboxUi(host: any): boolean;
