// Tidsrese-tidslinje, uppspelning och sparning för Concept | Ark.

import {computeDocumentStats, recordLocalRevision} from '../../suite/docStats.mjs';
import {describeSaveState} from '../../suite/tokens.mjs';
import {applyArkOp} from '../model.mjs';
import {getArkTimeline, reconstructArkStateAtStep} from '../timeline.mjs';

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

/** Lämnar tidsreseläget och återgår till nuvarande dokument. */
export function exitTimeTravel(host) {
 if (!host.isTimeTraveling() && !host.timelinePreviewDoc) return;
 clearInterval(host._timelineTimer);
 host._timelineTimer = null;
 host.timelinePlaying = false;
 host.timelineIndex = null;
 host.timelinePreviewDoc = null;
 host.timelineChangedKeys = [];
 host.timelineSheetId = null;
 host._evalDocRef = null;
 host._evalCache = null;
 host._demoCache = null;
 host.render();
 host.shell?.focus({preventScroll: true});
}

/** Synkroniserar bottenslidens UI med aktuellt tidslinjetillstånd. */
export function syncTimelineBarUi(host) {
 if (!host.timelineBar) return;
 const isWidget = host.getAttribute('mode') === 'widget';
 if (isWidget || !host.doc) {
  host.timelineBar.sync({visible: false});
  return;
 }
 const tl = getArkTimeline(host.doc);
 const isReplay = host.isTimeTraveling();
 const idx = isReplay ? Math.max(0, Math.min(tl.totalSteps, host.timelineIndex ?? tl.totalSteps)) : tl.totalSteps;
 const entry = isReplay && idx > 0 ? tl.entries[idx - 1] || null : null;
 host.timelineBar.sync({
  visible: true,
  totalSteps: tl.totalSteps,
  stepIndex: idx,
  isReplay,
  isPlaying: host.timelinePlaying,
  speed: host.timelineSpeed,
  entry
 });
}

/** Sparar dokumentet direkt (lokalt eller via realtidskanalen). */
export async function saveArkNow(host) {
 if (host.editingKey) host.commitInlineEdit(true);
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
  host.showToast('Sparat lokalt ✓');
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
