// Vault-Ark med skrivskyddad Live-referens (`A–C`) från ett öppet Ark till ett separat skyddat Chefs-Ark (`T-1868`).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (< 240 rader, 0 `any`).

import {cellKey, colIndexToLabel, parseCellKey} from './formulaRanges.mjs';
import {createArkState} from './modelState.mjs';

const DEFAULT_MIRROR_COLS = [0, 1, 2];
const DEFAULT_EXTRA_COLUMNS = [
 {title: 'Chef-notering', type: 'text', width: 220},
 {title: 'Uppföljning', type: 'status', width: 140}
];

function sanitizeMirrorCols(cols) {
 const raw = Array.isArray(cols) && cols.length ? cols : DEFAULT_MIRROR_COLS;
 const clean = [];
 for (const c of raw) {
  const n = Math.trunc(Number(c));
  if (Number.isInteger(n) && n >= 0 && n < 52 && !clean.includes(n)) clean.push(n);
 }
 return clean.length ? clean : [...DEFAULT_MIRROR_COLS];
}

/**
 * Synkar speglade kolumner (t.ex. `A–C`) från ett öppet käll-Ark till ett skyddat Vault-Ark
 * utan att någonsin röra chefens egna kolumner bredvid.
 * @param {Record<string, any>} vaultDoc
 * @param {Record<string, any>} sourceDoc
 * @returns {{ changed: boolean, doc: Record<string, any> }}
 */
export function syncVaultArkFromSource(vaultDoc, sourceDoc) {
 const link = vaultDoc?.vaultLink;
 if (!link || typeof link !== 'object' || !link.sourceRoomId) return {changed: false, doc: vaultDoc};

 const srcSheets = sourceDoc?.sheets;
 const tgtSheets = vaultDoc?.sheets;
 if (!srcSheets || !tgtSheets) return {changed: false, doc: vaultDoc};

 const srcSheetId = (link.sourceSheetId && srcSheets[link.sourceSheetId] ? link.sourceSheetId : sourceDoc.activeSheetId) || Object.keys(srcSheets)[0];
 const tgtSheetId = (link.targetSheetId && tgtSheets[link.targetSheetId] ? link.targetSheetId : vaultDoc.activeSheetId) || Object.keys(tgtSheets)[0];
 const srcSheet = srcSheets[srcSheetId];
 const tgtSheet = tgtSheets[tgtSheetId];
 if (!srcSheet || !tgtSheet) return {changed: false, doc: vaultDoc};

 const mirrorCols = sanitizeMirrorCols(link.mirrorCols);
 const mirrorSet = new Set(mirrorCols);
 const nextColumns = {...(tgtSheet.columns || {})};
 const nextCells = {...(tgtSheet.cells || {})};
 let changed = false;

 mirrorCols.forEach((srcCol, tgtIdx) => {
  const srcMeta = srcSheet.columns?.[String(srcCol)];
  const nextMeta = srcMeta
   ? {...srcMeta, title: srcMeta.title || colIndexToLabel(srcCol), width: srcMeta.width || 140}
   : {title: colIndexToLabel(srcCol), type: 'text', width: 140};
  if (JSON.stringify(nextColumns[String(tgtIdx)] ?? null) !== JSON.stringify(nextMeta)) {
   nextColumns[String(tgtIdx)] = nextMeta;
   changed = true;
  }
 });

 const maxRows = Math.max(Number(srcSheet.rowCount) || 25, Number(tgtSheet.rowCount) || 25);
 const nextRowCount = Math.max(maxRows, Number(tgtSheet.rowCount) || 25);
 if (nextRowCount !== tgtSheet.rowCount) changed = true;

 // Samla alla rader med innehåll i speglade källkolumner eller befintliga spegelceller
 const touchRows = new Set();
 for (const k of Object.keys(srcSheet.cells || {})) {
  const p = parseCellKey(k);
  if (p && mirrorSet.has(p.col)) touchRows.add(p.row);
 }
 for (const [k, cell] of Object.entries(nextCells)) {
  const p = parseCellKey(k);
  if (p && p.col < mirrorCols.length && cell?.liveRef?.readOnly) touchRows.add(p.row);
 }

 const sourceTitle = String(sourceDoc?.title || link.sourceTitle || 'Öppet Ark').slice(0, 120);
 for (const r of touchRows) {
  mirrorCols.forEach((srcCol, tgtCol) => {
   const srcKey = cellKey(srcCol, r);
   const tgtKey = cellKey(tgtCol, r);
   const srcCell = srcSheet.cells?.[srcKey];
   const curTgt = nextCells[tgtKey];

   // Kopiera aldrig redacted/tömta källceller
   const rawVal = srcCell && !srcCell.redacted && srcCell.raw !== undefined && srcCell.raw !== null ? String(srcCell.raw) : '';
   if (rawVal === '') {
    if (curTgt?.liveRef?.readOnly) {
     delete nextCells[tgtKey];
     changed = true;
    }
    return;
   }

   const nextCell = {
    raw: rawVal,
    ...(srcCell.bold ? {bold: true} : {}),
    liveRef: {
     sourceTool: 'ark',
     sourceRoomId: String(link.sourceRoomId),
     sourceSheetId: String(srcSheetId),
     sourceKey: srcKey,
     sourceTitle,
     field: 'cell',
     readOnly: true
    }
   };
   if (
    !curTgt ||
    curTgt.raw !== nextCell.raw ||
    Boolean(curTgt.bold) !== Boolean(nextCell.bold) ||
    curTgt.liveRef?.sourceKey !== srcKey ||
    !curTgt.liveRef?.readOnly
   ) {
    nextCells[tgtKey] = nextCell;
    changed = true;
   }
  });
 }

 if (!changed) return {changed: false, doc: vaultDoc};

 const nextDoc = {
  ...vaultDoc,
  seq: (Number(vaultDoc.seq) || 0) + 1,
  vaultLink: {...link, sourceSheetId: srcSheetId, sourceTitle, lastSyncedAt: Date.now()},
  sheets: {
   ...tgtSheets,
   [tgtSheetId]: {
    ...tgtSheet,
    rowCount: nextRowCount,
    columns: nextColumns,
    cells: nextCells
   }
  }
 };
 return {changed: true, doc: nextDoc};
}

/**
 * Skapar ett helt separat, skyddat Vault-Ark från ett öppet käll-Ark genom att spegla
 * valda kolumner (default `A–C`) med `liveRef.readOnly = true` och egna privata kolumner bredvid.
 * @param {Record<string, any>} sourceDoc
 * @param {{
 *   vaultId?: string,
 *   vaultTitle?: string,
 *   sourceRoomId: string,
 *   sourceSheetId?: string,
 *   mirrorCols?: number[],
 *   extraColumns?: Array<{title: string, type?: string, width?: number}>
 * }} opts
 */
export function createVaultArkFromSource(sourceDoc, opts) {
 const sourceRoomId = String(opts?.sourceRoomId || sourceDoc?.id || '').trim();
 if (!sourceRoomId) throw new Error('sourceRoomId krävs för createVaultArkFromSource.');
 const sourceTitle = String(sourceDoc?.title || 'Öppet Ark').trim() || 'Öppet Ark';
 const vaultTitle = String(opts?.vaultTitle || `${sourceTitle} · Chefs-Vault`).slice(0, 140);
 const mirrorCols = sanitizeMirrorCols(opts?.mirrorCols);
 const extraCols = Array.isArray(opts?.extraColumns) && opts.extraColumns.length ? opts.extraColumns : DEFAULT_EXTRA_COLUMNS;
 const srcSheetId =
  (opts?.sourceSheetId && sourceDoc?.sheets?.[opts.sourceSheetId] ? opts.sourceSheetId : sourceDoc?.activeSheetId) ||
  Object.keys(sourceDoc?.sheets || {})[0] ||
  'sheet_1';
 const srcSheet = sourceDoc?.sheets?.[srcSheetId];

 const base = createArkState({
  id: opts?.vaultId || `v_${Date.now().toString(36)}`,
  title: vaultTitle,
  theme: sourceDoc?.theme || 'space',
  template: 'blank'
 });
 const tgtSheetId = base.activeSheetId;
 const tgtSheet = base.sheets[tgtSheetId];

 const columns = {};
 mirrorCols.forEach((srcCol, idx) => {
  const srcMeta = srcSheet?.columns?.[String(srcCol)];
  columns[String(idx)] = srcMeta
   ? {...srcMeta, title: srcMeta.title || colIndexToLabel(srcCol), width: srcMeta.width || 140}
   : {title: colIndexToLabel(srcCol), type: 'text', width: 140};
 });
 extraCols.forEach((col, i) => {
  const idx = mirrorCols.length + i;
  columns[String(idx)] = {
   title: String(col.title || colIndexToLabel(idx)),
   type: String(col.type || 'text'),
   width: Number(col.width) || 160
  };
  const headerKey = cellKey(idx, 0);
  tgtSheet.cells[headerKey] = {raw: columns[String(idx)].title, bold: true};
 });

 const totalCols = Math.max(Number(tgtSheet.colCount) || 10, mirrorCols.length + extraCols.length + 2);
 const vaultDoc = {
  ...base,
  vaultLink: {
   sourceRoomId,
   sourceSheetId: srcSheetId,
   targetSheetId: tgtSheetId,
   sourceTitle,
   mirrorCols,
   readOnlyMirror: true,
   lastSyncedAt: Date.now()
  },
  sheets: {
   ...base.sheets,
   [tgtSheetId]: {
    ...tgtSheet,
    name: srcSheet?.name ? `${srcSheet.name} (Vault)` : 'Vault',
    colCount: totalCols,
    rowCount: Math.max(Number(srcSheet?.rowCount) || 25, Number(tgtSheet.rowCount) || 25),
    frozenRows: srcSheet?.frozenRows ?? 1,
    columns
   }
  }
 };

 return syncVaultArkFromSource(vaultDoc, sourceDoc).doc;
}
