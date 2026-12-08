// Tidsrese-tidslinje, uppspelning och sparning för Concept | Ark.

import {computeDocumentStats, recordLocalRevision} from '../../suite/docStats.mjs';
import {describeSaveState} from '../../suite/tokens.mjs';
import {applyArkOp, canEditArk} from '../model.mjs';
import {extractRestorableWorkbookSnapshot} from '../modelState.mjs';
import {getArkTimeline, hasArkEditLog, reconstructArkStateAtStep} from '../timeline.mjs';

/** Hoppar till angivet historiksteg i skrivskyddat tidsreseläge. */
export function setTimelineStep(host, stepIndex, {stopPlay = false} = {}) {
 if (!host.doc) return;
 if (stopPlay && host.timelinePlaying) {
  clearInterval(host._timelineTimer);
  host._timelineTimer = null;
  host.timelinePlaying = false;
 }
 const tl = getArkTimeline(host.doc);
 if (tl.totalSteps === 0) return;
 if (host.editingKey) {
  host.editingKey = null;
  host.editingDraft = '';
 }
 host.clearFxDirtyState?.();
 if (host.whatIf) {
  host.whatIf = null;
  host.whatIfPreviewDoc = null;
 }
 if (host.goalSeek) {
  host.goalSeek = null;
  host.goalSeekPreviewDoc = null;
 }
 host.pendingPlacement = null;
 host.closeAllPopovers();
 if (!host._timelineStepsCache || host._timelineStepsCache.docRef !== host.doc) {
  host._timelineStepsCache = {docRef: host.doc, states: new Map()};
 }
 const res = reconstructArkStateAtStep(host.doc, stepIndex, applyArkOp, host._timelineStepsCache);
 host.timelineIndex = res.stepIndex;
 host.timelineChangedKeys = res.changedKeys || [];
 if (host.timelineSheetId && res.doc?.sheets?.[host.timelineSheetId]) {
  res.doc = {...res.doc, activeSheetId: host.timelineSheetId};
 } else if (res.sheetId && res.doc?.sheets?.[res.sheetId]) {
  res.doc = {...res.doc, activeSheetId: res.sheetId};
 }
 host.timelinePreviewDoc = res.doc;
 host._evalDocRef = null;
 host._evalCache = null;
 host._demoCache = null;
 host.render();
}

/** Stegar tidslinjen framåt eller bakåt. */
export function stepTimeline(host, delta = 0) {
 if (!host.doc) return;
 const tl = getArkTimeline(host.doc);
 if (tl.totalSteps === 0) return;
 const cur = host.timelineIndex === null ? tl.totalSteps : host.timelineIndex;
 const next = Math.max(0, Math.min(tl.totalSteps, cur + Math.trunc(Number(delta) || 0)));
 setTimelineStep(host, next, {stopPlay: true});
}

/** Växlar uppspelning av redigeringstidslinjen. */
export function toggleTimelinePlayback(host) {
 if (!host.doc) return;
 const tl = getArkTimeline(host.doc);
 if (tl.totalSteps === 0) return;
 if (host.timelinePlaying) {
  clearInterval(host._timelineTimer);
  host._timelineTimer = null;
  host.timelinePlaying = false;
  syncTimelineBarUi(host);
  return;
 }
 if (host.timelineIndex === null || host.timelineIndex >= tl.totalSteps) {
  setTimelineStep(host, 0, {stopPlay: false});
 }
 host.timelinePlaying = true;
 syncTimelineBarUi(host);
 const delay = Math.max(220, Math.round(900 / (host.timelineSpeed || 1)));
 host._timelineTimer = setInterval(() => {
  const curTl = getArkTimeline(host.doc);
  if (!host.timelinePlaying || curTl.totalSteps === 0) {
   clearInterval(host._timelineTimer);
   host._timelineTimer = null;
   host.timelinePlaying = false;
   syncTimelineBarUi(host);
   return;
  }
  const nextStep = (host.timelineIndex ?? 0) + 1;
  if (nextStep > curTl.totalSteps) {
   clearInterval(host._timelineTimer);
   host._timelineTimer = null;
   host.timelinePlaying = false;
   syncTimelineBarUi(host);
   return;
  }
  setTimelineStep(host, nextStep, {stopPlay: false});
  if (nextStep >= curTl.totalSteps) {
   clearInterval(host._timelineTimer);
   host._timelineTimer = null;
   host.timelinePlaying = false;
   syncTimelineBarUi(host);
  }
 }, delay);
}

/** Växlar uppspelningshastighet mellan 0.5x, 1x och 2x. */
export function cycleTimelineSpeed(host) {
 const speeds = [0.5, 1, 2];
 const idx = speeds.indexOf(host.timelineSpeed);
 host.timelineSpeed = speeds[(idx + 1) % speeds.length];
 if (host.timelinePlaying) {
  clearInterval(host._timelineTimer);
  host._timelineTimer = null;
  host.timelinePlaying = false;
  toggleTimelinePlayback(host);
  return;
 }
 syncTimelineBarUi(host);
}

/** Öppnar redigeringstidslinjen som popup när historik finns (T-1933 / Zero-Leak). */
export function openTimelinePopup(host) {
 const hasHistory = hasArkEditLog(host.doc);
 if (!host.doc || !hasHistory) return false;
 host.timelineOpen = true;
 syncTimelineBarUi(host);
 host.render();
 return true;
}

/** Stänger redigeringstidslinjen (och lämnar tidsresa om aktiv). */
export function closeTimelinePopup(host) {
 host.timelineOpen = false;
 if (host.isTimeTraveling?.()) {
  exitTimeTravel(host);
  return true;
 }
 syncTimelineBarUi(host);
 host.render();
 return true;
}

/** Växlar visning av redigeringstidslinjen. */
export function toggleTimelinePopup(host) {
 if (host.isTimeTraveling?.()) {
  exitTimeTravel(host);
  return false;
 }
 if (host.timelineOpen) return closeTimelinePopup(host);
 return openTimelinePopup(host);
}

/** Lämnar tidsreseläget och återgår till nuvarande dokument. */
export function exitTimeTravel(host) {
 const wasOpen = Boolean(host.timelineOpen);
 host.timelineOpen = false;
 if (!host.isTimeTraveling() && !host.timelinePreviewDoc) {
  if (wasOpen) syncTimelineBarUi(host);
  return;
 }
 clearInterval(host._timelineTimer);
 host._timelineTimer = null;
 host.timelinePlaying = false;
 host.timelineIndex = null;
 host.timelinePreviewDoc = null;
 host.timelineChangedKeys = [];
 host.timelineSheetId = null;
 host.clearFxDirtyState?.();
 host._evalDocRef = null;
 host._evalCache = null;
 host._demoCache = null;
 syncTimelineBarUi(host);
 host.render();
 host.shell?.focus({preventScroll: true});
}

/** Öppnar bekräftande modal för att återställa arbetsboken till aktivt tidsresesteg. */
export function requestRestoreTimelineStep(host) {
 if (!host.doc || !host.isTimeTraveling?.() || !host.timelinePreviewDoc) return false;
 if (!canEditArk(host.doc, host.me)) return false;
 const tl = getArkTimeline(host.doc);
 const stepIndex = Math.max(0, Math.min(tl.totalSteps, host.timelineIndex ?? tl.totalSteps));
 if (stepIndex >= tl.totalSteps) return false;
 const snapshot = extractRestorableWorkbookSnapshot(host.timelinePreviewDoc);
 if (!snapshot) return false;
 if (host.timelinePlaying) {
  clearInterval(host._timelineTimer);
  host._timelineTimer = null;
  host.timelinePlaying = false;
 }
 const entry = stepIndex > 0 ? tl.entries[stepIndex - 1] || null : null;
 host._timelineRestoreDraft = {
  stepIndex,
  totalSteps: tl.totalSteps,
  summary: entry?.summary || (stepIndex === 0 ? 'Utgångsläge före första registrerade redigeringen' : `Steg ${stepIndex}`),
  by: entry?.by || 'Deltagare',
  at: Number(entry?.at) || 0,
  snapshot
 };
 host.modalKind = 'timeline-restore';
 host.render();
 return true;
}

/** Synkroniserar bottenslidens UI med aktuellt tidslinjetillstånd (dold som standard tills öppnad). */
export function syncTimelineBarUi(host) {
 if (!host.timelineBar) return;
 const isWidget = host.getAttribute('mode') === 'widget';
 const hasHistory = hasArkEditLog(host.doc);
 const isReplay = host.isTimeTraveling();
 if (isWidget || !host.doc || !hasHistory || (!host.timelineOpen && !isReplay)) {
  host.timelineBar.sync({visible: false});
  return;
 }
 const tl = getArkTimeline(host.doc);
 const idx = isReplay ? Math.max(0, Math.min(tl.totalSteps, host.timelineIndex ?? tl.totalSteps)) : tl.totalSteps;
 const entry = isReplay && idx > 0 ? tl.entries[idx - 1] || null : null;
 host.timelineBar.sync({
  visible: true,
  totalSteps: tl.totalSteps,
  stepIndex: idx,
  isReplay,
  isPlaying: host.timelinePlaying,
  speed: host.timelineSpeed,
  canEdit: canEditArk(host.doc, host.me),
  entry
 });
}

/** Sparar dokumentet direkt (lokalt eller via realtidskanalen). */
export async function saveArkNow(host) {
 if (host.editingKey) host.commitInlineEdit(true);
 if (host._fxDirtyKey) host.commitFxEdit?.({keepFocusOnShell: true});
 if (!host.rt?.flushNow) {
  host.lastSavedAt = Date.now();
  if (host.doc) {
   recordLocalRevision(host.roomId || host.doc.id, {
    tool: 'ark',
    title: host.doc.title,
    label: 'Manuell sparning',
    summary: computeDocumentStats('ark', host.doc).primaryLabel,
    snapshot: host.doc
   });
  }
  updateSaveUi(host);
  host.showToast('Sparat lokalt');
  return true;
 }
 host.saveState = 'saving';
 updateSaveUi(host);
 try {
  await host.rt.flushNow();
  host.saveState = 'saved';
  host.lastSavedAt = Date.now();
  if (host.doc) {
   recordLocalRevision(host.roomId || host.doc.id, {
    tool: 'ark',
    title: host.doc.title,
    label: 'Sparad checkpoint',
    summary: computeDocumentStats('ark', host.doc).primaryLabel,
    snapshot: host.doc
   });
  }
  updateSaveUi(host);
  host.showToast('Sparat!');
  return true;
 } catch {
  host.saveState = 'dirty';
  updateSaveUi(host);
  host.showToast('Kunde inte spara just nu.');
  return false;
 }
}

/** Uppdaterar spara-knapp och dokumentrad med aktuell sparningsstatus. */
export function updateSaveUi(host) {
 host.docBar?.sync();
 host.syncFooterStatsDom();
 const btn = host.shell?.querySelector('[data-action="save"]');
 if (!btn) return;
 const ui = describeSaveState(host.saveState);
 btn.dataset.saveState = host.saveState || 'saved';
 btn.title = ui.title;
 const span = btn.querySelector('span');
 if (span) span.textContent = ui.label;
}
