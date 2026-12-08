// Mönsterdetektering, bekräftelsepopover vid överskrivning, undanflyttning och semantisk strukturering.

import {buildEvictPlacementOps, captureOverwrittenSnapshot} from '../evict.mjs';
import {cellKey, evaluateWorkbook, parseCellKey} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {ORGANIZE_MODE_LABELS, planSemanticOrganize} from '../organize.mjs';
import {analyzeSelectionPattern, inspectPatternFillAhead} from '../patterns.mjs';

/** Sparar överskrivna värden och returnerar toast-knapp för undanflyttning. */
export function recordOverwrittenAndBuildToastAction(host, sheet, changes) {
 const snap = captureOverwrittenSnapshot(sheet, changes, sheet?.id);
 if (!snap?.items?.length) {
  host._evictTabArmed = false;
  return null;
 }
 host.lastOverwritten = {
  ...snap,
  anchorCol: host.activeCell?.col ?? 0,
  anchorRow: host.activeCell?.row ?? 0
 };
 host.lastEvictPlacement = null;
 host._evictTabArmed = true;
 return {
  label: `↪ Flytta undan ${snap.items.length} (Tab)`,
  act: 'evict-overwritten'
 };
}

/** Markerar cellnycklar med tillfällig pulsanimation. */
export function flashCellKeys(host, keys, kind = 'evicted') {
 clearTimeout(host._pulseTimer);
 host._pulseKind = kind;
 host._pulseKeys = new Set(keys || []);
 if (!host._pulseKeys.size) return;
 host._pulseTimer = setTimeout(() => {
  host._pulseKind = '';
  host._pulseKeys = new Set();
  host.shell?.querySelectorAll?.('.a-cell.is-evicted-pulse, .a-cell.is-organized-pulse').forEach(el => {
   el.classList.remove('is-evicted-pulse', 'is-organized-pulse');
  });
 }, 1550);
}

/** Flyttar undan senast överskrivna cellvärden till höger, under eller nytt blad. */
export function evictLastOverwritten(host, {cycle = false, mode = null} = {}) {
 if (!host.lastOverwritten || !host.doc) return false;
 if (!host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return false;
 }
 const targetMode = mode || (cycle && host.lastEvictPlacement ? host.lastEvictPlacement.nextMode : 'right');
 const res = buildEvictPlacementOps(host.doc, host.lastOverwritten, {
  mode: targetMode,
  previousPlacement: host.lastEvictPlacement
 });
 if (!res?.ok || !res.ops?.length) {
  if (res?.reason) host.showToast(res.reason);
  return false;
 }
 for (const op of res.ops) host.sendOp(op);
 host.lastEvictPlacement = {...res.placement, nextMode: res.nextMode};
 if (res.placement.sheetId === host.activeSheet()?.id) {
  flashCellKeys(host, res.placement.keys, 'evicted');
 }
 const placeLabel = res.mode === 'sheet' ? 'nytt blad' : res.mode === 'below' ? 'under' : 'till höger';
 const nextLabel = res.nextMode === 'below' ? '↻ Flytta under (Tab)' : res.nextMode === 'sheet' ? '↻ Till nytt blad (Tab)' : '↻ Flytta till höger (Tab)';
 host._evictTabArmed = true;
 host.showToast(`Flyttade ${res.placement.keys.length} överskrivna värden ${placeLabel} (${res.placement.rangeRef}) · Ctrl+Z ångrar`, {
  label: nextLabel,
  act: 'evict-cycle'
 });
 host.render();
 return true;
}

/** Strukturerar markerade celler semantiskt (tabell, nyckel-värde, grupperat, transponerat). */
export function runSemanticOrganize(host, requestedMode = null, {cycle = false} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc) return false;
 if (!host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return false;
 }
 const bounds = host.selectionBounds();
 const sess = host._organizeSession;
 const sameBounds = (a, b) => Boolean(a && b && a.c1 === b.c1 && a.c2 === b.c2 && a.r1 === b.r1 && a.r2 === b.r2);
 const canCycleSess = Boolean(
  sess && sess.sheetId === sheet.id && sameBounds(bounds, sess.targetBounds) && (cycle || requestedMode === null || requestedMode === 'auto')
 );

 let sourceDoc = host.workingDoc();
 let planBounds = bounds;
 let effectiveReqMode = requestedMode || 'auto';
 const snapshotOriginCells = {};
 const extraPrevClearKeys = [];

 if (canCycleSess) {
  effectiveReqMode = cycle || requestedMode === null || requestedMode === 'auto' ? sess.nextMode : requestedMode;
  planBounds = sess.originBounds;
  const nextCells = {...(sheet.cells || {})};
  for (let r = sess.targetBounds.r1; r <= sess.targetBounds.r2; r++) {
   for (let c = sess.targetBounds.c1; c <= sess.targetBounds.c2; c++) {
    const k = cellKey(c, r);
    if (!nextCells[k]?.redacted) {
     delete nextCells[k];
     extraPrevClearKeys.push(k);
    }
   }
  }
  for (const [k, cellObj] of Object.entries(sess.originCells || {})) {
   if (!sheet.cells?.[k]?.redacted) nextCells[k] = {...cellObj};
  }
  sourceDoc = {
   ...sourceDoc,
   sheets: {
    ...sourceDoc.sheets,
    [sheet.id]: {...sheet, cells: nextCells}
   }
  };
 } else {
  for (let r = bounds.r1; r <= bounds.r2; r++) {
   for (let c = bounds.c1; c <= bounds.c2; c++) {
    const k = cellKey(c, r);
    const cObj = sheet.cells?.[k];
    if (cObj && !cObj.redacted) snapshotOriginCells[k] = {...cObj};
   }
  }
 }

 const evalCells = canCycleSess ? null : host.lastEvalCells || host.evaluatedSheet(sheet.id).cells || {};
 const plan = planSemanticOrganize(sourceDoc, sheet.id, planBounds, {
  mode: effectiveReqMode,
  evalCells
 });
 if (!plan?.ok || !plan.ops?.length) {
  if (plan?.reason) host.showToast(plan.reason);
  return false;
 }

 const finalOps = plan.ops.map((op, idx) => {
  if (idx !== 0 || op.type !== 'cell:batch' || !extraPrevClearKeys.length) return op;
  const touched = new Set(op.changes.map(ch => parseCellKey(ch.key)?.key).filter(Boolean));
  const clears = extraPrevClearKeys.filter(k => !touched.has(k)).map(k => ({key: k, clear: true, skipHistory: true}));
  return {...op, changes: [...clears, ...op.changes]};
 });

 host._organizeSession = {
  sheetId: sheet.id,
  originBounds: planBounds,
  targetBounds: plan.targetBounds,
  originCells: canCycleSess ? sess.originCells : snapshotOriginCells,
  mode: plan.mode,
  nextMode: plan.nextMode
 };

 for (const op of finalOps) host.sendOp(op);
 host.extraSelections = [];
 host.selAnchor = {col: plan.targetBounds.c1, row: plan.targetBounds.r1};
 host.selFocus = {col: plan.targetBounds.c2, row: plan.targetBounds.r2};
 host.activeCell = {col: plan.targetBounds.c1, row: plan.targetBounds.r1};
 flashCellKeys(host, plan.movedKeys, 'organized');

 const nextLbl = ORGANIZE_MODE_LABELS[plan.nextMode] || plan.nextMode;
 const acts = [{label: `↻ ${nextLbl}`, act: 'organize-next'}];
 if (plan.suggestTable && !host.selectedTable()) {
  acts.push({label: '⊞ Gör till tabell', act: 'organize-make-table'});
 }
 const fNote = plan.rewrittenFormulaCount ? ` · ${plan.rewrittenFormulaCount} formler uppdaterade` : '';
 host.showToast(`Strukturerade som ${plan.label} (${plan.movedCount} celler${fNote}) · Ctrl+Z ångrar`, acts);
 host.render();
 return true;
}

export function closePatternConfirmPopover(host) {
 host._patternConfirmNav = null;
 if (host._patternConfirmEl) {
  host._patternConfirmEl.remove();
  host._patternConfirmEl = null;
 }
}

export function applyDetectedPattern(host, {count = 5, asFormula = false, force = false, evictOverwritten = false} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return false;
 if (!force) return triggerSmartPatternFill(host, {count, asFormula});
 const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
 const pat = analyzeSelectionPattern(sheet, evalCells, host.selectionBounds());
 if (!pat) {
  host.showToast('Inget tydligt mönster hittades i markeringen.');
  return false;
 }
 const op = pat.toBatchOps({count, asFormula, sheetId: sheet.id});
 if (!op?.changes?.length) return false;
 closePatternConfirmPopover(host);
 const evictAction = recordOverwrittenAndBuildToastAction(host, sheet, op.changes);
 host.sendOp(op);
 if (evictOverwritten && evictAction) {
  evictLastOverwritten(host, {mode: 'right'});
 } else {
  const evictCount = evictAction ? host.lastOverwritten?.items?.length || 0 : 0;
  host.showToast(
   evictCount > 0
    ? `Fortsatte "${pat.label}" (${op.changes.length} celler · ${evictCount} överskrivna)`
    : `Fortsatte "${pat.label}" (${op.changes.length} celler · Ctrl+Z ångrar)`,
   evictAction
  );
 }
 return true;
}

export function triggerSmartPatternFill(host, {count = 5, asFormula = false} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return false;
 const evalCells = host.lastEvalCells || evaluateWorkbook(host.workingDoc()).sheets?.[sheet.id]?.cells || {};
 const bounds = host.selectionBounds();
 const pat = analyzeSelectionPattern(sheet, evalCells, bounds);
 if (!pat) {
  host.showToast('Inget tydligt mönster hittades i markeringen.');
  return false;
 }
 const ahead = inspectPatternFillAhead(sheet, evalCells, bounds, pat, {
  defaultCount: count
 });
 if (!ahead.needsConfirmation) {
  return applyDetectedPattern(host, {count, asFormula, force: true});
 }
 openPatternConfirmPopover(host, {pat, ahead, count, asFormula});
 return true;
}

export function openPatternConfirmPopover(host, {pat, ahead, count = 5, asFormula = false}) {
 closePatternConfirmPopover(host);
 if (!host.shell) return;

 const pop = document.createElement('div');
 pop.className = 'a-pattern-confirm';
 pop.setAttribute('role', 'dialog');
 pop.setAttribute('aria-label', 'Bekräfta mönsterfyllning framför befintliga data');

 const head = document.createElement('div');
 head.className = 'a-pc-head';
 const title = document.createElement('strong');
 title.textContent = `Skriver över data vid fortsättning (${pat.label})`;
 const closeX = document.createElement('button');
 closeX.type = 'button';
 closeX.className = 'a-btn';
 closeX.textContent = '×';
 closeX.setAttribute('aria-label', 'Avbryt');
 head.append(title, closeX);

 const desc = document.createElement('div');
 desc.className = 'a-pc-desc';
 const previewBlocker = `${ahead.blockerKey}: "${ahead.blockerRaw}"`;
 desc.textContent =
  ahead.gapCount > 0
   ? `Det finns befintlig data om ${ahead.gapCount} steg (${previewBlocker}). Med +${count} skrivs ${ahead.wouldOverwriteCount} ${ahead.wouldOverwriteCount === 1 ? 'cell' : 'celler'} över.`
   : `Målcellen ${previewBlocker} innehåller redan data. Vill du skriva över ${ahead.wouldOverwriteCount} ${ahead.wouldOverwriteCount === 1 ? 'cell' : 'celler'} med +${count}?`;

 let useFormula = Boolean(asFormula);
 const acts = document.createElement('div');
 acts.className = 'a-pc-actions';

 const makeActionBtn = (cls, text, onClick) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
 };

 let primaryBtn = null;
 if (ahead.gapCount > 0) {
  primaryBtn = makeActionBtn('a-btn primary', `Fyll fram tills data (+${ahead.gapCount}) · Enter`, () => {
   applyDetectedPattern(host, {
    count: ahead.gapCount,
    asFormula: useFormula,
    force: true
   });
   host.shell?.focus({preventScroll: true});
  });
  acts.append(primaryBtn);
 }

 const overwriteBtn = makeActionBtn('a-btn is-warn', `Överskrid med +${count}`, () => {
  applyDetectedPattern(host, {count, asFormula: useFormula, force: true});
  host.shell?.focus({preventScroll: true});
 });
 acts.append(overwriteBtn);
 if (!primaryBtn) primaryBtn = overwriteBtn;

 acts.append(
  makeActionBtn('a-btn', `↪ Flytta undan & fyll (+${count})`, () => {
   applyDetectedPattern(host, {
    count,
    asFormula: useFormula,
    force: true,
    evictOverwritten: true
   });
   host.shell?.focus({preventScroll: true});
  })
 );

 if (pat.formulaTemplate) {
  const fBtn = makeActionBtn(`a-btn${useFormula ? ' on' : ''}`, 'ƒx Formel', () => {
   useFormula = !useFormula;
   fBtn.classList.toggle('on', useFormula);
  });
  fBtn.title = `Växla mellan fasta värden och formel (${pat.formulaTemplate})`;
  acts.append(fBtn);
 }

 acts.append(
  makeActionBtn('a-btn', `⧉ Kopiera samma värde (+${ahead.gapCount > 0 ? ahead.gapCount : count})`, () => {
   closePatternConfirmPopover(host);
   host.applyRepeatSameValues({
    count: ahead.gapCount > 0 ? ahead.gapCount : count
   });
   host.shell?.focus({preventScroll: true});
  })
 );

 const dismiss = () => {
  closePatternConfirmPopover(host);
  host.shell?.focus({preventScroll: true});
 };
 closeX.addEventListener('click', dismiss);
 acts.append(makeActionBtn('a-btn', 'Avbryt (Esc)', dismiss));

 const hint = document.createElement('div');
 hint.className = 'a-pc-hint';
 hint.textContent = '← → välj alternativ · Enter bekräfta · Esc avbryt';

 pop.append(head, desc, acts, hint);
 host.shell.append(pop);
 host._patternConfirmEl = pop;

 const navBtns = [...acts.querySelectorAll('button')];
 const handleConfirmKey = e => {
  e.stopPropagation();
  if (e.key === 'Escape') {
   e.preventDefault();
   dismiss();
   return;
  }
  if (!navBtns.length) return;
  const curEl = host.root?.activeElement || document.activeElement;
  let idx = navBtns.indexOf(curEl);
  if (idx < 0) idx = Math.max(0, navBtns.indexOf(primaryBtn));

  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
   e.preventDefault();
   navBtns[(idx + 1) % navBtns.length]?.focus?.({preventScroll: true});
   return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
   e.preventDefault();
   navBtns[(idx - 1 + navBtns.length) % navBtns.length]?.focus?.({
    preventScroll: true
   });
   return;
  }
  if (e.key === 'Home') {
   e.preventDefault();
   navBtns[0]?.focus?.({preventScroll: true});
   return;
  }
  if (e.key === 'End') {
   e.preventDefault();
   navBtns[navBtns.length - 1]?.focus?.({preventScroll: true});
   return;
  }
  if (e.key === 'Tab') {
   e.preventDefault();
   const step = e.shiftKey ? -1 : 1;
   navBtns[(idx + step + navBtns.length) % navBtns.length]?.focus?.({
    preventScroll: true
   });
   return;
  }
  if (e.key === 'Enter' || e.key === ' ') {
   e.preventDefault();
   const targetBtn = navBtns.includes(curEl) ? curEl : closeX === curEl ? closeX : primaryBtn;
   targetBtn?.click?.();
  }
 };
 host._patternConfirmNav = handleConfirmKey;
 pop.addEventListener('pointerdown', e => e.stopPropagation());
 pop.addEventListener('keydown', handleConfirmKey);
 primaryBtn?.focus?.({preventScroll: true});
 requestAnimationFrame(() => primaryBtn?.focus?.({preventScroll: true}));
}
