export declare function buildZoneMeta(zone?: {}, { isSide }?: {
    isSide?: boolean | undefined;
}): {
    cls: string;
    style: string;
};
export declare function renderSlideNumberBadge(m: any, curIdx: any, total: any, position: any): string;
export declare function renderAutoBadgeHtml(doc: any, slide: any, el?: null): string;
export declare function renderDeckFreeBlocksHtml(el: any, slide: any, curIdx: any): string;
export declare function renderDeckPendingHtml(pending: any): string;
export declare function renderDeckShellHtml(el: any, { theme, surface, useCustomSurface, slides, slide, curId, curIdx, revealTotal }: {
    curId: any;
    curIdx: any;
    revealTotal: any;
    slide: any;
    slides: any;
    surface: any;
    theme: any;
    useCustomSurface: any;
}): string;
