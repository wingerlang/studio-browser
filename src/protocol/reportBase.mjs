// Gemensam bas för rapportgenerering (widget-kontext, standardiserat rapportobjekt, HTML-skal & CSV-rad).

import {escHtml, sanitizeCsvCell} from '../core/sanitize.mjs';

/** Skapar widget-uppslagskontext för rapportmotorer i alla Concept-verktyg. */
export function buildWidgetCtx(doc) {
 const roomTimer = doc?.timer || doc?.settings?.timer || null;
 return {
  doc,
  widgets: doc?.liveWidgets && typeof doc.liveWidgets === 'object' ? doc.liveWidgets : {},
  ...(roomTimer
   ? {getRoomTimer: id => (id === 'room' ? {running: true, durationMs: roomTimer.durationMs ?? roomTimer.duration ?? 0, ...roomTimer} : null)}
   : {})
 };
}

/**
 * Bygger ett enhetligt rapportobjekt gemensamt för samtliga verktyg.
 * @param {{ kind?: string, id?: string, title?: string, summary?: string, markdown?: string, itemCount?: number, extra?: Record<string, unknown> }} [opts]
 */
export function buildStandardReport({kind = '', id = '', title = '', summary = '', markdown = '', itemCount = 0, extra = {}} = {}) {
 return {
  kind: String(kind || ''),
  id: String(id || ''),
  title: String(title || ''),
  itemCount: Number(itemCount) || 0,
  summary: String(summary || ''),
  markdown: String(markdown || ''),
  ...extra
 };
}

/** Formaterar en säker CSV-rad utan formelinjektion. */
export function formatCsvRow(cells = []) {
 return (Array.isArray(cells) ? cells : []).map(cell => sanitizeCsvCell(cell)).join(',');
}

/** Renderar en fristående HTML-rapport med konsekvent escaping. */
export function renderReportHtmlShell({title = 'Rapport', summary = '', bodyHtml = '', styles = ''} = {}) {
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#0f172a;background:#f8fafc}h1{margin-bottom:8px}.summary{color:#475569;margin-bottom:20px}${styles}</style></head><body><h1>${escHtml(title)}</h1>${summary ? `<p class="summary">${escHtml(summary)}</p>` : ''}${bodyHtml}</body></html>`;
}
