/** Kopierar markerade celler med formler, värden, stilar och intern urklippshistorik. */
export declare function handleCopyEvent(host: any, e: any): void;
/** Kopierar utvärderade värden utan formler (Ctrl+Shift+C). */
export declare function copySelectionValuesOnly(host: any, e?: null): boolean;
/** Klipper ut markerade celler. */
export declare function handleCutEvent(host: any, e: any): void;
/** Klistrar in från internt Ark-urklipp med valfri växling mellan formler och värden. */
export declare function pasteInternal(host: any, { valuesOnly, clipOverride }?: {
    clipOverride?: null | undefined;
    valuesOnly?: boolean | undefined;
}): boolean;
/** Växlar senaste inklistringen mellan relativa formler och utvärderade värden. */
export declare function flipLastPaste(host: any): void;
/** Klistrar in enbart värden via Ctrl+Shift+V. */
export declare function pasteValuesShortcut(host: any): Promise<void>;
/** Tolkar extern text (TSV, CSV eller rader) och klistrar in vid markeringen. */
export declare function pasteExternalTextAtSelection(host: any, text: any): void;
/** Hanterar webbläsarens paste-händelse för Ark. */
export declare function handlePasteEvent(host: any, e: any): void;
/** Öppnar modal med delad urklippshistorik för sviten. */
export declare function openClipboardHistory(host: any): void;
