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
/** Lämnar tidsreseläget och återgår till nuvarande dokument. */
export declare function exitTimeTravel(host: any): void;
/** Synkroniserar bottenslidens UI med aktuellt tidslinjetillstånd. */
export declare function syncTimelineBarUi(host: any): void;
/** Sparar dokumentet direkt (lokalt eller via realtidskanalen). */
export declare function saveArkNow(host: any): Promise<boolean>;
/** Uppdaterar spara-knapp och dokumentrad med aktuell sparningsstatus. */
export declare function updateSaveUi(host: any): void;
