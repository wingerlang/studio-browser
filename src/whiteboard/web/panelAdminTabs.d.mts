export declare const DEFAULT_PHASES: ({
    label: string;
    patch: {
        allowMemberCreate: boolean;
        pickMode: string;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate: boolean;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate?: undefined;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate?: undefined;
        claimMode: string;
        spotlight: null;
    };
})[];
export declare function votingDescription(mode: any, limit: any, hidden: any, pointBudget?: number): string;
export declare function refreshVotingUi(drawer: any, cur: any): void;
export declare function buildAdminFlowTab(board: any, s: any, isHidden: any): any;
export declare function buildAdminRulesTab(s: any, isHidden: any): any;
export declare function buildAdminSurfaceTab(board: any, wm: any, templates: any, isHidden: any): any;
export declare function buildAdminReportTab(board: any, isHidden: any): any;
