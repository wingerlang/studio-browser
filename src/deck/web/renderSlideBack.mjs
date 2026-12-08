// Baksidesvy för slide-kopplade datakällor & framsidesvyer (citatkarusell, kort, tabell, graf) i Concept | Deck (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {DECK_CHART_TYPES, DECK_CHART_TYPE_LABELS, renderAnimatedChartHtml} from '../animatedCharts.mjs';
import {DECK_DATA_KINDS, DECK_DATA_KIND_LABELS, DECK_DATA_VIEW_LABELS, parseDataSourceContent} from '../dataSources.mjs';

const esc = escHtml;

/** Renderar framsidans vy när en slide är kopplad till en namngiven datakälla (och visning !== 'none'). */
export function renderSlideDataFrontHtml(el, slide, curIdx, ds) {
 if (!ds) return '';
 const dv = slide.dataView || {mode: 'rotating-quote', chartType: 'bar', intervalSec: 6, autoRotate: true};
 const parsed = parseDataSourceContent(ds);
 const items = parsed.items || [];
 const tokenTag = `{{data:${ds.name}}}`;

 if (!items.length && !parsed.rows.length) {
  return `<div ${el.blockAttrs(slide, 'body', 'deck-ds-front')}>
   <div class="deck-empty-hint">Datakällan <strong>${esc(ds.name)}</strong> är tom ännu. <button type="button" class="deck-btn sm primary" data-act="flip-slide">↻ Vänd &amp; klistra in data</button></div>
  </div>`;
 }

 let viewMarkup = '';
 if (dv.mode === 'rotating-quote') {
  const activeIdx = Math.max(0, Math.min(items.length - 1, Number(el._rotQuoteIdxBySlide?.get?.(slide.id)) || 0));
  const cur = items[activeIdx] || {text: '', author: ''};
  const paused = Boolean(el._rotPausedSlides?.has?.(slide.id));
  viewMarkup = `<div class="deck-rot-quote" data-rot-wrap="${esc(slide.id)}" data-rot-total="${items.length}" data-rot-sec="${dv.autoRotate && items.length > 1 ? Number(dv.intervalSec || 6) : 0}">
   <div class="deck-rot-quote-card">
    <span class="deck-rot-mark" aria-hidden="true">“</span>
    <blockquote class="deck-rot-text" data-rot-text>${el.rich(cur.text || '', slide, curIdx)}</blockquote>
    <div class="deck-rot-author" data-rot-author>${cur.author ? `— ${el.rich(cur.author, slide, curIdx)}` : ''}</div>
   </div>
   ${
    items.length > 1
     ? `<div class="deck-rot-nav">
       <button type="button" class="deck-btn sm" data-rot-step="-1" title="Föregående citat">‹</button>
       <div class="deck-rot-dots" role="tablist" aria-label="Citat i ${esc(ds.name)}">${items
        .slice(0, 12)
        .map(
         (_, i) => `<button type="button" class="deck-rot-dot ${i === activeIdx ? 'on' : ''}" data-rot-idx="${i}" aria-label="Visa post ${i + 1}"></button>`
        )
        .join('')}</div>
       <button type="button" class="deck-btn sm" data-rot-step="1" title="Nästa citat">›</button>
       <button type="button" class="deck-btn sm" data-rot-pause title="${paused ? 'Starta auto-rotation' : 'Pausa auto-rotation'}">${paused ? '▶' : '⏸'}</button>
      </div>`
     : ''
   }
  </div>`;
 } else if (dv.mode === 'table') {
  viewMarkup = `<div class="deck-ds-table-wrap"><table class="deck-ds-table">
   ${parsed.headers.length ? `<thead><tr>${parsed.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : ''}
   <tbody>${parsed.rows
    .slice(0, 20)
    .map(r => `<tr>${r.map(cell => `<td>${el.rich(cell, slide, curIdx)}</td>`).join('')}</tr>`)
    .join('')}</tbody>
  </table></div>`;
 } else if (dv.mode === 'cards') {
  viewMarkup = `<div class="deck-ds-cards">${items
   .slice(0, 12)
   .map(
    (it, i) =>
     `<article class="deck-ds-card ${el.revealClass(slide, i + 1, 'body')}"><strong>${el.rich(it.label || it.text, slide, curIdx)}</strong>${it.author ? `<span>${el.rich(it.author, slide, curIdx)}</span>` : it.label && it.text !== it.label ? `<span>${el.rich(it.text, slide, curIdx)}</span>` : ''}</article>`
   )
   .join('')}</div>`;
 } else if (dv.mode === 'chart') {
  const cItems = parsed.chartItems.length
   ? parsed.chartItems
   : items.slice(0, 8).map((it, i) => ({label: it.label || `Rad ${i + 1}`, value: it.value ?? i + 1}));
  const chartAnimKey = `${slide.id}:ds:${el._chartAnimSeq || 0}`;
  const shouldAnim = el._lastAnimatedChartKey !== chartAnimKey;
  el._lastAnimatedChartKey = chartAnimKey;
  viewMarkup = renderAnimatedChartHtml(
   {type: dv.chartType || 'bar', items: cItems},
   {themeId: el.activeThemeId(), accent: slide.accent, animKey: el._chartAnimSeq || 0, animate: shouldAnim}
  );
 } else {
  viewMarkup = `<ul class="deck-bullets">${items
   .slice(0, 16)
   .map(
    (it, idx) =>
     `<li class="${el.revealClass(slide, idx + 1, 'body')}">${el.rich(it.text, slide, curIdx)}${it.author ? ` <small class="deck-ds-muted">— ${esc(it.author)}</small>` : ''}</li>`
   )
   .join('')}</ul>`;
 }

 const headMeta = !el.presenting
  ? `<div class="deck-ds-front-bar">
     <span class="deck-ds-pill" title="Tvärreferens till andra slides: ${esc(tokenTag)}">📊 ${esc(ds.name)} · ${items.length} poster</span>
     ${el.canInteractiveEdit ? `<button type="button" class="deck-btn sm" data-act="flip-slide" title="Vänd sliden för att redigera eller klistra in datakälla">↻ Redigera data (baksida)</button>` : ''}
    </div>`
  : '';

 return `<div ${el.blockAttrs(slide, 'body', 'deck-ds-front')}>
   ${el.gripHtml('body')}${el.objFxBtn(slide, 'body')}${el.blockResizeHandleHtml('body')}
   ${headMeta}
   ${viewMarkup}
  </div>`;
}

/** Renderar baksidan av en slide för redigering av namngiven datakälla & visningssätt. */
export function renderSlideBackHtml(el, slide) {
 const allSources = Array.isArray(el.doc?.dataSources) ? el.doc.dataSources : [];
 const boundId = slide.dataSourceId || '';
 const ds = allSources.find(d => d.id === boundId) || null;
 const dv = slide.dataView || {mode: 'rotating-quote', chartType: 'bar', intervalSec: 6, autoRotate: true};
 const draftName = ds?.name || slide.title || 'Slide-data';
 const draftKind = ds?.kind || 'quotes';
 const draftRaw = ds?.raw ?? '';
 const parsed = parseDataSourceContent({kind: draftKind, raw: draftRaw});
 const refToken = `{{data:${draftName}}}`;

 return `<div class="deck-slide-back" data-slide-back="${esc(slide.id)}">
  <div class="deck-back-head">
   <div class="deck-back-title">
    <span class="deck-back-badge">🔄 Baksida · Datakälla</span>
    <strong>Skilj på rådata och presentation</strong>
   </div>
   <button type="button" class="deck-btn primary sm" data-act="flip-slide">↩ Vänd till visning</button>
  </div>

  <div class="deck-back-grid">
   <div class="deck-back-pane">
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Datakälla
      <select data-ds-select>
       <option value="__new__">+ Skapa ny datakälla</option>
       ${allSources.map(s => `<option value="${esc(s.id)}" ${s.id === boundId ? 'selected' : ''}>${esc(s.name)} (${parseDataSourceContent(s).items.length} st)</option>`).join('')}
      </select>
     </label>
     <label class="deck-field" style="flex:1">Namn (används i andra slides)
      <input type="text" data-ds-name value="${esc(draftName)}" placeholder="T.ex. Kundcitat">
     </label>
    </div>

    <div class="deck-row" style="justify-content:space-between;align-items:center">
     <div class="deck-row" role="group" aria-label="Datatyp">
      ${DECK_DATA_KINDS.map(k => `<button type="button" class="deck-btn sm ${draftKind === k ? 'primary' : ''}" data-ds-kind="${k}">${esc(DECK_DATA_KIND_LABELS[k] || k)}</button>`).join('')}
     </div>
     <button type="button" class="deck-btn sm" data-ds-preset="${esc(draftKind)}" title="Fyll i exempel som du kan ändra">+ Exempel</button>
    </div>

    <label class="deck-field">Skriv eller klistra in data (listor, citat ”Text — Avsändare”, Excel/Ark-tabeller eller Markdown)
     <textarea rows="7" data-ds-raw placeholder='Klistra in rader eller tabeller från Excel/Ark, eller citat t.ex.:\n"Det här sparar tid varje vecka." — Anna'>${esc(draftRaw)}</textarea>
    </label>

    <div class="deck-row" style="justify-content:space-between;align-items:center">
     <span class="deck-back-status" data-ds-parsed-info>${parsed.items.length} poster / ${parsed.rows.length} rader tolkade</span>
     <button type="button" class="deck-btn sm" data-ds-copy-token="${esc(refToken)}" title="Kopiera token för att hänvisa till denna datakälla från andra slides">📋 Länka med <code>${esc(refToken)}</code></button>
    </div>
   </div>

   <div class="deck-back-pane">
    <div class="deck-field">Visningssätt på framsidan</div>
    <div class="deck-ds-view-grid" role="group" aria-label="Visningssätt på framsidan">
     ${Object.entries(DECK_DATA_VIEW_LABELS)
      .map(
       ([mode, label]) =>
        `<button type="button" class="deck-ds-view-btn ${dv.mode === mode ? 'on' : ''}" data-ds-view-mode="${esc(mode)}"><strong>${esc(label)}</strong></button>`
      )
      .join('')}
    </div>

    ${
     dv.mode === 'rotating-quote'
      ? `<label class="deck-field">Växlingsintervall (rotation)
         <select data-ds-interval>
          <option value="0" ${!dv.autoRotate || Number(dv.intervalSec) === 0 ? 'selected' : ''}>Manuell växling</option>
          <option value="4" ${dv.autoRotate && Number(dv.intervalSec) === 4 ? 'selected' : ''}>Var 4:e sekund</option>
          <option value="6" ${dv.autoRotate && Number(dv.intervalSec) === 6 ? 'selected' : ''}>Var 6:e sekund</option>
          <option value="10" ${dv.autoRotate && Number(dv.intervalSec) === 10 ? 'selected' : ''}>Var 10:e sekund</option>
         </select>
        </label>`
      : dv.mode === 'chart'
        ? `<label class="deck-field">Diagramtyp
           <select data-ds-chart-type>
            ${DECK_CHART_TYPES.map(t => `<option value="${esc(t)}" ${dv.chartType === t ? 'selected' : ''}>${esc(DECK_CHART_TYPE_LABELS[t] || t)}</option>`).join('')}
           </select>
          </label>`
        : ''
    }

    <p class="deck-back-tip">Tips: Namnge datakällan och skriv <code>{{data:${esc(draftName)}.count}}</code> eller <code>{{data:${esc(draftName)}[1]}}</code> på valfri annan slide.</p>

    <div class="deck-row" style="justify-content:space-between;margin-top:auto;padding-top:8px">
     ${boundId ? `<button type="button" class="deck-btn sm" data-ds-delete="${esc(boundId)}">Ta bort datakälla</button>` : '<span></span>'}
     <div class="deck-row">
      <button type="button" class="deck-btn" data-ds-save>Spara data</button>
      <button type="button" class="deck-btn primary" data-ds-save-flip>Spara &amp; vänd fram →</button>
     </div>
    </div>
   </div>
  </div>
 </div>`;
}
