/**
 * Genererar en säker Markdown-sammanfattning av synliga meddelanden.
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export declare function messagesToMarkdown(doc: Record<string, any>, { actor, audienceView }?: {
    actor?: Record<string, any> | null;
    audienceView?: boolean;
}): string;
/**
 * Genererar en säker, escapad HTML-rapport av synliga meddelanden (utan privata poster).
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export declare function messagesToHtml(doc: Record<string, any>, { actor, audienceView }?: {
    actor?: Record<string, any> | null;
    audienceView?: boolean;
}): string;
/**
 * Genererar en formelsäker CSV-export (`sanitizeCsvCell`) av synliga meddelanden (0 privata poster).
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export declare function messagesToCsv(doc: Record<string, any>, { actor, audienceView }?: {
    actor?: Record<string, any> | null;
    audienceView?: boolean;
}): string;
