export declare const STAGE_PALETTE: string[];
export declare const CHAOS_ANGLES: number[];
export declare const WAVE_EMOJIS: string[];
export declare const VIZ_MODES: {
    id: string;
    label: string;
}[];
export declare function playPulseTone(kind?: string): void;
export declare function buildPulseShellHtml({ mode, surface, theme }: {
    mode: any;
    surface: any;
    theme: any;
}): string;
export declare function buildPulseBarHtml({ doc, timerLeft, history, saveState, view, hasDuel, compact, themeId, themePopOpen, isAdmin, soundOn, checkinOpen, checkinCount }: {
    checkinCount: any;
    checkinOpen: any;
    compact: any;
    doc: any;
    hasDuel: any;
    history: any;
    isAdmin: any;
    saveState: any;
    soundOn: any;
    themeId: any;
    themePopOpen: any;
    timerLeft: any;
    view: any;
}): string;
export declare function buildPulseWordStageHtml(host: any, words: any, vizMode: any, compact: any): string;
export declare function buildPulseCheckinCardHtml(host: any, { showStats }?: {
    showStats?: boolean | undefined;
}): string;
export declare function buildPulseBodyHtml(host: any, q: any, qResps: any, contributions: any, vizMode: any, compact: any, isAdmin: any): string;
export declare function buildPulseBulkBarHtml(words: any, isAdmin: any, themeId: any): string;
export declare function buildPulseFacilitatorHtml(doc: any): string;
export declare function buildPulseCrosswordChooserHtml(doc: any, questionId: any, choices: any, meId: any): string;
