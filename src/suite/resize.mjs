// Delad hörndragning och proportionell skalning för noder, bilder, block och kort i hela sviten.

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
export function computeResizedDimensions({
 startW,
 startH,
 dw,
 dh,
 minW = 112,
 maxW = 560,
 minH = 36,
 maxH = 360,
 axis = 'both',
 lockAspect = false,
 aspectRatio = null
}) {
 const clamp = (val, min, max) => Math.max(min, Math.min(max, Math.round(val)));
 const safeStartW = Math.max(1, Number(startW) || minW);
 const safeStartH = Math.max(1, Number(startH) || minH);

 if (axis === 'x') {
  const nextW = clamp(safeStartW + dw, minW, maxW);
  if (lockAspect) {
   const ratio = aspectRatio && Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : safeStartW / safeStartH;
   const nextH = clamp(nextW / ratio, minH, maxH);
   return {w: clamp(nextH * ratio, minW, maxW), h: nextH};
  }
  return {w: nextW, h: clamp(safeStartH, minH, maxH)};
 }

 if (axis === 'y') {
  const nextH = clamp(safeStartH + dh, minH, maxH);
  if (lockAspect) {
   const ratio = aspectRatio && Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : safeStartW / safeStartH;
   const nextW = clamp(nextH * ratio, minW, maxW);
   return {w: nextW, h: clamp(nextW / ratio, minH, maxH)};
  }
  return {w: clamp(safeStartW, minW, maxW), h: nextH};
 }

 if (lockAspect) {
  const ratio = aspectRatio && Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : safeStartW / safeStartH;
  const candWFromX = safeStartW + dw;
  const candWFromY = (safeStartH + dh) * ratio;
  const rawW = Math.abs(dw) >= Math.abs(dh * ratio) ? candWFromX : candWFromY;
  let nextW = clamp(rawW, minW, maxW);
  let nextH = clamp(nextW / ratio, minH, maxH);
  if (Math.abs(nextH * ratio - nextW) > 1.5) {
   nextW = clamp(nextH * ratio, minW, maxW);
   nextH = clamp(nextW / ratio, minH, maxH);
  }
  return {w: nextW, h: nextH};
 }

 return {
  w: clamp(safeStartW + dw, minW, maxW),
  h: clamp(safeStartH + dh, minH, maxH)
 };
}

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
export function startCornerResize({
 event,
 startW,
 startH,
 minW = 112,
 maxW = 560,
 minH = 36,
 maxH = 360,
 scale = 1,
 axis = 'both',
 lockAspect = false,
 aspectRatio = null,
 onPreview,
 onCommit
}) {
 event.preventDefault();
 event.stopPropagation();

 const sx = event.clientX;
 const sy = event.clientY;
 const safeScale = scale || 1;
 let curW = Math.round(startW);
 let curH = Math.round(startH);
 let changed = false;

 const onMove = ev => {
  const dw = (ev.clientX - sx) / safeScale;
  const dh = (ev.clientY - sy) / safeScale;
  const effectiveLock = Boolean(lockAspect) !== Boolean(ev.shiftKey);
  const {w: nextW, h: nextH} = computeResizedDimensions({
   startW,
   startH,
   dw,
   dh,
   minW,
   maxW,
   minH,
   maxH,
   axis,
   lockAspect: effectiveLock,
   aspectRatio
  });
  if (nextW !== curW || nextH !== curH) {
   curW = nextW;
   curH = nextH;
   changed = true;
   onPreview?.({w: curW, h: curH});
  }
 };

 const finish = () => {
  globalThis.removeEventListener('pointermove', onMove);
  globalThis.removeEventListener('pointerup', finish);
  globalThis.removeEventListener('pointercancel', finish);
  onCommit?.({w: curW, h: curH, changed});
 };

 globalThis.addEventListener('pointermove', onMove);
 globalThis.addEventListener('pointerup', finish);
 globalThis.addEventListener('pointercancel', finish);
}
