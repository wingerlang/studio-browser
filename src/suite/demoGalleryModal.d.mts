/**
 * Skapar den tunna avfärdningsbara toppbrickan för aktivt demo-läge
 * ("Demo-läge — ändringar sparas inte i dina dokument · Återställ · Stäng demo").
 * @param {Document} [docObj]
 * @param {{ title?: string, onReset?: () => void, onClose?: () => void }} [opts]
 */
export declare function renderDemoBannerNode(docObj?: Document, { title, onReset, onClose }?: {
    title?: string;
    onReset?: () => void;
    onClose?: () => void;
}): any;
/**
 * Öppnar den isolerade Concept Showcase Demo-gallerimodalen med inbyggda offline-demos.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  activeDemoId?: string | null,
 *  themeMode?: 'dark' | 'light' | null,
 *  themeSourceEl?: Node | Element | ShadowRoot | null,
 *  onSelectDemo?: (demoId: string) => void | Promise<void>,
 *  onClose?: () => void
 * }} [opts]
 */
export declare function openDemoGalleryModal(mountEl: HTMLElement | ShadowRoot | null, { activeDemoId, themeMode, themeSourceEl, onSelectDemo, onClose }?: {
    activeDemoId?: string | null;
    themeMode?: 'dark' | 'light' | null;
    themeSourceEl?: Node | Element | ShadowRoot | null;
    onSelectDemo?: (demoId: string) => void | Promise<void>;
    onClose?: () => void;
}): {
    backdrop: any;
    close: () => void;
    demos: {
        id: string;
        title: string;
        subtitle: string;
        description: string;
        category: string;
        icon: string;
        primaryTool: import("../types/core.mjs").ConceptToolKind;
        tools: import("../types/core.mjs").ConceptToolKind[];
        tags: string[];
        stepCount: number;
    }[];
} | null;
/**
 * Monterar en fristående isolerad Ark-demovy i en värdbehållare (`?demo=<id>` eller startsidans galleri).
 * @param {{ appEl?: HTMLElement | null, demoId?: string, base?: string, loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export declare function mountStandaloneDemoSandbox(opts?: {
    appEl?: HTMLElement | null;
    demoId?: string;
    base?: string;
    loadArkModule?: (() => Promise<unknown>) | null;
    onExit?: (() => void) | null;
}): Promise<(HTMLElement & {
    launchDemoSandbox?: (id: string) => void;
    closeDemoSandboxUi?: () => void;
}) | null>;
/**
 * Kopplar `[data-open-demo-gallery]` på startsidan till Demo-gallerimodalen och fristående sandlåda.
 * @param {{ root?: ParentNode | null, appEl?: HTMLElement | null, base?: string, loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export declare function bindLandingDemoGallery(opts?: {
    root?: ParentNode | null;
    appEl?: HTMLElement | null;
    base?: string;
    loadArkModule?: (() => Promise<unknown>) | null;
    onExit?: (() => void) | null;
}): void;
/**
 * Öppnar valfri demo isolerat i ett helskärms-overlay utan att ändra URL eller aktuell sida.
 * Delad mellan både :4410-sviten och C3-semester (:8000).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{ demoId?: string, themeMode?: 'dark' | 'light' | null, themeSourceEl?: Node | Element | ShadowRoot | null, loadArkModule?: (() => Promise<unknown>) | null, onClose?: (() => void) | null }} [opts]
 */
export declare function openDemoSandboxOverlay(mountEl: HTMLElement | ShadowRoot | null, opts?: {
    demoId?: string;
    themeMode?: 'dark' | 'light' | null;
    themeSourceEl?: Node | Element | ShadowRoot | null;
    loadArkModule?: (() => Promise<unknown>) | null;
    onClose?: (() => void) | null;
}): Promise<{
    backdrop: any;
    arkEl: HTMLElement & {
        launchDemoSandbox?: (id: string) => void;
        closeDemoSandboxUi?: () => void;
    };
    close: () => void;
} | null>;
/**
 * Hanterar utökade suite-rutter (t.ex. `/guide`) utan att låta `app.mjs` växa över 300 rader.
 * @param {{ relPath?: string, appEl?: HTMLElement | null, base?: string, themeMode?: 'dark' | 'light', loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export declare function handleLandingExtensionRoute({ relPath, appEl, base, themeMode, loadArkModule, onExit }?: {
    relPath?: string;
    appEl?: HTMLElement | null;
    base?: string;
    themeMode?: 'dark' | 'light';
    loadArkModule?: (() => Promise<unknown>) | null;
    onExit?: (() => void) | null;
}): boolean;
/**
 * Injecterar Hub & Live-guide-knappar och binder samtliga landningssidans trigger-knappar.
 * @param {{ root?: HTMLElement | null, base?: string, themeMode?: 'dark' | 'light', loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export declare function bindLandingSuiteTriggers(opts?: {
    root?: HTMLElement | null;
    base?: string;
    themeMode?: 'dark' | 'light';
    loadArkModule?: (() => Promise<unknown>) | null;
    onExit?: (() => void) | null;
}): void;
