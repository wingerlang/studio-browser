export declare const DECK_DATA_KINDS: readonly string[];
export declare const DECK_DATA_VIEW_MODES: readonly string[];
export declare const DECK_DATA_KIND_LABELS: Readonly<{
    list: "Punktlista";
    quotes: "Citat & röster";
    table: "Tabell (Excel/Ark)";
    metrics: "Siffror & diagram";
    text: "Fritt manus / text";
}>;
export declare const DECK_DATA_VIEW_LABELS: Readonly<{
    'rotating-quote': "Roterande citat";
    cards: "Kortrutnät";
    table: "Tabell";
    bullets: "Punktlista";
    chart: "Animerad graf";
    none: "Endast datakälla";
}>;
export declare const DECK_DATA_PRESETS: Readonly<{
    quotes: "\"Det bästa med årets möten är att allt är levande i samma vy.\" — Anna\n\"Snabbare än PowerPoint när vi jobbar ihop i realtid.\" — André\n\"Kul att se teamets siffror uppdateras live på skärmen.\" — Sara";
    list: "- Q4 Fokus: Leveranskvalitet och kundvärde\n- Ny onboarding klar inför januari\n- Gemensam demo varannan fredag kl 14:00";
    table: "Område | Utfall | Mål\nUtveckling | 94% | 90%\nDesign & UX | 91% | 88%\nData & AI | 87% | 85%";
    metrics: "Kundnöjdhet | 94\nLeveranstakt | 88\nAutomation | 82\nSvarsfrekvens | 96";
    text: "Sammanfattning av bakgrundsdata som kan länkas från valfri slide med {{data:Namn}}.";
}>;
/** Sanerar visningsläget på framsidan när en slide är kopplad till en datakälla. */
export declare function sanitizeSlideDataView(raw: any): {
    mode: any;
    chartType: any;
    intervalSec: number;
    autoRotate: boolean;
};
/** Sanerar en enskild namngiven datakälla i presentationen. */
export declare function sanitizeDataSource(raw: any, fallbackIdx?: number): {
    id: any;
    name: string;
    kind: any;
    raw: string;
    updatedAt: number;
};
/** Sanerar samtliga datakällor i ett Deck-dokument (max 30 st). */
export declare function sanitizeDataSources(rawList: any): {
    id: any;
    name: string;
    kind: any;
    raw: string;
    updatedAt: number;
}[];
/**
 * Tolkar rå text (inklistrad Excel/TSV, Markdown-tabell, citat, punktlista eller siffror)
 * till strukturerade rader, objekt och diagramdata.
 */
export declare function parseDataSourceContent(ds: any): {
    kind: any;
    headers: any;
    rows: any[];
    items: {
        label: any;
        text: any;
        author: any;
        value: number | null;
    }[];
    chartItems: {
        label: any;
        value: number | null;
    }[];
};
/**
 * Löser tvärreferenser från andra slides, t.ex.:
 * `{{data:Kundcitat}}`, `{{data:Kundcitat.count}}`, `{{data:Kundcitat[2]}}`, `{{data:Nyckeltal.sum}}`.
 */
export declare function resolveDataSourceToken(state: any, expr: any): any;
