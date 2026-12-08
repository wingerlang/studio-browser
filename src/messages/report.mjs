// Zero-Leak-säkra Markdown- och HTML-rapporter för Concept | Messages (`T-1811`).
// Projicerar alltid via `projectMessagesState` och escapear allt innehåll med `escHtml`.

import {escHtml, sanitizeCsvCell} from '../core/sanitize.mjs';
import {projectMessagesState} from './record.mjs';

function formatIsoDate(ms) {
 const n = Number(ms);
 if (!Number.isFinite(n) || n <= 0) return '';
 return new Date(n).toISOString().slice(0, 16).replace('T', ' ');
}

/**
 * Genererar en säker Markdown-sammanfattning av synliga meddelanden.
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export function messagesToMarkdown(doc, {actor = null, audienceView = false} = {}) {
 const safeActor = actor || {id: 'g:anon', role: 'guest', isGuest: true};
 const projected = projectMessagesState(doc, safeActor, {audienceView});
 const items = Object.values(projected.objects || {}).sort((a, b) => (Number(b.occurredAt) || 0) - (Number(a.occurredAt) || 0));
 const lines = [
  `# ${projected.title || 'Concept | Messages'}`,
  '',
  `Synliga meddelanden: ${projected.counts?.total ?? items.length} · Olästa: ${projected.counts?.unread ?? 0}`,
  ''
 ];
 for (const m of items) {
  const when = formatIsoDate(m.occurredAt);
  const sender = m.from?.name || 'Okänd';
  const tags = Array.isArray(m.tags) && m.tags.length ? ` · ${m.tags.map(t => `#${t}`).join(' ')}` : '';
  lines.push(`## ${m.subject || '(Inget ämne)'}`);
  lines.push(`_${m.channel} · ${m.visibilityPartition} · ${sender}${when ? ` · ${when}` : ''}${tags}_`);
  if (m.bodyText || m.preview) {
   lines.push('', m.bodyText || m.preview);
  }
  lines.push('');
 }
 return lines.join('\n').trimEnd();
}

/**
 * Genererar en säker, escapad HTML-rapport av synliga meddelanden (utan privata poster).
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export function messagesToHtml(doc, {actor = null, audienceView = false} = {}) {
 const safeActor = actor || {id: 'g:anon', role: 'guest', isGuest: true};
 const projected = projectMessagesState(doc, safeActor, {audienceView});
 const items = Object.values(projected.objects || {}).sort((a, b) => (Number(b.occurredAt) || 0) - (Number(a.occurredAt) || 0));
 const cards = items
  .map(m => {
   const when = escHtml(formatIsoDate(m.occurredAt));
   const sender = escHtml(m.from?.name || 'Okänd');
   const subj = escHtml(m.subject || '(Inget ämne)');
   const body = escHtml(m.bodyText || m.preview || '').replace(/\n/g, '<br />');
   return `<article style="border:1px solid #cbd5e1;border-radius:8px;padding:12px 14px;margin:0 0 12px"><h2 style="margin:0 0 4px;font-size:16px">${subj}</h2><div style="font-size:12px;color:#475569;margin-bottom:8px">${escHtml(m.channel)} · ${escHtml(m.visibilityPartition)} · ${sender}${when ? ` · ${when}` : ''}</div><div style="font-size:14px;line-height:1.5">${body}</div></article>`;
  })
  .join('');
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8" /><title>${escHtml(projected.title || 'Concept | Messages')}</title></head><body style="font-family:system-ui,-apple-system,sans-serif;max-width:860px;margin:24px auto;padding:0 16px;color:#0f172a"><h1>${escHtml(projected.title || 'Concept | Messages')}</h1><p style="color:#475569">Synliga meddelanden: ${Number(projected.counts?.total ?? items.length)} · Olästa: ${Number(projected.counts?.unread ?? 0)}</p>${cards}</body></html>`;
}

/**
 * Genererar en formelsäker CSV-export (`sanitizeCsvCell`) av synliga meddelanden (0 privata poster).
 * @param {Record<string, any>} doc
 * @param {{ actor?: Record<string, any> | null, audienceView?: boolean }} [opts]
 */
export function messagesToCsv(doc, {actor = null, audienceView = false} = {}) {
 const safeActor = actor || {id: 'g:anon', role: 'guest', isGuest: true};
 const projected = projectMessagesState(doc, safeActor, {audienceView});
 const items = Object.values(projected.objects || {}).sort((a, b) => (Number(b.occurredAt) || 0) - (Number(a.occurredAt) || 0));
 const rows = [['id', 'threadId', 'channel', 'visibilityPartition', 'from', 'subject', 'occurredAt', 'bodyText'].map(sanitizeCsvCell).join(',')];
 for (const m of items) {
  rows.push(
   [
    m.id || '',
    m.threadId || '',
    m.channel || '',
    m.visibilityPartition || '',
    m.from?.name || 'Okänd',
    m.subject || '',
    formatIsoDate(m.occurredAt),
    m.bodyText || m.preview || ''
   ]
    .map(sanitizeCsvCell)
    .join(',')
  );
 }
 return rows.join('\n');
}
