import { sanitizeCsvCell } from './dataFiles.mjs';
export { sanitizeCsvCell };
/** Exportera ett blad (eller aktivt blad) som säker RFC 4180 CSV med beräknade visningsvärden. */
export declare function arkToCsv(doc: any, sheetId?: null): string;
/** Exportera ett blad eller cellintervall som TSV för smidig inklistring i Excel / Google Sheets. */
export declare function arkToTsv(doc: any, sheetId?: null, rangeStr?: null): string;
/** Exportera hela arbetsboken till strukturerad Markdown. */
export declare function arkToMarkdown(doc: any): string;
/** Exportera hela arbetsboken till utskriftsvänlig fristående HTML-rapport. */
export declare function arkToHtml(doc: any): string;
/** Sammanfattande rapportobjekt kompatibelt med buildCompositeReport i Concept-sviten. */
export declare function buildArkReport(doc: any): {
    kind: string;
    id: any;
    title: any;
    summary: string;
    kpis: {
        id: string;
        sheetId: any;
        sheetName: any;
        key: string;
        label: any;
        raw: any;
        value: any;
        display: any;
        error: any;
    }[];
    sheets: any;
    markdown: string;
    itemCount: any;
};
/** Exportera ett blad (eller aktivt blad) som snygg tabulär JSON. */
export declare function arkToJson(doc: any, sheetId?: null): string;
