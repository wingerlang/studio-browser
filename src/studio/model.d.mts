export declare const STUDIO_LAYOUTS: string[];
export declare const STUDIO_TOOLS: string[];
export declare function getVisiblePaneCount(layout: any): 1 | 2 | 3 | 4;
/**
 * Kombinerar sparat lokalt visningsläge med serverdokument utan att dölja nyinlagda serverflikar.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [saved]
 */
export declare function mergeStudioLocalView(doc: Record<string, any>, saved?: Record<string, any>): Record<string, any>;
export declare function createStudioState({ id, title, theme, watermark, template, initialTabs }?: {
    id?: string | undefined;
    initialTabs?: null | undefined;
    template?: string | undefined;
    theme?: string | undefined;
    title?: string | undefined;
    watermark?: null | undefined;
}): {
    id: string;
    title: string;
    theme: string;
    surface: string;
    watermark: {
        preset: string;
        text: string;
        imageUrl: string;
    };
    timer: null;
    layout: string;
    splitRatio: number;
    tabs: any;
    panes: any;
    activePaneIndex: number;
    presets: never[];
};
export declare function applyStudioOp(doc: any, op: any): any;
export declare function applyStudioPatch(doc: any, patch: any): any;
