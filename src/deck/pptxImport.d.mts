import { decodeXmlEntities } from './pptxOoxml.mjs';
export { decodeXmlEntities };
/** Kodar godtyckliga bytes till Base64 utan `node:buffer` eller `btoa`-stackgräns. @param {Uint8Array} bytes */
export declare function bytesToBase64(bytes: Uint8Array): string;
/** Läser säkra filer ur ett ZIP-arkiv (`STORE` 0 & `DEFLATE` 8). */
export declare function readZipEntries(input: any, options?: {}): Promise<{
    entries: Map<string, Uint8Array<ArrayBufferLike>>;
    warnings: string[];
}>;
/**
 * Parsar en `.pptx`-buffert till både semantiska slides och fidelitetstrogna canvas-element.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxSlides?: number, maxImageBytes?: number, filterPath?: (path: string) => boolean, processImage?: (info: { bytes: Uint8Array, mime: string, fileName: string, mediaPath: string, isBackground: boolean }) => Promise<string | null> }} [options]
 */
export declare function parsePptxBuffer(input: ArrayBuffer | Uint8Array, options?: {
    maxSlides?: number;
    maxImageBytes?: number;
    filterPath?: (path: string) => boolean;
    processImage?: (info: {
        bytes: Uint8Array;
        mime: string;
        fileName: string;
        mediaPath: string;
        isBackground: boolean;
    }) => Promise<string | null>;
}): Promise<{
    slides: {
        layout: string;
        semanticLayout: string;
        title: string;
        subtitle: string;
        body: string;
        notes: string;
        bgColor?: any;
        bgImage?: any;
        bgTextColor?: string | undefined;
        stageSize?: {
            w: number;
            h: number;
        } | undefined;
        canvasBlocks?: {
            id: string;
            kind: string;
            text: any;
            x: any;
            y: any;
            w: number;
            wPct: any;
            hPct: any;
            align: any;
            fontSize: any;
            fontWeight: any;
            fontStyle: any;
            color?: any;
            bg?: any;
            borderColor?: any;
            borderWidth?: any;
            radius?: any;
            padding?: any;
            rotation?: any;
            zIndex: number;
        }[] | undefined;
        freeBlocks: {
            id: string;
            kind: string;
            imageUrl: any;
            text: string;
            alt: any;
            metaLabel: string;
            x: any;
            y: any;
            w: number;
            h: number;
            wPct?: any;
            hPct?: any;
            rotation?: any;
            objectFit?: string | undefined;
            zIndex: number;
        }[];
    }[];
    warnings: string[];
    slideCount: number;
    imageCount: number;
}>;
/** Konverterar en `.pptx`-buffert direkt till en sekvens av `slide.add`-operationer för `applyDeckOp`. */
export declare function buildDeckOpsFromPptx(input: any, options?: {}): Promise<{
    ops: {
        type: 'slide.add';
        id: string;
        afterId?: any;
        activate: boolean;
        slide: {
            id: string;
            layout: string;
            title: string;
            subtitle: string;
            body: string;
            notes: string;
            bgColor?: any;
            bgImage?: any;
            bgTextColor?: string | undefined;
            stageSize?: {
                w: number;
                h: number;
            } | undefined;
            freeBlocks?: ({
                id: string;
                kind: string;
                imageUrl: any;
                text: string;
                alt: any;
                metaLabel: string;
                x: any;
                y: any;
                w: number;
                h: number;
                wPct?: any;
                hPct?: any;
                rotation?: any;
                objectFit?: string | undefined;
                zIndex: number;
            } | {
                id: string;
                kind: string;
                text: any;
                x: any;
                y: any;
                w: number;
                wPct: any;
                hPct: any;
                align: any;
                fontSize: any;
                fontWeight: any;
                fontStyle: any;
                color?: any;
                bg?: any;
                borderColor?: any;
                borderWidth?: any;
                radius?: any;
                padding?: any;
                rotation?: any;
                zIndex: number;
            })[] | undefined;
        };
    }[];
    warnings: string[];
    slideCount: number;
    imageCount: number;
}>;
