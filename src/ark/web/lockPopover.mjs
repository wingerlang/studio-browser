// Kontextuell popover för "Lås svaret & böj verkligheten" (T-1770) i Concept | Ark.
// Genererar HTML-sträng utan DOM-mutering eller sidoeffekter.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml} from '../../suite/tokens.mjs';
import {cellKey, parseCellKey} from '../formula.mjs';
import {listElasticCandidates, solveLockedTarget} from '../reverseSolve.mjs';
import {formatGoalNum, normalizeGoalTargetValue} from './scenarioController.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function previewLockDraft(doc, sheetId, draft) {
 if (!doc || !sheetId || !draft) return null;
 const effTarget = normalizeGoalTargetValue(draft.targetValueInput, draft.colType);
 if (!effTarget || !draft.byKey) return null;
 return solveLockedTarget(doc, sheetId, {
  targetKey: draft.targetKey,
  targetValue: effTarget,
  byKey: draft.byKey
 });
}

export function openCellLockPopover(host, key = null) {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc || !host.canMutateDoc?.()) {
  if (host.isTimeTraveling?.()) host.showTimeTravelReadOnlyToast?.();
  return false;
 }
 const tKey = parseCellKey(key)?.key || cellKey(host.activeCell.col, host.activeCell.row);
 const raw = safeStr(sheet.cells?.[tKey]?.raw).trim();
 if (!raw.startsWith('=')) {
  host.showToast('Markera en formelcell (=…) för att låsa målvärde.');
  return false;
 }
 const candRes = listElasticCandidates(host.doc, sheet.id, tKey, {actor: host.me});
 if (!candRes.ok) {
  host.showToast(('error' in candRes ? candRes.error : '') || 'Kan inte låsa denna cell.');
  return false;
 }

 const parsed = parseCellKey(tKey);
 const colType = parsed ? sheet.columns?.[String(parsed.col)]?.type || 'text' : 'text';
 const existingLock = sheet.lockedTargets?.[tKey] || null;
 const evalRec = host.evaluatedSheet?.(sheet.id)?.cells?.[tKey];
 const initialVal = existingLock ? String(existingLock.targetValue) : typeof evalRec?.numeric === 'number' ? String(evalRec.numeric) : '';
 const initialBy = existingLock?.byKey || candRes.defaultByKey;

 host.closeAllPopovers?.();
 host.lockPopKey = tKey;
 host.lockDraft = {
  sheetId: sheet.id,
  targetKey: tKey,
  colType,
  targetValueInput: initialVal,
  byKey: initialBy,
  candidates: candRes.candidates,
  isLocked: Boolean(existingLock && existingLock.enabled !== false)
 };
 host.render();
 requestAnimationFrame(() => {
  const inp = host.shell?.querySelector?.('[data-lock-target-input]');
  inp?.focus?.();
  inp?.select?.();
 });
 return true;
}

export function renderLockPopoverHtml(host, sheet, evalCells) {
 const key = host.lockPopKey;
 const draft = host.lockDraft;
 if (!sheet || !key || !draft || draft.targetKey !== key) return '';
 const existingLock = sheet.lockedTargets?.[key] || null;
 const isLocked = Boolean(existingLock && existingLock.enabled !== false);
 const rec = evalCells?.[key];
 const preview = previewLockDraft(host.doc, sheet.id, draft);
 const previewOk = Boolean(preview?.ok);
 const previewText = !safeStr(draft.targetValueInput).trim()
  ? 'Ange önskat målvärde…'
  : !draft.byKey
    ? 'Saknar justerbar uppströmscell.'
    : preview?.ok
      ? `${preview.byKey}: ${formatGoalNum(preview.originalInput)} → ${formatGoalNum(preview.solvedInput)}`
      : ('error' in (preview || {}) ? /** @type {{ error?: string }} */ (preview).error : '') || 'Ingen lösning hittades.';

 const candOptionsHtml = draft.candidates.length
  ? draft.candidates
     .map(c => {
      const pctText = c.sharePct > 0 ? ` · ${Math.round(c.sharePct)}% känslighet` : '';
      return `<option value="${escHtml(c.key)}"${c.key === draft.byKey ? ' selected' : ''}>${escHtml(c.label)}${escHtml(pctText)}</option>`;
     })
     .join('')
  : '<option value="">Ingen justerbar indata</option>';

 return `<div class="a-lock-pop" data-lock-pop role="dialog" aria-label="Lås svaret och böj verkligheten">
  <div class="a-pop-head">
   <span>${iconSvg('lock', {size: 13})} Lås svaret · ${escHtml(key)}${rec?.display ? ` (${escHtml(rec.display)})` : ''}</span>
   <button type="button" class="a-btn" style="height:20px;padding:0 6px" data-lock-close aria-label="Stäng">×</button>
  </div>
  <label class="a-lock-field">
   <span>Önskat målvärde</span>
   <input type="text" class="a-gs-input" data-lock-target-input value="${escHtml(draft.targetValueInput)}" placeholder="${draft.colType === 'percent' ? 't.ex. 25%' : 't.ex. 500000'}" aria-label="Önskat målvärde">
  </label>
  <label class="a-lock-field">
   <span>Elastisk hävstång (auto-vald efter känslighet)</span>
   <select class="a-gs-select" data-lock-by-select aria-label="Elastisk hävstång">${candOptionsHtml}</select>
  </label>
  <div class="a-lock-preview${preview && !previewOk ? ' err' : ''}" data-lock-preview>${escHtml(previewText)}</div>
  <div class="a-lock-actions">
   <button type="button" class="a-btn primary" data-lock-apply ${previewOk ? '' : 'disabled'}>${isLocked ? 'Uppdatera lås' : `${iconSvg('lock', {size: 12})}<span>Lås mål</span>`}</button>
   ${isLocked ? `<button type="button" class="a-btn" data-lock-unlock>${iconSvg('unlock', {size: 12})}<span>Lås upp</span></button>` : ''}
  </div>
  <div class="a-lock-tip">Tips: Alt+dra horisontellt på siffror eller låst mål för 60 fps simulering.</div>
 </div>`;
}

export function wireLockPopover(host, popEl, sheet) {
 if (!popEl || !sheet) return;
 popEl.addEventListener('pointerdown', e => e.stopPropagation());
 popEl.addEventListener('click', e => e.stopPropagation());

 const syncPreview = () => {
  const preview = previewLockDraft(host.doc, sheet.id, host.lockDraft);
  const el = popEl.querySelector('[data-lock-preview]');
  const btn = popEl.querySelector('[data-lock-apply]');
  if (el) {
   el.className = `a-lock-preview${preview && !preview.ok ? ' err' : ''}`;
   el.textContent = !safeStr(host.lockDraft?.targetValueInput).trim()
    ? 'Ange önskat målvärde…'
    : preview?.ok
      ? `${preview.byKey}: ${formatGoalNum(preview.originalInput)} → ${formatGoalNum(preview.solvedInput)}`
      : ('error' in (preview || {}) ? /** @type {{ error?: string }} */ (preview).error : '') || 'Ingen lösning hittades.';
  }
  if (btn) btn.disabled = !preview?.ok;
 };

 const applyCurrent = () => {
  if (!host.lockDraft) return;
  const effTarget = normalizeGoalTargetValue(host.lockDraft.targetValueInput, host.lockDraft.colType);
  const preview = previewLockDraft(host.doc, sheet.id, host.lockDraft);
  if (!preview?.ok) {
   host.showToast(('error' in (preview || {}) ? /** @type {{ error?: string }} */ (preview).error : '') || 'Låset kunde inte lösas.');
   return;
  }
  const targetKey = host.lockDraft.targetKey;
  const byKey = host.lockDraft.byKey;
  host.lockPopKey = null;
  host.lockDraft = null;
  const ok = host.sendOp({
   type: 'target:lock',
   sheetId: sheet.id,
   targetKey,
   targetValue: effTarget,
   byKey
  });
  if (ok) {
   host.showToast(`Låste ${targetKey} = ${formatGoalNum(preview.targetValue)} (böjer ${byKey}) · Ctrl+Z ångrar`);
  }
 };

 popEl.querySelector('[data-lock-close]')?.addEventListener('click', () => {
  host.lockPopKey = null;
  host.lockDraft = null;
  host.render();
 });
 popEl.querySelector('[data-lock-target-input]')?.addEventListener('input', e => {
  if (!host.lockDraft) return;
  host.lockDraft.targetValueInput = e.target.value;
  syncPreview();
 });
 popEl.querySelector('[data-lock-target-input]')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   applyCurrent();
  }
 });
 popEl.querySelector('[data-lock-by-select]')?.addEventListener('change', e => {
  if (!host.lockDraft) return;
  host.lockDraft.byKey = e.target.value;
  syncPreview();
 });
 popEl.querySelector('[data-lock-apply]')?.addEventListener('click', applyCurrent);
 popEl.querySelector('[data-lock-unlock]')?.addEventListener('click', () => {
  const targetKey = host.lockDraft?.targetKey || host.lockPopKey;
  host.lockPopKey = null;
  host.lockDraft = null;
  if (targetKey && host.sendOp({type: 'target:unlock', sheetId: sheet.id, targetKey})) {
   host.showToast(`Låste upp ${targetKey} (Ctrl+Z ångrar)`);
  }
 });
}
