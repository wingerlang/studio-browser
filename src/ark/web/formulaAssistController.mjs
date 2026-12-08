// Formelassistans, live-förhandsgranskning, referensmarkering och pilval i formler för Concept | Ark.

import {
 cellKey,
 extractFormulaRefTokens,
 matchFormulaAutocomplete,
 parseCellKey,
 parseRangeRef,
 previewFormulaResult,
 resolveSmartRangeForQuickCalc
} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {describeProbSpec, matchProbAutocomplete, parseProbabilisticSpec} from '../probabilistic.mjs';
import {matchSlashArgAutocomplete, matchSlashCommands} from '../slashCommands.mjs';
import {analyzeSheetUnits} from '../units.mjs';
import {renderAutocompletePopup, renderSmartEqPopup} from './autocompletePopup.mjs';

function isCellOccupied(sheet, key) {
 return String(sheet?.cells?.[key]?.raw ?? '').trim() !== '';
}

export function detectAutoSumRange(host, sheet, evalCells) {
 const {c1, c2, r1, r2} = host.selectionBounds();
 const withOccupancy = res => ({
  ...res,
  belowOccupied: Boolean(res?.belowKey && isCellOccupied(sheet, res.belowKey)),
  rightOccupied: Boolean(res?.rightKey && isCellOccupied(sheet, res.rightKey))
 });
 if (c1 !== c2 || r1 !== r2) return withOccupancy(resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2}));
 const hasNum = (c, r) => {
  const rec = evalCells?.[cellKey(c, r)];
  return Boolean(
   rec &&
    rec.display !== '' &&
    ((typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) || (typeof rec.value === 'number' && Number.isFinite(rec.value)))
  );
 };
 const minRow = sheet.frozenRows || 0;
 let upStart = r1;
 while (upStart - 1 >= minRow && hasNum(c1, upStart - 1)) upStart--;
 if (upStart < r1) {
  return withOccupancy({
   c1,
   c2: c1,
   r1: upStart,
   r2: r1 - 1,
   rangeRef: `${cellKey(c1, upStart)}:${cellKey(c1, r1 - 1)}`,
   belowKey: cellKey(c1, r1),
   rightKey: cellKey(c1 + 1, upStart),
   numCount: r1 - upStart
  });
 }
 let leftStart = c1;
 while (leftStart - 1 >= 0 && hasNum(leftStart - 1, r1)) leftStart--;
 if (leftStart < c1) {
  return withOccupancy({
   c1: leftStart,
   c2: c1 - 1,
   r1,
   r2: r1,
   rangeRef: `${cellKey(leftStart, r1)}:${cellKey(c1 - 1, r1)}`,
   belowKey: cellKey(leftStart, r1 + 1),
   rightKey: cellKey(c1, r1),
   numCount: c1 - leftStart
  });
 }
 const activeKey = cellKey(c1, r1);
 if (!isCellOccupied(sheet, activeKey)) {
  const maxRow = Math.max(sheet.rowCount || 200, r1 + 20);
  let downEnd = r1;
  while (downEnd + 1 < maxRow && hasNum(c1, downEnd + 1)) downEnd++;
  if (downEnd > r1) {
   const startK = cellKey(c1, r1 + 1);
   const endK = cellKey(c1, downEnd);
   return withOccupancy({
    c1,
    c2: c1,
    r1: r1 + 1,
    r2: downEnd,
    rangeRef: startK === endK ? startK : `${startK}:${endK}`,
    hereKey: activeKey,
    belowKey: cellKey(c1, downEnd + 1),
    rightKey: cellKey(c1 + 1, r1 + 1),
    numCount: downEnd - r1
   });
  }
  const maxCol = Math.max(sheet.colCount || 26, c1 + 12);
  let rightEnd = c1;
  while (rightEnd + 1 < maxCol && hasNum(rightEnd + 1, r1)) rightEnd++;
  if (rightEnd > c1) {
   const startK = cellKey(c1 + 1, r1);
   const endK = cellKey(rightEnd, r1);
   return withOccupancy({
    c1: c1 + 1,
    c2: rightEnd,
    r1,
    r2: r1,
    rangeRef: startK === endK ? startK : `${startK}:${endK}`,
    hereKey: activeKey,
    belowKey: cellKey(c1 + 1, r1 + 1),
    rightKey: cellKey(rightEnd + 1, r1),
    numCount: rightEnd - c1
   });
  }
 }
 return withOccupancy(resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2}));
}

export function openQuickCalc(host, fnName = 'SUMMA') {
 const sheet = host.activeSheet();
 if (!sheet) return;
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const smart = detectAutoSumRange(host, sheet, evalCells);
 host.quickCalcPop = {fn: String(fnName || 'SUMMA').toUpperCase(), ...smart};
 host.colorPopOpen = false;
 host.themePopOpen = false;
 host.render();
}

export function placeFormulaAtCell(host, targetKey, formula, {bold = false, shiftDirection = null} = {}) {
 const sheet = host.activeSheet();
 const parsed = parseCellKey(targetKey);
 if (!sheet || !parsed || !canEditArk(host.doc, host.me)) return;
 host.quickCalcPop = null;
 host.pendingPlacement = null;
 const occupied = isCellOccupied(sheet, parsed.key);
 let shiftedNote = '';
 if (occupied && shiftDirection === 'row') {
  host.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: parsed.row});
  shiftedNote = 'Infogade rad och placerade ';
 } else if (occupied && shiftDirection === 'col') {
  host.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: parsed.col});
  shiftedNote = 'Infogade kolumn och placerade ';
 }
 host.sendOp({
  type: 'cell:set',
  sheetId: sheet.id,
  key: parsed.key,
  raw: formula,
  ...(bold ? {bold: true} : {})
 });
 host.setSelection(parsed.col, parsed.row, false);
 host.showToast(shiftedNote ? `${shiftedNote}${formula} i ${parsed.key}` : `Placerade ${formula} i ${parsed.key}`);
 host.shell?.focus({preventScroll: true});
}

export function activeFormulaInputEl(host) {
 const active = host.root.activeElement;
 if (active?.matches?.('.a-fx-input, .a-cell-editor') && String(active.value || '').startsWith('=')) return active;
 return null;
}

export function canPickCellForFormula(host) {
 const inp = activeFormulaInputEl(host);
 if (!inp) return false;
 if (host._pointingRef) return true;
 const pos = inp.selectionStart ?? inp.value.length;
 return /[=(;,+\-*/^&<>:\s]$/.test(inp.value.slice(0, pos));
}

export function insertOrUpdateFormulaRef(host, col, row, isDragExtend = false) {
 const inp = activeFormulaInputEl(host) || host._pointingRef?.inputEl;
 if (!inp) return false;
 const val = String(inp.value || '');
 if (!val.startsWith('=')) return false;
 if (!isDragExtend || !host._pointingRef) {
  const selStart = inp.selectionStart ?? val.length;
  const selEnd = inp.selectionEnd ?? selStart;
  const refStr = cellKey(col, row);
  inp.value = `${val.slice(0, selStart)}${refStr}${val.slice(selEnd)}`;
  const caret = selStart + refStr.length;
  inp.focus({preventScroll: true});
  inp.setSelectionRange?.(caret, caret);
  host._pointingRef = {
   anchorCol: col,
   anchorRow: row,
   start: selStart,
   end: caret,
   inputEl: inp
  };
 } else {
  const c1 = Math.min(host._pointingRef.anchorCol, col);
  const c2 = Math.max(host._pointingRef.anchorCol, col);
  const r1 = Math.min(host._pointingRef.anchorRow, row);
  const r2 = Math.max(host._pointingRef.anchorRow, row);
  const refStr = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  inp.value = `${val.slice(0, host._pointingRef.start)}${refStr}${val.slice(host._pointingRef.end)}`;
  const caret = host._pointingRef.start + refStr.length;
  host._pointingRef.end = caret;
  inp.focus({preventScroll: true});
  inp.setSelectionRange?.(caret, caret);
 }
 if (inp.classList.contains('a-cell-editor')) {
  host.editingDraft = inp.value;
  const fxInp = host.shell?.querySelector('.a-fx-input');
  if (fxInp && host.root.activeElement !== fxInp) fxInp.value = inp.value;
 } else if (inp.classList.contains('a-fx-input')) {
  host.syncFxDirtyFromInput?.(inp.value);
 }
 updateFormulaAssist(host, inp, inp.classList.contains('a-cell-editor') ? 'cell' : 'fx');
 return true;
}

/** Skrollar endast den interna rutnätspanelen (.a-grid-wrap) så att yttervyn aldrig hoppar vid piltangentsteg. */
export function ensureCellVisibleInGrid(host, key) {
 const wrap = host.shell?.querySelector?.('.a-grid-wrap');
 const cell = host.shell?.querySelector?.(`.a-cell[data-key="${key}"]`);
 if (!wrap || !cell || typeof wrap.getBoundingClientRect !== 'function' || typeof cell.getBoundingClientRect !== 'function') return;
 const wRect = wrap.getBoundingClientRect();
 const cRect = cell.getBoundingClientRect();
 if (!wRect.width || !wRect.height) return;
 const rowHdrW = host.shell?.querySelector?.('.a-corner')?.getBoundingClientRect?.().width || 44;
 const colHdrH = host.shell?.querySelector?.('.a-corner')?.getBoundingClientRect?.().height || 28;
 const minLeft = wRect.left + rowHdrW;
 const minTop = wRect.top + colHdrH;
 if (cRect.left < minLeft) wrap.scrollLeft = Math.max(0, wrap.scrollLeft - (minLeft - cRect.left));
 else if (cRect.right > wRect.right) wrap.scrollLeft += cRect.right - wRect.right;
 if (cRect.top < minTop) wrap.scrollTop = Math.max(0, wrap.scrollTop - (minTop - cRect.top));
 else if (cRect.bottom > wRect.bottom) wrap.scrollTop += cRect.bottom - wRect.bottom;
}

export function stepFormulaArrowPick(host, inputEl, target, dx, dy, shiftKey = false) {
 const sheet = host.activeSheet();
 if (!sheet || !inputEl) return false;
 const val = String(inputEl.value || '');
 if (!val.startsWith('=')) return false;

 const colCount = sheet.colCount || 10;
 const rowCount = sheet.rowCount || 25;
 const clampCol = c => Math.max(0, Math.min(colCount - 1, c));
 const clampRow = r => Math.max(0, Math.min(rowCount - 1, r));
 const origin = parseCellKey(host.editingKey) || host.activeCell;

 host.smartEqState = null;
 host.acState = null;
 host._pointingRef = null;
 renderAutocompletePopup(host, null);

 const curPick = host._arrowPick && host._arrowPick.inputEl === inputEl ? host._arrowPick : null;
 if (!curPick) {
  const selStart = inputEl.selectionStart ?? val.length;
  const selEnd = inputEl.selectionEnd ?? selStart;
  const nextCol = clampCol(origin.col + dx);
  const nextRow = clampRow(origin.row + dy);
  const refStr = cellKey(nextCol, nextRow);
  inputEl.value = `${val.slice(0, selStart)}${refStr}${val.slice(selEnd)}`;
  const caret = selStart + refStr.length;
  inputEl.focus?.({preventScroll: true});
  inputEl.setSelectionRange?.(caret, caret);
  host._arrowPick = {
   anchorCol: nextCol,
   anchorRow: nextRow,
   focusCol: nextCol,
   focusRow: nextRow,
   start: selStart,
   end: caret,
   inputEl
  };
 } else {
  const nextCol = clampCol(curPick.focusCol + dx);
  const nextRow = clampRow(curPick.focusRow + dy);
  curPick.focusCol = nextCol;
  curPick.focusRow = nextRow;
  if (!shiftKey) {
   curPick.anchorCol = nextCol;
   curPick.anchorRow = nextRow;
  }
  const c1 = Math.min(curPick.anchorCol, curPick.focusCol);
  const c2 = Math.max(curPick.anchorCol, curPick.focusCol);
  const r1 = Math.min(curPick.anchorRow, curPick.focusRow);
  const r2 = Math.max(curPick.anchorRow, curPick.focusRow);
  const refStr = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  inputEl.value = `${val.slice(0, curPick.start)}${refStr}${val.slice(curPick.end)}`;
  const caret = curPick.start + refStr.length;
  curPick.end = caret;
  inputEl.focus?.({preventScroll: true});
  inputEl.setSelectionRange?.(caret, caret);
 }

 if (target === 'cell') {
  host.editingDraft = inputEl.value;
  const fxInp = host.shell?.querySelector('.a-fx-input');
  if (fxInp && host.root.activeElement !== fxInp) fxInp.value = inputEl.value;
 } else if (target === 'fx') {
  host.syncFxDirtyFromInput?.(inputEl.value);
 }
 updateFormulaAssist(host, inputEl, target);
 ensureCellVisibleInGrid(host, cellKey(host._arrowPick.focusCol, host._arrowPick.focusRow));
 return true;
}

export function applyFormulaRefHighlights(host, formula) {
 if (!host.shell) return;
 host.shell.querySelectorAll('.a-cell[data-ref-color]').forEach(td => delete td.dataset.refColor);
 const sheet = host.activeSheet();
 if (!sheet || !String(formula || '').startsWith('=')) return;
 for (const tok of extractFormulaRefTokens(formula)) {
  const parsed = parseRangeRef(tok.ref, sheet.name);
  if (!parsed) continue;
  if (parsed.sheetName && parsed.sheetName.toLowerCase() !== sheet.name.toLowerCase()) continue;
  for (let r = parsed.start.row; r <= parsed.end.row; r++) {
   for (let c = parsed.start.col; c <= parsed.end.col; c++) {
    const td = host.shell.querySelector(`.a-cell[data-key="${cellKey(c, r)}"]`);
    if (td) td.dataset.refColor = String(tok.colorIdx);
   }
  }
 }
}

export function updateFormulaAssist(host, inputEl, target = 'fx') {
 const sheet = host.activeSheet();
 if (!sheet || !inputEl) return;
 const val = String(inputEl.value || '');
 const targetKey = host.editingKey || cellKey(host.activeCell.col, host.activeCell.row);
 const previewEl = host.shell?.querySelector('[data-fx-preview]');

 const slashArg = matchSlashArgAutocomplete(val, {
  constants: Object.values(host.doc?.constants || {}),
  scenarios: Object.values(host.doc?.scenarios || {})
 });
 if (slashArg && slashArg.items.length) {
  if (previewEl) {
   previewEl.hidden = !slashArg.previewSummary;
   previewEl.classList.remove('is-err');
   previewEl.textContent = slashArg.previewSummary ? `${slashArg.previewSummary}` : '';
  }
  applyFormulaRefHighlights(host, '');
  const sameQuery = host.acState?.mode === 'slash-arg' && host.acState?.rawVal === val;
  const prevIdx = sameQuery ? host.acState.index || 0 : 0;
  host.acState = {
   ...slashArg,
   rawVal: val,
   target,
   inputEl,
   userNavigated: false,
   index: Math.min(prevIdx, slashArg.items.length - 1)
  };
  renderAutocompletePopup(host, inputEl);
  return;
 }

 const slash = matchSlashCommands(val);
 if (slash && slash.items.length) {
  if (previewEl) {
   previewEl.hidden = true;
   previewEl.textContent = '';
  }
  applyFormulaRefHighlights(host, '');
  const prevIdx = host.acState?.mode === 'slash' ? host.acState.index || 0 : 0;
  host.acState = {
   mode: 'slash',
   target,
   inputEl,
   userNavigated: false,
   index: Math.min(prevIdx, slash.items.length - 1),
   query: slash.query,
   arg: slash.arg,
   items: slash.items
  };
  renderAutocompletePopup(host, inputEl);
  return;
 }

 const probItems = matchProbAutocomplete(val);
 if (probItems.length) {
  const parsedProb = parseProbabilisticSpec(val);
  if (previewEl) {
   previewEl.hidden = !parsedProb;
   previewEl.classList.remove('is-err');
   previewEl.textContent = parsedProb ? `${describeProbSpec(parsedProb)}` : '';
  }
  applyFormulaRefHighlights(host, '');
  const sameProb = host.acState?.mode === 'prob' && host.acState?.rawVal === val;
  const prevIdx = sameProb ? host.acState.index || 0 : 0;
  host.acState = {
   mode: 'prob',
   rawVal: val,
   target,
   inputEl,
   userNavigated: sameProb ? Boolean(host.acState.userNavigated) : false,
   index: Math.min(prevIdx, probItems.length - 1),
   items: probItems.map(it => ({
    ...it,
    syntax: it.sig,
    category: 'Osäkerhet',
    insertText: it.insert
   }))
  };
  renderAutocompletePopup(host, inputEl);
  return;
 }

 if (previewEl) {
  const prev = val.startsWith('=')
   ? previewFormulaResult(host.workingDoc(), sheet.id, targetKey, val, {
      now: new Date(),
      roomContext: host.getRoomContextValue()
     })
   : null;
  const probSpec = !prev && !val.startsWith('=') ? parseProbabilisticSpec(val) : null;
  if (prev) {
   let unitSuffix = '';
   if (!prev.error && targetKey) {
    const wDoc = host.workingDoc();
    const draftDoc = {
     ...wDoc,
     sheets: {
      ...wDoc.sheets,
      [sheet.id]: {
       ...sheet,
       cells: {
        ...(sheet.cells || {}),
        [targetKey]: {...(sheet.cells?.[targetKey] || {}), raw: val}
       }
      }
     }
    };
    const uInfo = analyzeSheetUnits(draftDoc, sheet.id).byCell?.[targetKey];
    if (uInfo?.label && !String(prev.display || '').includes(uInfo.label)) unitSuffix = ` (${uInfo.label})`;
   }
   previewEl.hidden = false;
   previewEl.classList.toggle('is-err', Boolean(prev.error));
   previewEl.textContent = prev.error ? prev.error : `= ${prev.display || prev.value}${unitSuffix}`;
  } else if (probSpec) {
   previewEl.hidden = false;
   previewEl.classList.remove('is-err');
   previewEl.textContent = `${describeProbSpec(probSpec)}`;
  } else {
   previewEl.hidden = true;
   previewEl.textContent = '';
  }
 }

 applyFormulaRefHighlights(host, val);

 if (val.trim() === '=') {
  const det = detectAutoSumRange(host, sheet, host.evaluatedSheet(sheet.id).cells || {});
  if (det?.rangeRef && det.numCount >= 1) {
   const fns = ['SUMMA', 'ANTAL', 'MEDEL', 'MIN', 'MAX'];
   const sameTarget = host.smartEqState?.key === targetKey && host.smartEqState?.rangeRef === det.rangeRef;
   host.smartEqState = {
    key: targetKey,
    rangeRef: det.rangeRef,
    fns,
    fnIndex: sameTarget ? host.smartEqState.fnIndex || 0 : 0,
    target,
    inputEl
   };
   host.acState = null;
   renderSmartEqPopup(host, inputEl);
   return;
  }
 }
 host.smartEqState = null;

 const cursor = inputEl.selectionStart ?? val.length;
 const match = matchFormulaAutocomplete(val, cursor, host.activeNamedRanges());
 if (match && match.items.length) {
  const prevIdx = host.acState?.mode !== 'slash' ? host.acState?.index || 0 : 0;
  host.acState = {
   mode: 'formula',
   target,
   inputEl,
   index: Math.min(prevIdx, match.items.length - 1),
   ...match
  };
  renderAutocompletePopup(host, inputEl);
 } else {
  host.acState = null;
  renderAutocompletePopup(host, null);
 }
}
