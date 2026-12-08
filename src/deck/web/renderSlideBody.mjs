// Slide-innehållsrendering (rena HTML-strängar, 0 .innerHTML) för Concept | Deck.

import {escHtml} from '../../core/sanitize.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {DECK_CHART_TYPES, DECK_CHART_TYPE_LABELS, renderAnimatedChartHtml} from '../animatedCharts.mjs';
import {computeAutoToc} from '../model.mjs';
import {EVENT_SOURCE_LABELS} from './deckConstants.mjs';
import {renderSlideDataFrontHtml} from './renderSlideBack.mjs';

const esc = escHtml;

export function renderDeckSlideBodyHtml(el, slide, curIdx = 0) {
 const resolvedSub = el.tok(slide.subtitle || '', slide, curIdx);
 const titleHtml = `<div ${el.blockAttrs(slide, 'title')}>${el.gripHtml('title')}${el.objFxBtn(slide, 'title')}${el.blockResizeHandleHtml('title')}<h1 ${el.inlineAttrs('title', 'Rubrik…', slide.title)}>${el.rich(slide.title, slide, curIdx)}</h1></div>`;
 const subHtml =
  resolvedSub || el.canInteractiveEdit
   ? `<div ${el.blockAttrs(slide, 'subtitle')}><div class="${el.revealClass(slide, 1, 'subtitle')}">${el.gripHtml('subtitle')}${el.objFxBtn(slide, 'subtitle')}${el.blockResizeHandleHtml('subtitle')}<p class="sub" ${el.inlineAttrs('subtitle', 'Klicka för att lägga till underrubrik…', slide.subtitle || '')}>${el.rich(slide.subtitle || '', slide, curIdx)}</p></div></div>`
   : '';

 if (slide.dataSourceId && slide.dataView?.mode && slide.dataView.mode !== 'none') {
  const ds = (el.doc?.dataSources || []).find(d => d.id === slide.dataSourceId);
  if (ds) {
   return `${titleHtml}${slide.subtitle ? subHtml : ''}${renderSlideDataFrontHtml(el, slide, curIdx, ds)}`;
  }
 }

 if (slide.layout === 'canvas') return '';
 if (slide.layout === 'title') return `${titleHtml}${subHtml}`;
 if (slide.layout === 'toc') {
  const toc = computeAutoToc(el.doc, {tocSlideId: slide.id, fallbackOfficeName: el.officeFallback});
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${el.blockAttrs(slide, 'body')}>
     ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
     <div class="deck-toc-meta"><span>${toc.items.length} punkter</span>${toc.totalMinutes > 0 ? `<span class="deck-pill">⏱ ~${toc.totalMinutes} min</span>` : ''}</div>
     ${
      toc.items.length
       ? `<ol class="deck-toc-list">${toc.items
          .map(item => {
           const editingToc = el.canInteractiveEdit && !el.presenting;
           const rowIdx = toc.items.indexOf(item);
           const titleBody = editingToc
            ? `<div class="deck-toc-jump">
                <span class="deck-toc-num">${item.isDone ? '✓' : item.number}</span>
                <span class="deck-toc-title" contenteditable="plaintext-only" data-toc-edit-slide="${esc(item.slideId)}" data-raw-value="${esc(item.title)}" title="Klicka för att byta titel i agendan">${esc(item.title)}</span>
                <span class="deck-toc-right">
                 ${item.ownerName ? `<span class="deck-toc-owner">${esc(item.ownerName)}</span>` : ''}
                 ${item.estimatedMinutes ? `<span class="deck-toc-min">${item.estimatedMinutes} min</span>` : ''}
                </span>
               </div>
               <button type="button" class="deck-btn sm" data-toc-jump="${esc(item.slideId)}" title="Gå till slide">↗</button>`
            : `<button type="button" class="deck-toc-jump" data-toc-jump="${esc(item.slideId)}">
                <span class="deck-toc-num">${item.isDone ? '✓' : item.number}</span>
                <span class="deck-toc-title">${esc(item.title)}${item.slideCount > 1 ? ` <small class="deck-toc-grp">(${item.slideCount} slides)</small>` : ''}</span>
                <span class="deck-toc-right">
                 ${item.ownerName ? `<span class="deck-toc-owner">${esc(item.ownerName)}</span>` : ''}
                 ${item.estimatedMinutes ? `<span class="deck-toc-min">${item.estimatedMinutes} min</span>` : ''}
                </span>
               </button>`;
           return `<li class="deck-toc-row ${item.isDone ? 'is-done' : ''} ${el.revealClass(slide, rowIdx + 1, 'body')}">
            ${titleBody}
            ${editingToc ? `<button type="button" class="deck-btn sm deck-toc-eye" data-toc-hide="${esc(item.slideId)}" title="Dölj från agendan">👁</button>` : ''}
           </li>`;
          })
          .join('')}</ol>`
       : `<p class="deck-empty-hint">Lägg till innehållsslides så byggs agendan automatiskt här.</p>`
     }
    </div>`;
 }
 if (slide.layout === 'upcoming') {
  const b = slide.dataBinding || {};
  const items = el.resolveUpcomingDisplay(slide);
  const style = b.viewStyle || 'timeline';
  const ov = b.customOverrides || {};
  const dense = items.length >= 5 ? 'is-dense' : '';
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    ${
     el.canInteractiveEdit
      ? `<div class="deck-smart-actions">
         <button type="button" class="deck-btn sm primary" data-act="open-upcoming">✨ Välj händelser (${items.length})</button>
         <button type="button" class="deck-btn sm" data-act="sync-upcoming" ${el.upcomingSyncing ? 'disabled' : ''}>${el.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook'}</button>
         ${b.lastSyncedAt ? `<span class="deck-smart-meta">Synkad ${esc(b.lastSyncedAt.slice(11, 16))}</span>` : ''}
        </div>`
      : ''
    }
    <div ${el.blockAttrs(slide, 'body')}>
     ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
     ${
      items.length
       ? `<div class="deck-upcoming mode-${esc(style)} ${dense}">${items
          .map((it, idx) => {
           const note = ov[it.uid]?.note || '';
           const displayTitle = ov[it.uid]?.titleOverride || it.title;
           const srcLabel = EVENT_SOURCE_LABELS[it.source] ?? it.source;
           return `<div class="deck-up-item ${el.revealClass(slide, idx + 1, 'body')}">
            <div class="deck-up-date">${esc(it.date || 'Löpande')}${it.time ? ` <small>${esc(it.time)}</small>` : ''}</div>
            <div class="deck-up-main">
             <div class="deck-up-top"><strong>${esc(displayTitle)}</strong><span class="deck-up-src">${esc(srcLabel)}</span></div>
             ${it.location ? `<div class="deck-up-loc">${esc(it.location)}</div>` : ''}
             ${note || it.subtitle ? `<div class="deck-up-note">${esc(note || it.subtitle)}</div>` : ''}
             ${it.signupDeadline || it.rsvpSummary?.yes ? `<div class="deck-up-badges">${it.signupDeadline ? `<span>Sista anmälan ${esc(it.signupDeadline)}</span>` : ''}${it.rsvpSummary?.yes ? `<span>${it.rsvpSummary.yes} anmälda</span>` : ''}</div>` : ''}
            </div>
            ${el.canInteractiveEdit ? `<button type="button" class="deck-btn sm deck-up-spot" data-lift-uid="${esc(it.uid)}" title="Skapa en Spotlight-slide om denna händelse">★ Spotlight</button>` : ''}
           </div>`;
          })
          .join('')}</div>`
       : `<div class="deck-empty-hint">Klicka <strong>✨ Välj händelser</strong> eller <strong>↻ Synka C3/Outlook</strong> för att hämta kommande aktiviteter.</div>`
     }
     ${b.routineFooter || b.promptFooter ? `<div class="deck-up-foot">${b.routineFooter ? `<span>${esc(el.tok(b.routineFooter, slide, curIdx))}</span>` : ''}${b.promptFooter ? `<strong>${esc(b.promptFooter)}</strong>` : ''}</div>` : ''}
    </div>`;
 }
 if (slide.layout === 'spotlight') {
  const sp = slide.spotlight || {};
  const facts = sp.facts || [];
  const qrMarkup = sp.qrUrl ? qrSvg(sp.qrUrl, {size: 132, dark: '#0f172a', light: '#ffffff'}) : '';
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-spotlight">
     <div class="deck-spot-left">
      ${sp.dateBadge ? `<span class="deck-spot-badge">${esc(el.tok(sp.dateBadge, slide, curIdx))}</span>` : ''}
      <div class="deck-spot-facts">
       ${facts.map((f, idx) => `<div class="deck-spot-fact ${el.revealClass(slide, idx + 1, 'body')}"><strong>${esc(f.label)}</strong><span>${esc(el.tok(f.value, slide, curIdx))}</span></div>`).join('')}
      </div>
     </div>
     ${qrMarkup ? `<div class="deck-spot-qr"><div class="deck-qr-box">${qrMarkup}</div><span>${esc(sp.qrLabel || 'Scanna för anmälan')}</span></div>` : ''}
    </div>`;
 }
 if (slide.layout === 'kpi-digest') {
  const kpis = slide.kpis || [];
  const lines = String(slide.body || '')
   .split('\n')
   .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
   .filter(Boolean);
  const kpiEditable = el.canInteractiveEdit && !el.presenting;
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${el.blockAttrs(slide, 'body')}>
     ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
     ${
      kpis.length
       ? `<div class="deck-kpi-grid">${kpis
          .map((k, idx) => {
           const rawVal = String(k.value || '');
           const isLiveRef = rawVal.includes('{{') || rawVal.includes('[[ref:') || rawVal.includes('@');
           const originBadge = isLiveRef ? `⚡ Live-källa: ${k.source || 'Graph'}` : `✎ Källa: ${k.source || 'Ange ursprung…'}`;
           return `<div class="deck-kpi-card ${el.revealClass(slide, idx + 1, 'body')}">
            ${kpiEditable ? `<button type="button" class="deck-kpi-del" data-kpi-del="${idx}" title="Ta bort KPI-kort">×</button>` : ''}
            <div class="deck-kpi-val" ${kpiEditable ? `contenteditable="true" data-kpi-idx="${idx}" data-kpi-field="value" data-raw-value="${esc(rawVal)}" title="Klicka för att ändra siffra"` : ''}>${el.rich(rawVal, slide, curIdx)}</div>
            <div class="deck-kpi-lbl" ${kpiEditable ? `contenteditable="true" data-kpi-idx="${idx}" data-kpi-field="label" data-raw-value="${esc(k.label || '')}" title="Klicka för att ändra rubrik"` : ''}>${el.rich(k.label || '', slide, curIdx)}</div>
            <div class="deck-kpi-meta">
             <span ${kpiEditable ? `contenteditable="plaintext-only" data-kpi-idx="${idx}" data-kpi-field="delta" data-raw-value="${esc(k.delta || '')}" data-placeholder="Delta…" title="Klicka för att ändra delta"` : ''}>${esc(k.delta || '')}</span>
             <small class="deck-kpi-origin ${isLiveRef ? 'is-live' : ''}" ${kpiEditable && !isLiveRef ? `contenteditable="plaintext-only" data-kpi-idx="${idx}" data-kpi-field="source" data-raw-value="${esc(k.source || '')}" title="Klicka för att ange källa/ursprung"` : ''}>${kpiEditable && !isLiveRef ? esc(k.source || 'Manuell (klicka för källa)') : esc(originBadge)}</small>
            </div>
           </div>`;
          })
          .join('')}</div>`
       : ''
     }
     ${kpiEditable ? `<div style="margin-bottom:8px"><button type="button" class="deck-btn sm" data-kpi-add>+ Lägg till KPI-kort</button></div>` : ''}
     ${lines.length ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${el.revealClass(slide, kpis.length + idx + 1, 'body')}" ${el.canInteractiveEdit ? `contenteditable="true" data-inline-bullet="${idx}"` : ''}>${el.rich(l, slide, curIdx)}</li>`).join('')}</ul>` : ''}
    </div>`;
 }
 if (slide.layout === 'qa-live') {
  const qc = slide.qaConfig || {showQr: true};
  const openQa = (el.doc?.qa ?? []).filter(q => !q.resolved).slice(-6);
  const joinUrl = el.getShareJoinUrl();
  const qrMarkup = qc.showQr !== false && joinUrl ? qrSvg(joinUrl, {size: 148, dark: '#0f172a', light: '#ffffff'}) : '';
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div class="deck-qa-stage">
     <div class="deck-qa-stage-left">
      ${qrMarkup ? `<div class="deck-qr-box">${qrMarkup}</div>` : ''}
      ${qc.subprompt ? `<p class="deck-qa-subprompt">${esc(el.tok(qc.subprompt, slide, curIdx))}</p>` : ''}
      <div class="deck-row">
       <button type="button" class="deck-btn sm primary" data-act="qa">+ Skicka fråga / tips</button>
       ${openQa.length ? `<button type="button" class="deck-btn sm" data-act="qa-to-notes">Spara till anteckningar ↗</button>` : ''}
      </div>
     </div>
     <div class="deck-qa-stage-feed">
      <strong>Inkommet live (${openQa.length})</strong>
      ${
       openQa.length
        ? openQa
           .map(
            q =>
             `<div class="deck-qa-card"><span>${esc(q.text)}</span><div class="deck-qa-card-meta"><small>${esc(q.authorName)}</small>${el.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-resolve-inline="${esc(q.id)}">✓ Besvarad</button>` : ''}</div></div>`
           )
           .join('')
        : `<p class="deck-empty-hint">Inga frågor ännu — perfekt läge att fråga om något missats!</p>`
      }
     </div>
    </div>`;
 }
 if (slide.layout === 'split') {
  return `${titleHtml}
    <div class="deck-split">
     <div ${el.blockAttrs(slide, 'left')}><div class="deck-col ${el.revealClass(slide, 1, 'left')}">${el.gripHtml('left')}${el.objFxBtn(slide, 'left')}${el.blockResizeHandleHtml('left')}<h3 ${el.inlineAttrs('leftTitle', 'Vänster', slide.leftTitle || '')}>${el.rich(slide.leftTitle || '', slide, curIdx)}</h3><p ${el.inlineAttrs('leftBody', 'Klicka för att skriva…', slide.leftBody || '')}>${el.rich(slide.leftBody || '', slide, curIdx)}</p></div></div>
     <div ${el.blockAttrs(slide, 'right')}><div class="deck-col ${el.revealClass(slide, 2, 'right')}">${el.gripHtml('right')}${el.objFxBtn(slide, 'right')}${el.blockResizeHandleHtml('right')}<h3 ${el.inlineAttrs('rightTitle', 'Höger', slide.rightTitle || '')}>${el.rich(slide.rightTitle || '', slide, curIdx)}</h3><p ${el.inlineAttrs('rightBody', 'Klicka för att skriva…', slide.rightBody || '')}>${el.rich(slide.rightBody || '', slide, curIdx)}</p></div></div>
    </div>`;
 }
 if (slide.layout === 'quote') {
  return `${titleHtml}
    <div ${el.blockAttrs(slide, 'quote')}><blockquote class="deck-quote ${el.revealClass(slide, 1, 'quote')}">${el.gripHtml('quote')}${el.objFxBtn(slide, 'quote')}${el.blockResizeHandleHtml('quote')}<span ${el.inlineAttrs('body', 'Skriv ett citat eller en fråga…', slide.body || '')}>${el.rich(slide.body || '', slide, curIdx)}</span><div class="deck-quote-author">— <span ${el.inlineAttrs('quoteAuthor', 'Avsändare', slide.quoteAuthor || '')}>${el.rich(slide.quoteAuthor || '', slide, curIdx)}</span></div></blockquote></div>`;
 }
 if (slide.layout === 'embed') return `${titleHtml}<div class="deck-embed-frame" data-embed-mount="${esc(slide.id)}"></div>`;
 if (slide.layout === 'source-view') {
  const b = slide.sourceBinding;
  if (!b?.sourceId)
   return `${titleHtml}${slide.subtitle ? subHtml : ''}<div class="deck-empty-hint">Klicka på Redigera för att koppla denna slide till en vy i Concept | Source.</div>`;
  const isSnapshot = b.mode === 'snapshot';
  const viewId = b.viewId || 'v_approved';
  const cacheKey = `${b.sourceId}:${viewId}:${b.limit || 12}`;
  const cached = isSnapshot ? null : el.sourceViewCache.get(cacheKey);
  if (!isSnapshot && !cached) void el.fetchLiveSourceView(b);
  const items = isSnapshot ? b.snapshotItems || [] : cached?.items || [];
  const style = b.layout || 'gallery';
  const frozenDate = b.frozenAt ? new Date(b.frozenAt).toLocaleDateString('sv-SE') : '';
  const statusLabel = isSnapshot ? `❄ Fryst${frozenDate ? ` · ${frozenDate}` : ''}` : '🟢 Live från Source';
  const controls = el.canInteractiveEdit
   ? `<div class="deck-row">${isSnapshot ? `<button type="button" class="deck-btn sm primary" data-source-unfreeze="${esc(slide.id)}">↻ Återgå till live</button>` : `<button type="button" class="deck-btn sm" data-source-freeze="${esc(slide.id)}">❄ Frys snapshot</button><button type="button" class="deck-btn sm" data-source-refresh="${esc(slide.id)}" title="Uppdatera nu">↻</button>`}</div>`
   : '';
  const bodyMarkup =
   !isSnapshot && !cached
    ? `<div class="deck-loading"><span class="deck-spinner"></span><span>Hämtar live-flöde från Source…</span></div>`
    : !isSnapshot && cached && !cached.ok
      ? `<div class="deck-empty-hint">${esc(cached.error || 'Kunde inte läsa Source-vyn.')}</div>`
      : !items.length
        ? `<div class="deck-empty-hint">Inga godkända objekt i denna Source-vy ännu.</div>`
        : style === 'list'
          ? `<div class="deck-source-list">${items
             .map((it, idx) => {
              const f = it.fields || {};
              const meta =
               it.kind === 'kpi'
                ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend].filter(Boolean).join(' · ')
                : it.kind === 'event'
                  ? [f.date, f.location].filter(Boolean).join(' · ')
                  : it.kind === 'person'
                    ? [f.role, f.office].filter(Boolean).join(' · ')
                    : it.summary;
              return `<div class="deck-source-row ${el.revealClass(slide, idx + 1, 'body')}"><div><strong>${esc(it.title)}</strong>${meta ? `<div style="font-size:12px;color:var(--stage-muted)">${esc(meta)}</div>` : ''}</div>${it.category ? `<span class="deck-pill">${esc(it.category)}</span>` : ''}</div>`;
             })
             .join('')}</div>`
          : `<div class="deck-source-gallery">${items
             .map((it, idx) => {
              const f = it.fields || {};
              const imgUrl = it.media?.[0]?.url || '';
              const sub =
               it.kind === 'kpi'
                ? [f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend, f.target ? `Mål: ${f.target}` : '']
                   .filter(Boolean)
                   .join(' · ')
                : it.kind === 'event'
                  ? [f.date, f.location].filter(Boolean).join(' · ')
                  : it.kind === 'person'
                    ? [f.role, f.office].filter(Boolean).join(' · ')
                    : it.summary || it.category;
              return `<article class="deck-source-card ${el.revealClass(slide, idx + 1, 'body')}">${imgUrl ? `<img src="${esc(imgUrl)}" alt="${esc(it.title)}">` : ''}<div class="deck-source-card-body"><strong>${esc(it.title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ''}</div></article>`;
             })
             .join('')}</div>`;
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${el.blockAttrs(slide, 'body')}>
     <div class="deck-source-head"><span class="deck-source-status ${isSnapshot ? 'is-snapshot' : ''}">${esc(statusLabel)}</span>${controls}</div>
     ${bodyMarkup}
    </div>`;
 }
 if (slide.layout === 'chart') {
  const curType = slide.chart?.type || 'bar';
  const chartAnimKey = `${slide.id}:${el._chartAnimSeq || 0}`;
  const shouldAnimateChart = el._lastAnimatedChartKey !== chartAnimKey;
  el._lastAnimatedChartKey = chartAnimKey;
  const toolbar =
   !el.presenting && el.canInteractiveEdit
    ? `<div class="deck-chart-bar">
       <div class="deck-chart-type-pills" role="group" aria-label="Diagramtyp">
        ${DECK_CHART_TYPES.map(t => `<button type="button" class="deck-btn sm ${curType === t ? 'primary' : ''}" data-chart-type="${esc(t)}">${esc(DECK_CHART_TYPE_LABELS[t] || t)}</button>`).join('')}
       </div>
       <div class="deck-row">
        <button type="button" class="deck-btn sm" data-chart-replay title="Spela upp animation igen">▶ Spela</button>
        <button type="button" class="deck-btn sm" data-act="edit">✎ Redigera data</button>
       </div>
      </div>`
    : `<div class="deck-chart-bar deck-chart-bar-present">
       <button type="button" class="deck-btn sm" data-chart-replay title="Spela upp animation igen">▶ Spela animation</button>
      </div>`;
  const chartHtml = renderAnimatedChartHtml(slide.chart, {
   themeId: el.activeThemeId(),
   accent: slide.accent,
   animKey: el._chartAnimSeq || 0,
   animate: shouldAnimateChart
  });
  return `${titleHtml}${slide.subtitle ? subHtml : ''}
    <div ${el.blockAttrs(slide, 'body', 'deck-chart-block')}>
     ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
     ${toolbar}
     ${chartHtml}
    </div>`;
 }
 const lines = String(slide.body || '')
  .split('\n')
  .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
  .filter(Boolean);
 return `${titleHtml}${slide.subtitle ? subHtml : ''}
   <div ${el.blockAttrs(slide, 'body')}>
    ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
    ${lines.length ? `<ul class="deck-bullets">${lines.map((l, idx) => `<li class="${el.revealClass(slide, idx + 1, 'body')}" ${el.canInteractiveEdit ? `contenteditable="true" data-inline-bullet="${idx}"` : ''}>${el.rich(l, slide, curIdx)}</li>`).join('')}</ul>` : ''}
    ${el.canAdd && !el.presenting ? `<form class="deck-inline-add" data-add-bullet><input type="text" name="bullet" placeholder="+ Lägg till punkt direkt (Enter)…"><button type="submit" class="deck-btn sm">+</button></form>` : ''}
   </div>`;
}
