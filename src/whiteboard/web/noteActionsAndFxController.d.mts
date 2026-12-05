export declare function runBoardNoteAction(el: any, act: any, id: any, btn: any): any;
export declare function playBoardFxLocal(el: any, kind: any, data: any, from?: null, byName?: null): void;
export declare function triggerBoardFx(el: any, kind: any, data?: null, { persist }?: {
    persist?: boolean | undefined;
}): void;
export declare function createBoardNote(el: any, { x, y, w: customW, h: customH, kind, shape, text, title, headers, rows, checklist, color, pinned, screenPin, sectionId, edit }?: {
    color?: null | undefined;
    edit?: boolean | undefined;
    h?: null | undefined;
    kind?: string | undefined;
    pinned?: boolean | undefined;
    screenPin?: null | undefined;
    sectionId?: null | undefined;
    shape?: string | undefined;
    text?: string | undefined;
    title?: string | undefined;
    w?: null | undefined;
}): Promise<any>;
export declare function createBoardSection(el: any): Promise<void>;
export declare function shuffleBoardTeams(el: any, count?: any): {
    title: string;
    members: never[];
}[];
export declare function createBoardTeamGroups(el: any, { count, mode, hidden, teams }?: {
    count?: any;
    hidden?: any;
    mode?: string | undefined;
    teams?: null | undefined;
}): Promise<void>;
export declare function mergeBoardTabsToMain(el: any): Promise<boolean>;
export declare function applyBoardPhase(el: any, index: any, phases?: ({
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
})[]): Promise<void>;
export declare function topBoardNotesForSpotlight(el: any): any[];
export declare function spotlightTopBoardNote(el: any): Promise<HTMLDivElement | undefined>;
export declare function nextBoardSpotlightNote(el: any): Promise<any>;
