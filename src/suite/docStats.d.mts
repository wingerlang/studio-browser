/** Räknar läsbara ord i en råtextsträng efter att ha rensat Concept-tokens och markdown-markeringar. */
export declare function countWords(str: any): number;
/**
 * Beräknar levande dokumentstatistik och sammanfattning för valfritt Concept-verktyg.
 */
export declare function computeDocumentStats(rawTool: any, doc: any): {
    title: string;
    tool: any;
    toolLabel: string;
    words: number;
    chars: number;
    primaryLabel: string;
    metrics: any[];
    updatedAt: null;
    version: null;
} | {
    title: string;
    tool: any;
    toolLabel: string;
    words: number;
    chars: number;
    primaryLabel: string;
    metrics: {
        label: string;
        value: string;
    }[];
    updatedAt: any;
    version: any;
};
/** Sparar en lokal revisionspunkt i localStorage vid sparning/checkpoint (max 25 per rum). */
export declare function recordLocalRevision(roomId: any, { tool, title, label, summary, snapshot }?: {
    label?: string | undefined;
    snapshot?: null | undefined;
    summary?: string | undefined;
    title?: string | undefined;
    tool?: string | undefined;
}): any;
/** Hämtar sparade lokala revisionspunkter för ett rum (nyast först). */
export declare function listLocalRevisions(roomId: any): any[];
/** Formaterar sparningsstatus och tidpunkt för idle-footer. */
export declare function formatSaveStatusSummary(saveState: any, lastSavedAt: any): string;
/** Formaterar kompakt målgrupps-/åtkomstetikett (Bara jag, Krets, Kontor, C3) för verktygets footer. */
export declare function describeDocumentAudienceScope({ access, doc, officeFallback }?: {
    access?: null | undefined;
    doc?: null | undefined;
    officeFallback?: string | undefined;
}): {
    scope: string;
    icon: string;
    label: string;
    title: string;
};
/**
 * Öppnar den gemensamma `/about`-modalen som speglar live-info om nuvarande dokument.
 */
export declare function openDocAboutModal(hostRoot: any, { tool, doc, roomId, saveState, lastSavedAt, shareUrl, metadata, onOpenRevisions }?: {
    doc?: null | undefined;
    lastSavedAt?: null | undefined;
    metadata?: null | undefined;
    onOpenRevisions?: null | undefined;
    roomId?: string | undefined;
    saveState?: string | undefined;
    shareUrl?: string | undefined;
    tool?: string | undefined;
}): {
    close: () => void;
    backdrop: HTMLDivElement;
} | null;
/**
 * Öppnar den gemensamma `/revisions`-modalen med alla revisioner (session, dokument-snapshots & lokala sparpunkter).
 */
export declare function openDocRevisionsModal(hostRoot: any, { tool, doc, roomId, history, lastSavedAt, onUndoSteps, onRedoSteps, onRestoreSnapshot }?: {
    doc?: null | undefined;
    history?: null | undefined;
    lastSavedAt?: null | undefined;
    onRedoSteps?: null | undefined;
    onRestoreSnapshot?: null | undefined;
    onUndoSteps?: null | undefined;
    roomId?: string | undefined;
    tool?: string | undefined;
}): {
    close: () => void;
    backdrop: HTMLDivElement;
} | null;
/**
 * Skapar eller uppdaterar en subtil 24px idle-footer i ett Concept-verktyg med dokumentnamn,
 * live-statistik (/about) och sparningstid (/revisions). Hanterar även automatisk revision-checkpointering.
 */
export declare function syncIdleFooter(containerEl: any, hostEl: any, rawTool: any, { inlineSlot }?: {
    inlineSlot?: boolean | undefined;
}): void;
