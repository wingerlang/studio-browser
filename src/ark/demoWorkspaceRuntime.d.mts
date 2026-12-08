export declare const DEMO_ADMIN: Readonly<{
    id: "u:anna";
    name: "Anna Andersson";
    role: "admin";
}>;
export declare const DEMO_COLLEAGUE: Readonly<{
    id: "u:bo";
    name: "Bo Berg";
    role: "member";
}>;
export declare const EMAIL_MAP: {
    [k: string]: {
        address: string;
        name: string;
    };
};
export declare function buildArkSheetDoc(id: any, title: any, cols: any, rows: any, liveWidgets: any): {
    kind: 'ark';
    id: string;
    title: string;
    theme: string;
    randomSeed: string;
    randomSeeds: {};
    watermark: {
        preset: string;
        text: string;
        imageUrl: string;
    };
    timer: null;
    permissions: {
        editMode: string;
    };
    people: {};
    sheetOrder: never[];
    sheets: {};
    activeSheetId: null;
    scenarios: {};
    activeScenarioId: null;
    baseScenarioId: null;
    widgets: {};
    ruleTemplates: {};
    isDemo: boolean;
    liveWidgets: any;
};
export declare function makeCalEv(id: any, subject: any, dateStr: any, attSpecs?: any[], extra?: {}): {
    id: any;
    iCalUId: string;
    subject: any;
    categories: any;
    isOfficeCalendar: boolean;
    boundConceptId?: any;
    sensitivity?: any;
    start: {
        dateTime: string;
    };
    end: {
        dateTime: string;
    };
    organizer: {
        emailAddress: {
            address: string;
            name: string;
        };
    };
    attendees: {
        emailAddress: {
            address: string;
            name: string;
        };
        responseStatus: {
            response: any;
        };
    }[];
};
export declare function setupConsidEnv(): {
    directory: {
        principals: Map<any, any>;
    };
    entra: any;
    entraPeople: {
        id: any;
        principalId?: string | undefined;
        displayName: string;
        handle: string;
        aliases: string[];
        email: string;
        upn: string;
        jobTitle: string;
        department: string;
        team: string;
        office: string;
        manager: string;
        kc: string;
        cs: string;
        roles: string[];
    }[];
};
/** Projicerar alla 4 Concept Hub-flikar (`today`, `concepts`, `signals`, `loose`) med strikt Zero-Leak & Audience View. */
export declare function projectDemoConceptHub(sessionOrDocs: any, opts?: {}): {
    audienceView: boolean;
    viewerPrincipalId: string;
    tabs: {
        today: {
            todayIso: string;
            weekStartDate: string;
            weekEndDate: string;
            overdue: any[];
            today: any[];
            thisWeek: any[];
            rituals: any[];
            musts: any[];
            counts: {
                overdue: number;
                today: number;
                thisWeek: number;
                rituals: number;
                total: number;
            };
            id: string;
            label: string;
        };
        concepts: {
            id: string;
            label: string;
            items: Record<string, any>[];
            count: number;
            decisions: (import("../types/core.mjs").DecisionItem | {
                id: string;
                kind: string;
                redacted: boolean;
                labelHint: any;
                meta?: undefined;
            })[];
            lifecycles: ({
                status: "active" | "archived" | "draft" | "superseded";
                label: "Arkiverad" | "Gällande" | "Historik" | "Utkast";
                tone: string;
                unbound: boolean;
                unboundLabel: string;
                id: any;
                title: any;
                parentId: any;
            } | null)[];
        };
        signals: {
            id: string;
            label: string;
            items: any[] | never[];
            count: number;
        };
        loose: {
            id: string;
            label: string;
            items: Record<string, any>[];
            count: number;
        };
    };
};
/** Exporterar 1-klicks Bevisrapport (`anonymized_aggregate` eller `internal_named`) för ett mål-demo. */
export declare function exportDemoGoalProof(sessionOrDocs: any, opts?: {}): {
    ok: boolean;
    blocked: boolean;
    error: string;
    reason: string;
    mode: string;
    structure: null;
    markdown: string;
    csv: string;
    html: string;
} | {
    reason?: undefined;
    ok: boolean;
    blocked: boolean;
    error: null;
    mode: string;
    structure: {
        schemaVersion: number;
        mode: string;
        generatedAt: string;
        goalId: any;
        goalTitle: string;
        dsl: string;
        summary: {
            current: number;
            target: number;
            remaining: number;
            unit: string;
            pct: number;
            met: boolean;
            status: string;
            statusLabel: string;
            eventCount: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
        };
        milestones: {
            id: string | undefined;
            label: string;
            target: number | undefined;
            current: number;
            pct: number;
            met: boolean;
            remaining: number;
        }[];
        events: ({
            index: number;
            title: string;
            dateIso: string;
            itemType: string;
            sourceKind: string;
            status: string;
            uniqueParticipants: number;
            totalParticipants: number;
            attendanceBreakdown: any;
        } | {
            index: number;
            title: string;
            dateIso: string;
            itemType: string;
            sourceKind: string;
            status: string;
            uniqueParticipants: number;
            totalParticipants: number;
            attendanceBreakdown: any;
            id: string;
            conceptId: any;
            webLink: any;
            participants: any;
        })[];
        participants?: {
            principalId: any;
            name: any;
            email: any;
            eventCount: any;
            totalAttendances: any;
            sources: any[];
        }[] | undefined;
    };
    markdown: string;
    csv: string;
    html: string;
};
/** Bygger utvärderingsalternativ för Workspace-demos 7 & 8 (inkl. `{{mål}}` & `{{vy}}`). */
export declare function getWorkspaceDemoEvalOptions(docs: any, evalCtx?: {}, opts?: {}): {
    directory?: undefined;
    graph?: undefined;
    actions?: undefined;
    attendanceStore?: undefined;
    entraPeople?: undefined;
    calendarOpts?: undefined;
    audienceView?: undefined;
    workspaceItems?: undefined;
    roomContext?: undefined;
} | {
    directory: any;
    graph: any;
    actions: any;
    attendanceStore: any;
    entraPeople: any;
    calendarOpts: {
        isSharedOfficeCalendar: boolean;
        sharedAllowedPrincipalIds: any;
    };
    audienceView: boolean;
    workspaceItems: Record<string, any>[];
    roomContext: {
        actorId: string;
        actor: any;
        audienceView: boolean;
        resolveGoal: (dsl: any) => {
            current: number;
            target: number;
            unit: string;
        };
        resolveView: (dsl: any) => {
            items: Record<string, any>[];
            count: number;
            title: any;
        };
    };
};
/**
 * Exekverar guidade sandbox-steg (`demo:ws:*`) för Demo 7 & 8 deterministiskt.
 * @param {any} session
 * @param {string} _tool
 * @param {Record<string, any>} op
 * @param {{ id?: string, name?: string, role?: string }} [actor]
 */
export declare function applyWorkspaceDemoOp(session: any, _tool: string, op: Record<string, any>, actor?: {
    id?: string;
    name?: string;
    role?: string;
}): {
    ok: boolean;
    error: any;
    tool?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    tool: string;
};
