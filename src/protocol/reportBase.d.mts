/** Skapar widget-uppslagskontext för rapportmotorer i alla Concept-verktyg. */
export declare function buildWidgetCtx(doc: any): {
    doc: any;
    widgets: any;
    getRoomTimer?: ((id: any) => any) | undefined;
};
/**
 * Bygger ett enhetligt rapportobjekt gemensamt för samtliga verktyg.
 * @param {{ kind?: string, id?: string, title?: string, summary?: string, markdown?: string, itemCount?: number, extra?: Record<string, unknown> }} [opts]
 */
export declare function buildStandardReport({ kind, id, title, summary, markdown, itemCount, extra }?: {
    kind?: string;
    id?: string;
    title?: string;
    summary?: string;
    markdown?: string;
    itemCount?: number;
    extra?: Record<string, unknown>;
}): {
    kind: string;
    id: string;
    title: string;
    itemCount: number;
    summary: string;
    markdown: string;
};
/** Formaterar en säker CSV-rad utan formelinjektion. */
export declare function formatCsvRow(cells?: any[]): string;
/** Renderar en fristående HTML-rapport med konsekvent escaping. */
export declare function renderReportHtmlShell({ title, summary, bodyHtml, styles }?: {
    bodyHtml?: string | undefined;
    styles?: string | undefined;
    summary?: string | undefined;
    title?: string | undefined;
}): string;
