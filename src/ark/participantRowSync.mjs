// Idempotent deltagarrad-synk (`Namn | Kontor | Svar | Matval | Allergi/Kost`) för Concept | Ark (T-1870).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden.

import {findNextEmptyRow} from './collabGuard.mjs';
import {cellKey} from './formulaRanges.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

const DEFAULT_HEADERS = Object.freeze([
 {col: 0, title: 'Namn', type: 'text', width: 180},
 {col: 1, title: 'Kontor', type: 'text', width: 150},
 {col: 2, title: 'Svar', type: 'status', width: 140},
 {col: 3, title: 'Matval', type: 'text', width: 200},
 {col: 4, title: 'Allergi / Kost', type: 'text', width: 180}
]);

const RSVP_LABELS = Object.freeze({
 yes: 'Ja',
 yes_food: 'Ja + mat',
 maybe: 'Kanske',
 no: 'Kan inte',
 pending: 'Väntar'
});

/**
 * Skapar eller uppdaterar idempotent en deltagares rad i deltagar-arket utifrån `participantKey`.
 * Bevarar eventuellt manuellt ifyllt matval i `D{rad}` om inkommande `foodChoice` är tomt.
 *
 * @param {Record<string, any>} doc
 * @param {{
 *   sheetId?: string,
 *   participantKey: string,
 *   name: string,
 *   office?: string,
 *   rsvpStatus?: string,
 *   wantsFood?: boolean,
 *   foodChoice?: string | null,
 *   dietaryNotes?: string | null,
 *   actorId?: string,
 *   overwriteFood?: boolean
 * }} opts
 * @returns {{ changed: boolean, doc: Record<string, any>, sheetId: string, rowIndex: number, rowNumber: number, focusCellKey: string }}
 */
export function upsertParticipantRow(doc, opts) {
 const participantKey = safeStr(opts?.participantKey).trim();
 if (!participantKey) throw new Error('participantKey krävs för upsertParticipantRow.');

 const next = structuredClone(doc || {});
 next.sheets = next.sheets && typeof next.sheets === 'object' ? next.sheets : {};
 const sheetId = (opts?.sheetId && next.sheets[opts.sheetId] ? opts.sheetId : next.activeSheetId) || Object.keys(next.sheets)[0] || 'sheet_1';
 if (!next.sheets[sheetId]) {
  next.sheets[sheetId] = {id: sheetId, name: 'Deltagare', colCount: 8, rowCount: 25, frozenRows: 1, columns: {}, cells: {}, rowMeta: {}};
 }
 const sheet = next.sheets[sheetId];
 sheet.columns = sheet.columns && typeof sheet.columns === 'object' ? sheet.columns : {};
 sheet.cells = sheet.cells && typeof sheet.cells === 'object' ? sheet.cells : {};
 sheet.rowMeta = sheet.rowMeta && typeof sheet.rowMeta === 'object' ? sheet.rowMeta : {};
 if (!Number.isInteger(sheet.frozenRows)) sheet.frozenRows = 1;

 let changed = false;
 for (const hdr of DEFAULT_HEADERS) {
  const cKey = String(hdr.col);
  if (!sheet.columns[cKey]?.title) {
   sheet.columns[cKey] = {...(sheet.columns[cKey] || {}), title: hdr.title, type: hdr.type, width: hdr.width};
   changed = true;
  }
  const hCellKey = cellKey(hdr.col, 0);
  if (!sheet.cells[hCellKey]?.raw) {
   sheet.cells[hCellKey] = {raw: hdr.title, bold: true};
   changed = true;
  }
 }

 let rowIdx = -1;
 for (const [rStr, meta] of Object.entries(sheet.rowMeta)) {
  if (meta && typeof meta === 'object' && meta.participantKey === participantKey) {
   const parsed = Math.trunc(Number(rStr));
   if (Number.isInteger(parsed) && parsed >= 1) {
    rowIdx = parsed;
    break;
   }
  }
 }
 if (rowIdx < 1) {
  rowIdx = findNextEmptyRow(sheet, Math.max(1, Number(sheet.frozenRows) || 1));
  changed = true;
 }
 if ((Number(sheet.rowCount) || 25) <= rowIdx) {
  sheet.rowCount = rowIdx + 5;
  changed = true;
 }
 if ((Number(sheet.colCount) || 8) < 6) {
  sheet.colCount = 8;
  changed = true;
 }

 const statusKey = safeStr(opts?.rsvpStatus || 'yes').toLowerCase();
 const rsvpLabel =
  opts?.wantsFood && (statusKey === 'yes' || statusKey === 'yes_food') ? RSVP_LABELS.yes_food : RSVP_LABELS[statusKey] || safeStr(opts?.rsvpStatus) || 'Ja';

 const name = safeStr(opts?.name).trim() || 'Deltagare';
 const office = safeStr(opts?.office).trim();
 const incomingFood = safeStr(opts?.foodChoice).trim();
 const dietary = safeStr(opts?.dietaryNotes).trim();
 const actorId = safeStr(opts?.actorId || participantKey);

 const prevFoodKey = cellKey(3, rowIdx);
 const existingFood = safeStr(sheet.cells[prevFoodKey]?.raw);
 const resolvedFood = statusKey === 'no' ? '' : incomingFood !== '' || opts?.overwriteFood ? incomingFood : existingFood;

 const desiredCells = [
  [0, name],
  [1, office],
  [2, rsvpLabel],
  [3, resolvedFood],
  [4, dietary]
 ];

 for (const [colIdx, val] of desiredCells) {
  const k = cellKey(colIdx, rowIdx);
  const curRaw = safeStr(sheet.cells[k]?.raw);
  if (curRaw !== val) {
   if (val === '') {
    delete sheet.cells[k];
   } else {
    sheet.cells[k] = {
     raw: val,
     updatedBy: name,
     updatedById: actorId
    };
   }
   changed = true;
  }
 }

 const curMeta = sheet.rowMeta[String(rowIdx)];
 if (!curMeta || curMeta.participantKey !== participantKey || curMeta.rsvpStatus !== statusKey) {
  sheet.rowMeta[String(rowIdx)] = {
   ...(curMeta && typeof curMeta === 'object' ? curMeta : {}),
   participantKey,
   rsvpStatus: statusKey,
   updatedAt: Date.now()
  };
  changed = true;
 }

 if (changed) next.seq = (Number(next.seq) || 0) + 1;
 const rowNumber = rowIdx + 1;
 return {
  changed,
  doc: changed ? next : doc,
  sheetId,
  rowIndex: rowIdx,
  rowNumber,
  focusCellKey: cellKey(3, rowIdx)
 };
}
