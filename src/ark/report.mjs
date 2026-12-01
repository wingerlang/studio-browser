// Rapport och säker export (CSV med formelskydd, TSV, Markdown och HTML) för Concept | Ark.

import {escHtml} from '../suite/tokens.mjs';
import {cellKey, parseRangeRef} from './formula.mjs';
import {extractArkKpis, extractArkRangeTable, getSheetUsedBounds} from './model.mjs';
import {evaluateWorkbook} from './formula.mjs';

/**
 * Skydda CSV mot Excel-formelinjektion (=, +, -, @, tab, cr).
 * Rena tal (t.ex. "-42.5" eller "-1200") bevaras oförändrade.
 */
export function sanitizeCsvCell(value) {
 const s = String(value ?? '');
 if (!s) return '';
 if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(s.trim())) return s;
 if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
 return s;
}

function escapeCsvField(value) {
 const safe = sanitizeCsvCell(value);
 if (/[",\r\n]/.test(safe)) {
  return `"${safe.replace(/"/g, '""')}"`;
 }
 return safe;
}

/** Exportera ett blad (eller aktivt blad) som säker RFC 4180 CSV med beräknade visningsvärden. */
export function arkToCsv(doc, sheetId = null) {
 const tbl = extractArkRangeTable(doc, sheetId);
 if (!tbl.headers.length && !tbl.rows.length) return '';
 const lines = [];
 if (tbl.headers.length) lines.push(tbl.headers.map(escapeCsvField).join(','));
 for (const r of tbl.rows) {
  lines.push(r.map(escapeCsvField).join(','));
 }
 return lines.join('\r\n');
}

/** Exportera ett blad eller cellintervall som TSV för smidig inklistring i Excel / Google Sheets. */
export function arkToTsv(doc, sheetId = null, rangeStr = null) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return '';
 const wb = evaluateWorkbook(doc);
 const evalCells = wb.sheets?.[sid]?.cells || {};

 let c1;
 let c2;
 let r1;
 let r2;
 if (rangeStr) {
  const parsed = parseRangeRef(rangeStr, sheet.name);
  if (!parsed) return '';
  c1 = parsed.start.col;
  c2 = parsed.end.col;
  r1 = parsed.start.row;
  r2 = parsed.end.row;
 } else {
  const bounds = getSheetUsedBounds(sheet);
  if (!bounds) return '';
  c1 = bounds.minCol;
  c2 = bounds.maxCol;
  r1 = bounds.minRow;
  r2 = bounds.maxRow;
 }

 const lines = [];
 for (let r = r1; r <= r2; r++) {
  const cols = [];
  for (let c = c1; c <= c2; c++) {
   const rec = evalCells[cellKey(c, r)];
   cols.push(String(rec ? rec.display : '').replace(/[\t\r\n]+/g, ' '));
  }
  lines.push(cols.join('\t'));
 }
 return lines.join('\n');
}

/** Exportera hela arbetsboken till strukturerad Markdown. */
export function arkToMarkdown(doc) {
 const title = doc?.title || 'Concept | Ark';
 const lines = [`# ${title}`, ''];
 const kpis = extractArkKpis(doc);
 if (kpis.length > 0) {
  lines.push('## Nyckeltal (KPI)', '');
  for (const k of kpis) {
   lines.push(`- **${k.label}:** ${k.display || '—'} _(${k.sheetName} ${k.key})_`);
  }
  lines.push('');
 }

 const sheetOrder = Array.isArray(doc?.sheetOrder) ? doc.sheetOrder : Object.keys(doc?.sheets || {});
 const escMd = v =>
  String(v ?? '')
   .replace(/\r?\n/g, ' ')
   .replace(/\|/g, '\\|');

 for (const sid of sheetOrder) {
  const sheet = doc?.sheets?.[sid];
  if (!sheet) continue;
  const tbl = extractArkRangeTable(doc, sid);
  lines.push(`## ${sheet.name}`, '');
  if (!tbl.headers.length) {
   lines.push('_Tomt blad._', '');
   continue;
  }
  lines.push(`| ${tbl.headers.map(escMd).join(' | ')} |`);
  lines.push(`| ${tbl.headers.map(() => '---').join(' | ')} |`);
  for (const row of tbl.rows) {
   lines.push(`| ${tbl.headers.map((_, i) => escMd(row[i])).join(' | ')} |`);
  }
  lines.push('');
 }

 return lines.join('\n');
}

/** Exportera hela arbetsboken till utskriftsvänlig fristående HTML-rapport. */
export function arkToHtml(doc) {
 const title = doc?.title || 'Concept | Ark';
 const kpis = extractArkKpis(doc);
 const kpiHtml =
  kpis.length > 0
   ? `<section class="kpis">${kpis
      .map(
       k =>
        `<div class="kpi"><div class="kpi-label">${escHtml(k.label)}</div><div class="kpi-val">${escHtml(k.display || '—')}</div><div class="kpi-meta">${escHtml(k.sheetName)} · ${escHtml(k.key)}</div></div>`
      )
      .join('')}</section>`
   : '';

 const sheetOrder = Array.isArray(doc?.sheetOrder) ? doc.sheetOrder : Object.keys(doc?.sheets || {});
 const sheetsHtml = sheetOrder
  .map(sid => {
   const sheet = doc?.sheets?.[sid];
   if (!sheet) return '';
   const tbl = extractArkRangeTable(doc, sid);
   if (!tbl.headers.length) {
    return `<section class="sheet"><h2>${escHtml(sheet.name)}</h2><p class="empty">Tomt blad.</p></section>`;
   }
   const ths = tbl.headers.map(h => `<th>${escHtml(h)}</th>`).join('');
   const trs = tbl.rows.map(r => `<tr>${tbl.headers.map((_, i) => `<td>${escHtml(r[i] ?? '')}</td>`).join('')}</tr>`).join('');
   return `<section class="sheet"><h2>${escHtml(sheet.name)}</h2><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></section>`;
  })
  .join('');

 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:1040px;margin:32px auto;padding:0 20px;color:#0f172a;background:#f8fafc}h1{margin:0 0 20px;font-size:26px}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:24px}.kpi{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;box-shadow:0 2px 8px rgba(15,23,42,.04)}.kpi-label{font-size:12px;color:#64748b;margin-bottom:4px}.kpi-val{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}.kpi-meta{font-size:11px;color:#94a3b8;margin-top:4px}.sheet{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:18px 20px;margin-bottom:20px;box-shadow:0 2px 10px rgba(15,23,42,.05)}h2{margin:0 0 12px;font-size:18px}table{width:100%;border-collapse:collapse;font-size:14px}th,td{border:1px solid #cbd5e1;padding:7px 10px;text-align:left}th{background:#f1f5f9;font-weight:600}.empty{color:#64748b;font-style:italic}</style></head><body><h1>${escHtml(title)}</h1>${kpiHtml}${sheetsHtml}</body></html>`;
}

/** Sammanfattande rapportobjekt kompatibelt med buildCompositeReport i Concept-sviten. */
export function buildArkReport(doc) {
 const kpis = extractArkKpis(doc);
 const sheetOrder = Array.isArray(doc?.sheetOrder) ? doc.sheetOrder : Object.keys(doc?.sheets || {});
 const sheets = sheetOrder
  .map(sid => {
   const sheet = doc?.sheets?.[sid];
   if (!sheet) return null;
   return extractArkRangeTable(doc, sid);
  })
  .filter(Boolean);
 const totalRows = sheets.reduce((sum, s) => sum + s.rows.length, 0);
 return {
  kind: 'ark',
  id: doc?.id || '',
  title: doc?.title || 'Concept | Ark',
  summary: `${sheets.length} blad · ${totalRows} rader · ${kpis.length} KPI`,
  kpis,
  sheets,
  markdown: arkToMarkdown(doc),
  itemCount: totalRows
 };
}
