// Rapport och export (Markdown + HTML) för Studio | Deck.

import {escHtml} from '../core/sanitize.mjs';
import {buildWidgetCtx} from '../protocol/reportBase.mjs';
import {computeAutoToc, resolveDeckTokens} from './model.mjs';
import {renderLiveWidgetsToPlainText} from '../suite/liveWidgets.mjs';

const esc = escHtml;

function resolveSlideUpcoming(slide) {
 const b = slide?.dataBinding;
 if (!b) return [];
 const map = new Map();
 for (const it of b.cachedItems ?? []) map.set(it.uid, it);
 for (const it of b.manualItems ?? []) map.set(it.uid, it);
 const selected = (b.selectedUids ?? []).map(uid => map.get(uid)).filter(Boolean);
 const list = selected.length ? selected : (b.manualItems ?? []);
 return [...list].sort((a, b2) => String(a.date || '9999').localeCompare(String(b2.date || '9999')));
}

export function buildDeckReport(state) {
 const slides = state?.slides ?? [];
 const qa = state?.qa ?? [];
 const total = slides.length;
 const widgetCtx = buildWidgetCtx(state);
 const plain = val => renderLiveWidgetsToPlainText(val, widgetCtx);
 const tok = (val, s, idx) => plain(resolveDeckTokens(val, state, {slideNumber: idx + 1, slideTotal: total, sectionName: s.sectionGroup || ''}));

 const mappedSlides = slides.map((s, idx) => {
  const toc = s.layout === 'toc' ? computeAutoToc(state, {tocSlideId: s.id}) : null;
  return {
   index: idx + 1,
   ...s,
   title: tok(s.title, s, idx),
   subtitle: tok(s.subtitle, s, idx),
   body: tok(s.body, s, idx),
   leftTitle: tok(s.leftTitle, s, idx),
   leftBody: tok(s.leftBody, s, idx),
   rightTitle: tok(s.rightTitle, s, idx),
   rightBody: tok(s.rightBody, s, idx),
   quoteAuthor: tok(s.quoteAuthor, s, idx),
   notes: tok(s.notes, s, idx),
   toc: toc ? {...toc, items: toc.items.map(it => ({...it, title: plain(it.title)}))} : null,
   upcomingItems: s.layout === 'upcoming' ? resolveSlideUpcoming(s) : [],
   ...(s.spotlight
    ? {
       spotlight: {
        ...s.spotlight,
        facts: (s.spotlight.facts ?? []).map(f => ({...f, label: plain(f.label), value: plain(f.value)}))
       }
      }
    : {}),
   ...(Array.isArray(s.kpis)
    ? {
       kpis: s.kpis.map(k => ({...k, value: tok(k.value, s, idx), label: tok(k.label, s, idx)}))
      }
    : {}),
   freeBlocks: (s.freeBlocks ?? []).map(fb => ({...fb, text: tok(fb.text, s, idx)})),
   qa: qa.filter(item => item.slideId === s.id).map(item => ({...item, text: plain(item.text)}))
  };
 });

 const title = tok(state?.title || 'Concept | Deck', {}, 0);
 return {
  kind: 'deck',
  id: state?.id || '',
  title,
  slideCount: total,
  itemCount: total,
  qaCount: qa.length,
  summary: `${total} slides · ${qa.length} Q&A`,
  markdown: formatDeckSlidesMarkdown(title, total, qa.length, mappedSlides),
  slides: mappedSlides
 };
}

function formatDeckSlidesMarkdown(title, slideCount, qaCount, slides) {
 const lines = [`# ${title}`, '', `Antal slides: ${slideCount} · Q&A: ${qaCount}`, ''];
 for (const s of slides) {
  lines.push(`## ${s.index}. ${s.title}${s.hidden ? ' _(dold)_' : ''}`);
  if (s.subtitle) lines.push(`_${s.subtitle}_`);
  if (s.layout === 'split') {
   lines.push('');
   lines.push(`**${s.leftTitle || 'Vänster'}**`);
   if (s.leftBody) lines.push(s.leftBody);
   lines.push('');
   lines.push(`**${s.rightTitle || 'Höger'}**`);
   if (s.rightBody) lines.push(s.rightBody);
  } else if (s.layout === 'quote') {
   lines.push('');
   lines.push(`> ${s.body || ''}`);
   if (s.quoteAuthor) lines.push(`> — ${s.quoteAuthor}`);
  } else if (s.layout === 'embed') {
   lines.push('');
   lines.push(`_Inbäddat Studio-verktyg: ${s.embedTool} (${s.embedRoomId || 'ej kopplat'})_`);
  } else if (s.layout === 'toc' && s.toc) {
   lines.push('');
   for (const item of s.toc.items) {
    const owner = item.ownerName ? ` · _${item.ownerName}_` : '';
    const mins = item.estimatedMinutes ? ` (${item.estimatedMinutes} min)` : '';
    lines.push(`${item.number}. ${item.title}${owner}${mins}`);
   }
   if (s.toc.totalMinutes > 0) lines.push(`\n_Beräknad total tid: ~${s.toc.totalMinutes} min_`);
  } else if (s.layout === 'upcoming') {
   lines.push('');
   const ov = s.dataBinding?.customOverrides ?? {};
   for (const it of s.upcomingItems) {
    const note = ov[it.uid]?.note ? ` — ${ov[it.uid].note}` : '';
    lines.push(`- **${it.date || 'Datum meddelas'}**: ${it.title}${it.location ? ` (${it.location})` : ''}${note}`);
   }
   if (!s.upcomingItems.length) lines.push('_Inga valda kommande händelser ännu._');
   if (s.dataBinding?.routineFooter) lines.push(`\n_${s.dataBinding.routineFooter}_`);
  } else if (s.layout === 'spotlight') {
   lines.push('');
   for (const f of s.spotlight?.facts ?? []) lines.push(`- **${f.label}:** ${f.value}`);
   if (s.spotlight?.qrUrl) lines.push(`- **Länk:** ${s.spotlight.qrUrl}`);
  } else if (s.layout === 'kpi-digest') {
   lines.push('');
   for (const k of s.kpis ?? []) {
    lines.push(`- **${k.value}** — ${k.label}${k.source ? ` _(${k.source})_` : ''}`);
   }
   if (s.body) lines.push('', s.body);
  } else if (s.layout === 'chart' && s.chart) {
   lines.push('');
   const unit = s.chart.unit ? ` ${s.chart.unit}` : '';
   for (const it of s.chart.items ?? []) lines.push(`- **${it.label}**: ${it.value}${unit}`);
  } else if (s.layout === 'canvas' && (s.freeBlocks ?? []).some(fb => fb.text)) {
   // Canvas-slides exporterar textblocken nedan utan att dubblera body
  } else if (s.body) {
   lines.push('');
   lines.push(s.body);
  }
  const extraBlocks = (s.freeBlocks ?? []).filter(fb => fb.text);
  if (extraBlocks.length) {
   lines.push('');
   for (const fb of extraBlocks) {
    if (fb.kind === 'heading') lines.push(`### ${fb.text}`);
    else if (fb.kind === 'subheading') lines.push(`#### ${fb.text}`);
    else if (fb.kind === 'quote') lines.push(`> ${fb.text}`);
    else if (fb.kind === 'bullet') lines.push(`- ${fb.text}`);
    else lines.push(fb.text);
   }
  }
  if (s.notes) {
   lines.push('');
   lines.push(`> **Talaranteckningar:** ${s.notes}`);
  }
  if (s.qa.length) {
   lines.push('');
   lines.push('**Q&A:**');
   for (const q of s.qa) {
    lines.push(`- ${q.resolved ? '[x]' : '[ ]'} **${q.authorName}**: ${q.text}`);
   }
  }
  lines.push('');
 }
 return lines.join('\n');
}

export function deckToMarkdown(state) {
 return buildDeckReport(state).markdown;
}

export function deckToHtml(state) {
 const rep = buildDeckReport(state);
 const sections = rep.slides
  .map(s => {
   let inner = s.layout === 'canvas' && (s.freeBlocks ?? []).some(fb => fb.text) ? '' : `<p style="white-space:pre-wrap">${esc(s.body)}</p>`;
   if (s.layout === 'split') {
    inner = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px"><div><h3>${esc(s.leftTitle)}</h3><p style="white-space:pre-wrap">${esc(s.leftBody)}</p></div><div><h3>${esc(s.rightTitle)}</h3><p style="white-space:pre-wrap">${esc(s.rightBody)}</p></div></div>`;
   } else if (s.layout === 'quote') {
    inner = `<blockquote style="margin:12px 0;padding-left:14px;border-left:3px solid #94a3b8;font-style:italic">${esc(s.body)}${s.quoteAuthor ? `<br><strong>— ${esc(s.quoteAuthor)}</strong>` : ''}</blockquote>`;
   } else if (s.layout === 'embed') {
    inner = `<p><em>Inbäddat verktyg: ${esc(s.embedTool)} (${esc(s.embedRoomId || 'ej kopplat')})</em></p>`;
   } else if (s.layout === 'toc' && s.toc) {
    inner = `<ol style="margin:8px 0;padding-left:20px">${s.toc.items.map(i => `<li><strong>${esc(i.title)}</strong>${i.ownerName ? ` — ${esc(i.ownerName)}` : ''}${i.estimatedMinutes ? ` (${i.estimatedMinutes} min)` : ''}</li>`).join('')}</ol>`;
   } else if (s.layout === 'upcoming') {
    const ov = s.dataBinding?.customOverrides ?? {};
    inner = `<ul>${s.upcomingItems.map(it => `<li><strong>${esc(it.date)}</strong>: ${esc(it.title)}${ov[it.uid]?.note ? ` — ${esc(ov[it.uid].note)}` : ''}</li>`).join('')}</ul>`;
   } else if (s.layout === 'spotlight') {
    inner = `<ul>${(s.spotlight?.facts ?? []).map(f => `<li><strong>${esc(f.label)}:</strong> ${esc(f.value)}</li>`).join('')}</ul>`;
   } else if (s.layout === 'kpi-digest') {
    inner = `<div style="display:flex;gap:12px;flex-wrap:wrap;margin:10px 0">${(s.kpis ?? []).map(k => `<div style="border:1px solid #cbd5e1;padding:10px 14px;min-width:140px"><div style="font-size:20px;font-weight:800">${esc(k.value)}</div><div>${esc(k.label)}</div></div>`).join('')}</div>${s.body ? `<p style="white-space:pre-wrap">${esc(s.body)}</p>` : ''}`;
   } else if (s.layout === 'chart' && s.chart) {
    const unit = s.chart.unit ? ` ${esc(s.chart.unit)}` : '';
    inner = `<ul>${(s.chart.items ?? []).map(it => `<li><strong>${esc(it.label)}:</strong> ${esc(String(it.value))}${unit}</li>`).join('')}</ul>`;
   }
   const extraHtml = (s.freeBlocks ?? [])
    .filter(fb => fb.text)
    .map(fb => {
     if (fb.kind === 'heading') return `<h3>${esc(fb.text)}</h3>`;
     if (fb.kind === 'subheading') return `<h4>${esc(fb.text)}</h4>`;
     if (fb.kind === 'quote')
      return `<blockquote style="margin:8px 0;padding-left:12px;border-left:3px solid #94a3b8;font-style:italic">${esc(fb.text)}</blockquote>`;
     if (fb.kind === 'bullet') return `<p>• ${esc(fb.text)}</p>`;
     return `<p style="white-space:pre-wrap">${esc(fb.text)}</p>`;
    })
    .join('');
   return `<section style="margin:24px 0;padding:18px;border:1px solid #e2e8f0;border-radius:12px;border-left:5px solid ${esc(s.accent)}">
  <h2 style="margin:0 0 6px">${s.index}. ${esc(s.title)}</h2>
  ${s.subtitle ? `<p style="margin:0 0 12px;color:#475569">${esc(s.subtitle)}</p>` : ''}
  ${inner}
  ${extraHtml}
  ${s.notes ? `<p style="margin-top:12px;padding:8px 12px;background:#f8fafc;border-radius:8px;font-size:13px"><strong>Talaranteckningar:</strong> ${esc(s.notes)}</p>` : ''}
  ${s.qa.length ? `<ul style="margin-top:12px">${s.qa.map(q => `<li>${q.resolved ? '✅ ' : '💬 '}<strong>${esc(q.authorName)}:</strong> ${esc(q.text)}</li>`).join('')}</ul>` : ''}
</section>`;
  })
  .join('');
 return `<!doctype html><html lang="sv"><meta charset="utf-8"><title>${esc(rep.title)}</title><body style="font-family:system-ui,sans-serif;max-width:860px;margin:32px auto;padding:0 18px;color:#0f172a"><h1>${esc(rep.title)}</h1><p>${rep.slideCount} slides · ${rep.qaCount} Q&amp;A</p>${sections}</body></html>`;
}
