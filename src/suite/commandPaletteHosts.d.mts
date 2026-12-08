import { getTopSuiteOverlay, hasOpenSuiteOverlay } from './toolElementBase.mjs';
export { getTopSuiteOverlay, hasOpenSuiteOverlay };
export declare function setPaletteHostOpener(openerFn: any): void;
export declare function setDocumentPickerOpener(openerFn: any): void;
export declare function getRegisteredHostProvider(hostEl: any): any;
export declare function getActivePalette(): any;
export declare function setActivePalette(pal: any): void;
export declare function setPendingPaletteIntent(intent: any): void;
export declare function getLastActiveHost(): any;
/** Returnerar `true` när den gemensamma Ctrl+K-kommandopaletten är öppen. */
export declare function isCommandPaletteOpen(): boolean;
/** Registrerar eller avregistrerar en öppen modal-backdrop (även inne i Shadow DOM). */
export declare function trackOpenSuiteModal(backdropEl: any, isOpen?: boolean): void;
/** Returnerar `true` när Ctrl+K-paletten eller en gemensam Concept-modal (/about, /revisions, media-viewer) är öppen. */
export declare function isSuiteModalOpen(): boolean;
/** Returnerar `true` om en tangentbordshändelse kommer inifrån en gemensam palett eller svit-modal. */
export declare function isEventInsideSuiteModal(e: any): any;
export declare function resolveEffectiveHost(hostEl: any): any;
/**
 * Registrerar en Concept-komponent som värd för global `Ctrl+K` / `Cmd+K`-kommandopalett.
 */
export declare function registerCommandHost(hostEl: any, getProvider?: () => {}): () => void;
export declare function listRegisteredCommandHosts(): any[];
/** Läser och rensar en väntande palett-intention (t.ex. öppna via Ctrl+K i hybrid-läge i stället för rent Infoga-läge). */
export declare function consumePendingPaletteIntent(): any;
