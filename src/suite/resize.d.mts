/**
 * Beräknar klampade dimensioner utifrån startstorlek, delta, axel och proportionerligt sidförhållande.
 * @param {{
 *  startW: number,
 *  startH: number,
 *  dw: number,
 *  dh: number,
 *  minW?: number,
 *  maxW?: number,
 *  minH?: number,
 *  maxH?: number,
 *  axis?: 'both' | 'x' | 'y',
 *  lockAspect?: boolean,
 *  aspectRatio?: number | null
 * }} params
 * @returns {{w: number, h: number}}
 */
export declare function computeResizedDimensions({ startW, startH, dw, dh, minW, maxW, minH, maxH, axis, lockAspect, aspectRatio }: {
    startW: number;
    startH: number;
    dw: number;
    dh: number;
    minW?: number;
    maxW?: number;
    minH?: number;
    maxH?: number;
    axis?: 'both' | 'x' | 'y';
    lockAspect?: boolean;
    aspectRatio?: number | null;
}): {
    w: number;
    h: number;
};
/**
 * Startar en pointer-baserad hörnresize med live-förhandsvisning och commit vid släpp.
 * Håll ned Shift för att tillfälligt växla proportionellt lås (lockAspect).
 * @param {{
 *  event: PointerEvent,
 *  startW: number,
 *  startH: number,
 *  minW?: number,
 *  maxW?: number,
 *  minH?: number,
 *  maxH?: number,
 *  scale?: number,
 *  axis?: 'both' | 'x' | 'y',
 *  lockAspect?: boolean,
 *  aspectRatio?: number | null,
 *  onPreview?: (size: {w: number, h: number}) => void,
 *  onCommit?: (result: {w: number, h: number, changed: boolean}) => void
 * }} options
 */
export declare function startCornerResize({ event, startW, startH, minW, maxW, minH, maxH, scale, axis, lockAspect, aspectRatio, onPreview, onCommit }: {
    event: PointerEvent;
    startW: number;
    startH: number;
    minW?: number;
    maxW?: number;
    minH?: number;
    maxH?: number;
    scale?: number;
    axis?: 'both' | 'x' | 'y';
    lockAspect?: boolean;
    aspectRatio?: number | null;
    onPreview?: (size: {
        w: number;
        h: number;
    }) => void;
    onCommit?: (result: {
        w: number;
        h: number;
        changed: boolean;
    }) => void;
}): void;
