/**
 * Öppnar en zoom- och panoreringsbar lightbox över aktivt verktyg för bild (`src`) eller inline-SVG (`svgHtml`).
 * @param {ShadowRoot|Element|null} mountHost
 * @param {{
 *  src?: string,
 *  svgHtml?: string,
 *  title?: string,
 *  caption?: string,
 *  alt?: string,
 *  allowDownload?: boolean
 * }} [opts]
 */
export declare function openMediaViewer(mountHost: ShadowRoot | Element | null, { src, svgHtml, title, caption, alt, allowDownload }?: {
    src?: string;
    svgHtml?: string;
    title?: string;
    caption?: string;
    alt?: string;
    allowDownload?: boolean;
}): {
    close: () => void;
    setZoom: () => void;
} | {
    close: () => void;
    setZoom: (nextZoom: any) => number;
};
