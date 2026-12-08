/**
 * Skapar en lättviktig hastighetsmätare i skärmpixlar/sekund med glidande tidsfönster.
 * Används för att endast aktivera snäpp och hjälplinjer när användaren saktar in eller siktar.
 * @param {{ windowMs?: number }} [opts]
 */
export declare function createVelocityTracker({ windowMs }?: {
    windowMs?: number;
}): {
    /**
     * Registrerar en ny pekposition i skärmkoordinater.
     * @param {number} clientX
     * @param {number} clientY
     * @param {number} [now]
     */
    push(clientX: number, clientY: number, now?: number): void;
    /**
     * Beräknar aktuell pekhastighet i px/s över det aktiva tidsfönstret.
     * @param {number} [now]
     * @returns {number}
     */
    speedPxPerSec(now?: number): number;
    /**
     * Returnerar true när pekaren har saktat in eller står stilla vid ett mål.
     * @param {number} [thresholdPxPerSec]
     * @param {number} [now]
     * @returns {boolean}
     */
    isSlow(thresholdPxPerSec?: number, now?: number): boolean;
    reset(): void;
};
/**
 * Beräknar smarta hjälplinjer, jämna avstånd och valfri kant-till-kant-dockning vid förflyttning av ett canvas-objekt.
 * Returnerar snäppad position, delta och geometridata för SVG-rendering.
 * @param {{ id?: string, x: number, y: number, w: number, h: number }} dragRect
 * @param {Array<{ id: string, x: number, y: number, w: number, h: number, kind?: 'item'|'section'|'stage' }>} [candidates]
 * @param {{
 *  zoom?: number,
 *  velocityPxPerSec?: number,
 *  maxSnapVelocity?: number,
 *  screenThresholdPx?: number,
 *  altBypass?: boolean,
 *  prevSnap?: { xKey?: string | null, yKey?: string | null } | null,
 *  stageRect?: { id?: string, x?: number, y?: number, w?: number, h?: number } | null,
 *  checkEqualSpacing?: boolean,
 *  enableDock?: boolean,
 *  dockGap?: number,
 *  dockThresholdPx?: number,
 *  checkDocking?: boolean
 * }} [opts]
 */
export declare function computeSmartGuides(dragRect: {
    id?: string;
    x: number;
    y: number;
    w: number;
    h: number;
}, candidates?: Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    kind?: 'item' | 'section' | 'stage';
}>, opts?: {
    zoom?: number;
    velocityPxPerSec?: number;
    maxSnapVelocity?: number;
    screenThresholdPx?: number;
    altBypass?: boolean;
    prevSnap?: {
        xKey?: string | null;
        yKey?: string | null;
    } | null;
    stageRect?: {
        id?: string;
        x?: number;
        y?: number;
        w?: number;
        h?: number;
    } | null;
    checkEqualSpacing?: boolean;
    enableDock?: boolean;
    dockGap?: number;
    dockThresholdPx?: number;
    checkDocking?: boolean;
}): {
    snappedX: number;
    snappedY: number;
    dx: number;
    dy: number;
    vGuide: {
        y?: undefined;
        x1?: undefined;
        x2?: undefined;
        x: number;
        y1: number;
        y2: number;
        kind: any;
        anchors: {
            x: number;
            y: number;
        }[];
    } | {
        y1?: undefined;
        y2?: undefined;
        x?: undefined;
        y: number;
        x1: number;
        x2: number;
        kind: any;
        anchors: {
            x: number;
            y: number;
        }[];
    } | null;
    hGuide: {
        y?: undefined;
        x1?: undefined;
        x2?: undefined;
        x: number;
        y1: number;
        y2: number;
        kind: any;
        anchors: {
            x: number;
            y: number;
        }[];
    } | {
        y1?: undefined;
        y2?: undefined;
        x?: undefined;
        y: number;
        x1: number;
        x2: number;
        kind: any;
        anchors: {
            x: number;
            y: number;
        }[];
    } | null;
    spacingGuides: {
        axis: any;
        gap: number;
        segments: {
            x1: number;
            y1: number;
            x2: number;
            y2: number;
        }[];
    }[];
    dockGuides: {
        axis: any;
        gap: any;
        seam: {
            x1: number;
            y1: number;
            x2: number;
            y2: number;
        };
    }[];
    nextSnap: {
        xKey: string | null;
        yKey: string | null;
    };
};
/**
 * Renderar ren, XSS-säker SVG-markup för aktiva hjälplinjer, ankar-kryss och avståndsbrickor.
 * @param {{
 *  vGuide?: { x: number, y1: number, y2: number, kind?: string, anchors?: Array<{ x: number, y: number }> } | null,
 *  hGuide?: { y: number, x1: number, x2: number, kind?: string, anchors?: Array<{ x: number, y: number }> } | null,
 *  spacingGuides?: Array<{ axis: 'x'|'y', gap: number, segments: Array<{ x1: number, y1: number, x2: number, y2: number }> }>,
 *  dockGuides?: Array<{ axis: 'x'|'y', x?: number, y?: number, gap: number, targetId?: string, seam?: { x1: number, y1: number, x2: number, y2: number } }>
 * } | null} result
 * @param {{ width?: number, height?: number, viewBox?: string | null, color?: string, zoom?: number }} [opts]
 * @returns {string}
 */
export declare function renderSmartGuidesSvg(result: {
    vGuide?: {
        x: number;
        y1: number;
        y2: number;
        kind?: string;
        anchors?: Array<{
            x: number;
            y: number;
        }>;
    } | null;
    hGuide?: {
        y: number;
        x1: number;
        x2: number;
        kind?: string;
        anchors?: Array<{
            x: number;
            y: number;
        }>;
    } | null;
    spacingGuides?: Array<{
        axis: 'x' | 'y';
        gap: number;
        segments: Array<{
            x1: number;
            y1: number;
            x2: number;
            y2: number;
        }>;
    }>;
    dockGuides?: Array<{
        axis: 'x' | 'y';
        x?: number;
        y?: number;
        gap: number;
        targetId?: string;
        seam?: {
            x1: number;
            y1: number;
            x2: number;
            y2: number;
        };
    }>;
} | null, { width, height, viewBox, color, zoom }?: {
    width?: number;
    height?: number;
    viewBox?: string | null;
    color?: string;
    zoom?: number;
}): string;
