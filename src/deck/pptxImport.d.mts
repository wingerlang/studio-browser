/**
 * Kodar godtyckliga bytes till Base64 utan `node:buffer` eller `btoa`-stackgräns.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export declare function bytesToBase64(bytes: Uint8Array): string;
/**
 * Läser alla säkra filer ur ett ZIP-arkiv (`STORE` 0 & `DEFLATE` 8).
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxEntries?: number, maxTotalBytes?: number }} [options]
 * @returns {Promise<{ entries: Map<string, Uint8Array>, warnings: string[] }>}
 */
export declare function readZipEntries(input: ArrayBuffer | Uint8Array, options?: {
    maxEntries?: number;
    maxTotalBytes?: number;
}): Promise<{
    entries: Map<string, Uint8Array>;
    warnings: string[];
}>;
/**
 * Avkodar vanliga XML-entiteter och numeriska kodpunkter.
 * @param {string} xmlText
 * @returns {string}
 */
export declare function decodeXmlEntities(xmlText: string): string;
/**
 * Parsar en PowerPoint `.pptx`-buffert till säkra Concept | Deck-slidebeskrivningar.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxSlides?: number, maxImageBytes?: number }} [options]
 * @returns {Promise<{
 *   slides: Array<{
 *     layout: 'title' | 'bullets',
 *     title: string,
 *     subtitle: string,
 *     body: string,
 *     notes: string,
 *     freeBlocks: Array<{ id: string, kind: 'image', imageUrl: string, text: string, x: number, y: number, w: number, h: number }>
 *   }>,
 *   warnings: string[],
 *   slideCount: number,
 *   imageCount: number
 * }>}
 */
export declare function parsePptxBuffer(input: ArrayBuffer | Uint8Array, options?: {
    maxSlides?: number;
    maxImageBytes?: number;
}): Promise<{
    slides: Array<{
        layout: 'title' | 'bullets';
        title: string;
        subtitle: string;
        body: string;
        notes: string;
        freeBlocks: Array<{
            id: string;
            kind: 'image';
            imageUrl: string;
            text: string;
            x: number;
            y: number;
            w: number;
            h: number;
        }>;
    }>;
    warnings: string[];
    slideCount: number;
    imageCount: number;
}>;
/**
 * Konverterar en `.pptx`-buffert direkt till en sekvens av `slide.add`-operationer för `applyDeckOp`.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ afterId?: string, idPrefix?: string, maxSlides?: number, maxImageBytes?: number }} [options]
 * @returns {Promise<{
 *   ops: Array<{ type: 'slide.add', id: string, afterId?: string, activate: boolean, slide: Record<string, unknown> }>,
 *   warnings: string[],
 *   slideCount: number,
 *   imageCount: number
 * }>}
 */
export declare function buildDeckOpsFromPptx(input: ArrayBuffer | Uint8Array, options?: {
    afterId?: string;
    idPrefix?: string;
    maxSlides?: number;
    maxImageBytes?: number;
}): Promise<{
    ops: Array<{
        type: 'slide.add';
        id: string;
        afterId?: string;
        activate: boolean;
        slide: Record<string, unknown>;
    }>;
    warnings: string[];
    slideCount: number;
    imageCount: number;
}>;
