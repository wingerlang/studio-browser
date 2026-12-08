export declare const filterNonDemo: (list: any) => any[];
/** Returnerar true om posten tillhör isolerat demo-läge och måste hållas borta från normalvyn. */
export declare function isDemoHubItem(item: any): boolean;
/** Returnerar true om posten är privat, dold, maskerad eller redakterad. */
export declare function isPrivateHubItem(item: any): boolean;
/** Tar bort känsliga celler och privata fält i Audience View ("Dela skärm tryggt") så 0 bytes läcker. */
export declare function sanitizeHubItemForAudience(item: any, audienceView?: boolean): any;
export declare function makeHubCtx(opts?: {}): {
    viewerPrincipalId: string;
    graph: any;
    directory: any;
    labelRegistry: any;
    audienceView: boolean;
    now: number;
};
export declare function resolveBaseAccessibleItems(opts: any, ctx: any): any[];
export declare function buildTodayCards(opts: any, dslItems: any, ctx: any): {
    cadence: {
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
    };
    cards: {
        id: any;
        cardKind: any;
        title: any;
        subtitle: string;
        timeLabel: any;
        badgeText: string;
        tone: string;
        conceptId: any;
        overdue: boolean;
    }[];
};
export declare function buildConceptsAndGoalsSection(opts: any, accessibleItems: any, dslItems: any, ctx: any): {
    goalCards: {
        id: any;
        cardKind: string;
        title: string;
        dsl: string;
        current: number;
        target: number;
        pct: number;
        uniqueParticipants: number;
        totalParticipants: number;
        summaryText: string;
        compactBadge: string;
        statusLabel: string;
        canOpenInArk: boolean;
        canExportProof: boolean;
        proofExportModes: string[];
    }[];
    conceptCards: any;
    smartViews: {
        id: any;
        name: any;
        description: any;
        dsl: any;
        pinned: boolean;
    }[];
    cards: any[];
};
export declare function buildSignalsSection(opts: any, dslItems: any, ctx: any): {
    effectiveScope: any;
    privateLocked: boolean;
    statusFilter: string;
    counts: {
        office: number;
        private: number;
        all: number;
    };
    cards: {
        id: any;
        sourceObjectId: any;
        cardKind: string;
        title: string;
        subtitle: string;
        partition: string;
        partitionLabel: "Delat" | "Kontoret" | "Privat";
        curationStatus: string;
        curationStatusLabel: any;
        occurredAt: string;
        tags: any[];
        suggestions: {
            ruleId: any;
            ruleName: any;
            state: any;
            label: any;
            canAccept: boolean;
            canRevert: boolean;
        }[];
        appliedByRuleIds: any[];
    }[];
};
export declare function buildLooseAndSharedSection(opts: any, dslItems: any, ctx: any): any[];
