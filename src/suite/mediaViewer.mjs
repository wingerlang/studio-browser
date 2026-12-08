// Gemensam zoombar lightbox-visare för bilder, diagram och objekt i hela Concept-sviten.

import {escHtml, sanitizeImageUrl} from '../core/sanitize.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const esc = escHtml;

function isSafeMediaHref(url) {
 const s = String(url || '').trim();
 return /^(?:https?:\/\/|\/|data:image\/)/i.test(s);
}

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
export function openMediaViewer(mountHost, {src = '', svgHtml = '', title = '', caption = '', alt = '', allowDownload = true} = {}) {
 const doc = globalThis.document;
 if (!doc) return {close: () => {}, setZoom: () => {}};
 const target = mountHost && typeof mountHost.append === 'function' ? mountHost : doc.body;
 if (!target) return {close: () => {}, setZoom: () => {}};

 target.querySelectorAll?.('.suite-mv-backdrop')?.forEach(el => {
  removeSuiteOverlay(el);
  el.remove();
 });

 const safeSrc = isSafeMediaHref(src) ? String(src).trim() : '';
 const hasSvg = Boolean(svgHtml && typeof svgHtml === 'string');
 if (!safeSrc && !hasSvg) return {close: () => {}, setZoom: () => {}};

 const backdrop = doc.createElement('div');
 backdrop.className = 'suite-mv-backdrop';
 syncOverlayThemeMode(backdrop, mountHost);
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', title || 'Förstorad bild');

 const safeTitle = esc(title || (hasSvg ? 'Förstorat diagram' : 'Förstorad bild'));
 const safeCaption = caption ? esc(caption) : '';
 const canOpenOriginal = Boolean(allowDownload && safeSrc && !safeSrc.startsWith('data:'));

 backdrop.innerHTML = `
  <div class="suite-mv-dialog" data-mv-dialog>
   <header class="suite-mv-head">
    <strong class="suite-mv-title">${safeTitle}</strong>
    <div class="suite-mv-tools" role="group" aria-label="Zoomkontroller">
     <button type="button" class="suite-mv-btn" data-mv-zoom="out" title="Zooma ut">−</button>
     <button type="button" class="suite-mv-btn suite-mv-pct" data-mv-zoom="reset" title="Återställ till 100%">100%</button>
     <button type="button" class="suite-mv-btn" data-mv-zoom="in" title="Zooma in">+</button>
     <button type="button" class="suite-mv-btn" data-mv-zoom="fit" title="Anpassa till skärm">Anpassa</button>
     ${canOpenOriginal ? `<a class="suite-mv-btn" href="${esc(safeSrc)}" target="_blank" rel="noopener noreferrer" title="Öppna original i ny flik">↗</a>` : ''}
     <button type="button" class="suite-mv-btn suite-mv-close" data-mv-close aria-label="Stäng förhandsvisning" title="Stäng (Esc)">×</button>
    </div>
   </header>
   <div class="suite-mv-stage" data-mv-stage>
    <div class="suite-mv-canvas" data-mv-canvas>
     ${
      hasSvg
       ? `<div class="suite-mv-svg">${svgHtml}</div>`
       : `<img class="suite-mv-img" src="${esc(safeSrc)}" alt="${esc(alt || title || 'Förstorad bild')}" draggable="false">`
     }
    </div>
   </div>
   ${safeCaption ? `<footer class="suite-mv-caption">${safeCaption}</footer>` : ''}
  </div>
 `;

 target.append(backdrop);

 const dialog = backdrop.querySelector('[data-mv-dialog]');
 const stage = backdrop.querySelector('[data-mv-stage]');
 const canvas = /** @type {HTMLElement | null} */ (backdrop.querySelector('[data-mv-canvas]'));
 const pctBtn = backdrop.querySelector('[data-mv-zoom="reset"]');

 let zoom = 1;
 let panX = 0;
 let panY = 0;
 let closed = false;

 const syncTransform = () => {
  if (zoom <= 1) {
   panX = 0;
   panY = 0;
  }
  if (canvas) {
   canvas.style.transform = `translate(${Math.round(panX)}px, ${Math.round(panY)}px) scale(${zoom})`;
  }
  if (pctBtn) {
   pctBtn.textContent = `${Math.round(zoom * 100)}%`;
  }
  if (stage) {
   stage.classList.toggle('is-zoomed', zoom > 1);
  }
 };

 const setZoom = nextZoom => {
  const clamped = Math.max(0.5, Math.min(4, Math.round(Number(nextZoom) * 100) / 100 || 1));
  zoom = clamped;
  syncTransform();
  return zoom;
 };

 const onKeyDown = e => {
  if (closed) return;
  if (backdrop.isConnected === false) return close();
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  } else if (e.key === '+' || e.key === '=') {
   e.preventDefault();
   setZoom(zoom + 0.25);
  } else if (e.key === '-' || e.key === '_') {
   e.preventDefault();
   setZoom(zoom - 0.25);
  } else if (e.key === '0') {
   e.preventDefault();
   setZoom(1);
  }
 };

 function close() {
  if (closed) return;
  closed = true;
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
 }

 pushSuiteOverlay({el: backdrop, kind: 'media-viewer', close});
 globalThis.addEventListener?.('keydown', onKeyDown, true);

 backdrop.addEventListener('click', e => {
  if (e.target === backdrop) close();
 });
 dialog?.addEventListener('click', e => e.stopPropagation());
 backdrop.querySelector('[data-mv-close]')?.addEventListener('click', () => close());

 backdrop.querySelectorAll('[data-mv-zoom]').forEach(btn => {
  btn.addEventListener('click', () => {
   const mode = btn instanceof HTMLElement ? btn.dataset.mvZoom : '';
   if (mode === 'in') setZoom(zoom + 0.25);
   else if (mode === 'out') setZoom(zoom - 0.25);
   else {
    panX = 0;
    panY = 0;
    setZoom(1);
   }
  });
 });

 stage?.addEventListener(
  'wheel',
  e => {
   e.preventDefault();
   const delta = /** @type {WheelEvent} */ (e).deltaY < 0 ? 0.2 : -0.2;
   setZoom(zoom + delta);
  },
  {passive: false}
 );

 stage?.addEventListener('dblclick', e => {
  e.preventDefault();
  if (zoom > 1.05) {
   panX = 0;
   panY = 0;
   setZoom(1);
  } else {
   setZoom(2);
  }
 });

 let panDrag = null;
 stage?.addEventListener('pointerdown', e => {
  const pe = /** @type {PointerEvent} */ (e);
  if (pe.button !== 0 || zoom <= 1) return;
  pe.preventDefault();
  panDrag = {sx: pe.clientX, sy: pe.clientY, ox: panX, oy: panY};
  stage.classList.add('is-panning');
  const onMove = mv => {
   if (!panDrag) return;
   const mve = /** @type {PointerEvent} */ (mv);
   panX = panDrag.ox + (mve.clientX - panDrag.sx);
   panY = panDrag.oy + (mve.clientY - panDrag.sy);
   syncTransform();
  };
  const onUp = () => {
   panDrag = null;
   stage.classList.remove('is-panning');
   globalThis.removeEventListener?.('pointermove', onMove);
   globalThis.removeEventListener?.('pointerup', onUp);
   globalThis.removeEventListener?.('pointercancel', onUp);
  };
  globalThis.addEventListener?.('pointermove', onMove);
  globalThis.addEventListener?.('pointerup', onUp);
  globalThis.addEventListener?.('pointercancel', onUp);
 });

 syncTransform();
 /** @type {HTMLElement | null} */ (backdrop.querySelector('[data-mv-close]'))?.focus?.();
 return {close, setZoom};
}
