export declare function confirmDialog(board: any, { title, body, confirmLabel, cancelLabel, danger }: {
    body: any;
    cancelLabel?: string | undefined;
    confirmLabel?: string | undefined;
    danger?: boolean | undefined;
    title: any;
}): Promise<any>;
export declare function openShare(board: any): void;
export declare function openComments(board: any, noteId: any): void;
export declare function openExport(board: any): Promise<void>;
export declare const DEFAULT_PHASES: ({
    label: string;
    patch: {
        allowMemberCreate: boolean;
        pickMode: string;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate: boolean;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate?: undefined;
        claimMode?: undefined;
        spotlight?: undefined;
    };
} | {
    label: string;
    patch: {
        pickMode?: undefined;
        allowMemberCreate?: undefined;
        claimMode: string;
        spotlight: null;
    };
})[];
export declare function openAdminDrawer(board: any): void;
/** 15-sekunders animerad uppspelning av mötets tidslinje (history). */
export declare function openReplay(board: any): void;
/** Dialog för att slå ihop två tvillinglappar och behålla röster + båda författarna. */
export declare function openTwinMerge(board: any, aId: any, bId: any): void;
/** + Infoga-palett (/, Ctrl+K): öppnar Studio Magic Finder med verktyg, andra rum, filer, bilder och datakällor. */
export declare function openInserter(board: any): {
    close: () => void;
    handleEscape: () => void;
    isClosed: () => boolean;
    backdrop: HTMLDivElement;
} | null;
/** Fokusläge (full storlek i modal) för en inbäddad Tankekarta, Live-puls eller Entitet. */
export declare function openEmbedFocus(board: any, embedId: any): void;
