// Kopiering, klipp, inklistning (intern/extern/CSV/bild) och urklippshistorik för Concept | Ark.

import {parseAnyDataToTable} from '../../notes/parsers.mjs';
import {
 isToolElementActiveForClipboard,
 openClipboardHistoryModal,
 pushClipboardEntry,
 resolveClipboardEntryForPaste,
 writeClipboardEntryToNative
} from '../../suite/clipboardHistory.mjs';
import {cellKey, parseCellKey, shiftFormulaReferences} from '../formula.mjs';
import {canEditArk} from '../model.mjs';
import {arkToTsv} from '../report.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function resolveEvalValueString(cellObj, rec) {
 const raw = cellObj?.raw ?? '';
 if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) return String(rec.numeric);
 if (rec?.value !== undefined && rec?.value !== null && rec?.value !== '') return String(rec.value);
 return raw.startsWith('=') ? '' : raw;
}

/** Beräknar omslutande rektangel, ev. spridd urvalsmängd och visningsref (inkl. Ctrl-klickade extraSelections). */
function resolveCopyGeometry(host) {
 const rawSegs = [host.selectionBounds()];
 for (const seg of host.extraSelections || []) {
  if (!seg?.anchor || !seg?.focus) continue;
  rawSegs.push({
   c1: Math.min(seg.anchor.col, seg.focus.col),
   c2: Math.max(seg.anchor.col, seg.focus.col),
   r1: Math.min(seg.anchor.row, seg.focus.row),
   r2: Math.max(seg.anchor.row, seg.focus.row)
  });
 }
 if (rawSegs.length === 1) {
  const b = rawSegs[0];
  return {
   c1: b.c1,
   c2: b.c2,
   r1: b.r1,
   r2: b.r2,
   isMulti: false,
   selectedKeys: null,
   rangeStr: `${cellKey(b.c1, b.r1)}:${cellKey(b.c2, b.r2)}`
  };
 }
 let c1 = Infinity;
 let c2 = -Infinity;
 let r1 = Infinity;
 let r2 = -Infinity;
 const selectedKeys = new Set();
 const refs = [];
 for (const b of rawSegs) {
  if (b.c1 < c1) c1 = b.c1;
  if (b.c2 > c2) c2 = b.c2;
  if (b.r1 < r1) r1 = b.r1;
  if (b.r2 > r2) r2 = b.r2;
  const fromRef = cellKey(b.c1, b.r1);
  const toRef = cellKey(b.c2, b.r2);
  refs.push(fromRef === toRef ? fromRef : `${fromRef}:${toRef}`);
  for (let r = b.r1; r <= b.r2; r++) {
   for (let c = b.c1; c <= b.c2; c++) selectedKeys.add(cellKey(c, r));
  }
 }
 return {c1, c2, r1, r2, isMulti: true, selectedKeys, rangeStr: refs.join(', ')};
}

/** Kopierar markerade celler med formler, värden, stilar och intern urklippshistorik. */
export function handleCopyEvent(host, e) {
 if (host.isEditingFocusedElement() || host.selectionCleared) return;
 if (e && !isToolElementActiveForClipboard(host, e)) return;
 const sheet = host.activeSheet();
 if (!sheet) return;
 const now = Date.now();
 if (e?.clipboardData && host._lastCopyRecord && now - host._lastCopyRecord.at < 260 && host._lastCopyRecord.entry) {
  const cachedEntry = host._lastCopyRecord.entry;
  const cachedArkCells = host._lastCopyRecord.arkCells;
  host._lastCopyRecord = null;
  writeClipboardEntryToNative(cachedEntry, e);
  if (cachedArkCells) {
   try {
    e.clipboardData.setData('application/x-concept-ark-cells', JSON.stringify(cachedArkCells));
   } catch {
    /* ignore */
   }
  }
  return;
 }
 const {c1, c2, r1, r2, isMulti, selectedKeys, rangeStr} = resolveCopyGeometry(host);
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const matrixRaw = [];
 const matrixValues = [];
 const matrixStyles = [];
 let hasFormula = false;
 for (let r = r1; r <= r2; r++) {
  const rowRaw = [];
  const rowVals = [];
  const rowStyles = [];
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   const cellObj = sheet.cells?.[k];
   if ((selectedKeys && !selectedKeys.has(k)) || cellObj?.redacted) {
    rowRaw.push('');
    rowVals.push('');
    rowStyles.push({});
    continue;
   }
   const raw = cellObj?.raw ?? '';
   if (raw.startsWith('=')) hasFormula = true;
   rowRaw.push(raw);
   rowVals.push(resolveEvalValueString(cellObj, evalCells[k]));
   rowStyles.push({
    ...(cellObj?.bold ? {bold: true} : {}),
    ...(cellObj?.italic ? {italic: true} : {}),
    ...(cellObj?.underline ? {underline: true} : {}),
    ...(cellObj?.strike ? {strike: true} : {}),
    ...(cellObj?.bg ? {bg: cellObj.bg} : {}),
    ...(cellObj?.align ? {align: cellObj.align} : {})
   });
  }
  matrixRaw.push(rowRaw);
  matrixValues.push(rowVals);
  matrixStyles.push(rowStyles);
 }
 const tsv = isMulti ? matrixValues.map(row => row.join('\t')).join('\n') : arkToTsv(host.workingDoc(), sheet.id, rangeStr);
 host.internalClipboard = {
  tsv,
  matrixRaw,
  matrixValues,
  matrixStyles,
  hasFormula,
  originCol: c1,
  originRow: r1
 };
 const clipEntry = pushClipboardEntry({
  kind: 'ark-cells',
  sourceTool: 'ark',
  sourceTitle: `${host.doc?.title || 'Ark'} · ${sheet.name} (${rangeStr})`,
  preview: tsv.replace(/\s+/g, ' ').trim().slice(0, 140) || rangeStr,
  plainText: tsv,
  payload: host.internalClipboard
 });
 host._lastCopyRecord = clipEntry ? {entry: clipEntry, arkCells: host.internalClipboard, at: now} : null;
 if (e?.clipboardData) {
  if (clipEntry) writeClipboardEntryToNative(clipEntry, e);
  else {
   e.preventDefault();
   e.clipboardData.setData('text/plain', tsv);
  }
  try {
   e.clipboardData.setData('application/x-concept-ark-cells', JSON.stringify(host.internalClipboard));
  } catch {
   // Vissa webbläsare begränsar anpassade MIME-typer
  }
 } else if (clipEntry) {
  writeClipboardEntryToNative(clipEntry, null);
 } else {
  navigator.clipboard?.writeText?.(tsv);
 }
 host.showToast(hasFormula ? 'Kopierat! Ctrl+V = formler · Ctrl+Shift+V = värden' : `Kopierade ${rangeStr} ✓`, {
  label: 'Kopiera samma värde',
  act: 'copy-same-value'
 });
}

/** Kopierar utvärderade värden utan formler (Ctrl+Shift+C). */
export function copySelectionValuesOnly(host, e = null) {
 if (host.isEditingFocusedElement() || host.selectionCleared) return false;
 const sheet = host.activeSheet();
 if (!sheet) return false;
 const {c1, c2, r1, r2, selectedKeys, rangeStr} = resolveCopyGeometry(host);
 const evalCells = host.evaluatedSheet(sheet.id).cells || {};
 const matrixValues = [];
 const matrixStyles = [];
 const tsvRows = [];
 for (let r = r1; r <= r2; r++) {
  const rowVals = [];
  const rowStyles = [];
  for (let c = c1; c <= c2; c++) {
   const k = cellKey(c, r);
   const cellObj = sheet.cells?.[k];
   const excluded = (selectedKeys && !selectedKeys.has(k)) || cellObj?.redacted;
   rowVals.push(excluded ? '' : resolveEvalValueString(cellObj, evalCells[k]));
   rowStyles.push({});
  }
  matrixValues.push(rowVals);
  matrixStyles.push(rowStyles);
  tsvRows.push(rowVals.join('\t'));
 }
 const valTsv = tsvRows.join('\n');
 host.internalClipboard = {
  tsv: valTsv,
  matrixRaw: matrixValues,
  matrixValues,
  matrixStyles,
  hasFormula: false,
  originCol: c1,
  originRow: r1
 };
 pushClipboardEntry({
  kind: 'ark-cells',
  sourceTool: 'ark',
  sourceTitle: `${host.doc?.title || 'Ark'} · ${sheet.name} (${rangeStr}) · Samma värde`,
  preview: valTsv.replace(/\s+/g, ' ').trim().slice(0, 140) || rangeStr,
  plainText: valTsv,
  payload: host.internalClipboard
 });
 if (e?.clipboardData) {
  e.preventDefault();
  e.clipboardData.setData('text/plain', valTsv);
 } else {
  navigator.clipboard?.writeText?.(valTsv);
 }
 host.showToast('Kopierade samma värde! (Ctrl+V klistrar in fasta värden)');
 return true;
}

/** Klipper ut markerade celler. */
export function handleCutEvent(host, e) {
 if (host.isEditingFocusedElement()) return;
 if (e && !isToolElementActiveForClipboard(host, e)) return;
 if (host.isTimeTraveling()) {
  host.showTimeTravelReadOnlyToast();
  return;
 }
 handleCopyEvent(host, e);
 host.clearSelectedCells();
}

/** Klistrar in från internt Ark-urklipp med valfri växling mellan formler och värden. */
export function pasteInternal(host, {valuesOnly = false, clipOverride = null} = {}) {
 const sheet = host.activeSheet();
 const clip = clipOverride || host.internalClipboard;
 if (!sheet || !clip || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return false;
 }
 const formulaChanges = [];
 const valueChanges = [];
 const isSingleCopiedCell = clip.matrixRaw?.length === 1 && clip.matrixRaw[0]?.length === 1;
 const selectedList = host.selectedKeys();

 if (isSingleCopiedCell && selectedList.length > 1) {
  const raw = clip.matrixRaw[0][0] ?? '';
  const valRaw = clip.matrixValues?.[0]?.[0] ?? raw;
  const st = clip.matrixStyles?.[0]?.[0] || {};
  for (const targetKey of selectedList) {
   const tp = parseCellKey(targetKey);
   if (!tp) continue;
   const dCol = tp.col - clip.originCol;
   const dRow = tp.row - clip.originRow;
   const shifted = raw.startsWith('=') ? shiftFormulaReferences(raw, dCol, dRow) : raw;
   formulaChanges.push({...st, key: targetKey, raw: shifted});
   valueChanges.push({...st, key: targetKey, raw: valRaw});
  }
 } else {
  const dCol = host.activeCell.col - clip.originCol;
  const dRow = host.activeCell.row - clip.originRow;
  (clip.matrixRaw || []).forEach((row, ri) => {
   row.forEach((raw, ci) => {
    const targetKey = cellKey(host.activeCell.col + ci, host.activeCell.row + ri);
    const shifted = raw.startsWith('=') ? shiftFormulaReferences(raw, dCol, dRow) : raw;
    const valRaw = clip.matrixValues?.[ri]?.[ci] ?? raw;
    const st = clip.matrixStyles?.[ri]?.[ci] || {};
    formulaChanges.push({...st, key: targetKey, raw: shifted});
    valueChanges.push({...st, key: targetKey, raw: valRaw});
   });
  });
 }

 const changes = valuesOnly ? valueChanges : formulaChanges;
 if (!changes.length) return false;
 const evictAction = host.recordOverwrittenAndBuildToastAction(sheet, changes);
 const evictCount = evictAction ? host.lastOverwritten?.items?.length || 0 : 0;
 host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
 if (clip.hasFormula) {
  host.lastPaste = {
   sheetId: sheet.id,
   formulaChanges,
   valueChanges,
   mode: valuesOnly ? 'values' : 'formula'
  };
  const baseMsg = valuesOnly ? `Klistrade in ${changes.length} värden` : `Klistrade in ${changes.length} med formler`;
  const acts = [
   {
    label: valuesOnly ? 'Byt till formler (=)' : 'Byt till bara värden',
    act: 'flip-paste'
   }
  ];
  if (evictAction) acts.push(evictAction);
  host.showToast(evictCount > 0 ? `${baseMsg} (${evictCount} överskrivna)` : baseMsg, acts);
 } else {
  host.lastPaste = null;
  host.showToast(evictCount > 0 ? `Klistrade in ${changes.length} celler (${evictCount} överskrivna)` : `Klistrade in ${changes.length} celler`, evictAction);
 }
 return true;
}

/** Växlar senaste inklistringen mellan relativa formler och utvärderade värden. */
export function flipLastPaste(host) {
 const lp = host.lastPaste;
 if (!lp || !canEditArk(host.doc, host.me)) return;
 const nextMode = lp.mode === 'values' ? 'formula' : 'values';
 const changes = nextMode === 'values' ? lp.valueChanges : lp.formulaChanges;
 if (!changes?.length) return;
 host.lastPaste = {...lp, mode: nextMode};
 host.sendOp({type: 'cell:batch', sheetId: lp.sheetId, changes});
 host.showToast(nextMode === 'values' ? 'Växlade till bara värden (t.ex. 20)' : 'Växlade till formler (=)', {
  label: nextMode === 'values' ? 'Byt till formler (=)' : 'Byt till bara värden',
  act: 'flip-paste'
 });
}

/** Klistrar in enbart värden via Ctrl+Shift+V. */
export async function pasteValuesShortcut(host) {
 if (host.internalClipboard && pasteInternal(host, {valuesOnly: true})) return;
 try {
  const text = await navigator.clipboard?.readText?.();
  if (text) pasteExternalTextAtSelection(host, text);
 } catch {
  // Urklippsåtkomst nekad; användarens webbläsare hanterar ev. vanlig paste.
 }
}

/** Tolkar extern text (TSV, CSV eller rader) och klistrar in vid markeringen. */
export function pasteExternalTextAtSelection(host, text) {
 const sheet = host.activeSheet();
 if (!sheet || !canEditArk(host.doc, host.me)) return;
 const raw = String(text ?? '');
 let matrix = [];

 if (raw.includes('\t')) {
  matrix = raw
   .replace(/\r\n/g, '\n')
   .replace(/\r/g, '\n')
   .replace(/\n$/, '')
   .split('\n')
   .map(line => line.split('\t'));
 } else {
  const parsed = parseAnyDataToTable(raw);
  if (parsed?.headers?.length) {
   const looksGeneric = parsed.headers.length === 1 && parsed.headers[0] === 'Kolumn 1' && parsed.rows.length === 0;
   if (!looksGeneric) {
    matrix = [parsed.headers, ...parsed.rows];
   }
  }
  if (matrix.length === 0) {
   matrix = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(l => [l]);
  }
 }

 const changes = [];
 matrix.forEach((row, ri) => {
  row.forEach((val, ci) => {
   changes.push({
    key: cellKey(host.activeCell.col + ci, host.activeCell.row + ri),
    raw: safeStr(val)
   });
  });
 });
 if (changes.length) {
  const evictAction = host.recordOverwrittenAndBuildToastAction(sheet, changes);
  const evictCount = evictAction ? host.lastOverwritten?.items?.length || 0 : 0;
  host.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  host.showToast(evictCount > 0 ? `Klistrade in ${changes.length} celler (${evictCount} överskrivna)` : `Klistrade in ${changes.length} celler`, evictAction);
 }
}

/** Hanterar webbläsarens paste-händelse för Ark. */
export function handlePasteEvent(host, e) {
 if (host.isEditingFocusedElement()) return;
 if (e && !isToolElementActiveForClipboard(host, e)) return;
 const sheet = host.activeSheet();
 if (!sheet || !host.canMutateDoc()) {
  if (host.isTimeTraveling()) host.showTimeTravelReadOnlyToast();
  return;
 }

 const customJson = e?.clipboardData?.getData?.('application/x-concept-ark-cells');
 if (customJson) {
  try {
   const parsedClip = JSON.parse(customJson);
   if (parsedClip && Array.isArray(parsedClip.matrixRaw)) {
    e.preventDefault();
    e.stopPropagation();
    host.internalClipboard = parsedClip;
    pasteInternal(host, {
     valuesOnly: Boolean(e.shiftKey),
     clipOverride: parsedClip
    });
    return;
   }
  } catch {
   // Fall tillbaka till text/plain
  }
 }

 const resolved = resolveClipboardEntryForPaste(e?.clipboardData);
 if (resolved.entry) {
  const entry = resolved.entry;
  if (entry.kind === 'ark-cells' && entry.payload?.matrixRaw) {
   e.preventDefault();
   e.stopPropagation();
   host.internalClipboard = entry.payload;
   pasteInternal(host, {
    valuesOnly: Boolean(e.shiftKey),
    clipOverride: entry.payload
   });
   return;
  }
  if (entry.kind === 'image' && entry.imageUrl) {
   e.preventDefault();
   e.stopPropagation();
   host.sendOp({
    type: 'cell:set',
    sheetId: sheet.id,
    key: host.activeCellKey(),
    raw: `[[img:${entry.imageUrl}|${entry.preview || 'Bild'}]]`
   });
   host.showToast('Klistrade in bild ✓');
   return;
  }
  const entryText = entry.plainText || entry.preview || '';
  if (entryText) {
   e.preventDefault();
   e.stopPropagation();
   pasteExternalTextAtSelection(host, entryText);
   return;
  }
 }

 const text = e?.clipboardData?.getData?.('text/plain') || '';
 if (!text) return;
 e.preventDefault();
 e.stopPropagation();

 const norm = s =>
  String(s || '')
   .replace(/\r\n/g, '\n')
   .replace(/\r/g, '\n')
   .replace(/\n+$/, '');
 if (host.internalClipboard && norm(text) === norm(host.internalClipboard.tsv)) {
  pasteInternal(host, {valuesOnly: Boolean(e.shiftKey)});
  return;
 }

 pasteExternalTextAtSelection(host, text);
}

/** Öppnar modal med delad urklippshistorik för sviten. */
export function openClipboardHistory(host) {
 if (!host.root || !host.doc) return;
 openClipboardHistoryModal(host.root, {
  targetTool: 'ark',
  onPaste: (entry, {valuesOnly = false} = {}) => {
   if (!canEditArk(host.doc, host.me)) {
    host.showToast('Skrivskyddat blad — kan inte klistra in.');
    return;
   }
   if (entry.kind === 'ark-cells' && entry.payload?.matrixRaw) {
    host.internalClipboard = entry.payload;
    pasteInternal(host, {valuesOnly, clipOverride: entry.payload});
    return;
   }
   if (entry.kind === 'image' && entry.imageUrl) {
    const sheet = host.activeSheet();
    if (!sheet) return;
    host.sendOp({
     type: 'cell:set',
     sheetId: sheet.id,
     key: host.activeCellKey(),
     raw: `[[img:${entry.imageUrl}|${entry.preview || 'Bild'}]]`
    });
    host.showToast('Klistrade in bild från urklippshistorik ✓');
    return;
   }
   const text = entry.plainText || entry.preview || '';
   if (text) pasteExternalTextAtSelection(host, text);
  },
  onToast: msg => host.showToast(msg)
 });
}
