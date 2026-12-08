// Topbar, snabbfält, källkontroller, media och thumbnail-händelser för Concept | Deck (0 .innerHTML).

import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {flashCopiedElement} from '../../suite/clipboardHistory.mjs';
import {saveViewState, toggleSelection, toolFullName} from '../../suite/tokens.mjs';
import {DECK_REVEAL_MODES, getSlideAutoStatus} from '../model.mjs';

function wireSourceAndTocButtons(el, slide) {
 el.shell.querySelectorAll('[data-source-freeze]').forEach(b =>
  b.addEventListener('click', () => {
   const sid = b.dataset.sourceFreeze;
   const targetSlide = el.doc?.slides?.find(s => s.id === sid);
   const bind = targetSlide?.sourceBinding;
   if (!bind) return;
   const cacheKey = `${bind.sourceId}:${bind.viewId || 'v_approved'}:${bind.limit || 12}`;
   const cached = el.sourceViewCache.get(cacheKey);
   el.op({
    type: 'slide.freezeSource',
    slideId: sid,
    action: 'freeze',
    snapshotItems: cached?.items || bind.snapshotItems || []
   });
  })
 );
 el.shell.querySelectorAll('[data-source-unfreeze]').forEach(b =>
  b.addEventListener('click', () => {
   el.op({type: 'slide.freezeSource', slideId: b.dataset.sourceUnfreeze, action: 'unfreeze'});
  })
 );
 el.shell.querySelectorAll('[data-source-refresh]').forEach(b =>
  b.addEventListener('click', () => {
   const targetSlide = el.doc?.slides?.find(s => s.id === b.dataset.sourceRefresh);
   if (targetSlide?.sourceBinding) void el.fetchLiveSourceView(targetSlide.sourceBinding, {force: true});
  })
 );
 el.shell.querySelectorAll('[data-toc-jump]').forEach(b =>
  b.addEventListener('click', () => {
   const id = b.dataset.tocJump;
   if (!id) return;
   if (el.isAdmin) el.op({type: 'slide.goto', slideId: id});
   else {
    el.localSlideId = id;
    el.render();
   }
  })
 );
 el.shell.querySelectorAll('[data-toc-hide]').forEach(b =>
  b.addEventListener('click', e => {
   e.stopPropagation();
   const id = b.dataset.tocHide;
   if (id) el.op({type: 'slide.update', slideId: id, patch: {includeInToc: false}});
  })
 );
 el.shell.querySelectorAll('[data-lift-uid]').forEach(b =>
  b.addEventListener('click', async e => {
   e.stopPropagation();
   const uid = b.dataset.liftUid;
   const pool = [...(slide?.dataBinding?.cachedItems ?? []), ...(slide?.dataBinding?.manualItems ?? [])];
   const item = pool.find(it => it.uid === uid);
   if (!item) return;
   await el.op({type: 'slide.createFromEvent', afterId: slide.id, event: item});
  })
 );
 el.shell
  .querySelectorAll('[data-qa-resolve-inline]')
  .forEach(b => b.addEventListener('click', () => el.op({type: 'qa.resolve', qaId: b.dataset.qaResolveInline, resolved: true})));
 el.shell.querySelector('[data-act="qa-to-notes"]')?.addEventListener('click', () => {
  const openQa = (el.doc?.qa ?? []).filter(q => !q.resolved);
  if (!openQa.length) return;
  el.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'deck',
     sourceRoomId: el.roomId,
     sourceLabel: 'Öppna frågor & tips',
     targetTool: 'notes',
     items: [
      {
       kind: 'bullets',
       title: `Frågor & tips · ${el.tok(el.doc?.title || 'Deck', slide, 0)}`,
       items: openQa.map(q => `${q.text} (${q.authorName})`),
       color: slide?.accent || '#fbbf24',
       sourceTool: 'deck',
       sourceRoomId: el.roomId,
       sourceEntityId: slide?.id
      }
     ]
    }
   })
  );
 });
}

function wireQuickBarAndMedia(el, slide, revealTotal) {
 el.shell.querySelector('[data-q-resize-scope]')?.addEventListener('click', () => {
  el.resizeMode = el.resizeMode === 'global' ? 'slide' : 'global';
  saveViewState(el.roomId, {resizeMode: el.resizeMode});
  el.render();
 });
 el.shell.querySelectorAll('[data-obj-fx]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (!slide || !el.canInteractiveEdit) return;
   const key = btn.dataset.objFx;
   const cur = slide.blockEffects?.[key] || '';
   const idx = cur ? DECK_REVEAL_MODES.indexOf(cur) : -1;
   const nextFx = idx < DECK_REVEAL_MODES.length - 1 ? DECK_REVEAL_MODES[idx + 1] : null;
   const nextMap = {...(slide.blockEffects || {})};
   if (nextFx) nextMap[key] = nextFx;
   else delete nextMap[key];
   el.op({type: 'slide.update', slideId: slide.id, patch: {blockEffects: nextMap, replaceBlockEffects: true}});
  })
 );
 el.shell
  .querySelectorAll('[data-q-reveal]')
  .forEach(b =>
   b.addEventListener('click', () => slide && el.op({type: 'slide.update', slideId: slide.id, patch: {revealMode: b.dataset.qReveal, revealStep: 0}}))
  );
 el.shell.querySelectorAll('[data-q-step]').forEach(b =>
  b.addEventListener('click', () => {
   if (!slide) return;
   const v = b.dataset.qStep;
   const step = v === 'all' ? revealTotal : v === '0' ? 0 : (slide.revealStep ?? 0) + 1;
   el.op({type: 'slide.step', slideId: slide.id, step});
  })
 );
 el.shell
  .querySelectorAll('[data-q-tx]')
  .forEach(b => b.addEventListener('click', () => slide && el.op({type: 'slide.update', slideId: slide.id, patch: {transition: b.dataset.qTx}})));
 el.shell
  .querySelector('[data-q-reset-pos]')
  ?.addEventListener('click', () => slide && el.op({type: 'slide.update', slideId: slide.id, patch: {offsets: null}}));
 el.shell.querySelectorAll('[data-fb-qr-open]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   openShareQrModal(el.root, {
    title: `QR · ${btn.dataset.qrLabel || 'Skanna för att gå med'}`,
    joinUrl: btn.dataset.qrUrl || el.getShareJoinUrl(),
    code: btn.dataset.qrCode || ''
   });
  })
 );
 el.shell.querySelectorAll('[data-fb-img]').forEach(img => {
  img.addEventListener('dragstart', e => e.preventDefault());
  img.addEventListener('dblclick', e => {
   e.stopPropagation();
   const fb = (slide?.freeBlocks || []).find(b => b.id === img.dataset.fbImg);
   if (fb?.imageUrl) openMediaViewer(el.root, {src: fb.imageUrl, title: fb.text || 'Bild', caption: fb.text || ''});
  });
 });
 el.shell.querySelectorAll('.deck-source-card img').forEach(img =>
  img.addEventListener('click', e => {
   e.stopPropagation();
   const src = img.getAttribute('src') || img.src;
   if (src) openMediaViewer(el.root, {src, title: img.alt || 'Bild'});
  })
 );
 el.shell.querySelector('[data-add-bullet]')?.addEventListener('submit', e => {
  e.preventDefault();
  const input = e.target.querySelector('[name="bullet"]');
  const text = input?.value?.trim();
  if (!text || !slide) return;
  input.value = '';
  el.op({type: 'slide.appendBullet', slideId: slide.id, text});
 });
}

function wireThumbnailStrip(el) {
 el.shell.querySelectorAll('[data-goto]').forEach(b => {
  b.addEventListener('click', e => {
   const id = b.dataset.goto;
   if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    e.stopPropagation();
    const allSlides = el.doc?.slides || [];
    const targets = el.selectedIds.has(id) && el.selectedIds.size > 1 ? allSlides.filter(s => el.selectedIds.has(s.id)) : allSlides.filter(s => s.id === id);
    if (targets.length && el.copyDeckSlides(targets)) flashCopiedElement(b);
    return;
   }
   if (e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    el.selectedIds = toggleSelection(el.selectedIds, id, {additive: true});
    el.render();
    return;
   }
   if (el.selectedIds.size) el.selectedIds = new Set();
   if (el.perms.navMode === 'follow' && !el.isAdmin) return;
   saveViewState(el.roomId, {localSlideId: id});
   if (el.isAdmin) el.op({type: 'slide.goto', slideId: id});
   else {
    el.localSlideId = id;
    el.render();
   }
  });
  b.addEventListener('contextmenu', e => {
   e.preventDefault();
   e.stopPropagation();
   const targetSlide = (el.doc?.slides ?? []).find(s => s.id === b.dataset.goto);
   if (!targetSlide) return;
   const slideItem = {
    title: targetSlide.title || 'Slide',
    text: [targetSlide.title, ...(targetSlide.bullets || [])].filter(Boolean).join('\n'),
    bullets: [...(targetSlide.bullets || [])],
    kind: 'note',
    color: targetSlide.accent || '#38bdf8',
    sourceTool: 'deck',
    sourceRoomId: el.roomId,
    sourceEntityId: targetSlide.id
   };
   openContextMenu(el.root, {
    x: e.clientX,
    y: e.clientY,
    title: `Slide: ${el.humanize(targetSlide.title || 'Slide', targetSlide, 0) || 'Slide'}`,
    items: [
     {header: 'Skicka slide till'},
     {label: 'Board (kopia)', onSelect: () => el.dispatchTransfer('whiteboard', [slideItem], 'copy')},
     {label: 'Board (live-länk)', hint: 'live', onSelect: () => el.dispatchTransfer('whiteboard', [slideItem], 'live')},
     {label: 'Anteckningar', onSelect: () => el.dispatchTransfer('notes', [slideItem], 'copy')},
     {label: 'Mindmap', onSelect: () => el.dispatchTransfer('mindmap', [slideItem], 'copy')},
     {label: 'Pulse', onSelect: () => el.dispatchTransfer('pulse', [slideItem], 'copy')},
     ...(el.canInteractiveEdit
      ? [
         {divider: true},
         {
          label: '🔄 Vänd slide / Datakälla',
          onSelect: () => {
           el.flippedSlideId = targetSlide.id;
           el._flipAnimSlideId = targetSlide.id;
           el.localSlideId = targetSlide.id;
           el.render();
          }
         },
         {
          label: (el.doc?.slides?.length ?? 0) <= 1 ? '🗑 Återställ till tom slide' : '🗑 Ta bort slide',
          danger: true,
          onSelect: () => el.op({type: 'slide.delete', slideId: targetSlide.id, replaceIfLast: (el.doc?.slides?.length ?? 0) <= 1})
         }
        ]
      : [])
    ]
   });
  });
  if (el.canEdit) {
   b.addEventListener('dragstart', () => {
    el.dragThumbId = b.dataset.goto;
   });
   b.addEventListener('dragover', e => {
    e.preventDefault();
    b.classList.add('drag-over');
   });
   b.addEventListener('dragleave', () => b.classList.remove('drag-over'));
   b.addEventListener('drop', e => {
    e.preventDefault();
    b.classList.remove('drag-over');
    const targetId = b.dataset.goto;
    if (!el.dragThumbId || el.dragThumbId === targetId) return;
    const targetIdx = (el.doc?.slides ?? []).findIndex(s => s.id === targetId);
    if (targetIdx >= 0) el.op({type: 'slide.move', slideId: el.dragThumbId, index: targetIdx});
    el.dragThumbId = null;
   });
  }
 });
}

export function wireDeckTopbarAndThumbEvents(el, slide, revealTotal) {
 const stageMainEl = el.shell.querySelector('.deck-stage-main');
 const slideEl = el.shell.querySelector('.deck-slide');
 if (stageMainEl) {
  let stageDown = null;
  stageMainEl.addEventListener('pointerdown', e => {
   if (e.button !== 0) return;
   if (e.target?.closest?.('.deck-slide, .deck-controls, .deck-quick-bar, .deck-freeze-banner, .deck-notes')) {
    stageDown = null;
    return;
   }
   const active = el.root?.activeElement;
   stageDown = {
    x: e.clientX,
    y: e.clientY,
    wasEditable: el.isEditableElement(active),
    hadSelection: el.selectedBlockIds.size > 0 || Boolean(el.activeFreeBlockId)
   };
  });
  stageMainEl.addEventListener('click', e => {
   if (e.button !== 0 || !stageDown) return;
   const down = stageDown;
   stageDown = null;
   if (Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) return;
   if (e.target?.closest?.('.deck-slide, .deck-controls, .deck-quick-bar, .deck-freeze-banner, .deck-notes')) return;
   const active = el.root?.activeElement;
   const nowEditable = el.isEditableElement(active);
   if (down.wasEditable || nowEditable || down.hadSelection || el.selectedBlockIds.size > 0 || el.activeFreeBlockId) {
    el.selectedBlockIds = new Set();
    el.activeFreeBlockId = null;
    el.insertTool = null;
    el._pendingFocusStageMain = true;
    if (nowEditable) active.blur?.();
    el._pendingFocusStageMain = false;
    el.syncBlockSelectionClasses();
    el.renderBulkBar();
    el.focusStageMain();
    return;
   }
   const navBtn = e.target?.closest?.('[data-margin-nav]');
   let dir = navBtn ? Number(navBtn.dataset.marginNav) : 0;
   if (!dir && slideEl) {
    const r = slideEl.getBoundingClientRect?.();
    if (r && r.width > 0) dir = e.clientX < r.left ? -1 : e.clientX > r.right ? 1 : 0;
   }
   if (dir === -1 || dir === 1) {
    if (el.perms.navMode === 'follow' && !el.isAdmin) return;
    const prevSlideId = el.currentSlideId;
    el.stepSlide(dir);
    if (el.currentSlideId !== prevSlideId) el.focusStageMain();
   }
  });
 }
 const onAct = (act, fn) => el.shell.querySelector(`[data-act="${act}"]`)?.addEventListener('click', fn);
 onAct('finder', () => el.openFinder());
 onAct('search', () => el.openSearch());
 onAct('theme-pop', e => {
  e.stopPropagation();
  el.themePopOpen = !el.themePopOpen;
  el.render();
 });
 el.shell.querySelectorAll('[data-deck-theme-opt]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el.setThemeInstant(btn.dataset.deckThemeOpt);
  })
 );
 el.shell.querySelector('[data-surface-select]')?.addEventListener('change', e => el.op({type: 'deck.surface', surface: e.target.value}));
 el.shell.querySelectorAll('[data-act="prev"]').forEach(b => b.addEventListener('click', () => el.stepSlide(-1)));
 el.shell.querySelectorAll('[data-act="next"]').forEach(b => b.addEventListener('click', () => el.stepSlide(1)));
 el.shell.querySelectorAll('[data-act="present-notes"]').forEach(b =>
  b.addEventListener('click', () => {
   el.presentShowNotes = !el.presentShowNotes;
   el.render();
  })
 );
 el.shell.querySelectorAll('[data-act="toggle-notes"]').forEach(b =>
  b.addEventListener('click', () => {
   el.showNotesPanel = !el.showNotesPanel;
   el.render();
  })
 );
 const notesInput = el.shell.querySelector('[data-inline-notes]');
 if (notesInput && slide) {
  notesInput.addEventListener('blur', () => {
   const nextVal = notesInput.value.trim();
   if (nextVal !== String(slide.notes || '').trim()) {
    void el.op({type: 'slide.update', slideId: slide.id, patch: {notes: nextVal}});
   }
  });
  notesInput.addEventListener('keydown', e => {
   if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    notesInput.blur();
   }
  });
 }
 onAct('rev-prev', () => el.stepReveal(-1));
 onAct('rev-next', () => el.stepReveal(1));
 onAct('undo', () => el.undo());
 onAct('redo', () => el.redo());
 onAct('save', () => void el.saveNow());
 onAct('sync', () => {
  el.localSlideId = el.doc.activeSlideId;
  el.render();
 });
 onAct('preview-mode', () => {
  el.presenting = false;
  el.render();
 });
 onAct('present', () => {
  el.presenting = true;
  el.modalKind = null;
  el._pendingFocusStageMain = true;
  el.render();
 });
 onAct('exit-present', () => {
  el.presenting = false;
  el.render();
 });
 el.shell.querySelectorAll('[data-act="edit"]').forEach(btn =>
  btn.addEventListener('click', () => {
   el.modalKind = 'edit';
   el.render();
  })
 );
 el.shell.querySelectorAll('[data-chart-type]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   if (!slide || !el.canInteractiveEdit) return;
   const nextType = btn.dataset.chartType;
   el._chartAnimSeq = (el._chartAnimSeq || 0) + 1;
   void el.op({type: 'slide.update', slideId: slide.id, patch: {chart: {...(slide.chart || {}), type: nextType}}});
  })
 );
 el.shell.querySelectorAll('[data-chart-replay]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   el._chartAnimSeq = (el._chartAnimSeq || 0) + 1;
   el.render();
  })
 );
 onAct('toggle-fx', () => {
  el.showEffectsBar = !el.showEffectsBar;
  el.render();
 });
 el.shell.querySelectorAll('[data-act="toggle-sidebar"]').forEach(btn =>
  btn.addEventListener('click', () => {
   el.showSidebar = !el.showSidebar;
   saveViewState(el.roomId, {showSidebar: el.showSidebar});
   el.render();
  })
 );
 onAct('insert-heading', () => {
  el.insertTool = el.insertTool === 'heading' ? null : 'heading';
  el.render();
 });
 onAct('insert-text', () => {
  el.insertTool = el.insertTool === 'text' ? null : 'text';
  el.render();
 });
 onAct('master', () => {
  el.modalKind = el.modalKind === 'master' ? null : 'master';
  el.render();
 });
 onAct('open-ai', () => el.openAiAssistant());
 onAct('context', () => {
  el.modalKind = 'context';
  el.render();
 });
 onAct('slash-open', () => {
  el.modalKind = 'slash';
  el.slashQuery = '';
  el.render();
 });
 onAct('freeze-now', () => el.op({type: 'deck.context.set', action: 'freeze'}));
 onAct('open-upcoming', () => {
  el.modalKind = 'upcoming';
  el.upcomingStatus = null;
  el.render();
 });
 onAct('sync-upcoming', () => el.syncUpcomingEvents(slide));
 onAct('qr', () => {
  const info = resolveShareInfo({
   roomId: el.roomId,
   tool: 'deck',
   server: el.server,
   shareUrl: el.getAttribute('share-url') || '',
   code: el.getAttribute('room-code') || ''
  });
  openShareQrModal(el.root, {title: `Dela: ${el.doc?.title || toolFullName('deck')}`, ...info});
 });
 onAct('send-slide', () => {
  if (slide) el.sendSlidesTo(null, [slide]);
 });
 onAct('more-menu', e => {
  e.stopPropagation();
  const r = e.currentTarget?.getBoundingClientRect?.();
  openContextMenu(el.root, {
   x: r ? r.left : e.clientX,
   y: r ? r.bottom + 4 : e.clientY,
   title: 'Presentation & Slide',
   items: [
    ...(el.canEdit
     ? [
        {
         label: '✎ Redigera slide-inställningar',
         onSelect: () => {
          el.modalKind = 'edit';
          el.render();
         }
        }
       ]
     : []),
    {label: '🔎 Sök & filtrera i Deck', hint: 'Ctrl+F', onSelect: () => el.openSearch()},
    ...(slide ? [{label: '↗ Skicka slide till Notes / Board / Pulse…', onSelect: () => el.sendSlidesTo(null, [slide])}] : []),
    {
     label: '📱 QR-kod & dela länk',
     onSelect: () => {
      const info = resolveShareInfo({
       roomId: el.roomId,
       tool: 'deck',
       server: el.server,
       shareUrl: el.getAttribute('share-url') || '',
       code: el.getAttribute('room-code') || ''
      });
      openShareQrModal(el.root, {title: `Dela: ${el.doc?.title || toolFullName('deck')}`, ...info});
     }
    },
    {
     label: '📄 Rapport & Export',
     onSelect: () => {
      el.modalKind = 'report';
      el.render();
     }
    },
    ...(el.isAdmin
     ? [
        {
         label: '⚙ Facilitera & behörigheter',
         onSelect: () => {
          el.modalKind = 'facilitate';
          el.render();
         }
        }
       ]
     : []),
    ...(slide && el.canInteractiveEdit
     ? [
        {divider: true},
        {
         label: (el.doc?.slides?.length ?? 0) <= 1 ? '🗑 Återställ till tom slide' : '🗑 Ta bort aktiv slide',
         danger: true,
         onSelect: () => el.op({type: 'slide.delete', slideId: slide.id, replaceIfLast: (el.doc?.slides?.length ?? 0) <= 1})
        }
       ]
     : [])
   ]
  });
 });
 el.shell.querySelector('[data-auto-badge-info]')?.addEventListener('click', e => {
  e.stopPropagation();
  const st = getSlideAutoStatus(slide, el.doc);
  if (!st || !slide) return;
  const r = e.currentTarget?.getBoundingClientRect?.();
  openContextMenu(el.root, {
   x: r ? r.left : e.clientX,
   y: r ? r.bottom + 4 : e.clientY,
   title: `${st.label}: ${st.title}`,
   items: [
    ...(el.canInteractiveEdit
     ? [
        {
         label: '🔄 Vänd slide / redigera datakälla',
         onSelect: () => {
          el.flippedSlideId = slide.id;
          el._flipAnimSlideId = slide.id;
          el.render();
         }
        },
        ...(slide.layout === 'toc' || slide.layout === 'upcoming' || slide.layout === 'source-view'
         ? [
            {
             label: '📝 Byt till vanlig punktlista-slide',
             onSelect: () => void el.op({type: 'slide.update', slideId: slide.id, patch: {layout: 'bullets'}})
            }
           ]
         : []),
        ...(st.isAuto ? [{label: '❄ Frys dynamiska värden i arkivkopia', onSelect: () => void el.op({type: 'deck.context.set', action: 'freeze'})}] : []),
        {divider: true},
        {
         label: (el.doc?.slides?.length ?? 0) <= 1 ? '🗑 Återställ till tom slide' : '🗑 Ta bort denna slide',
         danger: true,
         onSelect: () => el.op({type: 'slide.delete', slideId: slide.id, replaceIfLast: (el.doc?.slides?.length ?? 0) <= 1})
        }
       ]
     : [])
   ]
  });
 });
 onAct('qa', () => {
  el.modalKind = 'qa';
  el.render();
 });
 onAct('report', () => {
  el.modalKind = 'report';
  el.render();
 });
 onAct('facilitate', () => {
  el.modalKind = 'facilitate';
  el.render();
 });
 onAct('add-slide', () =>
  el.op({
   type: 'slide.add',
   afterId: slide?.id,
   slide: {layout: 'bullets', title: 'Ny slide', body: '- Punkt 1\n- Punkt 2'}
  })
 );
 onAct('import-pptx', () => el.promptImportPptx());
 el.shell.querySelectorAll('[data-del-slide]').forEach(btn =>
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const sid = btn.dataset.delSlide;
   if (sid) el.op({type: 'slide.delete', slideId: sid, replaceIfLast: (el.doc?.slides?.length ?? 0) <= 1});
  })
 );

 wireSourceAndTocButtons(el, slide);
 wireQuickBarAndMedia(el, slide, revealTotal);
 wireThumbnailStrip(el);
}

export function openDeckAccessScopeMenu(el, anchorEl) {
 if (!el?.root) return;
 const r = anchorEl?.getBoundingClientRect?.();
 const cur = el.doc?.accessScope || '';
 const mark = (id, label) => `${cur === id ? '✓ ' : ''}${label}`;
 openContextMenu(el.root, {
  x: r ? r.left : 120,
  y: r ? Math.max(12, r.top - 180) : 120,
  title: 'Vem har tillgång till presentationen?',
  items: [
   {label: mark('private', '🔒 Bara jag (Privat)'), onSelect: () => void el.op({type: 'deck.accessScope', scope: 'private'})},
   {label: mark('circle', '👥 Krets / Inbjudna'), onSelect: () => void el.op({type: 'deck.accessScope', scope: 'circle'})},
   {label: mark('office', '🏢 Kontor'), onSelect: () => void el.op({type: 'deck.accessScope', scope: 'office'})},
   {label: mark('org', '🌐 C3 · Organisation'), onSelect: () => void el.op({type: 'deck.accessScope', scope: 'org'})},
   {label: mark('public', '🌍 Publik länk'), onSelect: () => void el.op({type: 'deck.accessScope', scope: 'public'})},
   ...(cur ? [{divider: true}, {label: '↺ Följ rummets standardåtkomst', onSelect: () => void el.op({type: 'deck.accessScope', scope: ''})}] : [])
  ]
 });
}
