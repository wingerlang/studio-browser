export declare const SANDBOX_PERSONAS: readonly {
    id: string;
    principalId: string;
    label: string;
    summary: string;
}[];
/**
 * Kör verkliga Entity View-, Ark-, Notes- & Direktsvarsprojektioner för vald persona i Live-guiden.
 * @param {string} personaId
 * @param {{ entityKey?: string, audienceView?: boolean }} [opts]
 */
export declare function evaluatePermissionSandboxScenario(personaId: string, { entityKey, audienceView }?: {
    entityKey?: string;
    audienceView?: boolean;
}): {
    persona: {
        id: string;
        principalId: string;
        label: string;
        summary: string;
    };
    entityKey: string;
    audienceView: boolean;
    standardTitles: string[];
    elevatedTitles: string[];
    visibleArkCells: string[];
    visibleNoteBlocks: any;
    hiddenByAudienceCount: number;
    directAnswer: Record<string, unknown> | null;
    elapsedMs: number;
};
/**
 * Renderar Live-guidens interaktiva behörighetssandlåda som ren DOM (0 .innerHTML =).
 * @param {Document} doc
 * @param {{ sandboxPersona?: string, sandboxEntity?: string, audienceView?: boolean }} state
 */
export declare function renderPermissionSandboxTab(doc: Document, state: {
    sandboxPersona?: string;
    sandboxEntity?: string;
    audienceView?: boolean;
}): any;
