/**
 * Returnerar strukturerade svenska genvägssektioner anpassade för angivet Concept-verktyg.
 */
export declare function getShortcutsForTool(tool?: string): {
    id: string;
    title: string;
    items: {
        keys: string;
        label: string;
    }[];
}[];
/**
 * Returnerar komplett, sökbar hjälpkatalog med /-kommandon, @/formel-tokens och genvägar för alla verktyg.
 */
export declare function getHelpGuideCatalog(activeTool?: string): {
    tool: any;
    sections: {
        id: string;
        title: string;
        category: string;
        items: {
            keys: string;
            label: string;
        }[];
    }[];
};
/**
 * Öppnar den enhetliga, sökbara hjälpguiden för kommandon (`/`), live-tokens (`@`, `{{}}`) och genvägar (`?`).
 */
export declare function openShortcutsModal(mountEl: any, { tool, initialTab }?: {
    initialTab?: string | undefined;
    tool?: string | undefined;
}): {
    close: () => void;
    backdrop: any;
    tool: any;
    sections: {
        id: string;
        title: string;
        items: {
            keys: string;
            label: string;
        }[];
    }[];
} | null;
