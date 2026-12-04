/**
 * Koda text till en QR-matris (true = mörk modul).
 * @param {string} text @param {{ecl?: 'L' | 'M'}} [options]
 * @returns {{size: number, version: number, modules: boolean[][]}}
 */
export declare function encodeQr(text: string, { ecl }?: {
    ecl?: 'L' | 'M';
}): {
    size: number;
    version: number;
    modules: boolean[][];
};
/** SVG-sträng med tyst zon och garanterad 1:1-kvadrat. */
export declare function qrSvg(text: any, opts?: {}): string;
