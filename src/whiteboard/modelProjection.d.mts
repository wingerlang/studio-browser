/** Mottagarens vy av en lapp: dold text i tyst runda, dolda röster i blindläge och filtrerade kommentarer. */
export declare function projectNote(note: any, viewerId: any, settings?: {}, facilitate?: null): any;
export declare function projectEmbed(embed: any, viewerId: any): any;
/** Behöver tillståndet projiceras per mottagare? (Annars kan samma meddelande sändas till alla.) */
export declare function needsProjection(state: any): boolean;
/** @param {import('./modelState.mjs').BoardState} state @param {string} viewerId */
export declare function projectState(state: import('./modelState.mjs').BoardState, viewerId: string): import("./modelState.mjs").BoardState | {
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    settings: import("./modelState.mjs").Settings;
    sections: Record<string, import("./modelState.mjs").Section>;
    connectors: Record<string, import("./modelState.mjs").Connector>;
    clusters: import("./modelState.mjs").Cluster[];
    checkins: Record<string, import("./modelState.mjs").Checkin>;
    history: import("./modelState.mjs").HistoryEvent[];
    capsule: import("./modelState.mjs").TimeCapsule | null;
    projections?: import('../types/core.d.mts').LiveProjectionBinding[];
    facilitate?: import('../types/core.d.mts').FacilitateState | null;
    locked?: boolean;
    frozen?: boolean;
    closedAt: number | null;
    liveWidgets: Record<string, Record<string, unknown>>;
    notes: {};
    embeds: {};
    people: Record<string, {
        id: string;
        name: string;
        color: string;
        role: string;
        firstSeen: number;
    }>;
};
/** Bygg en patch (ändrade entiteter) som klienter kan applicera utan reducer. */
export declare function patchFor(state: any, touched: any, viewerId: any): {
    seq: any;
    full: import("./modelState.mjs").BoardState | {
        id: string;
        title: string;
        createdAt: number;
        seq: number;
        settings: import("./modelState.mjs").Settings;
        sections: Record<string, import("./modelState.mjs").Section>;
        connectors: Record<string, import("./modelState.mjs").Connector>;
        clusters: import("./modelState.mjs").Cluster[];
        checkins: Record<string, import("./modelState.mjs").Checkin>;
        history: import("./modelState.mjs").HistoryEvent[];
        capsule: import("./modelState.mjs").TimeCapsule | null;
        projections?: import('../types/core.d.mts').LiveProjectionBinding[];
        facilitate?: import('../types/core.d.mts').FacilitateState | null;
        locked?: boolean;
        frozen?: boolean;
        closedAt: number | null;
        liveWidgets: Record<string, Record<string, unknown>>;
        notes: {};
        embeds: {};
        people: Record<string, {
            id: string;
            name: string;
            color: string;
            role: string;
            firstSeen: number;
        }>;
    };
} | {
    seq: any;
};
/** Applicera en patch från servern på klientens bekräftade tillstånd. */
export declare function applyPatch(state: any, patch: any): any;
