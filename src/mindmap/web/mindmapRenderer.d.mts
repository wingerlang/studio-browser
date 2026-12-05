export declare const LAYOUT_LABELS: {
    radial: string;
    bilateral: string;
    tree: string;
    'tree-v': string;
    free: string;
};
export declare const DETAIL_LABELS: {
    compact: string;
    rich: string;
    facilitator: string;
};
export declare function bezierPath(a: any, b: any, layoutMode?: string): string;
export declare function buildMindmapShellHtml({ mode, surface, theme }: {
    mode: any;
    surface: any;
    theme: any;
}): string;
export declare function buildMindmapBarHtml({ doc, perms, saveState, history, compact, isAdmin, canEdit, layoutMode, detailMode, curNode, theme, themeDef, themePalette, recolorBranch, palettePopOpen, themePopOpen, hasOffsets }: {
    canEdit: any;
    compact: any;
    curNode: any;
    detailMode: any;
    doc: any;
    hasOffsets: any;
    history: any;
    isAdmin: any;
    layoutMode: any;
    palettePopOpen: any;
    perms: any;
    recolorBranch: any;
    saveState: any;
    theme: any;
    themeDef: any;
    themePalette: any;
    themePopOpen: any;
}): string;
export declare function buildMindmapDirButtonsHtml(n: any, p: any, isRoot: any, layoutMode: any): string;
export declare function buildMindmapStageHtml({ doc, layout, layoutMode, detailMode, selected, selectedIds, canEdit, roomCtx, catalog, graphResolved, getWidgetState, getRoomTimer, renderNodeText }: {
    canEdit: any;
    catalog: any;
    detailMode: any;
    doc: any;
    getRoomTimer: any;
    getWidgetState: any;
    graphResolved: any;
    layout: any;
    layoutMode: any;
    renderNodeText: any;
    roomCtx: any;
    selected: any;
    selectedIds: any;
}): string;
export declare function buildMindmapZoomHtml(scale: any): string;
export declare function buildMindmapPalettePopoverHtml(themePalette: any, curNode: any, themeDef: any, recolorBranch: any): string;
export declare function buildMindmapBulkBarHtml(ids: any, canEdit: any, themeId: any): string;
export declare function buildMindmapModalHtml(modalKind: any, { doc, reportTab, isAdmin, perms, activeThemeId, inspectId }: {
    activeThemeId: any;
    doc: any;
    inspectId: any;
    isAdmin: any;
    perms: any;
    reportTab: any;
}): {
    md: string;
    html: string;
    markup: string;
    node?: undefined;
} | {
    md?: undefined;
    html?: undefined;
    markup: string;
    node?: undefined;
} | {
    md?: undefined;
    html?: undefined;
    node: any;
    markup: string;
};
