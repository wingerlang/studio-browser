// Händelser och mjuk in-place citatrotation för slide-baksidans datakällor i Concept | Deck (0 .innerHTML).

import {DECK_DATA_PRESETS, parseDataSourceContent} from '../dataSources.mjs';

function updateInPlaceQuoteDisplay(el, slide, items, nextIdx) {
 if (!items.length || !el.shell) return;
 if (!el._rotQuoteIdxBySlide) el._rotQuoteIdxBySlide = new Map();
 const safeIdx = ((nextIdx % items.length) + items.length) % items.length;
 el._rotQuoteIdxBySlide.set(slide.id, safeIdx);
 const wrap = el.shell.querySelector(`[data-rot-wrap="${slide.id}"]`);
 if (!wrap) return;
 const item = items[safeIdx] || {text: '', author: ''};
 const textNode = wrap.querySelector('[data-rot-text]');
 const authNode = wrap.querySelector('[data-rot-author]');
 if (textNode) el._setNodeHtml(textNode, el.rich(item.text || '', slide, 0));
 if (authNode) {
  if (item.author) {
   el._setNodeHtml(authNode, el.rich(item.author, slide, 0));
   if (authNode.firstChild?.nodeType === 3) authNode.firstChild.textContent = `— ${authNode.firstChild.textContent}`;
   else authNode.prepend?.('— ');
  } else {
   el._setNodeHtml(authNode, '');
  }
 }
 wrap.querySelectorAll('[data-rot-idx]').forEach(btn => {
  btn.classList.toggle('on', Number(btn.dataset.rotIdx) === safeIdx);
 });
}

function startRotatingQuoteTimer(el, slide) {
 clearInterval(el._rotTimer);
 el._rotTimer = null;
 if (!slide?.dataSourceId || el.flippedSlideId === slide.id) return;
 const ds = (el.doc?.dataSources || []).find(d => d.id === slide.dataSourceId);
 const dv = slide.dataView || {};
 if (!ds || dv.mode !== 'rotating-quote' || !dv.autoRotate || !(Number(dv.intervalSec) > 0)) return;
 if (el._rotPausedSlides?.has?.(slide.id)) return;
 const items = parseDataSourceContent(ds).items || [];
 if (items.length <= 1) return;
 const ms = Math.max(2000, Number(dv.intervalSec) * 1000);
 el._rotTimer = setInterval(() => {
  if (!el.isConnected || el.currentSlideId !== slide.id) {
   clearInterval(el._rotTimer);
   el._rotTimer = null;
   return;
  }
  const cur = Number(el._rotQuoteIdxBySlide?.get?.(slide.id)) || 0;
  updateInPlaceQuoteDisplay(el, slide, items, cur + 1);
 }, ms);
 el._rotTimer.unref?.();
}

export function wireSlideBackAndDataEvents(el, slide) {
 clearInterval(el._rotTimer);
 el._rotTimer = null;

 el.shell.querySelectorAll('[data-act="flip-slide"]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (!slide) return;
   el.flippedSlideId = el.flippedSlideId === slide.id ? null : slide.id;
   el._flipAnimSlideId = slide.id;
   el.render();
  })
 );

 if (slide && !el.flippedSlideId) {
  startRotatingQuoteTimer(el, slide);
  const ds = (el.doc?.dataSources || []).find(d => d.id === slide.dataSourceId);
  const items = ds ? parseDataSourceContent(ds).items || [] : [];
  el.shell.querySelectorAll('[data-rot-step]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const cur = Number(el._rotQuoteIdxBySlide?.get?.(slide.id)) || 0;
    updateInPlaceQuoteDisplay(el, slide, items, cur + Number(btn.dataset.rotStep || 1));
   })
  );
  el.shell.querySelectorAll('[data-rot-idx]').forEach(btn =>
   btn.addEventListener('click', e => {
    e.stopPropagation();
    updateInPlaceQuoteDisplay(el, slide, items, Number(btn.dataset.rotIdx || 0));
   })
  );
  el.shell.querySelector('[data-rot-pause]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (!el._rotPausedSlides) el._rotPausedSlides = new Set();
   if (el._rotPausedSlides.has(slide.id)) el._rotPausedSlides.delete(slide.id);
   else el._rotPausedSlides.add(slide.id);
   el.render();
  });
 }

 const backEl = el.shell.querySelector('[data-slide-back]');
 if (!backEl || !slide) return;

 const existingSources = Array.isArray(el.doc?.dataSources) ? el.doc.dataSources : [];
 let draftKind = existingSources.find(d => d.id === slide.dataSourceId)?.kind || 'quotes';
 let draftViewMode = slide.dataView?.mode || 'rotating-quote';
 const readInterval = () => {
  const sel = backEl.querySelector('[data-ds-interval]');
  return sel ? Number(sel.value) || 0 : Number(slide.dataView?.intervalSec ?? 6);
 };
 const readChartType = () => backEl.querySelector('[data-ds-chart-type]')?.value || slide.dataView?.chartType || 'bar';

 backEl.querySelector('[data-ds-select]')?.addEventListener('change', e => {
  const val = e.target.value;
  if (val === '__new__') {
   void el.op({
    type: 'deck.dataSource.upsert',
    name: `${slide.title || 'Ny'} data`,
    kind: draftKind,
    raw: DECK_DATA_PRESETS[draftKind] || '',
    bindSlideId: slide.id,
    dataView: {mode: draftViewMode, chartType: readChartType(), intervalSec: readInterval(), autoRotate: readInterval() > 0}
   });
  } else {
   const target = existingSources.find(d => d.id === val);
   if (!target) return;
   void el.op({
    type: 'slide.update',
    slideId: slide.id,
    patch: {
     dataSourceId: target.id,
     dataView: slide.dataView || {
      mode: target.kind === 'quotes' ? 'rotating-quote' : target.kind === 'table' ? 'table' : target.kind === 'metrics' ? 'chart' : 'bullets'
     }
    }
   });
  }
 });

 backEl.querySelectorAll('[data-ds-kind]').forEach(btn =>
  btn.addEventListener('click', () => {
   draftKind = btn.dataset.dsKind || 'list';
   backEl.querySelectorAll('[data-ds-kind]').forEach(b => b.classList.toggle('primary', b === btn));
  })
 );

 backEl.querySelector('[data-ds-preset]')?.addEventListener('click', () => {
  const ta = backEl.querySelector('[data-ds-raw]');
  if (!ta) return;
  ta.value = DECK_DATA_PRESETS[draftKind] || DECK_DATA_PRESETS.list;
  ta.dispatchEvent(new Event('input', {bubbles: true}));
 });

 backEl.querySelector('[data-ds-raw]')?.addEventListener('input', e => {
  const infoEl = backEl.querySelector('[data-ds-parsed-info]');
  if (!infoEl) return;
  const parsed = parseDataSourceContent({kind: draftKind, raw: e.target.value});
  infoEl.textContent = `${parsed.items.length} poster / ${parsed.rows.length} rader tolkade`;
 });

 backEl.querySelector('[data-ds-copy-token]')?.addEventListener('click', () => {
  const nameVal = backEl.querySelector('[data-ds-name]')?.value?.trim() || 'Data';
  const tok = `{{data:${nameVal}}}`;
  void globalThis.navigator?.clipboard?.writeText?.(tok);
  el.showToast?.(`Kopierade ${tok} — klistra in på valfri slide!`);
 });

 backEl.querySelectorAll('[data-ds-view-mode]').forEach(btn =>
  btn.addEventListener('click', () => {
   draftViewMode = btn.dataset.dsViewMode || 'none';
   backEl.querySelectorAll('[data-ds-view-mode]').forEach(b => b.classList.toggle('on', b === btn));
  })
 );

 const commitData = async flipBack => {
  const selId = backEl.querySelector('[data-ds-select]')?.value;
  const id = selId && selId !== '__new__' ? selId : slide.dataSourceId || undefined;
  const name = backEl.querySelector('[data-ds-name]')?.value?.trim() || slide.title || 'Slide-data';
  const raw = backEl.querySelector('[data-ds-raw]')?.value ?? '';
  const intervalSec = readInterval();
  if (flipBack) el.flippedSlideId = null;
  await el.op({
   type: 'deck.dataSource.upsert',
   ...(id ? {id} : {}),
   name,
   kind: draftKind,
   raw,
   bindSlideId: slide.id,
   dataView: {mode: draftViewMode, chartType: readChartType(), intervalSec, autoRotate: intervalSec > 0}
  });
 };

 backEl.querySelector('[data-ds-save]')?.addEventListener('click', () => void commitData(false));
 backEl.querySelector('[data-ds-save-flip]')?.addEventListener('click', () => void commitData(true));
 backEl.querySelector('[data-ds-delete]')?.addEventListener('click', () => {
  const id = backEl.querySelector('[data-ds-delete]')?.dataset?.dsDelete;
  if (!id) return;
  el.flippedSlideId = null;
  void el.op({type: 'deck.dataSource.delete', id});
 });
}
