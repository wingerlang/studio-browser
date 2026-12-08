export declare const clampText: (s: any, max?: number) => string;
export declare const clampMultiline: (s: any, max?: number) => string;
export declare const isId: (id: any) => boolean;
export declare const isEmbedRoomId: (id: any) => boolean;
export declare const fail: (error: any) => {
    ok: boolean;
    error: any;
};
export declare const DECK_LAYOUTS: string[];
export declare const DECK_TRANSITIONS: string[];
export declare const DECK_REVEAL_MODES: string[];
export declare const DECK_FONTS: string[];
export declare const DECK_SLIDE_NUMBER_MODES: string[];
export declare const DECK_SLIDE_NUMBER_POSITIONS: string[];
export declare const DECK_ZONE_ALIGNS: string[];
export declare const DECK_ZONE_ORIENTATIONS: string[];
export declare const DECK_FREE_BLOCK_KINDS: string[];
export declare const DYNAMIC_EXPR_RE: RegExp;
export declare const ISO_DATE_RE: RegExp;
export declare const capitalize: (s: any) => any;
export declare const clampRotation: (v: any, fallback?: number) => number;
export declare const clampOffset: (v: any, min: any, max: any, fallback?: number) => number;
export declare function getDeckPermissions(state: any): {
    editMode: any;
    navMode: string;
    allowQa: boolean;
    allowReactions: boolean;
};
export declare function canEditSlides(state: any, actor: any): boolean;
export declare function canAddSlides(state: any, actor: any): boolean;
/**
 * Tolkar rums-ID, relativ sökväg, query-sträng eller fullständig länk för inbäddat verktyg.
 * Returnerar `{ok: true, roomId, tool}` eller `{ok: false, error}`.
 */
export declare function parseEmbedRoomInput(raw: any, _depth?: number): {
    ok: boolean;
    error: any;
} | {
    ok: boolean;
    roomId: string;
    tool: string;
};
export declare function projectDeck(state: any, actor: any): any;
export declare function applyDeckPatch(state: any, patch: any): any;
