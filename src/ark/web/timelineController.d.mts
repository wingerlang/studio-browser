/** Hoppar till angivet historiksteg i skrivskyddat tidsreseläge. */
export declare function setTimelineStep(host: any, stepIndex: any, { stopPlay }?: {
    stopPlay?: boolean | undefined;
}): void;
/** Stegar tidslinjen framåt eller bakåt. */
export declare function stepTimeline(host: any, delta?: number): void;
/** Växlar uppspelning av redigeringstidslinjen. */
export declare function toggleTimelinePlayback(host: any): void;
/** Växlar uppspelningshastighet mellan 0.5x, 1x och 2x. */
export declare function cycleTimelineSpeed(host: any): void;
/** Öppnar redigeringstidslinjen som popup när historik finns (T-1933 / Zero-Leak). */
export declare function openTimelinePopup(host: any): boolean;
/** Stänger redigeringstidslinjen (och lämnar tidsresa om aktiv). */
export declare function closeTimelinePopup(host: any): boolean;
/** Växlar visning av redigeringstidslinjen. */
export declare function toggleTimelinePopup(host: any): boolean;
/** Lämnar tidsreseläget och återgår till nuvarande dokument. */
export declare function exitTimeTravel(host: any): void;
/** Öppnar bekräftande modal för att återställa arbetsboken till aktivt tidsresesteg. */
export declare function requestRestoreTimelineStep(host: any): boolean;
/** Synkroniserar bottenslidens UI med aktuellt tidslinjetillstånd (dold som standard tills öppnad). */
export declare function syncTimelineBarUi(host: any): void;
/** Sparar dokumentet direkt (lokalt eller via realtidskanalen). */
export declare function saveArkNow(host: any): Promise<boolean>;
/** Uppdaterar spara-knapp och dokumentrad med aktuell sparningsstatus. */
export declare function updateSaveUi(host: any): void;
