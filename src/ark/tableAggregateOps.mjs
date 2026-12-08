// Beräknade kolumner och dynamisk aggregeringstabell (SUMMA.OM/MEDEL.OM/ANTAL.OM/MIN.OM/MAX.OM) för Concept | Ark.

import {cellKey, colIndexToLabel, evaluateWorkbook} from './formula.mjs';
import {captureTableSnapshot, inspectTableColumns} from './tableSmartOps.mjs';

function formatSheetPrefix(sheetName) {
 const safe = String(sheetName || '').trim();
 if (!safe) return '';
 return `'${safe.replace(/'/g, "''")}'!`;
}

/** Lägg till en beräknad live-kolumn (% av totalt, Ackumulerat eller Rankning) i tabellen. */
export function addTableCalculatedColumn(doc, sheetId, tableId, {calcKind = 'pct', sourceCol = null} = {}) {
 const sheet = doc?.sheets?.[sheetId];
 const table = sheet?.tables?.[tableId];
 if (!sheet || !table) return {ok: false};
 const info = inspectTableColumns(doc, sheetId, tableId);
 if (!info) return {ok: false};
 const {bounds, hasTotals, dataEnd, cols, defaultValueCol} = info;
 if (dataEnd < bounds.r1 + 1) return {ok: false};

 const valCol = Number.isInteger(sourceCol) && sourceCol >= bounds.c1 && sourceCol <= bounds.c2 ? sourceCol : defaultValueCol;
 const valColLetter = colIndexToLabel(valCol);
 const newCol = bounds.c2 + 1;
 const newColLetter = colIndexToLabel(newCol);
 const boxBounds = {c1: bounds.c1, r1: bounds.r1, c2: newCol, r2: bounds.r2};
 const snapshot = captureTableSnapshot(sheet, boxBounds);

 sheet.colCount = Math.max(sheet.colCount || 12, newCol + 2);
 const dStart1 = bounds.r1 + 2;
 const dEnd1 = dataEnd + 1;
 const colMeta = cols.find(c => c.col === valCol);
 const baseName = colMeta?.title || valColLetter;

 const hdrTitle = calcKind === 'cumul' ? `Ackum. ${baseName}` : calcKind === 'rank' ? `Rank (${baseName})` : `% av ${baseName}`;
 sheet.cells[cellKey(newCol, bounds.r1)] = {raw: hdrTitle, bold: true};

 for (let r = bounds.r1 + 1; r <= dataEnd; r++) {
  const rowRef = cellKey(valCol, r);
  const k = cellKey(newCol, r);
  if (calcKind === 'cumul') {
   sheet.cells[k] = r === bounds.r1 + 1 ? {raw: `=${rowRef}`} : {raw: `=${cellKey(newCol, r - 1)}+${rowRef}`};
  } else if (calcKind === 'rank') {
   sheet.cells[k] = {raw: `=1+ANTAL.OM($${valColLetter}$${dStart1}:$${valColLetter}$${dEnd1}; CONCAT(">"; ${rowRef}))`};
  } else {
   sheet.cells[k] = {raw: `=OMFEL(${rowRef}/SUMMA($${valColLetter}$${dStart1}:$${valColLetter}$${dEnd1}); 0)`, format: 'percent'};
  }
 }

 if (hasTotals) {
  const totalsRow = bounds.r2;
  if (calcKind === 'pct') {
   sheet.cells[cellKey(newCol, totalsRow)] = {raw: `=SUMMA(${cellKey(newCol, bounds.r1 + 1)}:${cellKey(newCol, dataEnd)})`, bold: true, format: 'percent'};
  } else if (calcKind === 'cumul') {
   sheet.cells[cellKey(newCol, totalsRow)] = {raw: `=${cellKey(newCol, dataEnd)}`, bold: true};
  } else {
   sheet.cells[cellKey(newCol, totalsRow)] = {raw: `=ANTAL(${cellKey(newCol, bounds.r1 + 1)}:${cellKey(newCol, dataEnd)})`, bold: true};
  }
 }

 sheet.columns[String(newCol)] = {
  ...(sheet.columns?.[String(newCol)] || {}),
  id: `col-${newColLetter}`,
  title: hdrTitle,
  type: calcKind === 'pct' ? 'percent' : 'number'
 };
 sheet.tables[tableId] = {
  ...table,
  range: `${cellKey(bounds.c1, bounds.r1)}:${cellKey(newCol, bounds.r2)}`
 };

 return {ok: true, newCol, snapshot};
}

const AGG_LABELS = {sum: 'Summa', avg: 'Medel', count: 'Antal', min: 'Min', max: 'Max'};

/**
 * Skapar en dynamisk aggregerad sammanställningstabell (Gruppera på kolumn) med live
 * SUMMA.OM / MEDEL.OM / ANTAL.OM / MIN.OM / MAX.OM-formler bredvid tabellen eller på ett nytt blad.
 */
export function aggregateTableInSheet(
 doc,
 sheetId,
 tableId,
 {groupCol = null, valueCol = null, aggFns = ['sum'], target = 'beside', newSheetId = null, newTableId = null} = {}
) {
 const srcSheet = doc?.sheets?.[sheetId];
 const table = srcSheet?.tables?.[tableId];
 if (!srcSheet || !table) return {ok: false};
 const info = inspectTableColumns(doc, sheetId, tableId);
 if (!info) return {ok: false};
 const {bounds, dataEnd, cols, defaultGroupCol, defaultValueCol} = info;
 if (dataEnd < bounds.r1 + 1) return {ok: false};

 const gCol = Number.isInteger(groupCol) && groupCol >= bounds.c1 && groupCol <= bounds.c2 ? groupCol : defaultGroupCol;
 const vCol = Number.isInteger(valueCol) && valueCol >= bounds.c1 && valueCol <= bounds.c2 ? valueCol : defaultValueCol;
 const validFns = (Array.isArray(aggFns) && aggFns.length ? aggFns : ['sum']).filter(f => AGG_LABELS[f]);
 if (!validFns.length) validFns.push('sum');

 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sheetId]?.cells || {};
 const uniqueGroups = [];
 const seen = new Set();
 for (let r = bounds.r1 + 1; r <= dataEnd; r++) {
  const raw = srcSheet.cells?.[cellKey(gCol, r)]?.raw;
  const disp = String(evalCells[cellKey(gCol, r)]?.display ?? raw ?? '').trim();
  if (!disp) continue;
  const norm = disp.toLowerCase();
  if (seen.has(norm)) continue;
  seen.add(norm);
  uniqueGroups.push(disp);
 }
 if (!uniqueGroups.length) return {ok: false};

 const gMeta = cols.find(c => c.col === gCol);
 const vMeta = cols.find(c => c.col === vCol);
 const gLetter = colIndexToLabel(gCol);
 const vLetter = colIndexToLabel(vCol);
 const dStart1 = bounds.r1 + 2;
 const dEnd1 = dataEnd + 1;

 const totalOutCols = 1 + validFns.length;
 const totalOutRows = 1 + uniqueGroups.length + 1;

 let destSheet = srcSheet;
 let startCol = bounds.c2 + 2;
 let startRow = bounds.r1;
 let createdSheetId = null;
 let snapshot = null;

 if (target === 'new_sheet') {
  const sid = newSheetId || `sh-${Date.now().toString(36)}`;
  const baseName = `${table.name || 'Sammanställning'} (${gMeta?.title || gLetter})`;
  let name = baseName.slice(0, 32);
  let suffix = 2;
  const existingNames = new Set(Object.values(doc.sheets || {}).map(s => String(s?.name || '').toLowerCase()));
  while (existingNames.has(name.toLowerCase())) name = `${baseName.slice(0, 28)} ${suffix++}`;
  destSheet = {
   id: sid,
   name,
   rowCount: Math.max(30, totalOutRows + 6),
   colCount: Math.max(12, totalOutCols + 4),
   cells: {},
   columns: {},
   tables: {},
   charts: {},
   pivots: {}
  };
  doc.sheets[sid] = destSheet;
  doc.sheetOrder = [...(doc.sheetOrder || Object.keys(doc.sheets)), sid];
  doc.activeSheetId = sid;
  createdSheetId = sid;
  startCol = 0;
  startRow = 0;
 } else {
  const endCol = startCol + totalOutCols - 1;
  const endRow = startRow + totalOutRows - 1;
  snapshot = captureTableSnapshot(srcSheet, {c1: startCol, r1: startRow, c2: endCol, r2: endRow});
  srcSheet.colCount = Math.max(srcSheet.colCount || 12, endCol + 2);
  srcSheet.rowCount = Math.max(srcSheet.rowCount || 30, endRow + 2);
 }

 const prefix = target === 'new_sheet' ? formatSheetPrefix(srcSheet.name) : '';
 const gAbsRange = `${prefix}$${gLetter}$${dStart1}:$${gLetter}$${dEnd1}`;
 const vAbsRange = `${prefix}$${vLetter}$${dStart1}:$${vLetter}$${dEnd1}`;

 destSheet.cells[cellKey(startCol, startRow)] = {raw: gMeta?.title || 'Grupp', bold: true};
 validFns.forEach((fnId, idx) => {
  const title = fnId === 'count' ? 'Antal' : `${AGG_LABELS[fnId]} (${vMeta?.title || vLetter})`;
  destSheet.cells[cellKey(startCol + 1 + idx, startRow)] = {raw: title, bold: true};
 });

 uniqueGroups.forEach((grp, rowOffset) => {
  const destRow = startRow + 1 + rowOffset;
  const grpKey = cellKey(startCol, destRow);
  destSheet.cells[grpKey] = {raw: grp};
  validFns.forEach((fnId, colOffset) => {
   const destCellKey = cellKey(startCol + 1 + colOffset, destRow);
   let formula = '';
   if (fnId === 'sum') formula = `=SUMMA.OM(${gAbsRange}; ${grpKey}; ${vAbsRange})`;
   else if (fnId === 'avg') formula = `=MEDEL.OM(${gAbsRange}; ${grpKey}; ${vAbsRange})`;
   else if (fnId === 'count') formula = `=ANTAL.OM(${gAbsRange}; ${grpKey})`;
   else if (fnId === 'min') formula = `=MIN.OM(${gAbsRange}; ${grpKey}; ${vAbsRange})`;
   else if (fnId === 'max') formula = `=MAX.OM(${gAbsRange}; ${grpKey}; ${vAbsRange})`;
   destSheet.cells[destCellKey] = {raw: formula};
  });
 });

 const totRow = startRow + 1 + uniqueGroups.length;
 destSheet.cells[cellKey(startCol, totRow)] = {raw: 'Totalt', bold: true};
 const totalsFns = {};
 validFns.forEach((fnId, colOffset) => {
  const destCol = startCol + 1 + colOffset;
  const totFn = fnId === 'avg' ? 'MEDEL' : fnId === 'min' ? 'MIN' : fnId === 'max' ? 'MAX' : 'SUMMA';
  totalsFns[String(destCol)] = fnId === 'avg' ? 'avg' : fnId === 'min' ? 'min' : fnId === 'max' ? 'max' : 'sum';
  destSheet.cells[cellKey(destCol, totRow)] = {
   raw: `=${totFn}(${cellKey(destCol, startRow + 1)}:${cellKey(destCol, totRow - 1)})`,
   bold: true
  };
 });

 const outTableId = newTableId || `tbl-agg-${Date.now().toString(36)}`;
 const outEndCol = startCol + totalOutCols - 1;
 destSheet.tables = destSheet.tables || {};
 destSheet.tables[outTableId] = {
  id: outTableId,
  name: `Sammanställning · ${gMeta?.title || 'Tabell'}`,
  range: `${cellKey(startCol, startRow)}:${cellKey(outEndCol, totRow)}`,
  showTotalsRow: true,
  totalsFns
 };

 return {ok: true, destSheetId: destSheet.id, createdSheetId, newTableId: outTableId, groupCount: uniqueGroups.length, snapshot};
}
