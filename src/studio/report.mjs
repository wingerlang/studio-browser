// Samlad Markdown- och HTML-rapport över alla öppna flikar i Studio.

import {arkToHtml, arkToMarkdown} from '../ark/report.mjs';
import {deckToHtml, deckToMarkdown} from '../deck/report.mjs';
import {messagesToHtml, messagesToMarkdown} from '../messages/report.mjs';
import {mindmapToHtml, mindmapToMarkdown} from '../mindmap/report.mjs';
import {notesToHtml, notesToMarkdown} from '../notes/report.mjs';
import {pulseToHtml, pulseToMarkdown} from '../pulse/report.mjs';
import {escHtml} from '../suite/tokens.mjs';
import {buildReport, reportToHtml, reportToMarkdown} from '../whiteboard/report.mjs';

function renderTabMarkdown(tab, tabDoc) {
 if (!tabDoc) return `## ${tab.title} (${tab.tool})\n\n_Ej laddad i arbetsytan ännu._\n`;
 if (tab.tool === 'notes') return notesToMarkdown(tabDoc);
 if (tab.tool === 'ark') return arkToMarkdown(tabDoc);
 if (tab.tool === 'deck') return deckToMarkdown(tabDoc);
 if (tab.tool === 'pulse') return pulseToMarkdown(tabDoc);
 if (tab.tool === 'mindmap') return mindmapToMarkdown(tabDoc);
 if (tab.tool === 'messages') return messagesToMarkdown(tabDoc);
 if (tab.tool === 'whiteboard') return reportToMarkdown(buildReport(tabDoc));
 return `## ${tab.title}\n`;
}

export function studioToMarkdown(doc, tabDocsByRoom = {}) {
 const lines = [`# ${doc?.title || 'Concept | Space'} — Samlad Rapport`, ''];
 for (const tab of doc?.tabs || []) {
  lines.push(renderTabMarkdown(tab, tabDocsByRoom[tab.roomId]), '---', '');
 }
 return lines.join('\n');
}

export function studioToHtml(doc, tabDocsByRoom = {}) {
 const sections = (doc?.tabs || [])
  .map(tab => {
   const tabDoc = tabDocsByRoom[tab.roomId];
   let inner = '<p><em>Ej laddad ännu.</em></p>';
   if (tabDoc) {
    if (tab.tool === 'notes') inner = notesToHtml(tabDoc);
    else if (tab.tool === 'ark') inner = arkToHtml(tabDoc);
    else if (tab.tool === 'deck') inner = deckToHtml(tabDoc);
    else if (tab.tool === 'pulse') inner = pulseToHtml(tabDoc);
    else if (tab.tool === 'mindmap') inner = mindmapToHtml(tabDoc);
    else if (tab.tool === 'messages') inner = messagesToHtml(tabDoc);
    else if (tab.tool === 'whiteboard') inner = reportToHtml(buildReport(tabDoc));
   }
   const bodyMatch = inner.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
   return `<section class="tab-sec"><h2>${escHtml(tab.title)} <small>(${escHtml(tab.tool)})</small></h2>${bodyMatch ? bodyMatch[1] : inner}</section>`;
  })
  .join('');

 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(doc?.title || 'Concept | Space')}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:1024px;margin:32px auto;padding:0 20px;color:#0f172a;background:#f8fafc}.tab-sec{background:#fff;border-radius:14px;padding:20px 24px;margin-bottom:24px;box-shadow:0 4px 18px rgba(15,23,42,.06)}h1{margin-bottom:24px}h2 small{color:#64748b;font-weight:500}</style></head><body><h1>${escHtml(doc?.title || 'Concept | Space')} — Samlad Rapport</h1>${sections}</body></html>`;
}
