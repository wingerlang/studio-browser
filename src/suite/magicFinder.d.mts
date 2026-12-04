/**
 * Registrerar en anpassad datakälla/provider i Magic Finder.
 * @param {{id: string, category?: string, label: string, search: (query: string, ctx: any) => Promise<any[]> | any[]}} provider
 */
export declare function registerFinderProvider(provider: {
    id: string;
    category?: string;
    label: string;
    search: (query: string, ctx: any) => Promise<any[]> | any[];
}): void;
export declare function unregisterFinderProvider(id: any): void;
export declare function listFinderProviders(): any[];
/**
 * Extraherar granulära valbara bitar (sidor, slides, block, grenar, ord) från ett öppet Studio-dokument.
 */
export declare function extractRoomSlices(tool: any, doc: any, roomId?: string, roomTitle?: string): any;
/**
 * Extraherar valbara bitar (bild, tabell, checklista eller textstycken) ur en uppladdad eller inklistrad lokal fil.
 */
export declare function extractFileSlices({ name, mimeType, textContent, dataUrl }?: {
    dataUrl?: string | undefined;
    mimeType?: string | undefined;
    name?: string | undefined;
    textContent?: string | undefined;
}): any[];
/**
 * Formaterar valda Magic Finder-objekt efter valt infogningsläge ('copy' | 'live' | 'shortcut').
 */
export declare function prepareFinderInsertItems(pickedItems: any, mode?: string): any;
/**
 * Öppnar Studio Magic Finder / den gemensamma Ctrl+K-kommandopaletten.
 */
export declare function openMagicFinder(opts?: {}): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
