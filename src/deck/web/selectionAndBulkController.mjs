// Selektion, person-chips, rumslig layout, överföring och bulk-bar för Concept | Deck (0 .innerHTML).

import {PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, rewritePersonViewsInText, textHasPersonChips} from '../../suite/conceptChips.mjs';
import {rewritePersonAvatarInText} from '../../suite/conceptChipsClassify.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import {
 computePackLayout,
 computeSpreadLayout,
 computeTidyLayout,
 deckStageBounds,
 nextTidyCycleMode,
 normalizeDeckPercentMoves,
 percentToPxItems
} from '../../suite/spatialLayout.mjs';
import {getThemePalette, renderBulkBarHtml, SUITE_PALETTE} from '../../suite/tokens.mjs';

export function slideToDeckTransferItem(el, slide) {
 if (!slide) return null;
 const lines =
  slide.layout === 'split'
   ? [
      slide.leftTitle ? `${slide.leftTitle}: ${slide.leftBody || ''}` : slide.leftBody,
      slide.rightTitle ? `${slide.rightTitle}: ${slide.rightBody || ''}` : slide.rightBody
     ]
   : String(slide.body || slide.subtitle || '')
      .split(/\r?\n/)
      .map(l => l.replace(/^\s*[-*•]\s*/, '').trim());
 return {
  kind: slide.layout === 'title' ? 'heading' : slide.layout === 'quote' ? 'quote' : 'bullets',
  title: slide.title || 'Slide',
  items: lines.filter(Boolean),
  color: slide.accent || '#a5d8ff',
  sourceTool: 'deck',
  sourceRoomId: el.roomId,
  sourceEntityId: slide.id
 };
}

export function sendDeckSlidesTo(el, targetTool, targetSlides) {
 const items = (targetSlides || []).map(s => slideToDeckTransferItem(el, s)).filter(Boolean);
 if (!items.length) return;
 el.dispatchEvent(
  new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   detail: {
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceLabel: items.length === 1 ? items[0].title : `${items.length} slides`,
    targetTool: targetTool || undefined,
    items,
    supportsLiveLink: true
   }
  })
 );
}

export function sendDeckBlocksTo(el, targetTool, slide, freeBlocks, layoutKeys) {
 if (!slide) return;
 const items = [];
 for (const fb of freeBlocks) {
  items.push({
   kind: fb.kind === 'image' ? 'image' : fb.kind === 'heading' || fb.kind === 'subheading' ? 'heading' : fb.kind === 'quote' ? 'quote' : 'note',
   title: fb.kind === 'heading' || fb.kind === 'subheading' ? fb.text || 'Rubrik' : slide.title || 'Block',
   text: fb.text || '',
   ...(fb.imageUrl ? {imageUrl: fb.imageUrl} : {}),
   color: fb.color || slide.accent || '#a5d8ff',
   sourceTool: 'deck',
   sourceRoomId: el.roomId,
   sourceEntityId: `${slide.id}:${fb.id}`
  });
 }
 for (const key of layoutKeys) {
  if (key === 'title') {
   items.push({
    kind: 'heading',
    title: slide.title || 'Rubrik',
    text: slide.title || '',
    color: slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: `${slide.id}:title`
   });
  } else if (key === 'subtitle') {
   items.push({
    kind: 'note',
    title: slide.title || 'Underrubrik',
    text: slide.subtitle || '',
    color: slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: `${slide.id}:subtitle`
   });
  } else if (key === 'left') {
   items.push({
    kind: 'note',
    title: slide.leftTitle || 'Vänster',
    text: slide.leftBody || '',
    color: slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: `${slide.id}:left`
   });
  } else if (key === 'right') {
   items.push({
    kind: 'note',
    title: slide.rightTitle || 'Höger',
    text: slide.rightBody || '',
    color: slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: `${slide.id}:right`
   });
  } else if (key === 'quote' || key === 'body') {
   const lines = String(slide.body || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   items.push({
    kind: slide.layout === 'quote' ? 'quote' : 'bullets',
    title: slide.title || 'Slide',
    text: slide.body || '',
    items: lines,
    color: slide.accent || '#a5d8ff',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: `${slide.id}:${key}`
   });
  }
 }
 if (!items.length) return;
 el.dispatchEvent(
  new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   detail: {sourceTool: 'deck', sourceRoomId: el.roomId, sourceLabel: `${items.length} block`, targetTool, items}
  })
 );
}

export function slideHasPersonChips(el, slide) {
 if (!slide) return false;
 const catalog = el._graphCatalog;
 for (const f of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes']) {
  if (textHasPersonChips(slide[f], {catalog})) return true;
 }
 if (Array.isArray(slide.freeBlocks) && slide.freeBlocks.some(fb => textHasPersonChips(fb?.text, {catalog}))) return true;
 if (Array.isArray(slide.kpis) && slide.kpis.some(k => textHasPersonChips(k?.value, {catalog}) || textHasPersonChips(k?.label, {catalog}))) return true;
 return false;
}

export function bulkRewriteDeckPersonViews(el, slides, viewMode) {
 if (!viewMode || !el.canInteractiveEdit) return;
 const catalog = el._graphCatalog;
 const rewrite =
  viewMode === 'hide-avatar' || viewMode === 'show-avatar'
   ? txt => rewritePersonAvatarInText(txt, viewMode === 'hide-avatar', {catalog})
   : txt => rewritePersonViewsInText(txt, viewMode, {catalog});
 const ops = [];
 for (const slide of slides) {
  const patch = {};
  for (const f of ['title', 'subtitle', 'body', 'leftTitle', 'leftBody', 'rightTitle', 'rightBody', 'quoteAuthor', 'notes']) {
   if (typeof slide[f] !== 'string' || !slide[f]) continue;
   const nextVal = rewrite(slide[f]);
   if (nextVal !== slide[f]) patch[f] = nextVal;
  }
  if (Array.isArray(slide.kpis)) {
   let kpisChanged = false;
   const nextKpis = slide.kpis.map(k => {
    if (!k) return k;
    let changed = false;
    const nextK = {...k};
    for (const kf of ['value', 'label']) {
     if (typeof k[kf] === 'string' && k[kf]) {
      const nv = rewrite(k[kf]);
      if (nv !== k[kf]) {
       nextK[kf] = nv;
       changed = true;
      }
     }
    }
    if (changed) kpisChanged = true;
    return nextK;
   });
   if (kpisChanged) patch.kpis = nextKpis;
  }
  if (Object.keys(patch).length > 0) ops.push({type: 'slide.update', slideId: slide.id, patch});
  if (Array.isArray(slide.freeBlocks)) {
   for (const fb of slide.freeBlocks) {
    if (typeof fb?.text !== 'string' || !fb.text) continue;
    const nextFbText = rewrite(fb.text);
    if (nextFbText !== fb.text) ops.push({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: nextFbText}});
   }
  }
 }
 if (!ops.length) return;
 void el.commitDeckBatchOps(ops, 'Byt visningsläge på personer');
}

export function blockListHasPersonChips(el, slide, freeBlocks, layoutKeys) {
 const catalog = el._graphCatalog;
 if (freeBlocks.some(fb => textHasPersonChips(fb?.text, {catalog}))) return true;
 for (const key of layoutKeys) {
  for (const f of el.layoutBlockFields(key)) {
   if (textHasPersonChips(slide?.[f], {catalog})) return true;
  }
  if (key === 'body' && Array.isArray(slide?.kpis)) {
   if (slide.kpis.some(k => textHasPersonChips(k?.value, {catalog}) || textHasPersonChips(k?.label, {catalog}))) return true;
  }
 }
 return false;
}

export function bulkRewriteBlockPersonViews(el, slide, freeBlocks, layoutKeys, viewMode) {
 if (!slide || !viewMode || !el.canInteractiveEdit) return;
 const catalog = el._graphCatalog;
 const ops = [];
 const patch = {};
 for (const key of layoutKeys) {
  for (const f of el.layoutBlockFields(key)) {
   if (typeof slide[f] !== 'string' || !slide[f]) continue;
   const nextVal = rewritePersonViewsInText(slide[f], viewMode, {catalog});
   if (nextVal !== slide[f]) patch[f] = nextVal;
  }
  if (key === 'body' && Array.isArray(slide.kpis)) {
   let kpisChanged = false;
   const nextKpis = slide.kpis.map(k => {
    if (!k) return k;
    let changed = false;
    const nextK = {...k};
    for (const kf of ['value', 'label']) {
     if (typeof k[kf] === 'string' && k[kf]) {
      const nv = rewritePersonViewsInText(k[kf], viewMode, {catalog});
      if (nv !== k[kf]) {
       nextK[kf] = nv;
       changed = true;
      }
     }
    }
    if (changed) kpisChanged = true;
    return nextK;
   });
   if (kpisChanged) patch.kpis = nextKpis;
  }
 }
 if (Object.keys(patch).length > 0) ops.push({type: 'slide.update', slideId: slide.id, patch});
 for (const fb of freeBlocks) {
  if (typeof fb?.text !== 'string' || !fb.text) continue;
  const nextFbText = rewritePersonViewsInText(fb.text, viewMode, {catalog});
  if (nextFbText !== fb.text) ops.push({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {text: nextFbText}});
 }
 if (!ops.length) return;
 void el.commitDeckBatchOps(ops, 'Byt visningsläge på personer');
}

export async function runDeckSpatialLayout(el, action, blocks) {
 const slide = el.currentSlide;
 if (!slide || !el.canInteractiveEdit) return false;
 const targets = (Array.isArray(blocks) ? blocks : []).filter(Boolean);
 if (targets.length < 2) return false;

 const stageRect = el.getDeckStageRect();
 const freeWithDims = targets.map((fb, idx) => {
  const node = el.shell?.querySelector?.(`[data-free-block="${fb.id}"]`);
  const r = node?.getBoundingClientRect?.();
  const w = r?.width > 0 ? r.width : Number(fb.w) > 0 ? Number(fb.w) : 200;
  const h = r?.height > 0 ? r.height : Number(fb.h) > 0 ? Number(fb.h) : 120;
  return {...fb, w, h, index: idx};
 });

 const itemsPx = percentToPxItems(freeWithDims, stageRect);
 const bounds = deckStageBounds(stageRect);
 let movesPx = [];
 if (action === 'bulk-tidy') {
  const selSig = `${slide.id}:${targets
   .map(b => b.id)
   .sort()
   .join(',')}`;
  if (el._lastTidySelSig !== selSig) {
   el._lastTidyMode = null;
   el._lastTidySelSig = selSig;
  }
  const requestedMode = el._lastTidyMode ? nextTidyCycleMode(el._lastTidyMode) : 'auto';
  const tidyRes = computeTidyLayout(itemsPx, {mode: requestedMode, bounds, gap: 16});
  el._lastTidyMode = tidyRes.mode;
  movesPx = tidyRes.moves;
 } else if (action === 'bulk-pack') {
  el._lastTidyMode = null;
  movesPx = computePackLayout(itemsPx, {bounds, gap: 12});
 } else if (action === 'bulk-spread') {
  el._lastTidyMode = null;
  movesPx = computeSpreadLayout(itemsPx, {bounds, gap: 22});
 } else {
  return false;
 }

 const origById = new Map(targets.map(b => [b.id, b]));
 const pctMoves = normalizeDeckPercentMoves(itemsPx, movesPx, stageRect);
 const freeBlockPatches = pctMoves.filter(m => {
  const orig = origById.get(m.id);
  return orig && (Math.abs(orig.x - m.x) >= 0.05 || Math.abs(orig.y - m.y) >= 0.05);
 });
 if (!freeBlockPatches.length) return false;

 clearTimeout(el._layoutAnimTimer);
 const res = await el.op({type: 'slide.moveBlocks', slideId: slide.id, freeBlockPatches});
 if (res?.ok === false) return false;

 const movedEls = [];
 for (const patch of freeBlockPatches) {
  const node = el.shell?.querySelector?.(`[data-free-block="${patch.id}"]`);
  const orig = origById.get(patch.id);
  if (!node || !orig || node.classList?.contains?.('dragging')) continue;
  node.style.left = `${orig.x}%`;
  node.style.top = `${orig.y}%`;
  void node.offsetWidth;
  node.classList.add('suite-layout-animating');
  node.style.left = `${patch.x}%`;
  node.style.top = `${patch.y}%`;
  movedEls.push(node);
 }
 if (movedEls.length) {
  el._layoutAnimTimer = setTimeout(() => {
   el._layoutAnimTimer = null;
   for (const node of movedEls) node.classList?.remove?.('suite-layout-animating');
  }, 190);
 }
 return true;
}

export function updateDeckBulkBar(el, wrap) {
 const slide = el.currentSlide;
 const freeBlocks = Array.isArray(slide?.freeBlocks) ? slide.freeBlocks : [];
 const freeById = new Map(freeBlocks.map(b => [b.id, b]));
 const validBlockTokens = slide
  ? [...el.selectedBlockIds].filter(tok => {
     if (tok.startsWith('free:')) return freeById.has(tok.slice(5));
     if (tok.startsWith('block:')) {
      const k = tok.slice(6);
      return Boolean(el.shell.querySelector(`[data-drag-block="${k}"]`) || el.layoutBlockFields(k).length > 0);
     }
     return false;
    })
  : [];

 if (validBlockTokens.length >= 2 && !el.presenting) {
  const selectedFree = validBlockTokens
   .filter(t => t.startsWith('free:'))
   .map(t => freeById.get(t.slice(5)))
   .filter(Boolean);
  const selectedLayoutKeys = validBlockTokens.filter(t => t.startsWith('block:')).map(t => t.slice(6));
  const hasPersons = el.canInteractiveEdit && blockListHasPersonChips(el, slide, selectedFree, selectedLayoutKeys);
  const personSelectHtml = hasPersons
   ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade block"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
   : '';
  const palette = el.canInteractiveEdit && selectedFree.length > 0 ? getThemePalette(el.activeThemeId()) || SUITE_PALETTE : [];
  const actions = [
   ...(el.canInteractiveEdit && selectedFree.length >= 2
    ? [
       {id: 'bulk-tidy', label: 'Strukturera', title: 'Ordna markerade block i rad, kolumn eller rutnät (klicka igen för att växla)'},
       {id: 'bulk-pack', label: 'Fös ihop', title: 'Fös ihop markerade block utan överlapp'},
       {id: 'bulk-spread', label: 'Separera', title: 'Separera överlappande eller trånga block'}
      ]
    : []),
   ...(el.canInteractiveEdit && selectedFree.length > 0
    ? [
       {id: 'dup', label: 'Duplicera', title: 'Duplicera markerade block (Ctrl+D)'},
       {id: 'forward', label: 'Framåt', title: 'Flytta markerade block framåt'},
       {id: 'backward', label: 'Bakåt', title: 'Flytta markerade block bakåt'}
      ]
    : []),
   {id: 'to-board', label: 'Skicka -> Board', title: 'Skicka markerade block till Board'},
   {id: 'to-notes', label: 'Skicka -> Notes', title: 'Skicka markerade block till Notes'},
   ...(el.canInteractiveEdit && selectedFree.length > 0 ? [{id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade block (Del)'}] : [])
  ];
  wrap.hidden = false;
  el._setNodeHtml(
   wrap,
   `<div class="suite-bulk-bar">${renderBulkBarHtml({count: validBlockTokens.length, unitLabel: 'block markerade', palette, actions})}${personSelectHtml}</div>`
  );
  wrap.onchange = e => {
   const sel = e.target.closest('[data-bulk-person-view]');
   if (!sel) return;
   e.stopPropagation();
   const viewMode = sel.value;
   sel.value = '';
   if (viewMode) bulkRewriteBlockPersonViews(el, slide, selectedFree, selectedLayoutKeys, viewMode);
  };
  wrap.onclick = e => {
   e.stopPropagation();
   const swatch = e.target.closest('[data-bulk-color]');
   if (swatch && el.canInteractiveEdit && selectedFree.length > 0) {
    const color = swatch.dataset.bulkColor;
    void el.commitDeckBatchOps(
     selectedFree.map(fb => ({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: fb.id, patch: {color}})),
     'Färga markerade block'
    );
    return;
   }
   const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
   if (!act) return;
   if (act === 'clear') {
    el.selectedBlockIds = new Set();
    el.activeFreeBlockId = null;
    el.syncBlockSelectionClasses();
    el.renderBulkBar();
   } else if ((act === 'bulk-tidy' || act === 'bulk-pack' || act === 'bulk-spread') && el.canInteractiveEdit && selectedFree.length >= 2) {
    void el.runDeckSpatialLayout(act, selectedFree);
   } else if (act === 'dup' && el.canInteractiveEdit) {
    void el.duplicateSelectedFreeBlocks();
   } else if ((act === 'forward' || act === 'backward') && el.canInteractiveEdit && selectedFree.length > 0) {
    void el.op({type: 'slide.reorderFreeBlock', slideId: slide.id, blockIds: selectedFree.map(b => b.id), action: act});
   } else if (act === 'to-board') {
    sendDeckBlocksTo(el, 'whiteboard', slide, selectedFree, selectedLayoutKeys);
   } else if (act === 'to-notes') {
    sendDeckBlocksTo(el, 'notes', slide, selectedFree, selectedLayoutKeys);
   } else if (act === 'delete' && el.canInteractiveEdit) {
    void el.deleteSelectedFreeBlocks();
   }
  };
  return;
 }

 const slides = el.doc.slides || [];
 const ids = [...el.selectedIds].filter(id => slides.some(s => s.id === id));
 if (ids.length < 2 || el.presenting) {
  wrap.hidden = true;
  el._setNodeHtml(wrap, '');
  return;
 }
 const selectedSlides = ids.map(id => slides.find(s => s.id === id)).filter(Boolean);
 const hasPersons = el.canInteractiveEdit && selectedSlides.some(s => slideHasPersonChips(el, s));
 const personSelectHtml = hasPersons
  ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade slides"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}<option value="hide-avatar">Utan initialer</option><option value="show-avatar">Med initialer</option></select>`
  : '';
 const actions = [
  ...(el.canInteractiveEdit ? [{id: 'dup', label: 'Duplicera', title: 'Duplicera markerade slides'}] : []),
  {id: 'to-board', label: '-> Board', title: 'Skicka markerade slides till Board'},
  ...(el.isAdmin && slides.length - ids.length >= 1 ? [{id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade slides'}] : [])
 ];
 wrap.hidden = false;
 el._setNodeHtml(
  wrap,
  `<div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'slides markerade', actions})}${personSelectHtml}</div>`
 );
 wrap.onchange = e => {
  const sel = e.target.closest('[data-bulk-person-view]');
  if (!sel) return;
  e.stopPropagation();
  const viewMode = sel.value;
  sel.value = '';
  if (viewMode) bulkRewriteDeckPersonViews(el, selectedSlides, viewMode);
 };
 wrap.onclick = e => {
  e.stopPropagation();
  const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
  if (!act) return;
  if (act === 'clear') {
   el.selectedIds = new Set();
   el.render();
  } else if (act === 'dup' && el.canInteractiveEdit) {
   for (const s of selectedSlides) {
    el.op({type: 'slide.add', afterId: s.id, slide: {...structuredClone(s), id: undefined, liveRef: undefined, title: `${s.title} (kopia)`}});
   }
   el.selectedIds = new Set();
  } else if (act === 'to-board') {
   el.sendSlidesTo('whiteboard', selectedSlides);
  } else if (act === 'delete' && el.isAdmin) {
   el.selectedIds = new Set();
   for (const id of ids) if ((el.doc?.slides?.length ?? 0) > 1) el.op({type: 'slide.delete', slideId: id});
  }
 };
}
