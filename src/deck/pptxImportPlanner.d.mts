export declare const PPTX_IMPORT_MODES: readonly string[];
export declare const PPTX_FIDELITY_MODES: readonly string[];
export declare const PPTX_IMPORT_MODE_LABELS: Readonly<{
    append: "Lägg till som nya slides";
    'replace-deck': "Ersätt hela presentationen";
    'merge-active': "Komplettera aktiv slide";
    'replace-active': "Ersätt aktiv slide";
}>;
export declare const PPTX_IMPORT_MODE_DESCS: Readonly<{
    append: "Infogar markerade slides efter den slide du står på";
    'replace-deck': "Byt ut hela presentationen mot importerade slides";
    'merge-active': "Lägg till valda delar på din nuvarande slide";
    'replace-active': "Ersätt innehållet i din nuvarande slide med valet";
}>;
export declare const PPTX_FIDELITY_LABELS: Readonly<{
    preserve: "Bevara PowerPoint-layout";
    'deck-theme': "Anpassa till Deck-tema";
}>;
export declare const PPTX_FIDELITY_DESCS: Readonly<{
    preserve: "Ärver placering, textstorlek, boxar, ramar & bakgrund";
    'deck-theme': "Ren Deck-punktlista med korrekta bildpositioner";
}>;
/** Skapar ett redigerbart importutkast från parsad PPTX-data. */
export declare function createPptxImportDraft(parsed: any, fileName?: string, existingSlides?: any[]): {
    fileName: string;
    mode: string;
    fidelity: string;
    focusIndex: number;
    warnings: any[];
    existingCount: number;
    slides: any;
};
/** Sammanfattar hur många slides, punkter och bilder som valts i importutkastet. */
export declare function summarizePptxDraft(draft: any): {
    totalSlides: any;
    selectedSlides: any;
    bulletCount: number;
    imageCount: number;
};
/** Bygger säkra Deck-operationer utifrån användarens val i PPTX-importutkastet. */
export declare function buildInteractivePptxOps(draft: any, { afterId, existingSlideIds, activeSlide, maxTotalSlides }?: {
    activeSlide?: null | undefined;
    afterId?: null | undefined;
    existingSlideIds?: never[] | undefined;
    maxTotalSlides?: number | undefined;
}): {
    ops: {
        type: string;
        slideId: any;
        patch: {};
    }[];
    warnings: any[];
} | {
    ops: {
        type: string;
        slideId: any;
    }[];
    warnings: string[];
};
