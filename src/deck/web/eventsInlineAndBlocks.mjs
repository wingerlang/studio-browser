// Inline-textredigering, KPI-redigering och friblockskontroller för Concept | Deck (0 .innerHTML).

import {createCrdtText} from '../../realtime/textCrdt.mjs';
import {serializeRichEditable} from '../../suite/conceptChips.mjs';
import {pushClipboardEntry} from '../../suite/clipboardHistory.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {startCornerResize} from '../../suite/resize.mjs';

function wireInlineTextAndKpis(el, slide, curIdx, handleCommitShortcut) {
 el.shell.querySelectorAll('[data-inline-field]').forEach(node => {
  attachRefPicker(node, el.buildDeckInlinePickerOptions(slide));
  node.addEventListener('focus', () => {
   const field = node.dataset.inlineField;
   if (field && el.rt?.crdt && slide?.id) {
    const crdtKey = `${slide.id}:${field}`;
    let crdt = el._crdtMap.get(crdtKey);
    if (!crdt) {
     crdt = createCrdtText({clientId: el.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
     el._crdtMap.set(crdtKey, crdt);
    }
    el.rt.crdt(crdtKey, {op: 'sync', vector: crdt.getStateVector(), baseText: slide[field] ?? ''});
   }
  });
  node.addEventListener('input', () => {
   const field = node.dataset.inlineField;
   if (!field || !el.rt?.crdt || !slide?.id) return;
   const crdtKey = `${slide.id}:${field}`;
   let crdt = el._crdtMap.get(crdtKey);
   if (!crdt) {
    crdt = createCrdtText({clientId: el.me?.id || `dk_${Math.random().toString(36).slice(2, 7)}`, initialText: slide[field] ?? ''});
    el._crdtMap.set(crdtKey, crdt);
   }
   const {changed, ops} = crdt.applyDiff(serializeRichEditable(node));
   if (changed && ops.length) {
    slide[field] = crdt.toString();
    el.rt.crdt(crdtKey, {op: 'update', ops});
   }
  });
  node.addEventListener('blur', () => {
   if (el.root.querySelector('.suite-ref-popover')) return;
   const field = node.dataset.inlineField;
   const val = serializeRichEditable(node).trim();
   if (val !== (slide[field] ?? '')) el.op({type: 'slide.update', slideId: slide.id, patch: {[field]: val}});
   else el._setNodeHtml(node, el.rich(val, slide, curIdx));
  });
  node.addEventListener('keydown', e => {
   if (handleCommitShortcut(node, e)) return;
   if (el.root.querySelector('.suite-ref-popover')) return;
   if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    node.dataset.inlineField !== 'body' &&
    node.dataset.inlineField !== 'leftBody' &&
    node.dataset.inlineField !== 'rightBody'
   ) {
    e.preventDefault();
    node.blur();
   }
  });
 });

 el.shell.querySelectorAll('[data-inline-bullet]').forEach(node => {
  attachRefPicker(node, el.buildDeckInlinePickerOptions(slide));
  node.addEventListener('blur', () => {
   if (el.root.querySelector('.suite-ref-popover')) return;
   const idx = Number(node.dataset.inlineBullet);
   const lines = String(slide.body || '')
    .split('\n')
    .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
   const nextVal = serializeRichEditable(node).trim();
   if (nextVal) lines[idx] = nextVal;
   else lines.splice(idx, 1);
   const nextBody = lines.map(l => `- ${l}`).join('\n');
   if (nextBody !== slide.body) el.op({type: 'slide.update', slideId: slide.id, patch: {body: nextBody}});
  });
  node.addEventListener('keydown', e => {
   if (handleCommitShortcut(node, e)) return;
   if (el.root.querySelector('.suite-ref-popover')) return;
   if (e.key === 'Enter') {
    e.preventDefault();
    node.blur();
   }
  });
 });

 el.shell.querySelectorAll('[data-toc-edit-slide]').forEach(node => {
  node.addEventListener('click', e => e.stopPropagation());
  node.addEventListener('blur', () => {
   const targetSlideId = node.dataset.tocEditSlide;
   const val = node.textContent.trim();
   if (targetSlideId && val !== (node.dataset.rawValue ?? '')) el.op({type: 'slide.update', slideId: targetSlideId, patch: {tocTitle: val}});
  });
  node.addEventListener('keydown', e => {
   if (handleCommitShortcut(node, e)) return;
   if (e.key === 'Enter') {
    e.preventDefault();
    node.blur();
   }
  });
 });

 el.shell.querySelectorAll('[data-kpi-idx]').forEach(node => {
  const field = node.dataset.kpiField;
  if (field === 'value' || field === 'label') attachRefPicker(node, el.buildDeckInlinePickerOptions(slide));
  node.addEventListener('blur', () => {
   if (el.root.querySelector('.suite-ref-popover')) return;
   const idx = Number(node.dataset.kpiIdx);
   const kpis = Array.isArray(slide.kpis) ? slide.kpis.map(k => ({...k})) : [];
   if (!field || !kpis[idx]) return;
   const nextVal = serializeRichEditable(node).trim();
   if (nextVal === (kpis[idx][field] ?? '')) {
    if (field === 'value' || field === 'label') el._setNodeHtml(node, el.rich(nextVal, slide, curIdx));
    return;
   }
   kpis[idx][field] = nextVal;
   el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
  });
  node.addEventListener('keydown', e => {
   if (handleCommitShortcut(node, e)) return;
   if (el.root.querySelector('.suite-ref-popover')) return;
   if (e.key === 'Enter') {
    e.preventDefault();
    node.blur();
   }
  });
 });
 el.shell.querySelectorAll('[data-kpi-del]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const idx = Number(btn.dataset.kpiDel);
   const kpis = (Array.isArray(slide.kpis) ? slide.kpis : []).filter((_, i) => i !== idx);
   el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
  })
 );
 el.shell.querySelector('[data-kpi-add]')?.addEventListener('click', e => {
  e.stopPropagation();
  const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
  kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
  el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
 });
}

function wireFreeBlockControls(el, slide, curIdx, freeBlocks, handleCommitShortcut, startGroupBlockInteraction) {
 el.shell.querySelectorAll('[data-free-block-text]').forEach(node => {
  const id = node.dataset.freeBlockText;
  const fb = freeBlocks.find(b => b.id === id);
  if (!fb) return;
  attachRefPicker(node, el.buildDeckInlinePickerOptions(slide, fb));
  node.addEventListener('focus', () => {
   el.activeFreeBlockId = id;
  });
  node.addEventListener('keydown', e => {
   handleCommitShortcut(node, e);
  });
  node.addEventListener('blur', () => {
   const pickerOpen = Boolean(el.root.querySelector('.suite-ref-popover'));
   const val = serializeRichEditable(node).trim();
   const wasEditingQr = el.editingQrBlockId === id;
   if (wasEditingQr) el.editingQrBlockId = null;
   if (!val && !pickerOpen && fb.kind !== 'image') {
    if (el.activeFreeBlockId === id) el.activeFreeBlockId = null;
    el.selectedBlockIds.delete(`free:${id}`);
    el.op({type: 'slide.deleteFreeBlock', slideId: slide.id, blockId: id});
    return;
   }
   if (val !== (fb.text ?? '')) el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {text: val}});
   else if (wasEditingQr) el.render();
   else el._setNodeHtml(node, el.rich(val, slide, curIdx));
  });
 });

 el.shell.querySelectorAll('[data-fb-kind]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbId;
   const kind = btn.dataset.fbKind;
   if (id && kind) {
    el.activeFreeBlockId = id;
    el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {kind}});
   }
  })
 );
 el.shell.querySelectorAll('[data-fb-align]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbAlign;
   if (id) el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {align: btn.dataset.fbNextAlign || 'left'}});
  })
 );
 el.shell.querySelectorAll('[data-fb-rot]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbRot;
   const fb = freeBlocks.find(b => b.id === id);
   if (!fb) return;
   const nextRot = (fb.rotation || 0) + 15 > 180 ? (fb.rotation || 0) + 15 - 360 : (fb.rotation || 0) + 15;
   el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {rotation: nextRot}});
  });
  btn.addEventListener('dblclick', e => {
   e.stopPropagation();
   const id = btn.dataset.fbRot;
   if (id) el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {rotation: 0}});
  });
 });
 el.shell.querySelectorAll('[data-fb-z]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbZ;
   const action = btn.dataset.zAct;
   if (id && action) {
    el.activeFreeBlockId = id;
    el.op({type: 'slide.reorderFreeBlock', slideId: slide.id, blockId: id, action});
   }
  })
 );
 el.shell.querySelectorAll('[data-fb-copy]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const fb = freeBlocks.find(b => b.id === btn.dataset.fbCopy);
   if (!fb) return;
   const plain = fb.imageUrl || fb.text || '';
   void navigator.clipboard?.writeText?.(plain);
   pushClipboardEntry({
    kind: fb.kind === 'image' ? 'image' : 'deck-block',
    sourceTool: 'deck',
    sourceTitle: slide.title || 'Deck-objekt',
    preview: fb.text || (fb.imageUrl ? 'Bild i Deck' : 'Objekt'),
    plainText: plain,
    imageUrl: fb.imageUrl || '',
    payload: fb
   });
  })
 );
 el.shell.querySelectorAll('[data-fb-del]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbDel;
   if (id) {
    el.selectedBlockIds.delete(`free:${id}`);
    if (el.activeFreeBlockId === id) el.activeFreeBlockId = null;
    el.op({type: 'slide.deleteFreeBlock', slideId: slide.id, blockId: id});
   }
  })
 );
 el.shell.querySelectorAll('[data-fb-grip], [data-fb-drag-pill]').forEach(grip =>
  grip.addEventListener('pointerdown', e => {
   const id = grip.dataset.fbGrip || grip.dataset.fbDragPill;
   const block = grip.closest('[data-free-block]');
   if (id && block && startGroupBlockInteraction) startGroupBlockInteraction(`free:${id}`, block, e, {fromGrip: true});
  })
 );
 el.shell.querySelectorAll('[data-fb-resize]').forEach(handle => {
  const id = handle.dataset.fbResize;
  const block = handle.closest('[data-free-block]');
  const fb = freeBlocks.find(b => b.id === id);
  if (!block || !fb) return;
  handle.addEventListener('dblclick', e => {
   e.stopPropagation();
   el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: {w: null, h: null}});
  });
  handle.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   const imgWrap = block.querySelector('.deck-fb-img-wrap');
   const imgEl = block.querySelector('.deck-fb-img');
   const curW = Math.round(block.getBoundingClientRect().width || fb.w || 220);
   const curH = Math.round(
    fb.h || imgWrap?.getBoundingClientRect?.().height || imgEl?.getBoundingClientRect?.().height || block.getBoundingClientRect().height || 140
   );
   const isImg = fb.kind === 'image';
   startCornerResize({
    event: e,
    startW: curW,
    startH: curH,
    minW: 110,
    maxW: 900,
    minH: 60,
    maxH: 760,
    lockAspect: isImg,
    onPreview: ({w, h}) => {
     block.style.width = `${w}px`;
     if (isImg && imgWrap) {
      block.classList.add('has-custom-h');
      imgWrap.style.height = `${h}px`;
     }
    },
    onCommit: ({w, h, changed}) => {
     if (changed) el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch: isImg ? {w, h} : {w}});
    }
   });
  });
 });
 el.shell.querySelectorAll('[data-fb-size]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbSize;
   const delta = Number(btn.dataset.delta) || 0;
   const block = btn.closest('[data-free-block]');
   const fb = freeBlocks.find(b => b.id === id);
   if (!fb || !block || !delta) return;
   const curW = Math.round(fb.w || block.getBoundingClientRect().width || 240);
   const nextW = Math.max(110, Math.min(900, curW + delta));
   const patch = {w: nextW};
   if (fb.kind === 'image' && fb.h) patch.h = Math.max(60, Math.min(760, Math.round(fb.h * (nextW / Math.max(1, curW)))));
   el.activeFreeBlockId = id;
   el.op({type: 'slide.updateFreeBlock', slideId: slide.id, blockId: id, patch});
  })
 );
 el.shell.querySelectorAll('[data-fb-enlarge]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const fb = freeBlocks.find(b => b.id === btn.dataset.fbEnlarge);
   if (fb?.imageUrl) openMediaViewer(el.root, {src: fb.imageUrl, title: fb.text || 'Bild', caption: fb.text || ''});
  })
 );
 el.shell.querySelectorAll('[data-fb-qr-edit]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const id = btn.dataset.fbQrEdit;
   if (!id) return;
   el.editingQrBlockId = id;
   el.pendingFocusFreeBlockId = id;
   el.activeFreeBlockId = id;
   el.render();
  })
 );
}

export function wireDeckInlineAndBlockEvents(el, slide, {startGroupBlockInteraction = () => {}} = {}) {
 if (!el.canInteractiveEdit || !slide) return;
 const curIdx = Math.max(
  0,
  (el.doc?.slides ?? []).findIndex(s => s.id === slide.id)
 );
 const freeBlocks = Array.isArray(slide.freeBlocks) ? slide.freeBlocks : [];
 const handleCommitShortcut = (node, e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
   e.preventDefault();
   e.stopPropagation();
   el.commitEditableAndKeepSelected(node);
   return true;
  }
  return false;
 };
 wireInlineTextAndKpis(el, slide, curIdx, handleCommitShortcut);
 wireFreeBlockControls(el, slide, curIdx, freeBlocks, handleCommitShortcut, startGroupBlockInteraction);
}
