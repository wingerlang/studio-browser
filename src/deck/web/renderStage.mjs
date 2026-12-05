// Scen-, friblocks- och skalrendering (rena HTML-strängar, 0 .innerHTML) för Concept | Deck.

import {escHtml} from '../../core/sanitize.mjs';
import {renderItemMetaBadgesHtml} from '../../suite/itemMetaBar.mjs';
import {extractSingleQrToken} from '../../suite/liveWidgets.mjs';
import {formatQrHostHint, renderUnifiedQrCardHtml, resolveShareInfo} from '../../suite/share.mjs';
import {
 describeSaveState,
 getStudioTheme,
 renderSurfaceBackdrop,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 SUITE_SURFACES,
 toolFullName
} from '../../suite/tokens.mjs';
import {computeAutoToc, DECK_REVEAL_MODES, DECK_TRANSITIONS, getSlideAutoStatus, toIsoDateStockholm} from '../model.mjs';
import {FREE_BLOCK_KIND_LABELS, LAYOUT_LABELS, REVEAL_LABELS, RX_EMOJIS, TRANSITION_LABELS} from './deckConstants.mjs';

const esc = escHtml;

export function buildZoneMeta(zone = {}, {isSide = false} = {}) {
 const align = zone.align || 'left';
 const orientation = zone.orientation || 'horizontal';
 const rot = Number(zone.rotation) || 0;
 const ox = Number(zone.offsetX) || 0;
 const oy = Number(zone.offsetY) || 0;
 const effRot = rot !== 0 ? rot : !isSide && orientation === 'vertical' ? -90 : 0;
 const transforms = [];
 if (ox || oy) transforms.push(`translate(${ox}px, ${oy}px)`);
 if (effRot) transforms.push(`rotate(${effRot}deg)`);
 return {cls: `align-${align} orient-${orientation}`, style: transforms.length ? `transform:${transforms.join(' ')}` : ''};
}

export function renderSlideNumberBadge(m, curIdx, total, position) {
 const sn = m?.slideNumber;
 if (!sn || sn.mode === 'off' || sn.position !== position) return '';
 const text = sn.mode === 'number' ? String(curIdx + 1) : `${curIdx + 1} / ${total}`;
 if (position === 'header' || position === 'footer') return `<span class="deck-master-num">${esc(text)}</span>`;
 const meta = buildZoneMeta(sn);
 return `<div class="deck-slide-number pos-${esc(position)} ${meta.cls}" style="${esc(meta.style)}" aria-label="Sidnummer ${esc(text)}">${esc(text)}</div>`;
}

export function renderAutoBadgeHtml(doc, slide) {
 const st = getSlideAutoStatus(slide, doc);
 if (!st) return '';
 return `<span class="deck-auto-badge ${st.isAuto ? 'is-auto' : 'is-frozen'}" title="${esc(st.title)}"><span class="deck-pulse-dot" aria-hidden="true"></span><span>${esc(st.label)}</span></span>`;
}

export function renderDeckFreeBlocksHtml(el, slide, curIdx) {
 const list = Array.isArray(slide?.freeBlocks) ? slide.freeBlocks : [];
 if (!list.length) return '';
 const shareInfo = resolveShareInfo({
  roomId: el.roomId,
  tool: 'deck',
  server: el.server,
  shareUrl: el.getAttribute('share-url') || '',
  code: el.getAttribute('room-code') || ''
 });
 const cycleAlign = cur => (cur === 'left' ? 'center' : cur === 'center' ? 'right' : 'left');
 return `<div class="deck-free-layer">${list
  .map(fb => {
   const styles = [`left:${fb.x}%`, `top:${fb.y}%`];
   if (fb.w) styles.push(`width:${fb.w}px`);
   if (fb.h && fb.kind !== 'image') styles.push(`min-height:${fb.h}px`);
   if (fb.rotation) styles.push(`transform:rotate(${fb.rotation}deg)`);
   if (fb.color) styles.push(`color:${esc(fb.color)}`);
   if (Number.isFinite(fb.zIndex)) styles.push(`z-index:${fb.zIndex}`);
   const nextAlign = cycleAlign(fb.align);
   const barBelow = Number(fb.y) < 10;
   const isImage = fb.kind === 'image' && Boolean(fb.imageUrl);
   const singleQr = !isImage && el.editingQrBlockId !== fb.id ? extractSingleQrToken(fb.text, {joinUrl: shareInfo.joinUrl}) : null;
   const isSelected = el.selectedBlockIds.has(`free:${fb.id}`);
   const enlargeBtn = isImage
    ? `<button type="button" class="deck-fb-btn" data-fb-enlarge="${esc(fb.id)}" title="Förstora bild (dubbelklick)">⤢</button>`
    : singleQr
      ? `<button type="button" class="deck-fb-btn" data-fb-qr-edit="${esc(fb.id)}" title="Redigera QR-text">✎</button>`
      : '';
   const bar = el.canInteractiveEdit
    ? `<div class="deck-fb-bar">
        <span class="deck-fb-grip" data-fb-grip="${esc(fb.id)}" title="Dra för att flytta">⋮⋮</span>
        ${Object.entries(FREE_BLOCK_KIND_LABELS)
         .map(
          ([k, lbl]) =>
           `<button type="button" class="deck-fb-btn ${fb.kind === k ? 'on' : ''}" data-fb-kind="${k}" data-fb-id="${esc(fb.id)}" title="Stil: ${k}">${lbl}</button>`
         )
         .join('')}
        <button type="button" class="deck-fb-btn" data-fb-size="${esc(fb.id)}" data-delta="-60" title="Minska bredd">−</button>
        <button type="button" class="deck-fb-btn" data-fb-size="${esc(fb.id)}" data-delta="60" title="Öka bredd">+</button>
        ${enlargeBtn}
        <button type="button" class="deck-fb-btn" data-fb-align="${esc(fb.id)}" data-fb-next-align="${nextAlign}" title="Justering: ${esc(fb.align)}">${fb.align === 'center' ? '↔' : fb.align === 'right' ? '⇥' : '⇤'}</button>
        <button type="button" class="deck-fb-btn" data-fb-rot="${esc(fb.id)}" title="Rotera +15° (dubbelklick = 0°)">↻</button>
        <button type="button" class="deck-fb-btn" data-fb-z="${esc(fb.id)}" data-z-act="forward" title="Framåt (högre lager)">↑</button>
        <button type="button" class="deck-fb-btn" data-fb-z="${esc(fb.id)}" data-z-act="backward" title="Bakåt (lägre lager)">↓</button>
        <button type="button" class="deck-fb-btn" data-fb-copy="${esc(fb.id)}" title="Kopiera objekt till Urklippshistorik">⧉</button>
        <button type="button" class="deck-fb-btn danger" data-fb-del="${esc(fb.id)}" title="Ta bort">×</button>
       </div>
       <div class="deck-fb-resize" data-fb-resize="${esc(fb.id)}" title="Dra för att ändra storlek (dubbelklick = återställ)"></div>`
    : '';
   const imgWrapStyle = fb.h ? `style="height:${fb.h}px"` : '';
   const qrJoinUrl = singleQr?.isCurrentRoom ? shareInfo.joinUrl : singleQr?.safeTarget || shareInfo.joinUrl;
   const qrCode = singleQr?.isCurrentRoom ? shareInfo.code : '';
   const innerHtml = isImage
    ? `<div class="deck-fb-img-wrap" ${imgWrapStyle}><img class="deck-fb-img" data-fb-img="${esc(fb.id)}" draggable="false" src="${esc(fb.imageUrl)}" alt="${esc(fb.text || 'Bild')}"></div>
        ${fb.text || el.canInteractiveEdit ? `<div class="deck-fb-text deck-fb-caption" data-free-block-text="${esc(fb.id)}" ${el.canInteractiveEdit ? `contenteditable="true" data-placeholder="Bildtext…" data-raw-value="${esc(fb.text)}"` : ''}>${el.rich(fb.text || '', slide, curIdx)}</div>` : ''}`
    : singleQr
      ? `<div class="deck-fb-qr-card" data-fb-qr="${esc(fb.id)}"><button type="button" class="deck-fb-qr-open" data-fb-qr-open="${esc(fb.id)}" data-qr-url="${esc(qrJoinUrl)}" data-qr-code="${esc(qrCode)}" data-qr-label="${esc(singleQr.label)}" title="Klicka för att visa stor QR-kod">${renderUnifiedQrCardHtml({joinUrl: qrJoinUrl, code: qrCode, label: singleQr.label, hostHint: formatQrHostHint(qrJoinUrl), size: Math.max(120, Math.min(260, (Number(fb.w) || 210) - 36))})}</button></div>`
      : `<div class="deck-fb-text" data-free-block-text="${esc(fb.id)}" ${el.canInteractiveEdit ? `contenteditable="true" data-placeholder="Skriv… (@, /link, /data, /sum, /img)" data-raw-value="${esc(fb.text)}"` : ''}>${el.rich(fb.text || '', slide, curIdx)}</div>`;
   return `<div class="deck-free-block kind-${esc(singleQr ? 'qr' : fb.kind)} align-${esc(fb.align)}${barBelow ? ' bar-below' : ''}${fb.h ? ' has-custom-h' : ''} ${el.activeFreeBlockId === fb.id ? 'is-active' : ''} ${isSelected ? 'is-selected' : ''}" data-free-block="${esc(fb.id)}" style="${styles.join(';')}">
     ${bar}
     ${innerHtml}
     ${renderItemMetaBadgesHtml(fb.meta, {targetId: `block:${slide.id}:${fb.id}`, actorId: el.me?.id, compact: true, showAdd: !el.presenting})}
    </div>`;
  })
  .join('')}</div>`;
}

export function renderDeckPendingHtml(pending) {
 if (pending.mode === 'loading') {
  return `<div class="deck-stage-wrap"><div class="deck-loading" role="status" aria-live="polite"><span class="deck-spinner" aria-hidden="true"></span><span>${esc(pending.title)}</span></div></div>`;
 }
 return `
   <div class="deck-stage-wrap">
    <section class="deck-rescue" role="alert">
     <h2>${esc(pending.title)}</h2>
     <p>${esc(pending.detail)}</p>
     <div class="deck-rescue-actions">
      <button type="button" class="deck-btn primary" data-rescue="retry">Försök igen</button>
      <button type="button" class="deck-btn" data-rescue="open">Öppna annat dokument</button>
      <button type="button" class="deck-btn" data-rescue="create" ${pending.creating ? 'disabled' : ''}>${pending.creating ? 'Skapar…' : 'Skapa ny Deck'}</button>
      <button type="button" class="deck-btn" data-rescue="local">Fortsätt lokalt</button>
     </div>
    </section>
   </div>
  `;
}

export function renderDeckShellHtml(el, {theme, surface, useCustomSurface, slides, slide, curId, curIdx, revealTotal}) {
 const themeDef = getStudioTheme(theme);
 const canStepNav = !(el.perms.navMode === 'follow' && !el.isAdmin);
 const canPrevSlide = canStepNav && curIdx > 0;
 const canNextSlide = canStepNav && curIdx < slides.length - 1;
 const qaList = Array.isArray(el.doc.qa) ? el.doc.qa : [];
 const slideQaCount = qaList.filter(q => q.slideId === slide?.id && !q.resolved).length;
 const followingOther = !el.isAdmin && el.perms.navMode !== 'follow' && curId !== el.doc.activeSlideId;
 const wmHtml = renderWatermarkMarkup(el.doc.watermark);
 const animateTx = slide && el.lastAnimatedSlideId !== slide.id ? `tr-${slide.transition || 'slide'}` : '';
 el.lastAnimatedSlideId = slide?.id ?? null;
 const hasOffsets = slide?.offsets && Object.keys(slide.offsets).length > 0;
 const atRevealEnd = slide && slide.revealMode !== 'all' && (slide.revealStep ?? 0) >= revealTotal && revealTotal > 0;
 const m = el.master;
 const ctx = el.deckContext;
 const todayIso = toIsoDateStockholm(new Date());
 const isPastUnfrozen = Boolean(el.isAdmin && !el.presenting && !ctx.frozenAt && ctx.meetingDate && ctx.meetingDate < todayIso);
 const effectiveSize = slide?.stageSize || m.stageSize || {w: 960, h: 540};
 const showChapterBar = slides.some(s => s.layout === 'toc' && s.showTocProgress) && slide?.layout !== 'toc' && slide?.layout !== 'title';
 const tocProgress = showChapterBar ? computeAutoToc(el.doc, {fallbackOfficeName: el.officeFallback}) : null;
 const saveUi = describeSaveState(el.saveState);
 const headerMeta = buildZoneMeta(m.zones.header);
 const footerMeta = buildZoneMeta(m.zones.footer);
 const leftMeta = buildZoneMeta(m.zones.leftZone, {isSide: true});
 const rightMeta = buildZoneMeta(m.zones.rightZone, {isSide: true});
 const contentMeta = buildZoneMeta(m.zones.content);
 const headerNum = renderSlideNumberBadge(m, curIdx, slides.length, 'header');
 const footerNum = renderSlideNumberBadge(m, curIdx, slides.length, 'footer');
 const cornerNum =
  ['bottom-right', 'bottom-left', 'top-right', 'top-left'].map(pos => renderSlideNumberBadge(m, curIdx, slides.length, pos)).find(Boolean) || '';
 const showHeader = Boolean(m.header || headerNum);
 const showFooter = Boolean(m.footer || m.showDeckTitleInFooter || footerNum);
 const masterDrawerHtml = el.renderMasterDrawer(slide, curIdx, slides.length);

 return `
   <div class="deck-backdrop"><div class="deck-orb a"></div><div class="deck-orb b"></div></div>
   ${useCustomSurface ? renderSurfaceBackdrop(surface) : renderThemeBackdrop(theme)}
   <div class="suite-watermark" aria-hidden="true" ${wmHtml ? '' : 'hidden'}>${wmHtml}</div>
   <div class="deck-floats" aria-hidden="true"></div>
   <header class="deck-bar">
    <span class="deck-badge">${esc(toolFullName('deck'))}</span>
    <span class="deck-title">${el.renderChromeTokens(el.doc.title, slide, curIdx)}</span>
    <span class="deck-pill">${curIdx + 1} / ${slides.length}</span>
    ${ctx.frozenAt ? `<span class="deck-pill deck-frozen-pill" title="Fryst ögonblicksbild (${esc(ctx.frozenAt.slice(0, 10))})">🔒 Arkivkopia</span>` : ''}
    <span class="deck-pill" data-deck-timer ${el.doc.timer?.endsAt ? '' : 'hidden'}></span>
    ${followingOther ? `<button type="button" class="deck-btn sm primary" data-act="sync">Hoppa till ledare</button>` : ''}
    <div class="suite-theme-wrap">
     <button type="button" class="deck-btn sm ${el.themePopOpen ? 'primary' : ''}" data-act="theme-pop" aria-haspopup="menu" aria-expanded="${el.themePopOpen ? 'true' : 'false'}" title="Byt tema i ett klick">🎨 ${esc(themeDef.shortLabel)}</button>
     ${el.themePopOpen ? `<div class="suite-theme-pop" role="menu" aria-label="Välj tema">${renderThemePickerOptions(theme, {attrName: 'data-deck-theme-opt'})}</div>` : ''}
    </div>
    ${el.canInteractiveEdit ? `<select class="deck-btn sm" data-surface-select aria-label="Bakgrundsyta">${SUITE_SURFACES.map(sf => `<option value="${sf.id}" ${surface === sf.id ? 'selected' : ''}>🌌 ${esc(sf.label)}</option>`).join('')}</select>` : ''}
    <span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-act="undo" ${!el.canInteractiveEdit || !el.history.canUndo() ? 'disabled' : ''} title="Ångra (Ctrl+Z)">↶</button><button type="button" class="suite-history-btn" data-act="redo" ${!el.canInteractiveEdit || !el.history.canRedo() ? 'disabled' : ''} title="Gör om (Ctrl+Y)">↷</button></span>
    <button type="button" class="suite-save-btn" data-act="save" data-save-state="${esc(el.saveState || 'saved')}" title="${esc(saveUi.title)}">💾 <span>${esc(saveUi.label)}</span></button>
    ${
     el.canInteractiveEdit
      ? `<button type="button" class="deck-btn sm ${el.insertTool === 'heading' ? 'primary' : ''}" data-act="insert-heading" title="Klicka var som helst på sliden för rubrik">H+ Rubrik</button><button type="button" class="deck-btn sm ${el.insertTool === 'text' ? 'primary' : ''}" data-act="insert-text" title="Klicka var som helst på sliden för text">T+ Text</button><button type="button" class="deck-btn sm" data-act="edit">Redigera</button><button type="button" class="deck-btn sm" data-act="context" title="Möteskontext, datum, tokens &amp; ögonblicksbild">📅 Kontext</button><button type="button" class="deck-btn sm ${el.showEffectsBar ? 'primary' : ''}" data-act="toggle-fx" title="Visa/dölj animationskontroller">✨ Effekter</button><button type="button" class="deck-btn sm ${el.modalKind === 'master' ? 'primary' : ''}" data-act="master">🎨 Master</button><button type="button" class="deck-btn sm" data-act="open-ai" title="Fixa slide med Gemini AI (Ctrl+J)">✦ AI</button>`
      : ''
    }
    <button type="button" class="deck-btn sm" data-act="finder" title="Infoga objekt, media, mallar eller datakällor">+ Infoga</button>
    <button type="button" class="deck-btn sm" data-act="search" title="Sök och filtrera (Ctrl+F)">🔍</button>
    <button type="button" class="deck-btn sm" data-act="qa">Q&amp;A (${slideQaCount})</button>
    <button type="button" class="deck-btn sm" data-act="send-slide" title="Skicka denna slide till Notes, Board, Mind eller Pulse">Skicka ↗</button>
    <button type="button" class="deck-btn sm" data-act="qr" title="QR-kod &amp; länk till denna presentation">QR</button>
    <button type="button" class="deck-btn sm ${!el.presenting ? 'primary' : ''}" data-act="preview-mode">Förhandsvisning</button>
    <button type="button" class="deck-btn sm ${el.presenting ? 'primary' : ''}" data-act="present">Presentera</button>
    <button type="button" class="deck-btn sm" data-act="report">Rapport</button>
    ${el.isAdmin ? `<button type="button" class="deck-btn sm" data-act="facilitate">Facilitera</button>` : ''}
   </header>
   ${el.presenting ? `<button type="button" class="deck-btn sm deck-present-exit" data-act="exit-present">Avsluta presentation (Esc)</button>` : ''}
   <main class="deck-stage-wrap ${masterDrawerHtml ? 'has-drawer' : ''}">
    <div class="deck-stage-main" tabindex="-1">
     <div class="deck-margin-nav prev${canPrevSlide ? '' : ' is-disabled'}" data-margin-nav="-1" aria-hidden="true" title="Föregående slide">‹</div>
     <div class="deck-margin-nav next${canNextSlide ? '' : ' is-disabled'}" data-margin-nav="1" aria-hidden="true" title="Nästa slide">›</div>
     ${isPastUnfrozen ? `<div class="deck-freeze-banner"><span>Mötet (${esc(ctx.meetingDate)}) har passerat — vill du frysa datum &amp; siffror som arkivkopia?</span><button type="button" class="deck-btn sm primary" data-act="freeze-now">🔒 Lås ögonblicksbild</button></div>` : ''}
     ${
      el.canInteractiveEdit && slide && el.showEffectsBar
       ? `<div class="deck-quick-bar">
          <strong>Inuti slide:</strong>
          ${DECK_REVEAL_MODES.map(r => `<button type="button" class="deck-btn sm ${slide.revealMode === r ? 'primary' : ''}" data-q-reveal="${r}">${esc(REVEAL_LABELS[r])}</button>`).join('')}
          ${slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-q-step="1">↓ Nästa (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button><button type="button" class="deck-btn sm" data-q-step="all">Alla</button><button type="button" class="deck-btn sm" data-q-step="0">0</button>` : ''}
          <span style="opacity:.4">|</span>
          <strong>Mellan slides:</strong>
          ${DECK_TRANSITIONS.map(t => `<button type="button" class="deck-btn sm ${slide.transition === t ? 'primary' : ''}" data-q-tx="${t}">${esc(TRANSITION_LABELS[t])}</button>`).join('')}
          <span style="opacity:.4">|</span>
          <button type="button" class="deck-btn sm" data-q-resize-scope title="Växla om drag-resize gäller hela presentationen eller bara denna slide">${el.resizeMode === 'slide' ? '📐 Resize: Denna slide' : '📐 Resize: Alla slides'}</button>
          ${hasOffsets ? `<button type="button" class="deck-btn sm" data-q-reset-pos>Återställ placering</button>` : ''}
         </div>`
       : ''
     }
     ${
      slide
       ? `<article class="deck-slide deck-slide-resizable layout-${esc(slide.layout)} ${animateTx} ${el.insertTool ? 'insert-armed' : ''}" style="--slide-accent:${esc(slide.accent)};--stage-w:${effectiveSize.w}px;--stage-h:${effectiveSize.h}px">
          ${showHeader ? `<header class="deck-master-header ${headerMeta.cls}" style="${esc(headerMeta.style)}"><span>${el.renderChromeTokens(m.header, slide, curIdx)}</span>${headerNum}</header>` : ''}
          <div class="deck-master-sides">
           ${m.leftZone ? `<aside class="deck-master-side ${leftMeta.cls}" style="${esc(leftMeta.style)}"><span>${el.renderChromeTokens(m.leftZone, slide, curIdx)}</span></aside>` : ''}
           <div class="deck-master-content ${contentMeta.cls}" style="${esc(contentMeta.style)}">${el.renderSlideBody(slide, curIdx)}</div>
           ${m.rightZone ? `<aside class="deck-master-side right ${rightMeta.cls}" style="${esc(rightMeta.style)}"><span>${el.renderChromeTokens(m.rightZone, slide, curIdx)}</span></aside>` : ''}
          </div>
          ${showFooter ? `<footer class="deck-master-footer ${footerMeta.cls}" style="${esc(footerMeta.style)}">${m.footer ? `<span>${el.renderChromeTokens(m.footer, slide, curIdx)}</span>` : ''}${m.showDeckTitleInFooter ? `<span class="deck-master-title-foot">${el.renderChromeTokens(el.doc.title, slide, curIdx)}</span>` : ''}${footerNum}</footer>` : ''}
          ${cornerNum}
          ${tocProgress?.items?.length ? `<nav class="deck-chapter-bar" aria-label="Agenda-översikt">${tocProgress.items.map(it => `<button type="button" class="deck-chap ${it.isCurrent ? 'on' : ''}" data-toc-jump="${esc(it.slideId)}">${it.number}. ${esc(it.title)}</button>`).join('')}</nav>` : ''}
          ${renderAutoBadgeHtml(el.doc, slide)}
          ${renderItemMetaBadgesHtml(slide.meta, {targetId: `slide:${slide.id}`, actorId: el.me?.id, compact: true, showAdd: !el.presenting})}
          ${el.renderFreeBlocksHtml(slide, curIdx)}
          ${atRevealEnd ? `<div class="deck-speaker-hint">✓ Sista objektet · → Nästa slide</div>` : ''}
          ${el.canInteractiveEdit ? `<div class="deck-stage-resize" data-stage-resize title="Dra för att ändra presentationsytans storlek"></div>` : ''}
         </article>`
       : ''
     }
     <div class="deck-controls">
      <button type="button" class="deck-btn sm" data-act="prev" ${curIdx <= 0 || (el.perms.navMode === 'follow' && !el.isAdmin) ? 'disabled' : ''}>← Föregående slide</button>
      ${slide && slide.revealMode !== 'all' ? `<button type="button" class="deck-btn sm" data-act="rev-prev">↑</button><button type="button" class="deck-btn sm" data-act="rev-next">↓ (${Math.min(slide.revealStep ?? 0, revealTotal)}/${revealTotal})</button>` : ''}
      ${(el.presenting || !el.canInteractiveEdit) && el.perms.allowReactions ? `<div class="deck-rx-bar">${RX_EMOJIS.map(em => `<button type="button" class="deck-rx-btn" data-rx="${em}" aria-label="Reagera med ${em}">${em}</button>`).join('')}</div>` : ''}
      <button type="button" class="deck-btn sm" data-act="next" ${curIdx >= slides.length - 1 || (el.perms.navMode === 'follow' && !el.isAdmin) ? 'disabled' : ''}>Nästa slide →</button>
     </div>
     ${el.isAdmin && slide?.notes && !el.presenting ? `<aside class="deck-notes"><strong>Talaranteckningar:</strong> ${esc(slide.notes)}</aside>` : ''}
    </div>
    ${masterDrawerHtml}
   </main>
   <footer class="deck-strip">
    ${slides
     .map((s, i) => {
      const thumbAuto = getSlideAutoStatus(s, el.doc)?.isAuto;
      return `<button type="button" class="deck-thumb ${s.id === slide?.id ? 'on' : ''} ${el.selectedIds.has(s.id) ? 'multi-selected' : ''} ${s.hidden ? 'is-hidden-slide' : ''}" ${el.canInteractiveEdit ? 'draggable="true"' : ''} data-goto="${esc(s.id)}"><small><span>${i + 1} · ${esc(LAYOUT_LABELS[s.layout] ?? s.layout)}</span>${thumbAuto ? `<span class="deck-thumb-pulse" title="Uppdateras automatiskt"></span>` : ''}</small><b>${esc(el.tok(s.title, s, i))}</b></button>`;
     })
     .join('')}
    ${el.canAdd && !el.presenting ? `<button type="button" class="deck-btn sm primary" data-act="slash-open" title="Öppna snabbmeny för smarta slides (/)">+ Smart slide (/)</button><button type="button" class="deck-btn sm" data-act="add-slide">+ Ny slide</button><button type="button" class="deck-btn sm" data-act="import-pptx" title="Importera slides från PowerPoint (.pptx)">Importera .pptx</button>` : ''}
    ${el.isAdmin && slides.length > 1 && !el.presenting ? `<button type="button" class="deck-btn sm" data-act="del-slide">Ta bort aktiv</button>` : ''}
   </footer>
   <div class="deck-bulk-wrap" hidden></div>
   ${el.renderModal(slide)}
  `;
}
