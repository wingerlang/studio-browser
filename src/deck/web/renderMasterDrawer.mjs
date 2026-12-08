// Master- och sidhuvud/sidfot/företagsstämpel-drawer för Concept | Deck (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {DECK_FONTS} from '../model.mjs';
import {FONT_LABELS} from './deckConstants.mjs';

const esc = escHtml;

const QUICK_MASTER_TOKENS = Object.freeze([
 {tok: '{{office.name}}', label: 'Kontor'},
 {tok: '{{meeting.date.long}}', label: 'Mötesdatum'},
 {tok: '{{today.long}}', label: 'Dagens datum'},
 {tok: '{{slide.number}} / {{slide.total}}', label: 'Sida X / Y'}
]);

const MASTER_TABS = Object.freeze([
 {id: 'footer', label: 'Sidfot'},
 {id: 'header', label: 'Sidhuvud'},
 {id: 'stamp', label: 'Stämpel'},
 {id: 'slideNumber', label: 'Sidnr'},
 {id: 'sides', label: 'Marginaler'},
 {id: 'layout', label: 'Typsnitt & yta'}
]);

function renderTransformControls(slot, cfg, {allowAlign = false, label = ''} = {}) {
 const rot = Number(cfg?.rotation) || 0;
 const ox = Number(cfg?.offsetX) || 0;
 const oy = Number(cfg?.offsetY) || 0;
 const align = cfg?.align || 'left';
 return `<div class="deck-master-transform">
  ${label ? `<div class="deck-master-subhdr">${esc(label)} · flytt: (${ox}px, ${oy}px) · ${rot}°</div>` : ''}
  ${
   allowAlign
    ? `<div class="deck-row" style="margin-bottom:6px">
       <button type="button" class="deck-btn sm ${align === 'left' ? 'primary' : ''}" data-m-align="${slot}:left">Vänster</button>
       <button type="button" class="deck-btn sm ${align === 'center' ? 'primary' : ''}" data-m-align="${slot}:center">Mitten</button>
       <button type="button" class="deck-btn sm ${align === 'right' ? 'primary' : ''}" data-m-align="${slot}:right">Höger</button>
      </div>`
    : ''
  }
  <div class="deck-row" style="margin-bottom:6px">
   <button type="button" class="deck-btn sm" data-m-rot-delta="${slot}:-15" title="Rotera objektet 15° motsols">↺ -15°</button>
   <button type="button" class="deck-btn sm" data-m-rot-delta="${slot}:15" title="Rotera objektet 15° medsols">↻ +15°</button>
   <button type="button" class="deck-btn sm ${rot === 0 ? 'primary' : ''}" data-m-rot-set="${slot}:0">0° rak</button>
   <button type="button" class="deck-btn sm" data-m-reset-pos="${slot}" title="Återställ position och vinkel">↺ Nollställ</button>
  </div>
  <div class="deck-nudge-pad">
   <span></span><button type="button" class="deck-btn sm" data-m-nudge="${slot}:0:-8">↑</button><span></span>
   <button type="button" class="deck-btn sm" data-m-nudge="${slot}:-8:0">←</button>
   <button type="button" class="deck-btn sm" data-m-reset-pos="${slot}" title="Nollställ position">↺</button>
   <button type="button" class="deck-btn sm" data-m-nudge="${slot}:8:0">→</button>
   <span></span><button type="button" class="deck-btn sm" data-m-nudge="${slot}:0:8">↓</button><span></span>
  </div>
 </div>`;
}

function renderTokenChipsBar(targetSlot) {
 return `<div class="deck-field">Infoga dynamiskt värde i aktivt fält
  <div class="deck-row">
   ${QUICK_MASTER_TOKENS.map(
    q =>
     `<button type="button" class="deck-btn sm" data-m-tok="${esc(q.tok)}" data-m-tok-target="${esc(targetSlot)}" title="Infoga ${esc(q.tok)}">${esc(q.label)}</button>`
   ).join('')}
  </div>
 </div>`;
}

function renderSlotSection(slot, label, val, placeholder, activeSlot, cfg) {
 const isSel = activeSlot === slot;
 return `<div class="deck-master-slot-card ${isSel ? 'is-selected' : ''}">
  <label class="deck-field">
   <span class="deck-row" style="justify-content:space-between"><strong>${esc(label)}</strong>${isSel ? '<small class="deck-pill">Aktiv</small>' : ''}</span>
   <input type="text" data-m-slot="${slot}" value="${esc(val)}" placeholder="${esc(placeholder)}">
  </label>
  ${isSel ? renderTransformControls(slot, cfg, {label: 'Finjustera valt fält'}) : ''}
 </div>`;
}

/** Renderar Master & Företagsstämpel-panelen bredvid sliden. */
export function renderDeckMasterDrawerHtml(el, slide, curIdx, total) {
 if (el.modalKind !== 'master' || !el.canInteractiveEdit) return '';
 const m = el.master;
 const tabRaw = el.masterTab || 'footer';
 const tab = tabRaw === 'leftZone' || tabRaw === 'rightZone' ? 'sides' : MASTER_TABS.some(t => t.id === tabRaw) ? tabRaw : 'footer';
 const defaultSlotByTab = {header: 'header', footer: 'footer', stamp: 'stamp', sides: 'leftZone', slideNumber: 'slideNumber', layout: 'content'};
 const focusSlot = el.masterFocusSlot || defaultSlotByTab[tab] || 'footer';

 let body = '';
 if (tab === 'footer') {
  const activeFootSlot = ['footer', 'footerCenter', 'footerRight'].includes(focusSlot) ? focusSlot : 'footer';
  body = `
   <p class="deck-master-tip">Vänster, mitten och höger kan innehålla olika texter eller tokens (t.ex. företagsnamn till vänster och datum till höger). <strong>Dra direkt på sliden</strong> för att placera helt fritt.</p>
   ${renderSlotSection('footer', 'Vänster sidfot', m.footer, 'T.ex. {{office.name}} eller Consid AB', activeFootSlot, m.zones.footer)}
   ${renderSlotSection('footerCenter', 'Mitten av sidfot', m.footerCenter, 'Valfri mittentext…', activeFootSlot, m.zones.footerCenter)}
   ${renderSlotSection('footerRight', 'Höger sidfot', m.footerRight, 'T.ex. {{meeting.date.long}}', activeFootSlot, m.zones.footerRight)}
   <label class="deck-row" style="align-items:center;font-size:12px"><input type="checkbox" data-m-footer-title ${m.showDeckTitleInFooter ? 'checked' : ''}> Visa presentationstitel automatiskt i sidfot</label>
   ${renderTokenChipsBar(activeFootSlot)}`;
 } else if (tab === 'header') {
  const activeHeadSlot = ['header', 'headerRight'].includes(focusSlot) ? focusSlot : 'header';
  body = `
   <p class="deck-master-tip">Placera sidhuvud på vänster och/eller höger sida. Varje del kan flyttas och roteras separat direkt på sliden.</p>
   ${renderSlotSection('header', 'Vänster sidhuvud', m.header, 'T.ex. Månadsmöte {{office.name}}', activeHeadSlot, m.zones.header)}
   ${renderSlotSection('headerRight', 'Höger sidhuvud', m.headerRight, 'T.ex. {{meeting.date.long}}', activeHeadSlot, m.zones.headerRight)}
   ${renderTokenChipsBar(activeHeadSlot)}`;
 } else if (tab === 'stamp') {
  const st = m.stamp;
  const styles = [
   {id: 'frame', label: 'Inramad stämpel'},
   {id: 'pill', label: 'Rundad badge'},
   {id: 'minimal', label: 'Diskret text'}
  ];
  const corners = [
   {id: 'top-left', label: '↖ Uppe vänster'},
   {id: 'top-right', label: '↗ Uppe höger'},
   {id: 'bottom-left', label: '↙ Nere vänster'},
   {id: 'bottom-right', label: '↘ Nere höger'}
  ];
  body = `
   <p class="deck-master-tip">Skapa en enhetlig företagsstämpel för alla slides med ett klick eller anpassa din egen badge som kan dras fritt på sliden.</p>
   <div class="deck-field">Färdiga mallar (1 klick)
    <div class="deck-row">
     <button type="button" class="deck-btn sm" data-m-preset="corporate">🏢 Företag &amp; Kontor</button>
     <button type="button" class="deck-btn sm" data-m-preset="confidential">🔒 Konfidentiellt</button>
     <button type="button" class="deck-btn sm" data-m-preset="draft">📝 Utkast</button>
     <button type="button" class="deck-btn sm" data-m-preset="clear">🧹 Rensa mall</button>
    </div>
   </div>
   <label class="deck-field">Egen stämpeltext
    <input type="text" data-m-slot="stamp" value="${esc(st.text)}" placeholder="T.ex. CONSID · {{office.name}} eller KONFIDENTIELLT">
   </label>
   ${renderTokenChipsBar('stamp')}
   <div class="deck-field">Utseende
    <div class="deck-row">${styles.map(s => `<button type="button" class="deck-btn sm ${st.style === s.id ? 'primary' : ''}" data-m-stamp-style="${s.id}">${esc(s.label)}</button>`).join('')}</div>
   </div>
   <div class="deck-field">Startposition (kan därefter dras helt fritt)
    <div class="deck-row">${corners.map(c => `<button type="button" class="deck-btn sm ${st.position === c.id ? 'primary' : ''}" data-m-stamp-pos="${c.id}">${esc(c.label)}</button>`).join('')}</div>
   </div>
   ${renderTransformControls('stamp', st, {label: 'Stämpelns rotation & läge'})}`;
 } else if (tab === 'slideNumber') {
  const sn = m.slideNumber;
  const positions = [
   {id: 'bottom-right', label: '↘ Nere höger'},
   {id: 'bottom-left', label: '↙ Nere vänster'},
   {id: 'top-right', label: '↗ Uppe höger'},
   {id: 'top-left', label: '↖ Uppe vänster'},
   {id: 'header', label: 'I sidhuvud'},
   {id: 'footer', label: 'I sidfot'}
  ];
  body = `
   <div class="deck-field">Visning
    <div class="deck-row">
     <button type="button" class="deck-btn sm ${sn.mode === 'off' ? 'primary' : ''}" data-m-sn-mode="off">Av</button>
     <button type="button" class="deck-btn sm ${sn.mode === 'number' ? 'primary' : ''}" data-m-sn-mode="number">Siffra (${curIdx + 1})</button>
     <button type="button" class="deck-btn sm ${sn.mode === 'fraction' ? 'primary' : ''}" data-m-sn-mode="fraction">Av total (${curIdx + 1}/${total})</button>
    </div>
   </div>
   <div class="deck-field">Placering
    <div class="deck-row">${positions.map(p => `<button type="button" class="deck-btn sm ${sn.position === p.id ? 'primary' : ''}" data-m-sn-pos="${p.id}">${esc(p.label)}</button>`).join('')}</div>
   </div>
   ${renderTransformControls('slideNumber', sn, {label: 'Sidnumrets position & rotation'})}`;
 } else if (tab === 'sides') {
  const activeSide = focusSlot === 'rightZone' ? 'rightZone' : 'leftZone';
  const curSideCfg = m.zones[activeSide];
  body = `
   <p class="deck-master-tip">Sidomarginaler passar för vertikal märkning längs vänster eller höger kant.</p>
   ${renderSlotSection('leftZone', 'Vänster marginal', m.leftZone, 'T.ex. {{office.name}}', activeSide, m.zones.leftZone)}
   ${renderSlotSection('rightZone', 'Höger marginal', m.rightZone, 'T.ex. Q4 2026', activeSide, m.zones.rightZone)}
   <div class="deck-field">Textriktning (${activeSide === 'leftZone' ? 'Vänster' : 'Höger'})
    <div class="deck-row">
     <button type="button" class="deck-btn sm ${curSideCfg.orientation === 'horizontal' ? 'primary' : ''}" data-m-orient="${activeSide}:horizontal">Horisontell</button>
     <button type="button" class="deck-btn sm ${curSideCfg.orientation === 'vertical' ? 'primary' : ''}" data-m-orient="${activeSide}:vertical">Vertikal</button>
    </div>
   </div>`;
 } else {
  const cz = m.zones.content;
  body = `
   <div class="deck-field">Typsnitt (Font)
    <select data-m="font">${DECK_FONTS.map(f => `<option value="${f}" ${m.font === f ? 'selected' : ''}>${esc(FONT_LABELS[f] ?? f)}</option>`).join('')}</select>
   </div>
   ${renderTransformControls('content', cz, {allowAlign: true, label: 'Innehållsyta'})}
   <div class="deck-row">
    <label class="deck-field" style="flex:1">Global bredd (px)<input type="number" min="480" max="1600" data-m="stageW" value="${m.stageSize.w}"></label>
    <label class="deck-field" style="flex:1">Global höjd (px)<input type="number" min="300" max="1000" data-m="stageH" value="${m.stageSize.h}"></label>
   </div>
   <div class="deck-row" style="justify-content:space-between">
    ${slide?.stageSize ? `<button type="button" class="deck-btn sm" data-m-reset-slide>Återställ slidens storlek</button>` : '<span></span>'}
    <button type="button" class="deck-btn sm primary" data-m-apply-size>Tillämpa storlek</button>
   </div>`;
 }

 return `<aside class="deck-master-drawer" role="region" aria-label="Sidhuvud, sidfot och företagsstämpel">
   <div class="deck-modal-head"><strong>🏢 Master · Sidhuvud &amp; Stämpel</strong><button type="button" class="deck-btn sm" data-modal-close>Klar</button></div>
   <div class="deck-master-tabs" role="tablist">
    ${MASTER_TABS.map(t => `<button type="button" role="tab" aria-selected="${tab === t.id ? 'true' : 'false'}" class="deck-btn sm ${tab === t.id ? 'primary' : ''}" data-m-tab="${t.id}">${esc(t.label)}</button>`).join('')}
   </div>
   <div class="deck-master-drawer-body">${body}</div>
  </aside>`;
}
