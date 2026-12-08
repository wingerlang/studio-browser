export declare function runBoardNoteAction(el: any, act: any, id: any, btn: any): any;
export declare function playBoardFxLocal(el: any, kind: any, data: any, from?: null, byName?: null): void;
export declare function triggerBoardFx(el: any, kind: any, data?: null, { persist }?: {
    persist?: boolean | undefined;
}): void;
/**
 * @param {import('./element.mjs').EmergensWhiteboard} el
 * @param {{ x?: number, y?: number, w?: number | null, h?: number | null, kind?: string, shape?: string, text?: string, title?: string, headers?: string[], rows?: string[][], checklist?: Array<{ id?: string, text?: string, done?: boolean }>, color?: string | null, pinned?: boolean, screenPin?: unknown, sectionId?: string | null, edit?: boolean }} [opts]
 */
export declare function createBoardNote(el: import('./element.mjs').EmergensWhiteboard, { x, y, w: customW, h: customH, kind, shape, text, title, headers, rows, checklist, color, pinned, screenPin, sectionId, edit }?: {
    x?: number;
    y?: number;
    w?: number | null;
    h?: number | null;
    kind?: string;
    shape?: string;
    text?: string;
    title?: string;
    headers?: string[];
    rows?: string[][];
    checklist?: Array<{
        id?: string;
        text?: string;
        done?: boolean;
    }>;
    color?: string | null;
    pinned?: boolean;
    screenPin?: unknown;
    sectionId?: string | null;
    edit?: boolean;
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
