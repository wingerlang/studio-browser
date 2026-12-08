export declare const STORE: Storage;
export declare const SESSION: Storage;
export declare const isEmbeddedBoardHost: (el: any) => boolean;
export declare const DARK_TEXT_COLORS: string[];
export declare const LIGHT_TEXT_COLORS: string[];
export declare const computeChecklistHeight: (itemCount: any, currentH?: number) => number;
export declare const computeTableHeight: (rowCount: any, currentH?: number, hasGhost?: boolean) => number;
export declare const STRUCTURED_CLIP_KINDS: Set<string>;
export declare const initials: (name: any) => string;
export declare const formatClock: (sec: any) => string;
export declare function applyToneClass(el: any, color: any, { fallbackInk }?: {
    fallbackInk?: boolean | undefined;
}): any;
export declare function boardClientId(): string;
export declare function playBoardChime(): void;
