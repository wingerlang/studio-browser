export declare const MAIL_IFRAME_SANDBOX_ATTR = "";
/** Dekodar HTML-entiteter (kräver `;` för namngivna entiteter) före protokollkontroll så kodade `javascript:` aldrig slinker förbi. */
export declare function decodeHtmlEntities(input: any): string;
/**
 * Saniterar extern mejl-HTML mot XSS och dolda spårningspixlar.
 * @param {unknown} rawHtml
 * @param {{ allowExternalImages?: boolean, cidBlobMap?: Record<string, string>, maxLength?: number }} [opts]
 */
export declare function sanitizeMailHtml(rawHtml: unknown, { allowExternalImages, cidBlobMap, maxLength }?: {
    allowExternalImages?: boolean;
    cidBlobMap?: Record<string, string>;
    maxLength?: number;
}): {
    html: string;
    textFallback: string;
    blockedExternalImages: number;
    strippedDangerousCount: number;
};
/**
 * Bygger ett komplett HTML-dokument för `iframe[srcdoc]` med strikt CSP och `sandbox=""`.
 * @param {string} sanitizedHtml
 * @param {{ allowExternalImages?: boolean, theme?: 'dark' | 'light' }} [opts]
 */
export declare function buildSandboxedMailSrcdoc(sanitizedHtml: string, { allowExternalImages, theme }?: {
    allowExternalImages?: boolean;
    theme?: 'dark' | 'light';
}): string;
