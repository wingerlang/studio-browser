/**
 * Hittar alla kort på aktiv flik som ligger under en världskoordinat, överst först.
 */
export declare function notesAtPoint(notesMap: any, worldX: any, worldY: any, tabId?: string): any[];
/**
 * Stegar vidare till nästa underliggande kort i en stapel.
 */
export declare function nextStackedNoteId(stack: any, currentId: any): any;
/**
 * Räknar ut snygga icke-överlappande positioner för att sprida ut överlappande kort i sidled.
 */
export declare function computeSpreadPositions(notes: any, gap?: number): {
    id: string;
    x: number;
    y: number;
}[];
/**
 * Hittar en ledig koordinat inuti en markerad målsektion utan att täcka befintliga kort.
 */
export declare function findOpenSpotInSection(doc: any, sectionId: any, w?: number, h?: number): {
    x: number;
    y: number;
} | null;
