// Vad-händer-om-simulator, Målsök (Goal Seek), scenarier, sandlådegrenar och widget-läge för Concept | Ark.

import {iconSvg} from '../../suite/icons.mjs';
import {escHtml, renderThemeBackdrop} from '../../suite/tokens.mjs';
import {computeProposalSemanticDiff} from '../assertions.mjs';
import {traceCellLineage} from '../deps.mjs';
import {cellKey, parseCellKey, parseNumericInput} from '../formula.mjs';
import {solveGoalSeek} from '../goalSeek.mjs';
import {applyArkOp, canEditArk} from '../model.mjs';
import {evaluateArkWidgetsPayload, isGuestArkActor} from '../scenarios.mjs';
import {renderWidgetCardHtml} from './scenarioPopover.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export function startWhatIfSlider(host, targetKey = null) {
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 const key = targetKey || cellKey(host.activeCell.col, host.activeCell.row);
 const raw = sheet.cells?.[key]?.raw ?? '';
 if (raw.startsWith('=')) {
  host.showToast('Välj ett invärde (inte en formel) för Vad-händer-om-reglaget.');
  return;
 }
 const baseEval = host.evaluatedSheet(sheet.id).cells || {};
 const rec = baseEval[key];
 const parsed = typeof rec?.numeric === 'number' ? rec.numeric : parseNumericInput(raw)?.numeric;
 if (parsed === undefined || !Number.isFinite(parsed)) {
  host.showToast('Välj en cell med ett tal för Vad-händer-om-reglaget.');
  return;
 }
 const span = parsed === 0 ? 100 : Math.max(10, Math.abs(parsed));
 const min = parsed >= 0 ? 0 : Math.round(parsed - span);
 const max = Math.round(Math.max(parsed + span, parsed * 2, 10));
 const step = span >= 1000 ? 10 : span >= 50 ? 1 : 0.5;
 const p = parseCellKey(key);
 const colHdr = sheet.cells?.[cellKey(p?.col || 0, 0)]?.raw || '';
 const rowLbl = sheet.cells?.[cellKey(0, p?.row || 0)]?.raw || '';
 const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || key;
 host.whatIf = {
  sheetId: sheet.id,
  key,
  label,
  originalRaw: raw,
  originalNum: parsed,
  currentNum: parsed,
  min,
  max,
  step,
  baseEval
 };
 host.whatIfPreviewDoc = null;
 host.render();
}

export function updateWhatIfValue(host, val) {
 if (!host.whatIf || !host.doc) return;
 const num = Number(val);
 if (!Number.isFinite(num)) return;
 host.whatIf.currentNum = num;
 const {sheetId, key} = host.whatIf;
 const sheet = host.doc.sheets?.[sheetId];
 if (!sheet) return;
 host.whatIfPreviewDoc = {
  ...host.doc,
  sheets: {
   ...host.doc.sheets,
   [sheetId]: {
    ...sheet,
    columns: sheet.columns,
    cells: {
     ...(sheet.cells || {}),
     [key]: {...(sheet.cells?.[key] || {}), raw: String(num)}
    }
   }
  }
 };
 host._evalDocRef = null;
 refreshWhatIfGrid(host);
}

export function refreshWhatIfGrid(host) {
 if (!host.shell || !host.whatIf) return;
 const sheet = host.activeSheet();
 const evalCells = host.evaluatedSheet(host.whatIf.sheetId).cells || {};
 const labelEl = host.shell.querySelector('[data-whatif-val]');
 if (labelEl) {
  const diff = Math.round((host.whatIf.currentNum - host.whatIf.originalNum) * 100) / 100;
  const sign = diff > 0 ? '+' : '';
  labelEl.textContent = `${host.whatIf.currentNum} (${sign}${diff})`;
 }
 const rangeInp = host.shell.querySelector('[data-whatif-range]');
 if (rangeInp && Number(rangeInp.value) !== host.whatIf.currentNum) rangeInp.value = String(host.whatIf.currentNum);

 for (const td of host.shell.querySelectorAll('.a-cell[data-key]')) {
  const k = td.dataset.key;
  const colIdx = Number(td.dataset.col);
  const rowIdx = Number(td.dataset.row);
  const rec = evalCells[k];
  const baseRec = host.whatIf.baseEval[k];
  delete td.dataset.whatifDelta;
  const inner = host.renderCellInner(sheet, colIdx, rowIdx, k, evalCells, host.activeThemeId());
  let badge = '';
  if (k !== host.whatIf.key && typeof rec?.numeric === 'number' && typeof baseRec?.numeric === 'number') {
   const delta = rec.numeric - baseRec.numeric;
   if (Math.abs(delta) > 1e-6) {
    td.dataset.whatifDelta = delta > 0 ? 'up' : 'down';
    const fmtD = new Intl.NumberFormat('sv-SE', {
     maximumFractionDigits: 1
    })
     .format(Math.abs(delta))
     .replace(/\u00a0/g, ' ');
    badge = `<span class="a-whatif-badge">${delta > 0 ? '+' : '−'}${fmtD}</span>`;
   }
  }
  host._setElHtml(td, `${inner}${badge}`);
 }
}

export function commitWhatIf(host) {
 if (!host.whatIf) return;
 const {sheetId, key, currentNum} = host.whatIf;
 host.whatIf = null;
 host.whatIfPreviewDoc = null;
 host._evalDocRef = null;
 host.sendOp({type: 'cell:set', sheetId, key, raw: String(currentNum)});
 host.showToast(`Sparade simulerat värde ${currentNum} i ${key}`);
}

export function cancelWhatIf(host) {
 if (!host.whatIf) return;
 host.whatIf = null;
 host.whatIfPreviewDoc = null;
 host._evalDocRef = null;
 host.render();
}

export function normalizeGoalTargetValue(rawInput, colType) {
 const trimmed = String(rawInput || '').trim();
 if (!trimmed) return '';
 if (colType === 'percent' && !trimmed.includes('%')) {
  const p = parseNumericInput(trimmed);
  if (p && p.kind === 'number' && Math.abs(p.numeric) > 1) return `${trimmed}%`;
 }
 return trimmed;
}

export function formatGoalNum(val) {
 if (typeof val !== 'number' || !Number.isFinite(val)) return String(val ?? '');
 return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 4}).format(val).replace(/\u00a0/g, ' ');
}

export function startGoalSeek(host, key = null, {initialTarget = ''} = {}) {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }
 const tKey = parseCellKey(key)?.key || cellKey(host.activeCell.col, host.activeCell.row);
 const raw = String(sheet.cells?.[tKey]?.raw ?? '');
 if (!raw.startsWith('=')) {
  host.showToast('Välj en formelcell (=…) för att köra Målsök.');
  return;
 }
 const lineage = traceCellLineage(host.doc, sheet.id, tKey);
 const evalRec = host.evaluatedSheet(sheet.id).cells?.[tKey];
 const parsedT = parseCellKey(tKey);
 const colType = parsedT ? sheet.columns?.[String(parsedT.col)]?.type || 'text' : 'text';
 const rowLbl = parsedT ? sheet.cells?.[cellKey(0, parsedT.row)]?.raw || '' : '';
 const colHdr = parsedT ? sheet.cells?.[cellKey(parsedT.col, 0)]?.raw || sheet.columns?.[String(parsedT.col)]?.title || '' : '';
 const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || tKey;
 host.whatIf = null;
 host.whatIfPreviewDoc = null;
 host.goalSeek = {
  sheetId: sheet.id,
  targetKey: tKey,
  targetColType: colType,
  label,
  currentDisplay: evalRec?.display ?? '',
  targetValueInput: String(initialTarget || '').trim(),
  byKey: lineage.inputCandidates[0]?.key || '',
  candidates: lineage.inputCandidates,
  customByMode: lineage.inputCandidates.length === 0,
  result: null
 };
 host.goalSeekPreviewDoc = null;
 if (host.goalSeek.targetValueInput && host.goalSeek.byKey) {
  recomputeGoalSeekPreview(host, {skipDomSync: true});
 }
 host.render();
 requestAnimationFrame(() => {
  const inp = host.shell?.querySelector('[data-gs-target]');
  inp?.focus?.();
  inp?.select?.();
 });
}

export function recomputeGoalSeekPreview(host, {skipDomSync = false} = {}) {
 if (!host.goalSeek || !host.doc) return;
 const {sheetId, targetKey, targetColType, targetValueInput, byKey} = host.goalSeek;
 const effectiveTarget = normalizeGoalTargetValue(targetValueInput, targetColType);
 if (!effectiveTarget || !String(byKey || '').trim()) {
  host.goalSeek.result = null;
 } else {
  host.goalSeek.result = solveGoalSeek(host.doc, {
   sheetId,
   targetKey,
   targetValue: effectiveTarget,
   byKey
  });
 }
 host.goalSeekPreviewDoc = null;
 host._evalDocRef = null;
 if (!skipDomSync) {
  syncGoalSeekHighlights(host);
  refreshGoalSeekBanner(host);
 }
}

export function syncGoalSeekHighlights(host) {
 if (!host.shell) return;
 for (const td of host.shell.querySelectorAll('.a-cell[data-gs-role]')) delete td.dataset.gsRole;
 if (!host.goalSeek) return;
 const tKey = parseCellKey(host.goalSeek.targetKey)?.key;
 const bKey = parseCellKey(host.goalSeek.byKey)?.key;
 if (tKey) {
  const tTd = host.shell.querySelector(`.a-cell[data-key="${tKey}"]`);
  if (tTd) tTd.dataset.gsRole = 'target';
 }
 if (bKey && bKey !== tKey) {
  const bTd = host.shell.querySelector(`.a-cell[data-key="${bKey}"]`);
  if (bTd) bTd.dataset.gsRole = 'by';
 }
}

export function goalSeekPreviewText(host) {
 if (!host.goalSeek) return '';
 const {result, candidates, byKey, targetKey, targetColType, targetValueInput} = host.goalSeek;
 if (!String(targetValueInput || '').trim()) {
  if (!candidates?.length && !String(byKey || '').trim()) {
   return `Formeln i ${targetKey} saknar kopplade sifferceller att justera.`;
  }
  return targetColType === 'percent' ? 'Skriv önskat mål (t.ex. 25%)…' : 'Skriv önskat målvärde…';
 }
 if (!result) return 'Välj vilken siffercell som ska justeras…';
 if (!result.ok) return result.error || 'Ingen lösning hittades.';
 const cand = candidates?.find(c => c.key === result.byKey);
 const byLbl = cand ? cand.label : result.byKey;
 return `✓ Sätt ${byLbl}: ${formatGoalNum(result.originalInput)} → ${formatGoalNum(result.solvedInput)}`;
}

export function refreshGoalSeekBanner(host) {
 if (!host.shell || !host.goalSeek) return;
 const previewEl = host.shell.querySelector('[data-gs-preview]');
 const commitBtn = host.shell.querySelector('[data-gs-commit]');
 const res = host.goalSeek.result;
 if (previewEl) {
  previewEl.className = `a-gs-preview${res && !res.ok ? ' err' : ''}`;
  previewEl.textContent = goalSeekPreviewText(host);
 }
 if (commitBtn) commitBtn.disabled = !res?.ok;
}

export function commitGoalSeek(host) {
 if (!host.goalSeek?.result?.ok) return;
 const res = host.goalSeek.result;
 host.goalSeek = null;
 host.goalSeekPreviewDoc = null;
 host._evalDocRef = null;
 host.sendOp(res.op);
 host.showToast(`Målsök tillämpad: ${res.byKey} = ${formatGoalNum(res.solvedInput)} (Ctrl+Z ångrar)`);
}

export function cancelGoalSeek(host) {
 if (!host.goalSeek) return;
 host.goalSeek = null;
 host.goalSeekPreviewDoc = null;
 host._evalDocRef = null;
 host.render();
}

export function saveScenario(host, nameRaw, {setBase = false, visibility = 'org'} = {}) {
 if (!host.doc || !canEditArk(host.doc, host.me)) return;
 const name = String(nameRaw || '')
  .trim()
  .slice(0, 60);
 if (!name) {
  host.showToast('Ange ett scenarionamn (t.ex. Bas, Optimistisk eller Kris).');
  return;
 }
 const sheet = host.activeSheet();
 host.scenarioDraftName = '';
 host.sendOp({
  type: 'scenario:save',
  name,
  sheetId: sheet?.id,
  visibility,
  setBase: setBase || name.toLowerCase() === 'bas'
 });
 host.showToast(`Sparade scenario "${name}"`);
}

export function applyScenario(host, id) {
 if (!host.doc || !canEditArk(host.doc, host.me)) return;
 const sc = host.doc.scenarios?.[id];
 if (!sc) return;
 host.showScenarioDiff = sc.id !== host.doc.baseScenarioId && String(sc.name || '').toLowerCase() !== 'bas';
 host.sendOp({type: 'scenario:apply', id: sc.id});
 host.showToast(`Växlade till scenario "${sc.name}"`);
}

export function addWidgetFromActiveCell(host, explicitKind = null) {
 const sheet = host.activeSheet();
 if (!sheet || !host.doc || !canEditArk(host.doc, host.me)) return;
 const key = cellKey(host.activeCell.col, host.activeCell.row);
 const cell = sheet.cells?.[key];
 const colMeta = sheet.columns?.[String(host.activeCell.col)] || {};
 const colType = colMeta.type || 'text';
 const evalRec = host.evaluatedSheet(sheet.id).cells?.[key];
 const p = parseCellKey(key);
 const rowLbl = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
 const colLbl = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || colMeta.title) : '';
 const label = cell?.kpiLabel || [rowLbl, colLbl].filter(Boolean).join(' · ') || key;

 let kind = explicitKind;
 if (!kind) {
  if (cell?.raw?.startsWith('=')) kind = 'kpi';
  else if (colType === 'checkbox' || /^(true|false|sant|falskt|ja|nej)$/i.test(safeStr(cell?.raw).trim())) kind = 'toggle';
  else if (typeof evalRec?.numeric === 'number') kind = 'slider';
  else kind = 'kpi';
 }

 if (kind === 'scenario-switch') {
  host.sendOp({
   type: 'widget:upsert',
   id: 'w_scenarios',
   kind: 'scenario-switch',
   title: 'Scenarier',
   visibility: 'org'
  });
  host.scenarioPopOpen = false;
  host.showToast('La till interaktiv scenarieväxlare');
  return;
 }

 const baseNum = typeof evalRec?.numeric === 'number' ? evalRec.numeric : 0;
 const min = baseNum === 0 ? 0 : Math.min(0, Math.round(baseNum * 0.25 * 100) / 100);
 const max = baseNum === 0 ? 100 : Math.max(Math.abs(baseNum) * 2.5, 10);
 const step = Math.abs(baseNum) >= 100 ? Math.max(1, Math.round(Math.abs(baseNum) / 50)) : Math.abs(baseNum) > 0 && Math.abs(baseNum) <= 2 ? 0.05 : 1;

 host.sendOp({
  type: 'widget:upsert',
  kind,
  title: label,
  sheetId: sheet.id,
  cellKey: key,
  ...(kind === 'slider' ? {min, max, step} : {}),
  visibility: 'org'
 });
 host.scenarioPopOpen = false;
 host.showToast(`Skapade ${kind === 'kpi' ? 'KPI-kort' : 'reglage'} för ${label} (${key})`);
}

export function startSandboxBranch(host) {
 if (!host.doc || !canEditArk(host.doc, host.me)) return;
 host.previewProposalId = null;
 host.proposalPreviewDoc = null;
 host.sandboxDraftOps = [];
 host.sandboxPreviewDoc = structuredClone(host.doc);
 host._evalDocRef = null;
 host.showToast('Sandlådegren startad — dina ändringar isoleras tills du sparar förslag.');
 host.render();
}

export function commitSandboxAsProposal(host, title = 'Sandlåda') {
 if (!Array.isArray(host.sandboxDraftOps) || !host.sandboxDraftOps.length) return;
 const ops = [...host.sandboxDraftOps];
 const diff = computeProposalSemanticDiff(host.doc, {id: 'tmp', ops}, applyArkOp);
 host.sandboxDraftOps = null;
 host.sandboxPreviewDoc = null;
 host._evalDocRef = null;
 host.sendOp({
  type: 'proposal:create',
  title,
  summary: diff.headline,
  source: 'sandbox',
  ops
 });
 host.scenarioPopOpen = true;
 host.showToast(`Sparade förslagsgren (${ops.length} ändringar)`);
}

export function cancelSandboxBranch(host) {
 if (host.sandboxDraftOps === null && !host.sandboxPreviewDoc) return;
 host.sandboxDraftOps = null;
 host.sandboxPreviewDoc = null;
 host._evalDocRef = null;
 host.showToast('Sandlådegren avbruten');
 host.render();
}

export function toggleProposalPreview(host, id) {
 if (host.previewProposalId === id) {
  host.previewProposalId = null;
  host.proposalPreviewDoc = null;
  host._evalDocRef = null;
  host.render();
  return;
 }
 const prop = host.doc?.proposals?.[id];
 if (!prop) return;
 const diff = computeProposalSemanticDiff(host.doc, prop, applyArkOp);
 host.sandboxDraftOps = null;
 host.sandboxPreviewDoc = null;
 host.previewProposalId = id;
 host.proposalPreviewDoc = diff.proposedDoc;
 host._evalDocRef = null;
 host.render();
}

export function acceptProposalBranch(host, id) {
 if (!id || !host.doc?.proposals?.[id]) return;
 host.previewProposalId = null;
 host.proposalPreviewDoc = null;
 host._evalDocRef = null;
 host.sendOp({type: 'proposal:accept', id});
 host.showToast('Förslag verkställt (Ctrl+Z ångrar)');
}

export function discardProposalBranch(host, id) {
 if (!id || !host.doc?.proposals?.[id]) return;
 if (host.previewProposalId === id) {
  host.previewProposalId = null;
  host.proposalPreviewDoc = null;
  host._evalDocRef = null;
 }
 host.sendOp({type: 'proposal:discard', id});
 host.showToast('Förslag kastat');
}

export function renderWidgetsStripHtml(host) {
 if (!host.doc || !Object.keys(host.doc.widgets || {}).length) return '';
 const evalPayload = evaluateArkWidgetsPayload(host.doc, {
  actor: host.me || {id: 'local', role: 'admin'}
 });
 if (!evalPayload.widgets.length) return '';
 const canEdit = canEditArk(host.doc, host.me);
 return `<div class="a-widget-strip">${evalPayload.widgets.map(w => renderWidgetCardHtml(w, evalPayload, {canEdit, embedMode: false})).join('')}</div>`;
}

export function renderWidgetModeHtml(host, themeId) {
 const actor = host.me || (host.rt ? {id: 'g:anon', role: 'guest', via: 'name'} : {id: 'local', role: 'admin'});
 const payload = evaluateArkWidgetsPayload(host.doc, {actor});
 const canEdit = canEditArk(host.doc, host.me);
 const guest = isGuestArkActor(actor);

 const hasSwitcher = payload.scenarios.length > 0 && !payload.widgets.some(w => w.kind === 'scenario-switch');
 const cards = payload.widgets.map(w => renderWidgetCardHtml(w, payload, {canEdit, embedMode: true})).join('');

 return `${renderThemeBackdrop(themeId)}
  <div class="a-widget-embed">
   <div class="a-widget-embed-head">
    <strong style="font-size:14px">◈ ${escHtml(payload.title)}</strong>
    <span style="font-size:11px;opacity:.75">${iconSvg(guest ? 'globe' : 'lock', {size: 12})}<span>${guest ? 'Publikt läge' : 'Org-vy'}</span></span>
   </div>
   ${
    hasSwitcher
     ? `<div class="a-widget-seg">${payload.scenarios
        .map(
         s =>
          `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
        )
        .join('')}</div>`
     : ''
   }
   ${
    cards
     ? `<div class="a-widget-embed-grid">${cards}</div>`
     : `<div style="opacity:.72;font-size:12.5px;padding:10px 0">${
        payload.scenarios.length
         ? 'Välj scenario ovan för att se live-uppdatering i modellen.'
         : guest
           ? 'Endast publikt godkända kalkylreglage visas här.'
           : 'Öppna ◈ Scenarier i Ark för att fästa interaktiva reglage eller KPI-kort här.'
       }</div>`
   }
  </div>`;
}
