/**
 * Beräkna klampad fixed-position för en popover under (eller ovanför) sin trigger-knapp.
 * @param {{left: number, top: number, right: number, bottom: number, width?: number, height?: number}} triggerRect
 * @param {{width: number, height: number}} popSize
 * @param {{width: number, height: number}} viewport
 * @param {{margin?: number, gap?: number}} [opts]
 */
export declare function computeOverlayPosition(triggerRect: {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width?: number;
    height?: number;
}, popSize: {
    width: number;
    height: number;
}, viewport: {
    width: number;
    height: number;
}, opts?: {
    margin?: number;
    gap?: number;
}): {
    left: number;
    top: number;
    placement: string;
};
