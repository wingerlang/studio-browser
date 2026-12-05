/** Fryser markerade formelceller till fasta beräknade värden. */
export declare function freezeSelectionToValues(host: any): number;
/** Upprepar markerade cellers värden utan automatisk uppräkning. */
export declare function applyRepeatSameValues(host: any, { count }?: {
    count?: number | undefined;
}): boolean;
/** Växlar senaste dragfyllningen mellan serie och upprepat samma värde. */
export declare function flipLastFillDragToRepeat(host: any): boolean;
/** Utför fyllning nedåt eller åt höger när användaren släpper fyllhandtaget. */
export declare function applyFillDrag(host: any): void;
export declare function clearFreezeDragGuide(host: any): void;
export declare function updateFreezeDragGuide(host: any, e: any): void;
export declare function resetTransientDragState(host: any): void;
export declare function handleGlobalPointerMove(host: any, e: any): void;
export declare function handleGlobalPointerUp(host: any): void;
