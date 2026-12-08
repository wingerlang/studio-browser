/**
 * Löser ut ett smart diagramurval vid enkelklick på en cell:
 * tabell (exklusive eventuell summeringsrad) -> sammanhängande datamängd -> enskild cell.
 */
export declare function smartResolveClickRange(sheet: any, evalCells: any, col: any, row: any): {
    range: string;
    kind: string;
    table: any;
} | null;
/** Renderar urvalspanel med smart kolumnväljare, rad/kolumn-växling och '+ Lägg till värde'. */
export declare function renderChartRangePickerHtml(host: any, sheet: any, ch: any): string;
/**
 * Kopplar händelser för avancerad urvalspanel, smart kolumnval och extra värden.
 * @param {import('../../types/ark.d.mts').EmergensArkHost} host
 * @param {{applyChartRangeHighlight?: Function, previewChartRangeLive?: Function}} [callbacks]
 */
export declare function wireChartRangePickerEvents(host: import('../../types/ark.d.mts').EmergensArkHost, callbacks?: {
    applyChartRangeHighlight?: Function;
    previewChartRangeLive?: Function;
}): void;
