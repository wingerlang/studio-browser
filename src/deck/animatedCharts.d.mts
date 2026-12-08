export declare const DECK_CHART_TYPES: readonly string[];
export declare const DECK_CHART_TYPE_LABELS: Readonly<{
    bar: "Staplar";
    hbar: "Liggande";
    line: "Trendkurva";
    donut: "Ringdiagram";
    radial: "Målringar";
}>;
export declare const DECK_CHART_PRESETS: Readonly<{
    growth: {
        type: string;
        unit: string;
        items: {
            label: string;
            value: number;
        }[];
    };
    trend: {
        type: string;
        unit: string;
        items: {
            label: string;
            value: number;
        }[];
    };
    mix: {
        type: string;
        unit: string;
        items: {
            label: string;
            value: number;
        }[];
    };
    goals: {
        type: string;
        unit: string;
        items: {
            label: string;
            value: number;
        }[];
    };
}>;
/** Tolkar flerradig grafdata (`Etikett | Värde`, `Etikett; Värde` eller `Etikett, Värde`). */
export declare function parseChartItemsText(rawText: any): {
    label: string;
    value: number;
}[];
export declare function formatChartItemsText(items?: any[]): string;
export declare function sanitizeChartConfig(raw: any): {
    type: any;
    unit: string;
    showValues: boolean;
    items: any;
};
/** Renderar en tema-anpassad animerad graf för Concept | Deck. */
export declare function renderAnimatedChartHtml(rawChart: any, { themeId, accent, animKey, animate }?: {
    accent?: string | undefined;
    animKey?: number | undefined;
    animate?: boolean | undefined;
    themeId?: string | undefined;
}): string;
