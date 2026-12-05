// Master-drawer och modaler (rena HTML-strängar, 0 .innerHTML) för Concept | Deck.

import {escHtml} from '../../core/sanitize.mjs';
import {getStudioTheme, getThemePalette, SUITE_THEMES, suiteName, toolFullName} from '../../suite/tokens.mjs';
import {DECK_FONTS, DECK_LAYOUTS, DECK_REVEAL_MODES, DECK_TRANSITIONS} from '../model.mjs';
import {deckToHtml, deckToMarkdown} from '../report.mjs';
import {EVENT_SOURCE_LABELS, FONT_LABELS, LAYOUT_LABELS, REVEAL_LABELS, TRANSITION_LABELS} from './deckConstants.mjs';

const esc = escHtml;

export function renderDeckMasterDrawerHtml(el, slide, curIdx, total) {
 if (el.modalKind !== 'master' || !el.canInteractiveEdit) return '';
 const m = el.master;
 const tab = el.masterTab || 'slideNumber';
 const tabs = [
  {id: 'slideNumber', label: 'Sidnr'},
  {id: 'header', label: 'Header'},
  {id: 'footer', label: 'Footer'},
  {id: 'leftZone', label: 'Vänster'},
  {id: 'rightZone', label: 'Höger'},
  {id: 'content', label: 'Innehåll'},
  {id: 'layout', label: 'Typsnitt & yta'}
 ];
 const renderNudgePad = (target, rotVal, orientVal, allowAlign = true, alignVal = 'left') => `
   ${
    allowAlign
     ? `<div class="deck-field">Justering
        <div class="deck-row">
         <button type="button" class="deck-btn sm ${alignVal === 'left' ? 'primary' : ''}" data-m-align="${target}:left">Vänster</button>
         <button type="button" class="deck-btn sm ${alignVal === 'center' ? 'primary' : ''}" data-m-align="${target}:center">Center</button>
         <button type="button" class="deck-btn sm ${alignVal === 'right' ? 'primary' : ''}" data-m-align="${target}:right">Höger</button>
        </div>
       </div>`
     : ''
   }
   <div class="deck-field">Riktning &amp; snabb rotation (${rotVal}°)
    <div class="deck-row">
     <button type="button" class="deck-btn sm ${orientVal === 'horizontal' ? 'primary' : ''}" data-m-orient="${target}:horizontal">Horisontell</button>
     <button type="button" class="deck-btn sm ${orientVal === 'vertical' ? 'primary' : ''}" data-m-orient="${target}:vertical">Vertikal</button>
     <button type="button" class="deck-btn sm" data-m-rot-delta="${target}:-15" title="Rotera 15° motsols">↺ -15°</button>
     <button type="button" class="deck-btn sm" data-m-rot-delta="${target}:15" title="Rotera 15° medsols">↻ +15°</button>
     <button type="button" class="deck-btn sm" data-m-rot-set="${target}:0">0°</button>
    </div>
   </div>
   <div class="deck-field">Finjustera placering (Shift = större steg)
    <div class="deck-nudge-pad">
     <span></span><button type="button" class="deck-btn sm" data-m-nudge="${target}:0:-8">↑</button><span></span>
     <button type="button" class="deck-btn sm" data-m-nudge="${target}:-8:0">←</button>
     <button type="button" class="deck-btn sm" data-m-reset-pos="${target}" title="Nollställ position &amp; rotation">↺</button>
     <button type="button" class="deck-btn sm" data-m-nudge="${target}:8:0">→</button>
     <span></span><button type="button" class="deck-btn sm" data-m-nudge="${target}:0:8">↓</button><span></span>
    </div>
   </div>`;

 let body = '';
 if (tab === 'slideNumber') {
  const sn = m.slideNumber;
  const positions = [
   {id: 'bottom-right', label: '↘ Nere höger'},
   {id: 'bottom-left', label: '↙ Nere vänster'},
   {id: 'top-right', label: '↗ Uppe höger'},
   {id: 'top-left', label: '↖ Uppe vänster'},
   {id: 'header', label: 'I header'},
   {id: 'footer', label: 'I footer'}
  ];
  body = `
    <div class="deck-field">Visning
     <div class="deck-row">
      <button type="button" class="deck-btn sm ${sn.mode === 'off' ? 'primary' : ''}" data-m-sn-mode="off">Av</button>
      <button type="button" class="deck-btn sm ${sn.mode === 'number' ? 'primary' : ''}" data-m-sn-mode="number">Bara siffra (${curIdx + 1})</button>
      <button type="button" class="deck-btn sm ${sn.mode === 'fraction' ? 'primary' : ''}" data-m-sn-mode="fraction">Med total (${curIdx + 1}/${total})</button>
     </div>
    </div>
    <div class="deck-field">Placering
     <div class="deck-row">
      ${positions.map(p => `<button type="button" class="deck-btn sm ${sn.position === p.id ? 'primary' : ''}" data-m-sn-pos="${p.id}">${esc(p.label)}</button>`).join('')}
     </div>
    </div>
    ${renderNudgePad('slideNumber', sn.rotation, sn.orientation, false)}`;
 } else if (tab === 'header' || tab === 'footer' || tab === 'leftZone' || tab === 'rightZone') {
  const zone = m.zones[tab];
  const lbl = {header: 'Header-text', footer: 'Footer-text', leftZone: 'Vänster marginal', rightZone: 'Höger marginal'}[tab];
  body = `
    <label class="deck-field">${lbl}
     <input type="text" data-m-live-text="${tab}" value="${esc(m[tab])}" placeholder="Skriv text eller {{token}}…">
    </label>
    ${tab === 'footer' ? `<label class="deck-row" style="align-items:center;font-size:12px"><input type="checkbox" data-m-footer-title ${m.showDeckTitleInFooter ? 'checked' : ''}> Visa presentationstitel i sidfot</label>` : ''}
    ${renderNudgePad(tab, zone.rotation, zone.orientation, true, zone.align)}`;
 } else if (tab === 'content') {
  const cz = m.zones.content;
  body = renderNudgePad('content', cz.rotation, cz.orientation, true, cz.align);
 } else {
  body = `
    <div class="deck-field">Typsnitt (Font)
     <select data-m="font">${DECK_FONTS.map(f => `<option value="${f}" ${m.font === f ? 'selected' : ''}>${esc(FONT_LABELS[f] ?? f)}</option>`).join('')}</select>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Global bredd (px)<input type="number" min="480" max="1600" data-m="stageW" value="${m.stageSize.w}"></label>
     <label class="deck-field" style="flex:1">Global höjd (px)<input type="number" min="300" max="1000" data-m="stageH" value="${m.stageSize.h}"></label>
    </div>
    <div class="deck-row" style="justify-content:space-between">
     ${slide?.stageSize ? `<button type="button" class="deck-btn sm" data-m-reset-slide>Återställ slidens storlek</button>` : '<span></span>'}
     <button type="button" class="deck-btn sm primary" data-m-apply-size>Tillämpa storlek</button>
    </div>`;
 }

 return `<aside class="deck-master-drawer" role="region" aria-label="Tema &amp; Master-layout">
   <div class="deck-modal-head"><strong>🎨 Master &amp; Placering</strong><button type="button" class="deck-btn sm" data-modal-close>Klar</button></div>
   <div class="deck-master-tabs" role="tablist">
    ${tabs.map(t => `<button type="button" role="tab" aria-selected="${tab === t.id ? 'true' : 'false'}" class="deck-btn sm ${tab === t.id ? 'primary' : ''}" data-m-tab="${t.id}">${esc(t.label)}</button>`).join('')}
   </div>
   <div class="deck-master-drawer-body">${body}</div>
  </aside>`;
}

export function renderDeckModalHtml(el, slide) {
 if (!el.modalKind) return '';
 if (el.modalKind === 'edit' && slide && el.canEdit) {
  const factsText = (slide.spotlight?.facts || []).map(f => `${f.label} | ${f.value}`).join('\n');
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Redigera slide">
    <div class="deck-modal-head"><strong>Redigera slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Layout<select data-ed="layout">${DECK_LAYOUTS.map(l => `<option value="${l}" ${slide.layout === l ? 'selected' : ''}>${esc(LAYOUT_LABELS[l] ?? l)}</option>`).join('')}</select></label>
     <label class="deck-field" style="flex:1">Övergångseffekt<select data-ed="transition">${DECK_TRANSITIONS.map(t => `<option value="${t}" ${slide.transition === t ? 'selected' : ''}>${esc(TRANSITION_LABELS[t] ?? t)}</option>`).join('')}</select></label>
     <label class="deck-field" style="flex:1">Avslöjande<select data-ed="revealMode">${DECK_REVEAL_MODES.map(r => `<option value="${r}" ${slide.revealMode === r ? 'selected' : ''}>${esc(REVEAL_LABELS[r] ?? r)}</option>`).join('')}</select></label>
    </div>
    <label class="deck-field">Rubrik<input type="text" data-ed="title" value="${esc(slide.title)}"></label>
    <label class="deck-field">Underrubrik<input type="text" data-ed="subtitle" value="${esc(slide.subtitle)}"></label>
    ${
     slide.layout === 'split'
      ? `<div class="deck-row"><label class="deck-field" style="flex:1">Vänster rubrik<input type="text" data-ed="leftTitle" value="${esc(slide.leftTitle)}"></label><label class="deck-field" style="flex:1">Höger rubrik<input type="text" data-ed="rightTitle" value="${esc(slide.rightTitle)}"></label></div>
         <div class="deck-row"><label class="deck-field" style="flex:1">Vänster text<textarea rows="3" data-ed="leftBody">${esc(slide.leftBody)}</textarea></label><label class="deck-field" style="flex:1">Höger text<textarea rows="3" data-ed="rightBody">${esc(slide.rightBody)}</textarea></label></div>`
      : slide.layout === 'embed'
        ? `<div class="deck-row"><label class="deck-field" style="flex:1">Verktyg<select data-ed="embedTool"><option value="pulse" ${slide.embedTool === 'pulse' ? 'selected' : ''}>${esc(toolFullName('pulse'))}</option><option value="mindmap" ${slide.embedTool === 'mindmap' ? 'selected' : ''}>${esc(toolFullName('mindmap'))}</option><option value="whiteboard" ${slide.embedTool === 'whiteboard' ? 'selected' : ''}>${esc(toolFullName('whiteboard'))}</option><option value="ark" ${slide.embedTool === 'ark' ? 'selected' : ''}>${esc(toolFullName('ark'))} (Reglage & Scenarier)</option></select></label><label class="deck-field" style="flex:2">Rums-ID (t.ex. p_... eller m_...)<input type="text" data-ed="embedRoomId" value="${esc(slide.embedRoomId)}" placeholder="p_..."></label></div>`
        : slide.layout === 'kpi-digest'
          ? `<div class="deck-field">KPI-kort (värde, rubrik, delta, källa/ursprung)
              <div style="display:grid;gap:6px;margin-top:4px" data-modal-kpi-list>
               ${(slide.kpis || []).map((k, idx) => `<div class="deck-row" data-kpi-row="${idx}"><input type="text" data-kpi-col="value" placeholder="Värde (t.ex. 304 MSEK)" value="${esc(k.value || '')}" style="flex:1"><input type="text" data-kpi-col="label" placeholder="Rubrik" value="${esc(k.label || '')}" style="flex:1.2"><input type="text" data-kpi-col="delta" placeholder="Delta" value="${esc(k.delta || '')}" style="flex:0.9"><input type="text" data-kpi-col="source" placeholder="Källa / Ursprung" value="${esc(k.source || '')}" style="flex:1"><button type="button" class="deck-btn sm" data-modal-kpi-del="${idx}" title="Ta bort rad">×</button></div>`).join('')}
              </div>
              <button type="button" class="deck-btn sm" data-modal-kpi-add style="margin-top:6px;align-self:flex-start">+ Lägg till KPI-rad</button>
             </div>
             <label class="deck-field">Punkter under KPI-korten<textarea rows="3" data-ed="body">${esc(slide.body)}</textarea></label>`
          : slide.layout === 'spotlight'
            ? `<div class="deck-row"><label class="deck-field" style="flex:1">Datumbadge<input type="text" data-ed="spotBadge" value="${esc(slide.spotlight?.dateBadge || '')}"></label><label class="deck-field" style="flex:1">QR-länk (valfri URL)<input type="text" data-ed="spotQr" value="${esc(slide.spotlight?.qrUrl || '')}" placeholder="https://..."></label></div>
               <label class="deck-field">Faktarutor (ett per rad: Etikett | Värde)<textarea rows="3" data-ed="spotFacts">${esc(factsText)}</textarea></label>`
            : slide.layout === 'qa-live'
              ? `<label class="deck-field">Undertext på scen<input type="text" data-ed="qaSubprompt" value="${esc(slide.qaConfig?.subprompt || '')}"></label>`
              : slide.layout === 'toc'
                ? `<label class="deck-row" style="align-items:center;gap:8px;font-size:12px"><input type="checkbox" data-ed="showTocProgress" ${slide.showTocProgress ? 'checked' : ''}> Visa diskret kapitel-indikator i sidfoten på övriga slides</label>`
                : slide.layout === 'source-view'
                  ? (() => {
                     if (!Array.isArray(el.availableSources) && !el.availableSourcesLoading) void el.loadAvailableSources();
                     const srcOpts = Array.isArray(el.availableSources) ? el.availableSources : [];
                     const curId = slide.sourceBinding?.sourceId || '';
                     const curView = slide.sourceBinding?.viewId || 'v_approved';
                     const matched = srcOpts.find(s => s.id === curId);
                     const viewList =
                      Array.isArray(matched?.views) && matched.views.length
                       ? matched.views
                       : [
                          {id: 'v_all', name: 'Alla objekt'},
                          {id: 'v_approved', name: 'Godkända'},
                          {id: 'v_starred', name: '★ Stjärnmärkta'},
                          {id: 'v_public', name: 'Publikt godkända'}
                         ];
                     return `${srcOpts.length ? `<label class="deck-field">Välj Source-källa<select data-ed="sourcePicker"><option value="">– Välj en befintlig källa –</option>${srcOpts.map(s => `<option value="${esc(s.id)}" ${curId === s.id ? 'selected' : ''}>${s.starred ? '★ ' : ''}${esc(s.title || s.id)} (${Number(s.objectCount || 0)})</option>`).join('')}</select></label>` : ''}
                      <div class="deck-row"><label class="deck-field" style="flex:2">Source Rums-ID<input type="text" data-ed="sourceId" value="${esc(curId)}" placeholder="src_..."></label><label class="deck-field" style="flex:1">Vy<select data-ed="sourceViewId">${viewList.map(v => `<option value="${esc(v.id)}" ${curView === v.id ? 'selected' : ''}>${esc(v.name || v.id)}</option>`).join('')}</select></label></div>
                      <div class="deck-row"><label class="deck-field" style="flex:1">Visning<select data-ed="sourceLayout"><option value="gallery" ${slide.sourceBinding?.layout === 'gallery' ? 'selected' : ''}>Galleri</option><option value="cards" ${slide.sourceBinding?.layout === 'cards' ? 'selected' : ''}>Kort</option><option value="list" ${slide.sourceBinding?.layout === 'list' ? 'selected' : ''}>Lista</option></select></label><label class="deck-field" style="width:110px">Max antal<input type="number" min="1" max="40" data-ed="sourceLimit" value="${slide.sourceBinding?.limit || 12}"></label></div>`;
                    })()
                  : `<label class="deck-field">${slide.layout === 'quote' ? 'Citat' : 'Punkter / text (en per rad)'}<textarea rows="4" data-ed="body">${esc(slide.body)}</textarea></label>
                   ${slide.layout === 'quote' ? `<label class="deck-field">Avsändare<input type="text" data-ed="quoteAuthor" value="${esc(slide.quoteAuthor)}"></label>` : ''}`
    }
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Visa i Agenda<select data-ed="includeInToc"><option value="auto" ${slide.includeInToc === 'auto' ? 'selected' : ''}>Auto</option><option value="true" ${slide.includeInToc === true ? 'selected' : ''}>Alltid med</option><option value="false" ${slide.includeInToc === false ? 'selected' : ''}>Uteslut</option></select></label>
     <label class="deck-field" style="flex:1">Talare / Ägare<input type="text" data-ed="ownerName" value="${esc(slide.ownerName || '')}" placeholder="T.ex. Sälj / Viktor"></label>
     <label class="deck-field" style="width:90px">Tid (min)<input type="number" min="0" max="240" data-ed="estimatedMinutes" value="${slide.estimatedMinutes ?? ''}"></label>
     <label class="deck-field" style="flex:1">Sektionsgrupp<input type="text" data-ed="sectionGroup" value="${esc(slide.sectionGroup || '')}" placeholder="Valfri grupprubrik"></label>
    </div>
    <div class="deck-field">Accentfärg (${esc(getStudioTheme(el.activeThemeId()).label)})
     <div class="deck-row">${getThemePalette(el.activeThemeId())
      .map(
       c =>
        `<button type="button" class="deck-btn sm" data-ed-color="${c.hex}" style="background:${c.hex};color:#0f172a;border:${slide.accent === c.hex ? '2px solid #fff' : '1px solid transparent'}">${esc(c.label)}</button>`
      )
      .join('')}</div>
    </div>
    ${el.isAdmin ? `<label class="deck-field">Talaranteckningar (syns bara för facilitator)<textarea rows="2" data-ed="notes">${esc(slide.notes)}</textarea></label>` : ''}
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-ed-save>Spara slide</button></div>
   </div></div>`;
 }
 if (el.modalKind === 'context' && el.canInteractiveEdit) {
  const c = el.deckContext;
  const frozen = Boolean(c.frozenAt);
  const tokens = [
   '{{office.name}}',
   '{{meeting.date.long}}',
   '{{today.long}}',
   '{{period.range}}',
   '{{daysUntil:2026-12-12}}',
   '{{slide.number}} / {{slide.total}}'
  ];
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Möteskontext och smarta tokens">
    <div class="deck-modal-head"><strong>📅 Möteskontext &amp; Dynamiska Tokens</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Kontor<input type="text" data-ctx="officeName" value="${esc(c.officeName)}" placeholder="T.ex. Kristianstad"></label>
     <label class="deck-field" style="flex:1">Mötesdatum<input type="date" data-ctx="meetingDate" value="${esc(c.meetingDate)}"></label>
     <label class="deck-field" style="width:110px">Tid<input type="text" data-ctx="meetingTime" value="${esc(c.meetingTime)}" placeholder="08:30"></label>
    </div>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Period från (förra mötet)<input type="date" data-ctx="periodStart" value="${esc(c.periodStart)}"></label>
     <label class="deck-field" style="flex:1">Period till<input type="date" data-ctx="periodEnd" value="${esc(c.periodEnd)}"></label>
    </div>
    <div class="deck-field">Klicka för att kopiera smart token till urklipp:
     <div class="deck-row">${tokens.map(t => `<button type="button" class="deck-btn sm" data-ctx-token="${esc(t)}" title="Förhandsvisning: ${esc(el.tok(t, slide, 0))}"><code>${esc(t)}</code> → ${esc(el.tok(t, slide, 0))}</button>`).join('')}</div>
    </div>
    <div class="deck-row" style="justify-content:space-between;margin-top:6px">
     <button type="button" class="deck-btn sm ${frozen ? 'primary' : ''}" data-ctx-freeze="${frozen ? 'unfreeze' : 'freeze'}">${frozen ? '🔓 Lås upp ögonblicksbild' : '🔒 Lås ögonblicksbild (arkiv)'}</button>
     <button type="button" class="deck-btn primary" data-ctx-save>Spara möteskontext</button>
    </div>
   </div></div>`;
 }
 if (el.modalKind === 'upcoming' && slide && el.canInteractiveEdit) {
  const b = slide.dataBinding || {};
  const allMap = new Map();
  for (const it of b.cachedItems ?? []) allMap.set(it.uid, it);
  for (const it of b.manualItems ?? []) allMap.set(it.uid, it);
  const allItems = [...allMap.values()].sort((a, x) => String(a.date || '9999').localeCompare(String(x.date || '9999')));
  const selectedSet = new Set(b.selectedUids ?? []);
  const ov = b.customOverrides || {};
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Kuratera kommande händelser" style="width:min(760px,100%)">
    <div class="deck-modal-head"><strong>✨ Välj händelser för ”Kommande”</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row" style="justify-content:space-between">
     <div class="deck-row">
      <label class="deck-field" style="width:120px">Horisont (dagar)<input type="number" min="7" max="365" data-up="horizonDays" value="${b.horizonDays || 60}"></label>
      <label class="deck-field" style="width:140px">Visningsläge<select data-up="viewStyle"><option value="timeline" ${b.viewStyle === 'timeline' ? 'selected' : ''}>Tidslinje</option><option value="cards" ${b.viewStyle === 'cards' ? 'selected' : ''}>Kort</option><option value="list" ${b.viewStyle === 'list' ? 'selected' : ''}>Lista</option></select></label>
      <label class="deck-row" style="align-items:center;font-size:12px;margin-top:16px"><input type="checkbox" data-up="includeOutlook" ${b.includeOutlook !== false ? 'checked' : ''}> Inkludera Outlook</label>
     </div>
     <button type="button" class="deck-btn primary sm" data-up-sync ${el.upcomingSyncing ? 'disabled' : ''}>${el.upcomingSyncing ? 'Synkar…' : '↻ Synka C3/Outlook nu'}</button>
    </div>
    ${el.upcomingStatus ? `<div class="deck-pill">${esc(el.upcomingStatus)}</div>` : ''}
    <div class="deck-up-curate-list">
     ${
      allItems.length
       ? allItems
          .map(
           it =>
            `<div class="deck-up-curate-row"><label class="deck-up-check"><input type="checkbox" data-up-pick="${esc(it.uid)}" ${selectedSet.has(it.uid) ? 'checked' : ''}><span><strong>${esc(it.date || 'Löpande')}</strong> · ${esc(it.title)} <small class="deck-up-src">${esc(EVENT_SOURCE_LABELS[it.source] ?? it.source)}</small></span></label><div class="deck-row"><input type="text" data-up-note="${esc(it.uid)}" value="${esc(ov[it.uid]?.note || '')}" placeholder="Valfri egen kommentar på sliden…" style="flex:1;padding:4px 8px;border:1px solid rgba(148,163,184,.25);background:rgba(15,23,42,.85);color:#fff;font-size:12px"><button type="button" class="deck-btn sm" data-up-lift="${esc(it.uid)}" title="Skapa separat Spotlight-slide direkt efteråt">★ Lyft till Spotlight</button></div></div>`
          )
          .join('')
       : `<p class="deck-empty-hint">Inga hämtade händelser ännu — klicka <strong>↻ Synka C3/Outlook nu</strong> eller lägg till en egen nedan.</p>`
     }
    </div>
    <form class="deck-row" data-up-manual-form>
     <input type="date" name="mDate" style="width:140px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mTitle" placeholder="+ Lägg till egen händelse…" style="flex:1;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <input type="text" name="mLoc" placeholder="Plats" style="width:120px;padding:6px 8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
     <button type="submit" class="deck-btn sm">+ Lägg till</button>
    </form>
    <div class="deck-row">
     <label class="deck-field" style="flex:1">Fotnot (rutiner)<input type="text" data-up="routineFooter" value="${esc(b.routineFooter || '')}"></label>
     <label class="deck-field" style="flex:1">Avslutningsfråga<input type="text" data-up="promptFooter" value="${esc(b.promptFooter || '')}"></label>
    </div>
    <div class="deck-row" style="justify-content:flex-end"><button type="button" class="deck-btn primary" data-up-save>Verkställ &amp; stäng</button></div>
   </div></div>`;
 }
 if (el.modalKind === 'slash' && el.canAdd) {
  const q = (el.slashQuery || '').trim().toLowerCase();
  const commands = [
   {id: 'upcoming', title: 'Kommande aktiviteter (C3 + Outlook)', hint: 'Levande eventlista med Tidslinje / Kort'},
   {id: 'toc', title: 'Agenda (Auto-TOC)', hint: 'Uppdateras automatiskt från presentationens slides'},
   {id: 'kpi-digest', title: 'Siffror & KPI-kort', hint: 'Stora nyckeltal + källor (t.ex. Fredagsmejlet)'},
   {id: 'spotlight', title: 'Event-spotlight + QR', hint: 'Fakta-rutor (När/Var/Anmälan) + QR-kod'},
   {id: 'qa-live', title: 'Frågor? (Live Q&A + QR)', hint: 'Publik QR-kod + live frågekö'},
   {id: 'bullets', title: 'Punktlista / Text', hint: 'Klassisk innehållsslide'},
   {id: 'split', title: 'Två kolumner', hint: 'Jämförelse eller delat innehåll'},
   {id: 'quote', title: 'Citat / Highlight', hint: 'Stort citat eller huvudfråga'},
   {id: 'embed', title: `Inbäddat ${suiteName()}-rum`, hint: 'Live Pulse, Mindmap eller Board på sliden'},
   {id: 'source-view', title: 'Live Source-vy (Galleri / Kort)', hint: 'Dynamisk datavy kopplad till Concept | Source'},
   {id: 'title', title: 'Titelsida', hint: 'Stor rubrik + underrubrik'}
  ].filter(c => !q || c.title.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q) || c.id.includes(q));
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Lägg till smart slide" style="width:min(540px,100%)">
    <div class="deck-modal-head"><strong>/ Lägg till smart slide</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <input type="text" data-slash-search value="${esc(el.slashQuery)}" placeholder="Sök slidetyp (t.ex. kommande, agenda, frågor, kpi)…" style="padding:8px 10px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff">
    <div class="deck-slash-list">${commands.map(c => `<button type="button" class="deck-slash-item" data-slash-add="${esc(c.id)}"><strong>/${esc(c.id)} · ${esc(c.title)}</strong><span>${esc(c.hint)}</span></button>`).join('')}</div>
   </div></div>`;
 }
 if (el.modalKind === 'qa') {
  const items = (el.doc?.qa ?? []).filter(q => q.slideId === slide?.id);
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Q&A för sliden">
    <div class="deck-modal-head"><strong>Q&amp;A · ${esc(slide?.title)}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    ${el.perms.allowQa || el.isAdmin ? `<form class="deck-row" data-qa-form><input type="text" name="qaText" placeholder="Ställ en fråga eller lämna en kommentar…" style="flex:1;padding:8px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="submit" class="deck-btn primary">Skicka</button></form>` : '<p style="color:#94a3b8;font-size:13px">Q&amp;A är tillfälligt pausat av facilitatorn.</p>'}
    ${items.length ? items.map(q => `<div class="deck-qa-item ${q.resolved ? 'resolved' : ''}"><div class="deck-row" style="justify-content:space-between"><strong>${esc(q.authorName)}</strong><div class="deck-row">${el.isAdmin ? `<button type="button" class="deck-btn sm" data-qa-res="${q.id}">${q.resolved ? 'Återöppna' : 'Besvarad'}</button>` : ''}${el.isAdmin || q.authorId === el.me?.id ? `<button type="button" class="deck-btn sm" data-qa-del="${q.id}">Ta bort</button>` : ''}</div></div><span>${esc(q.text)}</span></div>`).join('') : '<p style="color:#94a3b8;font-size:13px">Inga frågor på den här sliden ännu.</p>'}
   </div></div>`;
 }
 if (el.modalKind === 'report') {
  const md = deckToMarkdown(el.doc);
  const html = deckToHtml(el.doc);
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Rapport & Export">
    <div class="deck-modal-head"><strong>Rapport &amp; Export</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-row"><button type="button" class="deck-btn sm ${el.reportTab === 'html' ? 'primary' : ''}" data-rep-tab="html">HTML</button><button type="button" class="deck-btn sm ${el.reportTab === 'md' ? 'primary' : ''}" data-rep-tab="md">Markdown</button></div>
    ${el.reportTab === 'html' ? `<iframe class="deck-rep-frame" srcdoc="${esc(html)}"></iframe>` : `<pre class="deck-rep-pre">${esc(md)}</pre>`}
    <div class="deck-row"><button type="button" class="deck-btn sm" data-rep-copy>Kopiera Markdown</button><button type="button" class="deck-btn sm primary" data-rep-dl>Ladda ner HTML</button></div>
   </div></div>`;
 }
 if (el.modalKind === 'facilitate' && el.isAdmin) {
  const wm = el.doc?.watermark ?? {preset: 'none', text: ''};
  const p = el.perms;
  return `<div class="deck-modal-bg"><div class="deck-modal" role="dialog" aria-label="Facilitera · ${esc(toolFullName('deck'))}">
    <div class="deck-modal-head"><strong>Facilitera · ${esc(toolFullName('deck'))}</strong><button type="button" class="deck-btn sm" data-modal-close>Stäng (Esc)</button></div>
    <div class="deck-field">Behörigheter &amp; Live-bygge (vem får göra vad?)<div class="deck-row"><button type="button" class="deck-btn sm ${p.editMode === 'admin' ? 'primary' : ''}" data-perm-edit="admin">Endast facilitator</button><button type="button" class="deck-btn sm ${p.editMode === 'add_only' ? 'primary' : ''}" data-perm-edit="add_only">Alla lägger till punkter/slides</button><button type="button" class="deck-btn sm ${p.editMode === 'collab' ? 'primary' : ''}" data-perm-edit="collab">Live-bygge (alla redigerar &amp; flyttar)</button></div></div>
    <div class="deck-field">Navigering &amp; Interaktion<div class="deck-row"><button type="button" class="deck-btn sm ${p.navMode === 'free' ? 'primary' : ''}" data-perm-nav="free">Fri bläddring</button><button type="button" class="deck-btn sm ${p.navMode === 'follow' ? 'primary' : ''}" data-perm-nav="follow">Följ ledare</button><button type="button" class="deck-btn sm ${p.allowQa ? 'primary' : ''}" data-perm-qa="${p.allowQa ? '0' : '1'}">Q&amp;A: ${p.allowQa ? 'På' : 'Av'}</button><button type="button" class="deck-btn sm ${p.allowReactions ? 'primary' : ''}" data-perm-rx="${p.allowReactions ? '0' : '1'}">Reaktioner: ${p.allowReactions ? 'På' : 'Av'}</button></div></div>
    <div class="deck-field">Tema<div class="deck-row">${SUITE_THEMES.map(t => `<button type="button" class="deck-btn sm ${el.activeThemeId() === t.id ? 'primary' : ''}" data-fac-theme="${t.id}">${esc(t.label)}</button>`).join('')}</div></div>
    <div class="deck-field">Timer<div class="deck-row"><button type="button" class="deck-btn sm" data-fac-timer="60000">⏱ 1 min</button><button type="button" class="deck-btn sm" data-fac-timer="180000">⏱ 3 min</button><button type="button" class="deck-btn sm" data-fac-timer="300000">⏱ 5 min</button><button type="button" class="deck-btn sm" data-fac-timer="0">Stoppa</button></div></div>
    <div class="deck-field">Vattenmärke<div class="deck-row"><button type="button" class="deck-btn sm ${wm.preset === 'none' ? 'primary' : ''}" data-fac-wm="none">Inget</button><button type="button" class="deck-btn sm ${wm.preset === 'consid' ? 'primary' : ''}" data-fac-wm="consid">Consid-logotyp</button><input type="text" data-fac-wm-text value="${esc(wm.text || '')}" placeholder="Valfri text…" style="flex:1;padding:6px 10px;border-radius:8px;border:1px solid rgba(148,163,184,.3);background:rgba(15,23,42,.9);color:#fff"><button type="button" class="deck-btn sm" data-fac-wm="save">Verkställ</button></div></div>
    <div class="deck-row" style="justify-content:flex-end;margin-top:6px"><button type="button" class="deck-btn primary" data-fac-save-close>Spara &amp; stäng</button></div>
   </div></div>`;
 }
 return '';
}
