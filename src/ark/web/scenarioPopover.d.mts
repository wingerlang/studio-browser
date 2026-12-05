/**
 * Renderar scenario- och förslagsgrenspopovern för Concept | Ark.
 * @param {Record<string, any>} opts
 * @returns {string}
 */
export declare function renderScenarioPopoverHtml({ doc, scenarioDraftName, showScenarioDiff, canEdit, previewProposalId, sandboxActive, sandboxOpCount }?: Record<string, any>): string;
/**
 * Renderar ett enskilt kalkylreglage eller KPI-kort i remsan eller inbäddat läge.
 */
export declare function renderWidgetCardHtml(w: any, evalPayload: any, { canEdit, embedMode }?: {
    canEdit?: boolean | undefined;
    embedMode?: boolean | undefined;
}): string;
/**
 * Kopplar scenario-, widget-, sandlåde- och förslagsgrenshändelser i Concept | Ark.
 */
export declare function wireScenarioAndWidgetEvents(host: any): void;
