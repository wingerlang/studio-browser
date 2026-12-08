/**
 * Normaliserar ett toast-meddelande till en grupperingsnyckel och utläst antal objekt.
 * @param {string} rawText
 * @param {string} [explicitKey]
 * @returns {{ key: string, kind: 'paste' | 'copy' | 'custom' | 'plain', itemDelta: number, text: string }}
 */
export declare function classifyToastGroup(rawText: string, explicitKey?: string): {
    key: string;
    kind: 'paste' | 'copy' | 'custom' | 'plain';
    itemDelta: number;
    text: string;
};
/**
 * Formaterar sammanslagen toast-text när samma åtgärd upprepas snabbt (t.ex. Ctrl+V flera gånger).
 * @param {string} baseText
 * @param {number} repeatCount
 * @param {number} totalItems
 * @param {'paste' | 'copy' | 'custom' | 'plain'} kind
 * @returns {{ text: string, badge: string }}
 */
export declare function formatCoalescedToast(baseText: string, repeatCount: number, totalItems: number, kind?: 'paste' | 'copy' | 'custom' | 'plain'): {
    text: string;
    badge: string;
};
/**
 * Uppdaterar en enkel `showToast`-värd med tidsfönster-ihopslagning så snabba upprepningar blir en snygg badge.
 * @param {Record<string, any>} host
 * @param {string} rawText
 * @param {number} [windowMs]
 * @returns {{ text: string, repeatCount: number, coalesced: boolean }}
 */
export declare function coalesceHostToast(host: Record<string, any>, rawText: string, windowMs?: number): {
    text: string;
    repeatCount: number;
    coalesced: boolean;
};
/**
 * Läser Laravel/XSRF CSRF-headers från `meta[name="csrf-token"]` och `XSRF-TOKEN`-cookie.
 * @param {Document | null | undefined} [doc]
 * @returns {Record<string, string>}
 */
export declare function readCsrfHeaders(doc?: Document | null | undefined): Record<string, string>;
