/** Registrerar Ark-åtgärder och kapaciteter i den gemensamma kommandopaletten. */
export declare function handleCommandCollect(host: any, e: any): void;
export declare function getSearchPeople(host: any): {
    id: any;
    name: any;
}[];
export declare function getRoomTimerValue(host: any, id: any): any;
export declare function getRoomContextValue(host: any): {
    doc: any;
    actorId: any;
    actor: any;
    onlineCount: number;
    onlineParticipants: any[];
    participants: {
        id: any;
        name: any;
    }[];
    joinUrl: string;
};
export declare function handleLiveWidgetAction(host: any, act: any): any;
export declare function applySearchState(host: any): void;
export declare function focusSearchMatch(host: any, idx: any): void;
export declare function openFinder(host: any): void;
export declare function sendSelectionTo(host: any, targetTool: any, mode?: null): void;
/** Startar eller öppnar en 1:1 live-projektion mellan aktivt Ark-blad och Concept | Board. */
export declare function startLiveBoardProjection(host: any): Promise<any>;
