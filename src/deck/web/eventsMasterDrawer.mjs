// Interaktion för fri flytt, dubbelklick, högerklick och Master/Företagsstämpel-drawer i Concept | Deck (0 .innerHTML).

import {openContextMenu} from '../../suite/contextMenu.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';

const MASTER_PRESETS = Object.freeze({
 corporate: {
  footer: '{{office.name}}',
  footerRight: '{{meeting.date.long}}',
  slideNumber: {mode: 'fraction', position: 'footer'},
  stamp: {text: 'CONSID · {{office.name}}', style: 'minimal', position: 'top-left', offsetX: 0, offsetY: 0, rotation: 0}
 },
 confidential: {
  stamp: {text: 'KONFIDENTIELLT', style: 'frame', position: 'top-right', offsetX: 0, offsetY: 0, rotation: -6}
 },
 draft: {
  stamp: {text: 'UTKAST', style: 'frame', position: 'top-right', offsetX: 0, offsetY: 0, rotation: -8}
 },
 clear: {
  header: '',
  headerRight: '',
  footer: '',
  footerCenter: '',
  footerRight: '',
  leftZone: '',
  rightZone: '',
  showDeckTitleInFooter: false,
  stamp: null
 }
});

function getMasterItemCfg(el, slot) {
 const m = el.master;
 if (slot === 'slideNumber') return m.slideNumber || {};
 if (slot === 'stamp') return m.stamp || {};
 return m.zones?.[slot] || {};
}

function patchMasterSlotTransform(el, slot, patch) {
 if (slot === 'slideNumber') return el.op({type: 'deck.master', slideNumber: patch});
 if (slot === 'stamp') return el.op({type: 'deck.master', stamp: patch});
 return el.op({type: 'deck.master', zones: {[slot]: patch}});
}

function clearMasterSlot(el, slot) {
 if (slot === 'slideNumber') return el.op({type: 'deck.master', slideNumber: {mode: 'off'}});
 if (slot === 'stamp') return el.op({type: 'deck.master', stamp: {text: ''}});
 return el.op({type: 'deck.master', [slot]: ''});
}

function formatItemTransform(ox, oy, rot, {baseTransform = ''} = {}) {
 const parts = [];
 if (baseTransform) parts.push(baseTransform);
 if (ox || oy) parts.push(`translate(${Math.round(ox)}px, ${Math.round(oy)}px)`);
 if (rot) parts.push(`rotate(${rot}deg)`);
 return parts.join(' ');
}

/** Kopplar fri drag, dubbelklick -> edit och högerklick på alla sidhuvud/sidfot/stämpel-objekt på sliden. */
export function wireMasterStageItems(el) {
 if (!el.canInteractiveEdit || !el.shell) return;
 el.shell.querySelectorAll('[data-master-item]').forEach(node => {
  const slot = node.dataset.masterItem;
  const tab = node.dataset.masterTab || 'footer';
  if (!slot) return;

  node.addEventListener('dblclick', e => {
   e.preventDefault();
   e.stopPropagation();
   el.modalKind = 'master';
   el.masterTab = tab;
   el.masterFocusSlot = slot;
   el.pendingFocusSelector = `[data-m-slot="${slot}"]`;
   el.render();
  });

  node.addEventListener('contextmenu', e => {
   e.preventDefault();
   e.stopPropagation();
   const cur = getMasterItemCfg(el, slot);
   const rot = Number(cur.rotation) || 0;
   const wrapDeg = deg => (deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg);
   openContextMenu(el.root, {
    x: e.clientX,
    y: e.clientY,
    title: 'Master-objekt',
    items: [
     {
      label: '✎ Redigera i Master',
      onSelect: () => {
       el.modalKind = 'master';
       el.masterTab = tab;
       el.masterFocusSlot = slot;
       el.pendingFocusSelector = `[data-m-slot="${slot}"]`;
       el.render();
      }
     },
     {divider: true},
     {label: '↻ Rotera +15°', onSelect: () => void patchMasterSlotTransform(el, slot, {rotation: wrapDeg(rot + 15)})},
     {label: '↺ Rotera -15°', onSelect: () => void patchMasterSlotTransform(el, slot, {rotation: wrapDeg(rot - 15)})},
     {label: '0° Rät upp', onSelect: () => void patchMasterSlotTransform(el, slot, {rotation: 0, orientation: 'horizontal'})},
     {label: '↺ Återställ placering', onSelect: () => void patchMasterSlotTransform(el, slot, {offsetX: 0, offsetY: 0, rotation: 0})},
     {divider: true},
     {
      label: '🏢 Öppna Företagsstämpel',
      onSelect: () => {
       el.modalKind = 'master';
       el.masterTab = 'stamp';
       el.masterFocusSlot = 'stamp';
       el.render();
      }
     },
     {label: '✕ Rensa / dölj', onSelect: () => void clearMasterSlot(el, slot)}
    ]
   });
  });

  node.addEventListener('pointerdown', e => {
   if (e.button !== 0 || e.target?.closest?.('input, textarea, button')) return;
   const startX = e.clientX;
   const startY = e.clientY;
   const cfg = getMasterItemCfg(el, slot);
   const origX = Number(cfg.offsetX) || 0;
   const origY = Number(cfg.offsetY) || 0;
   const rot = Number(cfg.rotation) || 0;
   const isSideVert = (slot === 'leftZone' || slot === 'rightZone') && cfg.orientation === 'vertical';
   const baseTransform = isSideVert && slot === 'leftZone' && rot === 0 ? 'rotate(180deg)' : '';
   let dragging = false;
   let curX = origX;
   let curY = origY;

   const onMove = ev => {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!dragging && Math.hypot(dx, dy) < 4) return;
    if (!dragging) {
     dragging = true;
     node.classList.add('is-dragging');
    }
    curX = Math.max(-900, Math.min(900, Math.round(origX + dx)));
    curY = Math.max(-600, Math.min(600, Math.round(origY + dy)));
    node.style.transform = formatItemTransform(curX, curY, isSideVert && rot === 0 ? 0 : rot, {baseTransform});
   };

   const onUp = () => {
    globalThis.removeEventListener('pointermove', onMove);
    globalThis.removeEventListener('pointerup', onUp);
    globalThis.removeEventListener('pointercancel', onUp);
    node.classList.remove('is-dragging');
    if (dragging && (curX !== origX || curY !== origY)) {
     void patchMasterSlotTransform(el, slot, {offsetX: curX, offsetY: curY});
    }
   };

   globalThis.addEventListener('pointermove', onMove);
   globalThis.addEventListener('pointerup', onUp);
   globalThis.addEventListener('pointercancel', onUp);
  });
 });
}

/** Kopplar kontroller och fält i Master-drawern (sidhuvud, sidfot, stämpel, sidnr, layout). */
export function wireMasterDrawerEvents(el, slide) {
 if (el.modalKind !== 'master' || !el.shell) return;
 const val = k => el.shell.querySelector(`[data-m="${k}"]`)?.value ?? '';
 const wrapDeg = deg => (deg > 180 ? deg - 360 : deg < -180 ? deg + 360 : deg);

 el.shell.querySelectorAll('[data-m-tab]').forEach(btn =>
  btn.addEventListener('click', () => {
   el.masterTab = btn.dataset.mTab;
   const defMap = {footer: 'footer', header: 'header', stamp: 'stamp', slideNumber: 'slideNumber', sides: 'leftZone', layout: 'content'};
   el.masterFocusSlot = defMap[el.masterTab] || 'footer';
   el.render();
  })
 );

 el.shell.querySelectorAll('[data-m-slot]').forEach(inp => {
  const slot = inp.dataset.mSlot;
  if (!slot) return;
  attachRefPicker(inp, {...el.buildDeckInlinePickerOptions(slide), humanMentions: true});
  inp.addEventListener('focus', () => {
   if (el.masterFocusSlot !== slot) {
    el.masterFocusSlot = slot;
    el.pendingFocusSelector = `[data-m-slot="${slot}"]`;
    el.render();
   }
  });
  const saveSlot = () => {
   const nextVal = inp.value;
   if (slot === 'stamp') {
    if (nextVal !== (el.master.stamp?.text || '')) void el.op({type: 'deck.master', stamp: {text: nextVal}});
   } else if (nextVal !== (el.master[slot] || '')) {
    void el.op({type: 'deck.master', [slot]: nextVal});
   }
  };
  inp.addEventListener('change', saveSlot);
  inp.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    saveSlot();
   }
  });
 });

 el.shell.querySelectorAll('[data-m-tok]').forEach(btn =>
  btn.addEventListener('click', () => {
   const tok = btn.dataset.mTok || '';
   const slot = btn.dataset.mTokTarget || el.masterFocusSlot || 'footer';
   const inp = el.shell.querySelector(`[data-m-slot="${slot}"]`);
   const base = inp ? inp.value : slot === 'stamp' ? el.master.stamp?.text || '' : el.master[slot] || '';
   const next = base ? `${base} ${tok}` : tok;
   if (inp) inp.value = next;
   if (slot === 'stamp') void el.op({type: 'deck.master', stamp: {text: next}});
   else void el.op({type: 'deck.master', [slot]: next});
  })
 );

 el.shell.querySelectorAll('[data-m-preset]').forEach(btn =>
  btn.addEventListener('click', () => {
   const preset = MASTER_PRESETS[btn.dataset.mPreset];
   if (preset) void el.op({type: 'deck.master', ...structuredClone(preset)});
  })
 );

 el.shell
  .querySelectorAll('[data-m-stamp-style]')
  .forEach(btn => btn.addEventListener('click', () => void el.op({type: 'deck.master', stamp: {style: btn.dataset.mStampStyle}})));
 el.shell
  .querySelectorAll('[data-m-stamp-pos]')
  .forEach(btn => btn.addEventListener('click', () => void el.op({type: 'deck.master', stamp: {position: btn.dataset.mStampPos, offsetX: 0, offsetY: 0}})));

 el.shell
  .querySelectorAll('[data-m-sn-mode]')
  .forEach(btn => btn.addEventListener('click', () => void el.op({type: 'deck.master', slideNumber: {mode: btn.dataset.mSnMode}})));
 el.shell.querySelectorAll('[data-m-sn-pos]').forEach(btn =>
  btn.addEventListener('click', () => {
   const curMode = el.master.slideNumber.mode;
   void el.op({type: 'deck.master', slideNumber: {position: btn.dataset.mSnPos, offsetX: 0, offsetY: 0, ...(curMode === 'off' ? {mode: 'number'} : {})}});
  })
 );
 el.shell.querySelectorAll('[data-m-align]').forEach(btn =>
  btn.addEventListener('click', () => {
   const [target, align] = btn.dataset.mAlign.split(':');
   void patchMasterSlotTransform(el, target, {align});
  })
 );
 el.shell.querySelectorAll('[data-m-orient]').forEach(btn =>
  btn.addEventListener('click', () => {
   const [target, orientation] = btn.dataset.mOrient.split(':');
   void patchMasterSlotTransform(el, target, {orientation, rotation: 0});
  })
 );
 el.shell.querySelectorAll('[data-m-rot-delta]').forEach(btn =>
  btn.addEventListener('click', () => {
   const [target, d] = btn.dataset.mRotDelta.split(':');
   const next = wrapDeg((Number(getMasterItemCfg(el, target).rotation) || 0) + Number(d));
   void patchMasterSlotTransform(el, target, {rotation: next});
  })
 );
 el.shell.querySelectorAll('[data-m-rot-set]').forEach(btn =>
  btn.addEventListener('click', () => {
   const [target, angle] = btn.dataset.mRotSet.split(':');
   void patchMasterSlotTransform(el, target, {rotation: Number(angle), orientation: 'horizontal'});
  })
 );
 el.shell.querySelectorAll('[data-m-nudge]').forEach(btn =>
  btn.addEventListener('click', e => {
   const [target, dxRaw, dyRaw] = btn.dataset.mNudge.split(':');
   const mult = e.shiftKey ? 3 : 1;
   const cur = getMasterItemCfg(el, target);
   void patchMasterSlotTransform(el, target, {
    offsetX: (Number(cur.offsetX) || 0) + Number(dxRaw) * mult,
    offsetY: (Number(cur.offsetY) || 0) + Number(dyRaw) * mult
   });
  })
 );
 el.shell
  .querySelectorAll('[data-m-reset-pos]')
  .forEach(btn =>
   btn.addEventListener(
    'click',
    () => void patchMasterSlotTransform(el, btn.dataset.mResetPos, {offsetX: 0, offsetY: 0, rotation: 0, orientation: 'horizontal'})
   )
  );
 el.shell
  .querySelector('[data-m-footer-title]')
  ?.addEventListener('change', e => void el.op({type: 'deck.master', showDeckTitleInFooter: Boolean(e.target.checked)}));
 el.shell.querySelector('[data-m="font"]')?.addEventListener('change', e => void el.op({type: 'deck.master', font: e.target.value}));
 el.shell
  .querySelector('[data-m-reset-slide]')
  ?.addEventListener('click', () => slide && void el.op({type: 'slide.update', slideId: slide.id, patch: {stageSize: null}}));
 el.shell
  .querySelector('[data-m-apply-size]')
  ?.addEventListener('click', () => void el.op({type: 'deck.master', stageSize: {w: Number(val('stageW')) || 960, h: Number(val('stageH')) || 540}}));
}
