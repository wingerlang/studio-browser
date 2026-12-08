// Workspace-ram, docBar, reviewToolbar, chips, sökning, genvägar och städning för Concept | Board (0 .innerHTML).

import {isToolElementActiveForClipboard} from '../../suite/clipboardHistory.mjs';
import {isEventInsideSuiteModal} from '../../suite/commandPalette.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {bindConceptChipInteractions, convertTokenToPlainText} from '../../suite/conceptChips.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {createToolFacilitateHooks} from '../../suite/docBarFacilitate.mjs';
import {attachPointerMotionGuard} from '../../suite/hoverIntent.mjs';
import {bindItemMetaBarDelegation} from '../../suite/itemMetaBar.mjs';
import {canVoteInLiveWidgets} from '../../suite/liveWidgets.mjs';
import {attachSelectionReviewToolbar} from '../../suite/reviewToolbar.mjs';
import {attachEntityPersonHoverCard, ensurePersonCardStyles} from '../../suite/entityPersonCard.mjs';
import {getHostAdapter} from '../../suite/hostAdapter.mjs';
import {openShortcutsModal} from '../../suite/shortcutsModal.mjs';
import {attachUniversalTextFormatShortcuts, toggleMarkdownWholeText} from '../../suite/textFormat.mjs';
import {createSuiteSearchController, getStudioTheme} from '../../suite/tokens.mjs';
import {canEdit} from '../model.mjs';
import {isEmbeddedBoardHost} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {openEmbedFocus, openExport} from './panels.mjs';
import {bindBoardParticipantsDrawer} from './renderParticipantsAndBanners.mjs';
import {bindBoardStackPeekAndBulk} from './selectionAndBulkController.mjs';

export function bindBoardWorkspaceShell(el, signal) {
 el.docBar = createDocumentBarController({
  mountEl: el.docBarEl,
  popoverHostEl: el.root,
  tool: 'whiteboard',
  getRoomId: () => el.boardId,
  getServer: () => el.server,
  getAdminKey: () => el.adminKey,
  getTicket: () => el.getAttribute('ticket') || '',
  getTitle: () => el.doc?.title || 'Concept | Board',
  getAccess: () => el.docAccess,
  getSaveState: () => el.saveState || 'saved',
  getShareUrl: () => el.getAttribute('share-url') || '',
  isAdmin: () => Boolean(el.isAdmin),
  onRename: title => {
   if (title && title !== el.doc?.title) {
    el.op({type: 'board.title', title});
    if (!isEmbeddedBoardHost(el)) document.title = title;
    el.dispatchEvent(new CustomEvent('board-title-change', {detail: {title, boardId: el.boardId}, bubbles: true, composed: true}));
   }
  },
  onExport: () => openExport(el),
  onAccessChanged: access => {
   el.docAccess = access;
   el.docBar?.sync();
  },
  onToast: msg => toast(el.boardEl, msg),
  ...createToolFacilitateHooks({
   getDoc: () => el.doc,
   setDocFacilitate: nextFac => {
    if (el.doc) el.doc = {...el.doc, facilitate: nextFac};
   },
   canControl: () => Boolean(el.isAdmin),
   getContext: () => ({
    noteCount: Object.keys(el.doc?.notes || {}).length,
    pickCount: Object.values(el.doc?.notes || {}).reduce((s, n) => s + (n.picks?.length || 0), 0)
   }),
   onLockEditing: locked => {
    if (el.doc) void el.op({type: 'board.settings', patch: {frozen: locked}});
   },
   onRevealHidden: show => {
    if (!el.doc) return;
    void el.op({type: 'board.settings', patch: {picksHidden: !show}});
    if (show && el.doc.settings?.ghost) void el.op({type: 'round.reveal'});
   },
   onAnonymousVotes: anon => {
    if (el.doc) void el.op({type: 'board.settings', patch: {anonymous: anon}});
   },
   onSyncTimer: timer => {
    if (!el.doc) return;
    if (timer?.running && timer.endsAt) {
     const sec = Math.max(5, Math.ceil((timer.endsAt - Date.now()) / 1000));
     void el.op({type: 'timer.start', seconds: sec, label: timer.label || ''});
    } else if (el.doc.settings?.timer) {
     void el.op({type: 'timer.stop'});
    }
   },
   onPingMention: action => {
    el.dispatchEvent(
     new CustomEvent('concept-chat-ping', {
      bubbles: true,
      composed: true,
      detail: {target: action.targetId || '@alla', message: action.message || '', sourceLabel: 'Board'}
     })
    );
    toast(el.boardEl, `📣 ${action.targetId || '@alla'}`);
   },
   onToast: msg => toast(el.boardEl, msg),
   onAfterChange: () => {
    if (el.doc && el.me) el.queueRender();
    else el.docBar?.sync();
   }
  })
 });
 el.applyTheme();
 ensurePersonCardStyles(el.root);
 const resolvePersonCtx = () => {
  const hostCtx = getHostAdapter().getEntityContext?.() || null;
  const catalogPeople = Array.isArray(el._graphCatalog?.people)
   ? el._graphCatalog.people
   : Array.isArray(el.graphCatalog?.people)
     ? el.graphCatalog.people
     : [];
  const docPeople = [];
  const seen = new Set();
  const pushFallback = (id, name, email = '', role = '') => {
   const cleanName = String(name || '').trim();
   const cleanEmail = String(email || '').trim();
   const key = (cleanEmail || id || cleanName).toLowerCase();
   if (!cleanName || seen.has(key)) return;
   seen.add(key);
   docPeople.push({
    id: cleanEmail || id || cleanName,
    displayName: cleanName,
    email: cleanEmail,
    jobTitle: role || '',
    handle: cleanName.toLowerCase().replace(/[^a-z0-9åäö._-]+/g, '')
   });
  };
  for (const p of hostCtx?.people || []) {
   const key = String(p?.email || p?.id || p?.displayName || '').toLowerCase();
   if (key) seen.add(key);
   docPeople.push(p);
  }
  for (const p of catalogPeople) {
   const key = String(p?.email || p?.id || p?.displayName || '').toLowerCase();
   if (key && !seen.has(key)) {
    seen.add(key);
    docPeople.push(p);
   }
  }
  for (const p of Object.values(el.doc?.people || {})) pushFallback(p?.id, p?.name, p?.email, p?.role === 'admin' ? 'Facilitator' : 'Deltagare');
  for (const n of Object.values(el.doc?.notes || {})) {
   if (!n?.anonymous) pushFallback(n?.authorId, n?.authorName, n?.kind === 'person' ? n.personEmail : '');
   if (n?.kind === 'person') pushFallback(n.personEmail || n.id, n.personName || n.title, n.personEmail, n.personRole);
  }
  return {
   ...(hostCtx && typeof hostCtx === 'object' ? hostCtx : {}),
   principal: hostCtx?.principal || {id: el.me?.id || 'me', name: el.me?.name || 'Deltagare', role: el.me?.role || 'participant'},
   people: docPeople,
   audienceView: Boolean(hostCtx?.audienceView || el.isAnonymizedView?.())
  };
 };
 const themeModeNow = getStudioTheme(el.getThemePreference?.()).mode === 'light' ? 'light' : 'dark';
 el._personCardCtrl?.destroy?.();
 el._personCardCtrl = attachEntityPersonHoverCard(el.root, {
  getContext: resolvePersonCtx,
  themeMode: themeModeNow,
  onOpenProfile: person =>
   el.dispatchEvent(
    new CustomEvent('concept-open-entity', {
     bubbles: true,
     composed: true,
     detail: {kind: 'person', entityKey: person?.id || person?.entityKey || '', person}
    })
   ),
  onMessagePerson: person =>
   el.dispatchEvent(
    new CustomEvent('concept-message-person', {
     bubbles: true,
     composed: true,
     detail: {person}
    })
   )
 });
 el.mediaQuery?.addEventListener?.('change', el.onSystemTheme, {signal});
 el.root.addEventListener('tool-export-items', e => el.importToolItems(e.detail?.items), {signal});
 el.root.addEventListener('studio-activity', () => (el.lastActivityAt = Date.now()), {signal});
 el.root.addEventListener(
  'tool-expand',
  e => {
   const embId = e.target?.closest?.('[data-embed-id]')?.dataset?.embedId;
   if (embId) openEmbedFocus(el, embId);
  },
  {signal}
 );
 el._onCommandCollect = e => el.handleCommandCollect(e);
 el.addEventListener(COMMAND_COLLECT_EVENT, el._onCommandCollect, {signal});
 el.addEventListener('focusin', el._onFocusIn, {signal});
 el.root.addEventListener('focusin', el._onFocusIn, {signal});
 el._onCopy = e => el.handleCopyEvent(e);
 el._onPaste = e => el.handleBoardPasteEvent(e);
 el._onGlobalClipboardKeyDown = e => {
  if (isEventInsideSuiteModal(e)) return;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'c') {
   if (!isToolElementActiveForClipboard(el, e)) return;
   const selText = el.root?.getSelection?.()?.toString?.() || globalThis.getSelection?.()?.toString?.() || '';
   if (!selText.trim()) el.copySelectedNotes(null);
  }
 };
 globalThis.addEventListener('copy', el._onCopy, {capture: true, signal});
 globalThis.addEventListener('paste', el._onPaste, {capture: true, signal});
 globalThis.addEventListener('keydown', el._onGlobalClipboardKeyDown, {capture: true, signal});
 el.bindCanvas();
 bindBoardParticipantsDrawer(el);
 bindBoardStackPeekAndBulk(el);
 el._detachMotionGuard?.();
 el._detachMotionGuard = attachPointerMotionGuard(el.boardEl);
 el.trackCleanup(
  bindItemMetaBarDelegation(el.root, {
   getPopoverHost: () => el.root,
   getActorId: () => el.me?.id || 'local',
   getActorRole: () => el.me?.role || 'member',
   canEdit: targetId => {
    const n = el.doc?.notes?.[targetId];
    return Boolean(n && canEdit(el.doc, n, el.me).ok);
   },
   isReadOnly: () => Boolean(el.doc?.closedAt && !el.isAdmin),
   getMeta: targetId => el.doc?.notes?.[targetId]?.meta || null,
   onOp: async op => {
    const targetId = String(op.targetId || '');
    await el.op({...op, id: targetId});
    return el.doc?.notes?.[targetId]?.meta || null;
   }
  })
 );
 el._detachReviewToolbar = attachSelectionReviewToolbar(el.root, {
  tool: 'whiteboard',
  hostEl: el,
  getRoomId: () => el.boardId,
  getTargetForSelection: sel => {
   const noteId = /** @type {HTMLElement | null} */ (sel.anchorEl?.closest?.('.note[data-id]'))?.dataset?.id;
   const note = noteId ? el.doc?.notes?.[noteId] : null;
   if (!note) return null;
   return {
    targetType: 'board_note',
    targetId: noteId,
    anchorLabel: `Board · ${note.title || note.kind || 'Lapp'}`,
    authorName: note.author || null,
    authorId: note.authorId || null,
    currentUserName: el.me?.name || null,
    currentUserId: el.me?.id || null
   };
  }
 });
 el._unbindChips = bindConceptChipInteractions(el.root, {
  getCatalog: () => el._graphCatalog,
  canEdit: chipEl => {
   if (!el.doc || !el.me) return false;
   const noteId = /** @type {HTMLElement | null} */ (chipEl?.closest?.('.note'))?.dataset?.id;
   const note = noteId ? el.doc.notes?.[noteId] : null;
   return note ? canEdit(el.doc, note, el.me).ok : Boolean(el.isAdmin);
  },
  allowPollVote: () => canVoteInLiveWidgets(el.doc, el.me),
  getWidgetState: id => el.getWidgetStateValue(id),
  getRoomTimer: id => el.getRoomTimerValue(id),
  getRoomContext: () => el.getRoomContextValue(),
  onWidgetAction: act => el.handleWidgetAction(act),
  onNavigateRoom: roomUuid => {
   const notCancelled = el.dispatchEvent(new CustomEvent('concept-open-room', {bubbles: true, composed: true, cancelable: true, detail: {roomUuid}}));
   if (notCancelled && typeof globalThis.location?.assign === 'function') globalThis.location.assign(`/c/r/${encodeURIComponent(roomUuid)}`);
  },
  onOpenView: view => el.dispatchEvent(new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {view}})),
  onPingPerson: payload =>
   el.dispatchEvent(
    new CustomEvent('concept-chat-ping', {
     bubbles: true,
     composed: true,
     detail: {...payload, sourceLabel: `Board · ${el.doc?.title || 'Tavla'}`, quote: ''}
    })
   ),
  onConvertToText: ({chipEl, raw, plain, occurrence}) => {
   const noteId = /** @type {HTMLElement | null} */ (chipEl?.closest?.('.note[data-id]'))?.dataset?.id;
   const note = noteId ? el.doc?.notes?.[noteId] : null;
   if (!note || !canEdit(el.doc, note, el.me).ok) return;
   if (note.kind === 'ticket' && chipEl.closest?.('.ticket-title'))
    el.op({type: 'note.update', id: noteId, patch: {title: convertTokenToPlainText(note.title, raw, plain, occurrence)}});
   else el.op({type: 'note.update', id: noteId, patch: {text: convertTokenToPlainText(note.text, raw, plain, occurrence)}});
  },
  onUpdateToken: ({parentEditable, chipEl, oldRaw, newRaw, occurrence}) => {
   if (!oldRaw || oldRaw === newRaw || (parentEditable && el.root?.activeElement === parentEditable)) return;
   const noteId = /** @type {HTMLElement | null} */ (chipEl?.closest?.('.note[data-id]'))?.dataset?.id;
   const note = noteId ? el.doc?.notes?.[noteId] : null;
   if (!note || !canEdit(el.doc, note, el.me).ok) return;
   if (note.kind === 'ticket' && chipEl.closest?.('.ticket-title')) {
    const nextTitle = convertTokenToPlainText(note.title, oldRaw, newRaw, occurrence);
    if (nextTitle !== note.title) void el.op({type: 'note.update', id: noteId, patch: {title: nextTitle}});
   } else {
    const nextText = convertTokenToPlainText(note.text, oldRaw, newRaw, occurrence);
    if (nextText !== note.text) void el.op({type: 'note.update', id: noteId, patch: {text: nextText}});
   }
  }
 });
 el._searchCtrl = createSuiteSearchController({
  mountEl: el.boardEl,
  placeholder: 'Sök lappar, tickets, tabeller, sektioner…',
  types: [
   {id: 'all', label: 'Alla'},
   {id: 'note', label: 'Lapp'},
   {id: 'ticket', label: 'Ticket'},
   {id: 'table', label: 'Tabell'},
   {id: 'checklist', label: 'Checklista'},
   {id: 'heading', label: 'Rubrik'}
  ],
  getPeople: () => el.getSearchPeople(),
  onChange: () => {
   el._searchCursor = 0;
   el.applySearchState();
  },
  onStepMatch: idx => el.focusSearchMatch(idx),
  onClose: () => {
   el.applySearchState();
   el.viewport?.focus({preventScroll: true});
  }
 });
 el._detachTextFormat = attachUniversalTextFormatShortcuts(el.root, {
  shouldIgnore: isEventInsideSuiteModal,
  onObjectFormat: kind => {
   if (!el.doc) return false;
   const ids = el.selectedIds?.size ? [...el.selectedIds] : el.selected ? [el.selected] : [];
   let touched = false;
   for (const id of ids) {
    const note = el.doc.notes?.[id];
    if (!note || !canEdit(el.doc, note, el.me).ok || typeof note.text !== 'string') continue;
    const nextText = toggleMarkdownWholeText(note.text, kind);
    if (nextText !== note.text) {
     void el.op({type: 'note.update', id, patch: {text: nextText}});
     touched = true;
    }
   }
   return touched;
  }
 });
 el.root.addEventListener(
  'keydown',
  e => {
   if (isEventInsideSuiteModal(e) || e.key !== 'Escape') return;
   if (el.root.querySelector('.suite-ref-popover') || el.root.querySelector('.panel-backdrop, .modal-backdrop')) return;
   if (el.closeTopPopover()) {
    e.preventDefault();
    e.stopPropagation();
    el.viewport?.focus({preventScroll: true});
   }
  },
  {capture: true, signal}
 );
 el.root.addEventListener(
  'keydown',
  e => {
   if (isEventInsideSuiteModal(e)) return;
   if ((e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.key.toLowerCase() === 'v') {
    e.preventDefault();
    e.stopPropagation();
    return el.openClipboardHistory();
   }
   if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    e.stopPropagation();
    return el.openSearch();
   }
   if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    const active = el.root.activeElement;
    const inText =
     (active && (active.matches?.('input, textarea, select, [contenteditable]') || active.isContentEditable)) ||
     path.some(n => n instanceof Element && (n.matches?.('input, textarea, select, [contenteditable]') || n.classList?.contains('embed-card')));
    if (
     inText ||
     el.root.querySelector('.suite-ref-popover, .panel-backdrop, .modal-backdrop, .suite-context-menu, .suite-shortcuts-backdrop') ||
     el.editing ||
     el.editingSection
    )
     return;
    e.preventDefault();
    e.stopPropagation();
    return openShortcutsModal(el.root, {tool: 'whiteboard'});
   }
   if (e.key === 'Escape') {
    if (el.root.querySelector('.suite-ref-popover') || el.root.querySelector('.panel-backdrop, .modal-backdrop')) return;
    if (el.editing) {
     e.preventDefault();
     e.stopPropagation();
     return el.stopEdit();
    }
    const active = el.root.activeElement;
    if (active && (active.matches?.('input, textarea, select, [contenteditable]') || active.isContentEditable)) {
     e.preventDefault();
     e.stopPropagation();
     active.blur?.();
     return el.viewport?.focus({preventScroll: true});
    }
    if (el.selectedIds.size > 0 || el.selected) {
     el.select(null);
     el.viewport?.focus({preventScroll: true});
    } else if (el.activeSectionId) {
     el.setActiveSection(null);
     el.viewport?.focus({preventScroll: true});
    }
   }
  },
  {signal}
 );
 el.root.addEventListener(
  'click',
  e => {
   const target = e.target instanceof Element ? e.target : null;
   if (!target) return;
   if (target.closest('.topbar')) return el.handleTopbarClick(e);
   const sact = target.closest('[data-sact]');
   if (sact) {
    const secEl = sact.closest('.section');
    if (secEl?.dataset.id) el.sectionMenu(secEl.dataset.id, sact);
   }
  },
  {signal}
 );
 el.$('.topbar').addEventListener(
  'keydown',
  e => {
   if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.title') && el.isAdmin) {
    e.preventDefault();
    el.startTitleEdit();
   }
  },
  {signal}
 );
 el.$('.zoombar').addEventListener(
  'click',
  e => {
   const z = e.target.closest('button')?.dataset.z;
   if (z === 'fit') el.fit();
   else if (z) el.zoomAt(z === '+' ? 1.2 : 1 / 1.2);
  },
  {signal}
 );
 el.trackCleanup(() => {
  el._unbindChips?.();
  el._unbindChips = null;
  el._liveTicker?.disconnect?.();
  el._liveTicker = null;
  el._personCardCtrl?.destroy?.();
  el._personCardCtrl = null;
  el._detachReviewToolbar?.();
  el._detachReviewToolbar = null;
  el._detachTextFormat?.();
  el._detachTextFormat = null;
  el._detachMotionGuard?.();
  el._detachMotionGuard = null;
  if (Array.isArray(el._activeRefDetach)) {
   for (const fn of el._activeRefDetach) fn?.();
   el._activeRefDetach = [];
  }
  el._unbindHistory?.();
  el._unbindHistory = null;
  el.docBar?.destroy?.();
  el.docBar = null;
  el.rt?.close();
  el.rt = null;
  if (el._viewRaf) cancelAnimationFrame(el._viewRaf);
  el._viewRaf = 0;
  el.cancelSmoothZoom();
  clearTimeout(el._zoomIdleTimer);
  el._zoomIdleTimer = null;
  clearTimeout(el._fastFlushTimer);
  el._fastFlushTimer = null;
  el._vpResizeObs?.disconnect();
  el._vpResizeObs = null;
  clearInterval(el.clock);
  clearTimeout(el._drawerCloseTimer);
  clearTimeout(el._layoutAnimTimer);
  el._layoutAnimTimer = null;
 });
}
