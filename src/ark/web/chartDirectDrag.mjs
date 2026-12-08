// UI-kontroll för direkt grafdragning ("Dra i kurvan") i Concept | Ark.
// Använder SVG-attributuppdatering in-place under drag (ingen full omladdning) och committar exakt 1 op vid släpp.

import {computeChartDragUpdate, pixelToChartValue, resolveChartPointEditTarget} from '../chartDrag.mjs';

function fmtSv(n) {
 if (typeof n !== 'number' || !Number.isFinite(n)) return String(n ?? '');
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(n).replace(/\u00a0/g, ' ');
}

function readPlotMeta(svg) {
 const ds = svg?.dataset || {};
 return {
  chartType: ds.chartType || 'bar',
  padL: Number(ds.plotPadL) || 48,
  padT: Number(ds.plotPadT) || 18,
  plotW: Math.max(1, Number(ds.plotW) || 200),
  plotH: Math.max(1, Number(ds.plotH) || 120),
  min: Number(ds.plotMin) || 0,
  max: Number(ds.plotMax) || 100,
  svgW: Math.max(1, Number(ds.svgW) || 440),
  svgH: Math.max(1, Number(ds.svgH) || 220)
 };
}

function captureOrigAttrs(el, chartType) {
 const attrs = {};
 if (el.tagName?.toLowerCase() === 'rect') {
  attrs.x = el.getAttribute('x');
  attrs.y = el.getAttribute('y');
  attrs.width = el.getAttribute('width');
  attrs.height = el.getAttribute('height');
 } else if (el.tagName?.toLowerCase() === 'circle') {
  attrs.cy = el.getAttribute('cy');
  const prev = el.previousElementSibling;
  if (prev?.tagName?.toLowerCase() === 'circle') attrs.prevCy = prev.getAttribute('cy');
 }
 attrs.chartType = chartType;
 return attrs;
}

function restoreOrigAttrs(el, attrs) {
 if (!el || !attrs) return;
 if (el.tagName?.toLowerCase() === 'rect') {
  if (attrs.x !== null) el.setAttribute('x', attrs.x);
  if (attrs.y !== null) el.setAttribute('y', attrs.y);
  if (attrs.width !== null) el.setAttribute('width', attrs.width);
  if (attrs.height !== null) el.setAttribute('height', attrs.height);
 } else if (el.tagName?.toLowerCase() === 'circle') {
  if (attrs.cy !== null) el.setAttribute('cy', attrs.cy);
  const prev = el.previousElementSibling;
  if (prev?.tagName?.toLowerCase() === 'circle' && attrs.prevCy !== undefined && attrs.prevCy !== null) {
   prev.setAttribute('cy', attrs.prevCy);
  }
 }
}

function updatePointVisualInPlace(el, meta, val) {
 const span = meta.max === meta.min ? Math.max(1, Math.abs(meta.max) || 1) : meta.max - meta.min;
 if (meta.chartType === 'hbar' && el.tagName?.toLowerCase() === 'rect') {
  const w = Math.max(2, Math.min(meta.plotW * 1.2, (Math.max(0, val) / span) * meta.plotW));
  el.setAttribute('width', w.toFixed(1));
  return;
 }
 const yFor = v => meta.padT + ((meta.max - v) / span) * meta.plotH;
 const vy = Math.max(4, Math.min(meta.svgH - 8, yFor(val)));
 if (meta.chartType === 'bar' && el.tagName?.toLowerCase() === 'rect') {
  const zeroY = Math.max(meta.padT, Math.min(meta.padT + meta.plotH, yFor(0)));
  const topY = Math.min(vy, zeroY);
  const h = Math.max(2, Math.abs(vy - zeroY));
  el.setAttribute('y', topY.toFixed(1));
  el.setAttribute('height', h.toFixed(1));
  return;
 }
 if (el.tagName?.toLowerCase() === 'circle') {
  el.setAttribute('cy', vy.toFixed(1));
  const prev = el.previousElementSibling;
  if (prev?.tagName?.toLowerCase() === 'circle') {
   prev.setAttribute('cy', vy.toFixed(1));
  }
 }
}

/**
 * Kopplar pekardragning på diagrammets datapunkter utan att ersätta SVG-trädet under pågående rörelse.
 * @param {{ shell?: HTMLElement | null, getDoc?: () => unknown, getSheetId?: () => string | null, canEdit?: () => boolean, onCommitOp?: (op: Record<string, unknown>, summary: string) => void, onNotify?: (msg: string) => void, onSuppressClick?: () => void }} [opts]
 */
export function wireChartDirectDrag({shell, getDoc, getSheetId, canEdit, onCommitOp, onNotify, onSuppressClick} = {}) {
 if (!shell) return;

 const pts = shell.querySelectorAll('[data-chart-body] .a-chart-drag-pt');
 if (!pts.length) return;

 pts.forEach(pt => {
  pt.addEventListener('pointerdown', ev => {
   const e = /** @type {PointerEvent} */ (ev);
   if (e.button !== 0 || (canEdit && !canEdit())) return;
   const doc = getDoc?.();
   const sheetId = getSheetId?.();
   const ptKey = pt.getAttribute('data-pt-key') || '';
   const svg = pt.closest('svg');
   if (!doc || !sheetId || !ptKey || !svg) return;

   e.preventDefault();
   e.stopPropagation();

   const targetInfo = resolveChartPointEditTarget(doc, sheetId, ptKey);
   if (!targetInfo.editable) {
    onNotify?.(targetInfo.reason || 'Datapunkten kan inte ändras direkt.');
    return;
   }

   const meta = readPlotMeta(svg);
   const origAttrs = captureOrigAttrs(pt, meta.chartType);
   const label = pt.getAttribute('data-pt-label') || ptKey;
   const seriesName = pt.getAttribute('data-pt-series-name') || '';
   const startX = e.clientX;
   const startY = e.clientY;
   let dragging = false;
   let hudEl = null;
   let lastResult = null;
   let lastTargetVal = Number(pt.getAttribute('data-pt-val')) || 0;

   const ensureHud = () => {
    if (hudEl) return hudEl;
    hudEl = document.createElement('div');
    hudEl.className = 'a-chart-drag-hud';
    shell.append(hudEl);
    return hudEl;
   };

   const positionHud = (clientX, clientY, text, isErr = false) => {
    const hud = ensureHud();
    const shellRect = shell.getBoundingClientRect();
    hud.classList.toggle('is-err', Boolean(isErr));
    hud.textContent = text;
    hud.style.left = `${Math.round(clientX - shellRect.left + 12)}px`;
    hud.style.top = `${Math.round(clientY - shellRect.top - 28)}px`;
   };

   const cleanup = () => {
    globalThis.removeEventListener('pointermove', onMove, true);
    globalThis.removeEventListener('pointerup', onUp, true);
    globalThis.removeEventListener('keydown', onKey, true);
    pt.classList.remove('is-dragging');
    hudEl?.remove();
    hudEl = null;
   };

   const onMove = ev => {
    const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
    if (!dragging && dist < 3) return;
    if (!dragging) {
     dragging = true;
     pt.classList.add('is-dragging');
    }

    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const localX = ((ev.clientX - rect.left) / rect.width) * meta.svgW;
    const localY = ((ev.clientY - rect.top) / rect.height) * meta.svgH;

    const nextTargetVal = pixelToChartValue({
     chartType: meta.chartType,
     localX,
     localY,
     plotMeta: meta,
     fine: Boolean(ev.shiftKey)
    });
    lastTargetVal = nextTargetVal;

    const upd = computeChartDragUpdate(doc, sheetId, targetInfo, nextTargetVal, {maxTimeMs: 40});
    if (upd.ok) {
     lastResult = upd;
     updatePointVisualInPlace(pt, meta, upd.achievedTarget ?? nextTargetVal);
     const hudText =
      upd.mode === 'goalseek'
       ? `${label}${seriesName ? ` · ${seriesName}` : ''} → ${fmtSv(upd.achievedTarget)} (löser ${upd.driverKey} = ${fmtSv(upd.solvedInput)})`
       : `${label}${seriesName ? ` · ${seriesName}` : ''}: ${fmtSv(upd.solvedInput)}`;
     positionHud(ev.clientX, ev.clientY, hudText, false);
    } else {
     positionHud(ev.clientX, ev.clientY, upd.error || 'Ingen exakt lösning i intervallet', true);
    }
   };

   const onKey = ev => {
    if (ev.key === 'Escape') {
     ev.preventDefault();
     ev.stopPropagation();
     restoreOrigAttrs(pt, origAttrs);
     cleanup();
     if (dragging) onSuppressClick?.();
    }
   };

   const onUp = () => {
    cleanup();
    if (!dragging) return;
    onSuppressClick?.();
    if (lastResult?.ok && lastResult?.op) {
     const msg =
      lastResult.mode === 'goalseek'
       ? `Grafdragning: ${lastResult.targetKey} → ${fmtSv(lastTargetVal)} via ${lastResult.driverKey} = ${fmtSv(lastResult.solvedInput)} (Ctrl+Z ångrar)`
       : `Grafdragning: ${lastResult.driverKey} = ${fmtSv(lastResult.solvedInput)} (Ctrl+Z ångrar)`;
     onCommitOp?.(lastResult.op, msg);
    } else {
     restoreOrigAttrs(pt, origAttrs);
     onNotify?.('Kunde inte justera datapunkten till önskat värde.');
    }
   };

   globalThis.addEventListener('pointermove', onMove, true);
   globalThis.addEventListener('pointerup', onUp, true);
   globalThis.addEventListener('keydown', onKey, true);
  });
 });
}
