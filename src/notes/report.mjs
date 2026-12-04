// Export av Studio | Notes till Markdown och fristående HTML-rapport.

import {escHtml} from '../core/sanitize.mjs';
import {buildWidgetCtx} from '../protocol/reportBase.mjs';
import {renderLiveWidgetsToPlainText} from '../suite/liveWidgets.mjs';

/** Omvandlar interna graph-/Entra-länk-taggar och live-widgets till läsbar löptext (t.ex. @André) i Notes. */
export function humanizeNotesText(raw, ctx = {}) {
 const str = String(raw ?? '');
 if (!str) return '';
 const out = str.includes('[[')
  ? str
     .replace(/\[\[ref:entra:[^|\]]+\|(?!view=)([^|\]]+)(?:\|view=[^\]]*)?\]\]/gi, '$1')
     .replace(/\[\[ref:entra:([^|\]]+)(?:\|view=[^\]]*)?\]\]/gi, '@$1')
     .replace(/\[\[ref:(?:konst|const|ark):[^|\]]+\|([^\]]+)\]\]/g, '$1')
     .replace(/\[\[link:[^|\]]+\|([^\]]+)\]\]/g, '$1')
  : str;
 return renderLiveWidgetsToPlainText(out, ctx);
}

export function buildNotesReport(doc) {
 const wctx = buildWidgetCtx(doc);
 const pages = Object.values(doc?.pages || {}).filter(p => !p.archived);
 const sections = Object.values(doc?.sections || {});
 const markdown = notesToMarkdown(doc);
 return {
  kind: 'notes',
  id: doc?.id || '',
  title: humanizeNotesText(doc?.title || 'Concept | Notes', wctx),
  sectionCount: sections.length,
  itemCount: pages.length,
  summary: `${sections.length} sektioner · ${pages.length} sidor`,
  markdown
 };
}

export function notesToMarkdown(doc) {
 const wctx = buildWidgetCtx(doc);
 const lines = [`# ${humanizeNotesText(doc?.title || 'Concept | Notes', wctx)}`, ''];
 const sections = Object.values(doc?.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 const pages = Object.values(doc?.pages || {})
  .filter(p => !p.archived)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

 for (const sec of sections) {
  const secPages = pages.filter(p => p.sectionId === sec.id);
  if (secPages.length === 0) continue;
  lines.push(`## ${humanizeNotesText(sec.title, wctx)}`, '');
  for (const page of secPages) {
   const tags = (page.tags || []).map(t => `#${t}`).join(' ');
   lines.push(`### ${page.pinned ? '📌 ' : ''}${humanizeNotesText(page.title, wctx)}${tags ? ` (${tags})` : ''}`, '');
   for (const blk of page.blocks || []) {
    if (blk.kind === 'heading') {
     lines.push(`${blk.level === 2 ? '####' : '###'} ${humanizeNotesText(blk.text || '', wctx)}`, '');
    } else if (blk.kind === 'paragraph') {
     if (blk.text) lines.push(humanizeNotesText(blk.text, wctx), '');
    } else if (blk.kind === 'checklist') {
     for (const it of blk.items || []) {
      const meta = [humanizeNotesText(it.owner || '', wctx), it.deadline].filter(Boolean).join(', ');
      lines.push(`- [${it.done ? 'x' : ' '}] ${humanizeNotesText(it.text || '', wctx)}${meta ? ` _(${meta})_` : ''}`);
     }
     lines.push('');
    } else if (blk.kind === 'bullets') {
     for (const it of blk.items || []) {
      lines.push(`- ${humanizeNotesText(it.text || '', wctx)}`);
     }
     lines.push('');
    } else if (blk.kind === 'table' || blk.kind === 'data_source') {
     const escMd = v =>
      String(humanizeNotesText(v ?? '', wctx))
       .replace(/\r?\n/g, ' ')
       .replace(/\|/g, '\\|');
     const headers = blk.headers || [];
     if (headers.length > 0) {
      lines.push(`| ${headers.map(escMd).join(' | ')} |`);
      lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
      for (const row of blk.rows || []) {
       lines.push(`| ${headers.map((_, i) => escMd(row[i])).join(' | ')} |`);
      }
      lines.push('');
     }
    } else if (blk.kind === 'embed') {
     lines.push(`> Inbäddat Studio-kort: ${blk.embedTool || 'studio'} (${blk.embedRoomId || ''})`, '');
    } else if (blk.kind === 'image' && blk.imageUrl) {
     lines.push(`![${humanizeNotesText(blk.text || 'Bild', wctx)}](${blk.imageUrl})`, '');
    }
   }
  }
 }
 return lines.join('\n');
}

export function notesToHtml(doc) {
 const wctx = buildWidgetCtx(doc);
 const sections = Object.values(doc?.sections || {}).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
 const pages = Object.values(doc?.pages || {})
  .filter(p => !p.archived)
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

 const body = sections
  .map(sec => {
   const secPages = pages.filter(p => p.sectionId === sec.id);
   if (secPages.length === 0) return '';
   const pagesHtml = secPages
    .map(p => {
     const tagsHtml = (p.tags || []).map(t => `<span class="tag">#${escHtml(t)}</span>`).join('');
     const blocksHtml = (p.blocks || [])
      .map(b => {
       if (b.kind === 'heading') return `<h${b.level === 2 ? 4 : 3}>${escHtml(humanizeNotesText(b.text, wctx))}</h${b.level === 2 ? 4 : 3}>`;
       if (b.kind === 'paragraph') return `<p>${escHtml(humanizeNotesText(b.text, wctx)).replace(/\n/g, '<br>')}</p>`;
       if (b.kind === 'checklist') {
        return `<ul>${(b.items || []).map(it => `<li>${it.done ? '✅' : '⬜'} ${escHtml(humanizeNotesText(it.text, wctx))}${it.owner ? ` <small>(${escHtml(humanizeNotesText(it.owner, wctx))})</small>` : ''}</li>`).join('')}</ul>`;
       }
       if (b.kind === 'bullets') {
        return `<ul>${(b.items || []).map(it => `<li>${escHtml(humanizeNotesText(it.text, wctx))}</li>`).join('')}</ul>`;
       }
       if (b.kind === 'table' || b.kind === 'data_source') {
        const ths = (b.headers || []).map(h => `<th>${escHtml(humanizeNotesText(h, wctx))}</th>`).join('');
        const trs = (b.rows || [])
         .map(r => `<tr>${(b.headers || []).map((_, i) => `<td>${escHtml(humanizeNotesText(r[i] ?? '', wctx))}</td>`).join('')}</tr>`)
         .join('');
        return `<table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
       }
       if (b.kind === 'embed') return `<div class="embed">Inbäddat: ${escHtml(b.embedTool)} (${escHtml(b.embedRoomId)})</div>`;
       if (b.kind === 'image' && b.imageUrl) {
        const caption = humanizeNotesText(b.text || '', wctx);
        return `<figure><img src="${escHtml(b.imageUrl)}" alt="${escHtml(caption || 'Bild')}" style="max-width:100%">${caption ? `<figcaption>${escHtml(caption)}</figcaption>` : ''}</figure>`;
       }
       return '';
      })
      .join('');
     return `<article class="card" style="border-left:5px solid ${escHtml(p.color || '#fff3a8')}"><h3>${p.pinned ? '📌 ' : ''}${escHtml(humanizeNotesText(p.title, wctx))}</h3><div class="tags">${tagsHtml}</div>${blocksHtml}</article>`;
    })
    .join('');
   return `<section><h2>${escHtml(humanizeNotesText(sec.title, wctx))}</h2>${pagesHtml}</section>`;
  })
  .join('');

 const docTitle = humanizeNotesText(doc?.title || 'Concept | Notes', wctx);
 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(docTitle)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#0f172a;background:#f8fafc}h1{margin-bottom:24px}.card{background:#fff;border-radius:12px;padding:18px 20px;margin-bottom:16px;box-shadow:0 2px 10px rgba(15,23,42,.06)}.tags{display:flex;gap:6px;margin-bottom:10px}.tag{font-size:12px;background:#e2e8f0;padding:2px 8px;border-radius:999px}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left}th{background:#f1f5f9}</style></head><body><h1>${escHtml(docTitle)}</h1>${body}</body></html>`;
}
