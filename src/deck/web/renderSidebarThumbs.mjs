// PowerPoint-inspirerad valfri vänstersidopanel med klickbara halvstora slide-previews (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {getSlideAutoStatus} from '../model.mjs';
import {LAYOUT_LABELS} from './deckConstants.mjs';

const esc = escHtml;

function renderMiniSlideVisual(el, slide, idx) {
 const accent = esc(slide.accent || 'var(--stage-accent)');
 if (slide.bgImage) {
  return `<div class="deck-sb-mini-img"><img src="${esc(slide.bgImage)}" alt=""></div>`;
 }
 const imgBlock = (slide.freeBlocks || []).find(b => b.kind === 'image' && b.imageUrl && (b.wPct === undefined || b.wPct > 20));
 if (imgBlock) {
  return `<div class="deck-sb-mini-img"><img src="${esc(imgBlock.imageUrl)}" alt=""></div>`;
 }
 if (slide.layout === 'canvas' && Array.isArray(slide.freeBlocks)) {
  const txt = slide.freeBlocks
   .filter(b => b.kind !== 'image' && b.text)
   .map(b =>
    b.text
     .replace(/\*\*|\*/g, '')
     .replace(/\s+/g, ' ')
     .trim()
   )
   .find(Boolean);
  if (txt) return `<div class="deck-sb-mini-sub">${esc(txt.slice(0, 52))}</div>`;
 }
 if (slide.layout === 'chart') {
  return `<div class="deck-sb-mini-bars" aria-hidden="true">
   <span style="height:46%;background:${accent}"></span>
   <span style="height:78%;background:${accent}"></span>
   <span style="height:96%;background:var(--stage-accent-2, ${accent})"></span>
   <span style="height:64%;background:${accent}"></span>
  </div>`;
 }
 if (slide.layout === 'kpi-digest') {
  const kpis = Array.isArray(slide.kpis) ? slide.kpis.slice(0, 3) : [];
  return `<div class="deck-sb-mini-kpis">${(kpis.length ? kpis : [{value: 'KPI'}])
   .map(k => `<span><b>${esc(el.humanize(k.value || '', slide, idx).slice(0, 10))}</b></span>`)
   .join('')}</div>`;
 }
 if (slide.layout === 'split') {
  return `<div class="deck-sb-mini-split"><span>${esc(el.humanize(slide.leftTitle || 'Vänster', slide, idx))}</span><span>${esc(el.humanize(slide.rightTitle || 'Höger', slide, idx))}</span></div>`;
 }
 if (slide.layout === 'quote') {
  return `<div class="deck-sb-mini-quote">“${esc(el.humanize(slide.body || '', slide, idx).slice(0, 48))}”</div>`;
 }
 if (slide.layout === 'title') {
  const sub = el.humanize(slide.subtitle || '', slide, idx);
  return sub ? `<div class="deck-sb-mini-sub">${esc(sub.slice(0, 52))}</div>` : '';
 }
 const lines = String(slide.body || '')
  .split('\n')
  .map(l => l.replace(/^\s*[-*•]\s*/, '').trim())
  .filter(Boolean)
  .slice(0, 3);
 if (lines.length) {
  return `<ul class="deck-sb-mini-list">${lines.map(l => `<li>${esc(el.humanize(l, slide, idx).slice(0, 40))}</li>`).join('')}</ul>`;
 }
 const sub = el.humanize(slide.subtitle || '', slide, idx);
 return sub
  ? `<div class="deck-sb-mini-sub">${esc(sub.slice(0, 48))}</div>`
  : `<div class="deck-sb-mini-sub">${esc(LAYOUT_LABELS[slide.layout] ?? slide.layout)}</div>`;
}

export function renderDeckSidebarHtml(el, slides, activeSlide) {
 if (!el.showSidebar || el.presenting) return '';
 return `<aside class="deck-sidebar" aria-label="Slideöversikt">
   <div class="deck-sidebar-head">
    <strong>Slides (${slides.length})</strong>
    <button type="button" class="deck-btn sm" data-act="toggle-sidebar" title="Dölj översikt">✕</button>
   </div>
   <div class="deck-sidebar-list">
    ${slides
     .map((s, i) => {
      const isActive = s.id === activeSlide?.id;
      const thumbAuto = getSlideAutoStatus(s, el.doc)?.isAuto;
      const delBtn =
       isActive && el.canInteractiveEdit
        ? `<button type="button" class="deck-thumb-del" data-del-slide="${esc(s.id)}" aria-label="${slides.length > 1 ? 'Ta bort aktiv slide' : 'Återställ slide'}" title="${slides.length > 1 ? 'Ta bort aktiv slide' : 'Återställ till tom slide'}">×</button>`
        : '';
      return `<div class="deck-sb-item ${isActive ? 'on' : ''}">
        <span class="deck-sb-num">${i + 1}</span>
        <div class="deck-sb-card-wrap">
         <button type="button" class="deck-thumb deck-sb-card ${isActive ? 'on' : ''} ${el.selectedIds.has(s.id) ? 'multi-selected' : ''} ${s.hidden ? 'is-hidden-slide' : ''}" draggable="${el.canInteractiveEdit ? 'true' : 'false'}" data-goto="${esc(s.id)}" style="--sb-accent:${esc(s.accent || 'var(--stage-accent)')}">
          <div class="deck-sb-card-top">
           <b>${esc(el.humanize(s.title, s, i))}</b>
           ${thumbAuto ? `<span class="deck-thumb-pulse" title="Uppdateras automatiskt"></span>` : ''}
          </div>
          <div class="deck-sb-card-body">${renderMiniSlideVisual(el, s, i)}</div>
         </button>
         ${delBtn}
        </div>
       </div>`;
     })
     .join('')}
   </div>
   ${
    el.canAdd
     ? `<div class="deck-sidebar-foot">
       <button type="button" class="deck-btn sm primary" data-act="slash-open">+ Ny smart slide</button>
       <button type="button" class="deck-btn sm" data-act="add-slide">+ Ny slide</button>
      </div>`
     : ''
   }
  </aside>`;
}
