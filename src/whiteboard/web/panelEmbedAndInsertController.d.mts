/** + Infoga-palett (/, Ctrl+K): öppnar Studio Magic Finder med verktyg, andra rum, filer, bilder och datakällor. */
export declare function openInserter(board: any): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
/** Fokusläge (full storlek i modal) för en inbäddad Tankekarta, Live-puls eller Entitet. */
export declare function openEmbedFocus(board: any, embedId: any): void;
