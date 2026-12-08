export type DemoBundleSpec = import('../types/suite.d.mts').DemoBundleSpec;
/** @typedef {import('../types/suite.d.mts').DemoBundleSpec} DemoBundleSpec */
export declare const DEMO_BANNER_COPY: Readonly<{
    text: "Demo-läge — ändringar sparas inte i dina dokument";
    resetLabel: "Återställ";
    closeLabel: "Stäng demo";
}>;
/** Returnerar läsbara metadata för alla 9 inbyggda offline-demos. */
export declare function listDemoBundles(): {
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
/**
 * Hämtar en djupklonad, isolerad DemoBundleSpec via id (eller alias/prefix).
 * Returnerar `null` om inget demopaket matchar.
 * @param {string} rawId
 * @returns {DemoBundleSpec | null}
 */
export declare function getDemoBundle(rawId: string): DemoBundleSpec | null;
/** Alltid en färsk klonad lista av alla 9 DemoBundleSpec-objekt. @returns {DemoBundleSpec[]} */
export declare function getAllDemoBundles(): DemoBundleSpec[];
/**
 * Tolkar `?demo=<id>` ur en URL eller query-sträng och returnerar matchande demo-id eller `null`.
 * @param {string} searchOrUrl
 */
export declare function parseDemoQueryParam(searchOrUrl?: string): string | null;
/**
 * Bygger autocomplete-förslag för `/demo <id>` i Ark slash-kommandon.
 */
export declare function matchDemoSlashArgs(argRaw: any, raw: any, rawOffset: any): {
    mode: string;
    commandId: string;
    arg: string;
    header: string;
    canExecute: boolean;
    replaceStart: any;
    replaceEnd: any;
    items: {
        id: string;
        name: string;
        insertText: string;
        syntax: string;
        category: string;
        desc: string;
    }[];
};
/**
 * Skapar en isolerad sandlådesession för ett utvalt demo-paket (aldrig persistens till användardokument).
 * @param {string} id
 */
export declare function createDemoSandboxSession(id: string): {
    id: string;
    isDemo: boolean;
    persistent: boolean;
    bundle: import("../types/suite.d.mts").DemoBundleSpec;
    docs: {
        [tool: string]: import("../types/ark.mjs").ArkDoc | Record<string, unknown> | undefined;
        ark?: import("../types/ark.mjs").ArkDoc;
    };
    projections: import("../types/core.mjs").LiveProjectionBinding[];
    facilitate: import("../types/core.mjs").FacilitateState | null;
    seenOpIds: Set<any>;
    appliedSteps: never[];
    audienceView: boolean;
    revision: number;
} | null;
/** Återställer sandlådesessionen deterministiskt till utgångsläget. */
export declare function resetDemoSandbox(session: any): any;
/**
 * Utför en op isolerat inuti sandlådan utan att röra några riktiga dokument eller localStorage.
 */
export declare function applyDemoSandboxOp(session: any, tool: any, op: any, actor?: Readonly<{
    id: "demo:facilitator";
    name: "Facilitator (Demo)";
    role: "admin";
}>): {
    tool?: undefined;
    ok: boolean;
    error: any;
} | {
    error?: undefined;
    ok: boolean;
    tool: string;
} | {
    ok: boolean;
    tool: string;
    matched: boolean;
    audienceView?: undefined;
} | {
    matched?: undefined;
    ok: boolean;
    tool: string;
    audienceView: any;
};
/** Kör ett av paketets guidade steg deterministiskt i sandlådan. */
export declare function stepDemoSandbox(session: any, stepIndexOrId?: number): {
    ok: boolean;
    error: string;
} | {
    tool?: undefined;
    ok: boolean;
    error: any;
    step: any;
} | {
    error?: undefined;
    ok: boolean;
    tool: string;
    step: any;
} | {
    error?: undefined;
    ok: boolean;
    tool: string;
    matched: boolean;
    audienceView?: undefined;
    step: any;
} | {
    error?: undefined;
    matched?: undefined;
    ok: boolean;
    tool: string;
    audienceView: any;
    step: any;
};
/**
 * Bygger utvärderingsalternativ (docsList, entraDoc, calendarCaches, actor, now) för en aktiv demosession.
 */
export declare function getDemoEvalOptions(session: any, opts?: {}): {};
/**
 * Evaluerar hela sandlådesessionen (Ark-blad, tvärsvitsformler, Monte Carlo, Multiversum, Kretskort & Live Stage)
 * och returnerar fullständig rapport med antal formelfel.
 */
export declare function evaluateDemoSandbox(session: any, opts?: {}): {
    ok: boolean;
    errorCount: number;
    errors: {
        message: string;
    }[];
    evalWorkbook?: undefined;
    mc?: undefined;
    multiverse?: undefined;
    circuitLayout?: undefined;
    mobileMorph?: undefined;
    messagesView?: undefined;
    banner?: undefined;
} | {
    ok: boolean;
    errorCount: number;
    errors: {
        sheetId: string;
        key: string;
        error: any;
        raw: any;
    }[];
    evalWorkbook: {
        sheets: {};
        mc: {
            hasProbabilistic: boolean;
            iterations: number;
            inputs: {
                sheetId: string;
                sheetName: string;
                key: string;
                fullId: string;
                spec: any;
                isFormulaSource?: boolean;
                label: string;
            }[];
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
        };
    } | {
        sheets: {};
        mc: {
            hasProbabilistic: boolean;
        };
    };
    mc: {
        hasProbabilistic: boolean;
        iterations: number;
        inputs: {
            sheetId: string;
            sheetName: string;
            key: string;
            fullId: string;
            spec: any;
            isFormulaSource?: boolean;
            label: string;
        }[];
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
    } | {
        hasProbabilistic: boolean;
    };
    multiverse: {
        hasMultiverse: boolean;
        inputs: never[];
        diffKeysBySheet: Record<string, Set<string>>;
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
        worldA: null;
        worldB: null;
    } | {
        hasMultiverse: boolean;
        inputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../types/ark.mjs").MultiverseSpec;
        }[];
        diffKeysBySheet: Record<string, Set<string>>;
        bySheet: Record<string, Record<string, any>>;
        byFullId: Map<string, any>;
        worldA: {
            sheets: {};
        };
        worldB: {
            sheets: {};
        };
    } | {
        hasMultiverse: boolean;
    };
    circuitLayout: ({
        sheetId: string;
        sheetName: string;
        nodes: (Record<string, unknown> | undefined)[];
        edges: ({
            id: string;
            from: any;
            to: any;
            kind: any;
        } & {
            isCycle: boolean;
            direction: string;
            impulse: null;
            impulseDepth: number;
        })[];
    } & {
        columns: {
            layer: number;
            zone: {};
            x: number;
            label: string;
        }[];
        scenarios: ({
            id: string;
            name: string;
        } & {
            isActive: boolean;
            isBase: boolean;
        })[];
        cycleCount: number;
        bounds: {
            width: number;
            height: number;
        };
    }) | null;
    mobileMorph: {
        screen: any;
        status: any;
        nodeId: any;
        nodeTitle: any;
        title: any;
        interactive: boolean;
        canInteract: boolean;
        ctaLabel: any;
        transition: string;
        joinCode: any;
        locked: boolean;
        showVotes: boolean;
        showAuthors: boolean;
        showHidden: boolean;
        anonymous: boolean;
        phaseId: string | null;
        phaseLabel: string | null;
        remainingMs: number | null;
        morphState: string;
        checkin: {
            enabled: boolean;
            eventId: string;
            title: string;
            checkinCount: number;
            uniqueParticipants: number;
            verifiedCount: number;
            averageRating: number;
            ratingCount: number;
            myCheckedIn: boolean;
            myRating: any;
            min: number;
            max: number;
            liveCounterLabel: string;
        };
    } | null;
    messagesView: Record<string, any> | null;
    banner: Readonly<{
        text: "Demo-läge — ändringar sparas inte i dina dokument";
        resetLabel: "Återställ";
        closeLabel: "Stäng demo";
    }>;
};
