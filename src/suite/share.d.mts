/**
 * Löser fram publik delningslänk och kort rumskod för både C3 och fristående server.
 */
export declare function resolveShareInfo({ roomId, tool, server, shareUrl, code }?: {
    code?: string | undefined;
    roomId?: string | undefined;
    server?: string | undefined;
    shareUrl?: string | undefined;
    tool?: string | undefined;
}): {
    joinUrl: string;
    code: string;
};
/**
 * Formaterar en kort värdadress för QR-visning (t.ex. `app.exempel.se`).
 */
export declare function formatQrHostHint(joinUrl?: string): string;
/**
 * Renderar ett enhetligt, skarpt och tillgängligt QR-kort (används i Deck, Board, Mindmap, Notes, Ark & modaler).
 */
export declare function renderUnifiedQrCardHtml({ joinUrl, code, label, hostHint, size, compact, showMeta }?: {
    code?: string | undefined;
    compact?: boolean | undefined;
    hostHint?: string | undefined;
    joinUrl?: string | undefined;
    label?: string | undefined;
    showMeta?: boolean | undefined;
    size?: number | undefined;
}): string;
/**
 * Öppnar en enhetlig, alltid kvadratisk och temaanpassad QR-modal med länk, rumskod och helskärmsvisning.
 * @param {HTMLElement | ShadowRoot | null} container
 * @param {{ title?: string, joinUrl?: string, code?: string, extraHtml?: string, extraText?: string, themeSourceEl?: Node | Element | ShadowRoot | null, onPresent?: (info: { joinUrl: string, code: string, title: string }) => void, onCopied?: (kind: 'url' | 'code', value: string) => void }} [opts]
 */
export declare function openShareQrModal(container: HTMLElement | ShadowRoot | null, { title, joinUrl, code, extraHtml, themeSourceEl, onPresent, onCopied }?: {
    title?: string;
    joinUrl?: string;
    code?: string;
    extraHtml?: string;
    extraText?: string;
    themeSourceEl?: Node | Element | ShadowRoot | null;
    onPresent?: (info: {
        joinUrl: string;
        code: string;
        title: string;
    }) => void;
    onCopied?: (kind: 'url' | 'code', value: string) => void;
}): () => void;
