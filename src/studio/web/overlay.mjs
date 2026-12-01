// Positioneringshjälpare för Space overlay-popovers så inget klipps av dockans overflow-y: hidden.

/**
 * Beräkna klampad fixed-position för en popover under (eller ovanför) sin trigger-knapp.
 * @param {{left: number, top: number, right: number, bottom: number, width?: number, height?: number}} triggerRect
 * @param {{width: number, height: number}} popSize
 * @param {{width: number, height: number}} viewport
 * @param {{margin?: number, gap?: number}} [opts]
 */
export function computeOverlayPosition(triggerRect, popSize, viewport, opts = {}) {
 const margin = opts.margin ?? 10;
 const gap = opts.gap ?? 6;
 const vw = Math.max(240, Number(viewport?.width) || 1024);
 const vh = Math.max(200, Number(viewport?.height) || 768);
 const pw = Math.min(vw - margin * 2, Math.max(120, Number(popSize?.width) || 220));
 const ph = Math.min(vh - margin * 2, Math.max(60, Number(popSize?.height) || 240));

 const preferredLeft = (Number(triggerRect?.right) || 0) - pw;
 const left = Math.round(Math.max(margin, Math.min(vw - pw - margin, preferredLeft)));

 const spaceBelow = vh - (Number(triggerRect?.bottom) || 0) - gap - margin;
 const openAbove = spaceBelow < ph && (Number(triggerRect?.top) || 0) > spaceBelow;
 const rawTop = openAbove ? (Number(triggerRect?.top) || 0) - ph - gap : (Number(triggerRect?.bottom) || 0) + gap;
 const top = Math.round(Math.max(margin, Math.min(vh - ph - margin, rawTop)));

 return {left, top, placement: openAbove ? 'top' : 'bottom'};
}
