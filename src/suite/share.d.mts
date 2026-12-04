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
 */
export declare function openShareQrModal(container: any, { title, joinUrl, code, extraHtml, onPresent, onCopied }?: {
    code?: string | undefined;
    extraHtml?: string | undefined;
    joinUrl?: string | undefined;
    onCopied?: undefined;
    onPresent?: undefined;
    title?: string | undefined;
}): () => void;
