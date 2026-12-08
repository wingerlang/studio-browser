// Vattenmärke, sektioner, kluster, check-ins och tidskapsel för Concept | Board (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {getThemePalette, resolveColorTone, THEME_PALETTE_SIZE} from '../../suite/tokens.mjs';
import {newId, picksLeft} from '../model.mjs';
import {applyToneClass, initials} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {icon} from './icons.mjs';
import {confirmDialog} from './panels.mjs';

const esc = escHtml;

export function renderBoardWatermark(el) {
 const node = el.$('.watermark');
 if (!node) return;
 const attr = el.getAttribute('watermark');
 const wm = el.doc?.settings.watermark ?? (attr ? {preset: 'none', text: attr, style: 'center', opacity: 0.08} : null);
 if (!wm || (wm.preset === 'none' && !wm.text && !wm.imageUrl)) {
  node.hidden = true;
  node._sig = '';
  return;
 }
 node.hidden = false;
 const sig = `${wm.preset ?? 'none'}|${wm.text ?? ''}|${wm.imageUrl ?? ''}|${wm.style ?? 'center'}|${wm.opacity ?? 0.08}`;
 if (node._sig === sig) return;
 node._sig = sig;
 node.dataset.style = wm.style ?? 'center';
 node.style.setProperty('--wm-op', String(wm.opacity ?? 0.08));
 if (wm.preset === 'consid') {
  el._setNodeHtml(
   node,
   `<div class="wm-svg" aria-hidden="true"><svg viewBox="0 0 280 64" width="320" height="74" fill="currentColor"><text x="50%" y="46" text-anchor="middle" font-family="'Consid Sans', sans-serif" font-weight="800" font-size="44" letter-spacing="6">CONSID</text></svg>${wm.text ? `<span style="display:block;font-size:14px;letter-spacing:2px;margin-top:4px">${esc(wm.text)}</span>` : ''}</div>`
  );
 } else if (wm.imageUrl) {
  el._setNodeHtml(
   node,
   `<img class="wm-img" src="${esc(wm.imageUrl)}" alt="">${wm.text ? `<span style="display:block;font-size:14px;margin-top:6px">${esc(wm.text)}</span>` : ''}`
  );
 } else {
  el._setNodeHtml(node, `<span>${esc(wm.text)}</span>`);
 }
}

export function renderBoardSections(el) {
 const layer = el.$('.sections');
 const seen = new Set();
 const d = el.localDrag;
 for (const s of Object.values(el.doc.sections)) {
  if ((s.tabId || 'tab_main') !== (el.activeTabId || 'tab_main')) continue;
  seen.add(s.id);
  let node = el.sectionEls.get(s.id);
  if (!node) {
   node = document.createElement('section');
   node.className = 'section';
   node.dataset.id = s.id;
   layer.append(node);
   el.sectionEls.set(s.id, node);
  }
  const live = d && d.id === s.id && (d.kind === 'section' || d.kind === 'section-resize') ? d : null;
  const remote = !live ? el.remoteDrags.get(s.id) : null;
  const x = live?.kind === 'section' ? live.x : remote ? remote.x : s.x;
  const y = live?.kind === 'section' ? live.y : remote ? remote.y : s.y;
  const w = live?.kind === 'section-resize' ? live.w : s.w;
  const h = live?.kind === 'section-resize' ? live.h : s.h;
  node.style.transform = `translate(${x}px, ${y}px)`;
  node.style.width = `${w}px`;
  node.style.height = `${h}px`;
  applyToneClass(node, s.color);
  node.classList.toggle('dragging', Boolean((live?.kind === 'section' && live.moved) || remote));
  const isTarget = el.activeSectionId === s.id;
  node.classList.toggle('active-target', isTarget);
  node.setAttribute('aria-current', isTarget ? 'true' : 'false');
  const mergedFresh = Boolean(s.mergedAt && Date.now() - s.mergedAt < 5000);
  node.classList.toggle('is-merged-origin', Boolean(s.mergedFromTab));
  node.classList.toggle('is-merged-fresh', mergedFresh);
  if (el.editingSection === s.id) continue;
  const left = el.doc.settings.pickMode === 'section' ? picksLeft(el.doc, el.me.id, s.id) : null;
  const cards = el.sectionCardOrder(s.id);
  const stacked = cards.length >= 2 && el.isSectionStacked(s);
  const deckIdx = stacked ? (el.sectionDeckIndex.get(s.id) ?? 0) % cards.length : 0;
  const sig = `${s.title}|${s.hint}|${s.locked}|${left}|${el.isAdmin}|${s.pickLimit}|${s.mergedFromTab || ''}|${mergedFresh}|${cards.length}|${stacked}|${deckIdx}|${s.overLimit ? '1' : '0'}|${s.limitBadge || ''}`;
  if (node._sig !== sig) {
   node._sig = sig;
   const limitPill = s.overLimit
    ? `<span class="sec-limit-badge" title="${esc(s.limitBadge || 'Över gräns')}">⚠ ${esc(s.limitBadge || 'Över gräns')}</span>`
    : '';
   const stackBtn =
    cards.length >= 2
     ? `<button type="button" class="sec-stack-btn${stacked ? ' on' : ''}" data-sact="toggle-stack" title="${stacked ? 'Sprid ut kortleken tillbaka på sina platser' : 'Vik ihop sektionens kort som en blädderbar kortlek'}">${icon('layers', 12)} ${stacked ? `Sprid ut (${cards.length})` : `Kortlek (${cards.length})`}</button>`
     : '';
   const deckBar = stacked
    ? `<div class="section-deck-bar" role="group" aria-label="Kortlek i sektionen"><button type="button" class="btn sm" data-deck="prev" aria-label="Föregående kort">◀</button><span class="section-deck-count">${deckIdx + 1} / ${cards.length}</span><button type="button" class="btn sm" data-deck="next" aria-label="Nästa kort">▶</button><button type="button" class="btn sm" data-deck="expand" style="margin-left:auto">${icon('maximize', 12)} Sprid ut</button></div>`
    : '';
   el._setNodeHtml(
    node,
    `<header class="section-header"><div class="section-head">${el.isAdmin ? `<span class="section-grip" title="Dra för att flytta sektionen">${icon('gripVertical', 15)}</span>` : ''}<h3 class="section-title"><span class="section-title-text">${esc(s.title)}</span>${s.locked ? `<span class="lock-ico" title="Låst" aria-label="Låst">${icon('lock', 13)}</span>` : ''}</h3>${limitPill}${s.mergedFromTab ? `<span class="merge-origin-pill" title="Sammanslagen från fliken ${esc(s.mergedFromTab)}">Från ${esc(s.mergedFromTab)}</span>` : ''}${stackBtn}${left !== null ? `<span class="chip" title="Röster kvar i den här sektionen">${icon('starFilled', 11)} ${left} kvar</span>` : ''}${el.isAdmin ? `<button class="mini" data-sact="menu" aria-label="Sektionsmeny">${icon('moreHorizontal', 15)}</button>` : ''}</div>${s.hint ? `<p class="section-hint">${esc(s.hint)}</p>` : ''}</header>${deckBar}${el.isAdmin ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`
   );
   node.querySelector('[data-sact="menu"]')?.addEventListener('click', e => openBoardSectionMenu(el, s.id, e.currentTarget));
   node.querySelector('[data-sact="toggle-stack"]')?.addEventListener('click', e => {
    e.stopPropagation();
    el.toggleSectionStack(s.id);
   });
   node.querySelector('[data-deck="prev"]')?.addEventListener('click', e => {
    e.stopPropagation();
    el.stepSectionDeck(s.id, -1);
   });
   node.querySelector('[data-deck="next"]')?.addEventListener('click', e => {
    e.stopPropagation();
    el.stepSectionDeck(s.id, 1);
   });
   node.querySelector('[data-deck="expand"]')?.addEventListener('click', e => {
    e.stopPropagation();
    el.toggleSectionStack(s.id);
   });
  }
 }
 for (const [id, node] of el.sectionEls) {
  if (!seen.has(id)) {
   node.remove();
   el.sectionEls.delete(id);
  }
 }
}

export function openBoardSectionMenu(el, id, btn) {
 const s = el.doc.sections[id];
 el.closePopover();
 const pop = document.createElement('div');
 pop.className = 'popover section-pop';
 const renderPop = () => {
  const sec = el.doc.sections[id];
  if (!sec) return;
  const curLimit = sec.pickLimit;
  el._setNodeHtml(
   pop,
   `<button type="button" data-s="rename">${icon('pencil', 14)} Byt namn</button>
<button type="button" data-s="hint">${icon('typeText', 14)} Redigera beskrivning</button>
<button type="button" data-s="lock">${icon(sec.locked ? 'unlock' : 'lock', 14)} ${sec.locked ? 'Lås upp' : 'Lås sektionen'}</button>
<div class="pop-row">
 <span>Röster här</span>
 <div class="stepper">
  <button type="button" data-s="pick-dec" aria-label="Minska röster">−</button>
  <span>${curLimit == null ? `Std (${el.doc.settings.pickLimit})` : curLimit}</span>
  <button type="button" data-s="pick-inc" aria-label="Öka röster">+</button>
  ${curLimit != null ? '<button type="button" data-s="pick-reset" title="Använd boardets standard">Std</button>' : ''}
 </div>
</div>
<div class="pop-row col">
 <span>Layout i sektionen</span>
 <div class="layout-seg" role="radiogroup" aria-label="Sektionslayout">
  <button type="button" data-s="layout-free" class="${(sec.layout ?? 'free') === 'free' ? 'on' : ''}">Fritt</button>
  <button type="button" data-s="layout-grid" class="${sec.layout === 'grid' ? 'on' : ''}">Auto-fit</button>
  <button type="button" data-s="layout-compact" class="${sec.layout === 'compact' ? 'on' : ''}">Överlapp</button>
 </div>
</div>
<button type="button" data-s="autogrow">${icon('layers', 14)} Autoväx: <b>${sec.autoGrow ? 'På' : 'Av'}</b></button>
${el.sectionCardOrder(id).length >= 2 ? `<button type="button" data-s="stack">${icon('layers', 14)} ${el.isSectionStacked(sec) ? 'Sprid ut kortlek' : 'Vik ihop som kortlek'}</button>` : ''}
<div class="pop-row col">
 <span>Sektionsfärg</span>
 <div class="sec-color-row">${getThemePalette(el.getThemePreference())
  .slice(0, THEME_PALETTE_SIZE)
  .map(
   (p, idx) =>
    `<button type="button" class="swatch tone-${idx}${resolveColorTone(sec.color) === idx ? ' on' : ''}" data-sec-tone="tone:${idx}" title="${esc(p.label)}" aria-label="Sektionsfärg ${esc(p.label)}"></button>`
  )
  .join('')}</div>
</div>
<button type="button" data-s="magnet">${icon('magnet', 14)} Gruppera liknande lappar</button>
<button type="button" data-s="note">${icon('pin', 14)} Lägg instruktionslapp</button>
<button type="button" data-s="delete" class="danger">${icon('trash', 14)} Ta bort sektionen</button>`
  );
 };
 renderPop();
 btn.closest('.section').append(pop);
 el.openPop = pop;
 pop.addEventListener('click', async e => {
  const tgt = e.target instanceof Element ? e.target : null;
  const secTone = /** @type {HTMLElement | null} */ (tgt?.closest('[data-sec-tone]'))?.dataset.secTone;
  if (secTone) {
   await el.op({type: 'section.update', id, patch: {color: secTone}});
   return renderPop();
  }
  const act = /** @type {HTMLElement | null} */ (tgt?.closest('[data-s]'))?.dataset.s;
  if (!act) return;
  const sec = el.doc.sections[id];
  if (!sec) return el.closePopover();
  if (act === 'pick-dec' || act === 'pick-inc' || act === 'pick-reset') {
   const base = sec.pickLimit ?? el.doc.settings.pickLimit;
   const nextLimit = act === 'pick-reset' ? null : Math.max(0, Math.min(99, base + (act === 'pick-inc' ? 1 : -1)));
   await el.op({type: 'section.update', id, patch: {pickLimit: nextLimit}});
   if (nextLimit !== null && el.doc.settings.pickMode !== 'section') await el.op({type: 'board.settings', patch: {pickMode: 'section'}});
   return renderPop();
  }
  if (act === 'layout-free' || act === 'layout-grid' || act === 'layout-compact') {
   await el.op({type: 'section.update', id, patch: {layout: act.slice(7)}});
   return renderPop();
  }
  if (act === 'autogrow') {
   await el.op({type: 'section.update', id, patch: {autoGrow: !sec.autoGrow}});
   return renderPop();
  }
  el.closePopover();
  if (act === 'rename') el.startSectionEdit(id, 'title');
  if (act === 'hint') el.startSectionEdit(id, 'hint');
  if (act === 'lock') el.op({type: 'section.update', id, patch: {locked: !s.locked}});
  if (act === 'stack') el.toggleSectionStack(id);
  if (act === 'magnet') {
   el.op({type: 'magnet.run', sectionId: id}).then(r => {
    if (!r.ok) return;
    const groups = (el.doc?.clusters ?? []).filter(c => c.label !== 'Övrigt');
    toast(el.boardEl, groups.length ? `Grupperade lapparna i ${groups.length} teman.` : 'Hittade inga tydliga teman här än.');
   });
  }
  if (act === 'note')
   el.op({type: 'note.create', id: newId('n'), text: 'Instruktion: ', x: s.x + 20, y: s.y + 70, w: 260, h: 110, color: '#ffffff', pinned: true});
  if (act === 'delete') {
   const ok = await confirmDialog(el, {
    title: `Ta bort ”${s.title}”?`,
    body: 'Lapparna inuti sektionen ligger kvar på boardet.',
    confirmLabel: 'Ta bort sektionen',
    danger: true
   });
   if (ok) el.op({type: 'section.delete', id});
  }
 });
 setTimeout(() => document.addEventListener('pointerdown', el.closePopover, {once: true}), 0);
}

export function renderBoardClusters(el) {
 const layer = el.$('.clusters');
 const secDrag = el.localDrag?.kind === 'section' && el.localDrag.moved ? el.localDrag : null;
 const sig = JSON.stringify([
  el.doc.clusters.map(c => [c.id, c.label, c.x, c.y, c.noteIds.length]),
  secDrag ? [secDrag.id, secDrag.x - secDrag.ox, secDrag.y - secDrag.oy] : null
 ]);
 if (layer._sig === sig) return;
 layer._sig = sig;
 const dx = secDrag ? secDrag.x - secDrag.ox : 0;
 const dy = secDrag ? secDrag.y - secDrag.oy : 0;
 el._setNodeHtml(
  layer,
  el.doc.clusters
   .filter(c => c.noteIds.length)
   .map(c => {
    const follows = secDrag && c.noteIds.some(nid => el.doc.notes[nid]?.sectionId === secDrag.id);
    return `<div class="cluster-label" style="transform:translate(${c.x + (follows ? dx : 0)}px, ${c.y + (follows ? dy : 0)}px)">${icon('magnet', 13)} ${esc(c.label)} <b>${c.noteIds.length}</b></div>`;
   })
   .join('')
 );
}

export function renderBoardCheckins(el) {
 const layer = el.$('.checkins');
 if (!layer) return;
 const seen = new Set();
 for (const c of Object.values(el.doc?.checkins ?? {})) {
  if ((c.tabId || 'tab_main') !== (el.activeTabId || 'tab_main')) continue;
  seen.add(c.id);
  let box = el.checkinEls.get(c.id);
  if (!box) {
   box = document.createElement('section');
   box.className = 'checkin-box';
   box.dataset.checkin = c.id;
   layer.append(box);
   el.checkinEls.set(c.id, box);
  }
  const live = el.localDrag?.kind === 'checkin' && el.localDrag.id === c.id ? el.localDrag : null;
  const liveRes = el.localDrag?.kind === 'checkin-resize' && el.localDrag.id === c.id ? el.localDrag : null;
  const remote = !live ? el.remoteDrags.get(c.id) : null;
  box.style.transform = `translate(${live ? live.x : remote ? remote.x : c.x}px, ${live ? live.y : remote ? remote.y : c.y}px)`;
  box.style.width = `${liveRes ? liveRes.w : c.w}px`;
  box.style.height = `${liveRes ? liveRes.h : c.h}px`;
  const anon = el.isAnonymizedView();
  const sig = JSON.stringify([c, el.isAdmin, anon]);
  if (box._sig === sig) continue;
  box._sig = sig;
  const marks = Object.entries(c.marks ?? {})
   .map(
    ([, m]) =>
     `<span class="checkin-mark" style="left:${Math.round((m.nx ?? 0.5) * 100)}%;top:${Math.round((m.ny ?? 0.5) * 100)}%;background:${esc(anon ? '#64748b' : m.color || '#2563eb')}" title="${esc(anon ? 'Anonym' : m.name)}">${esc(initials(anon ? '?' : m.name))}</span>`
   )
   .join('');
  el._setNodeHtml(
   box,
   `<div class="checkin-head"><span>${icon(c.kind === 'matrix' ? 'compass' : 'activity', 14)} ${esc(c.title)}</span>${el.isAdmin ? `<button type="button" class="mini" data-chk-del="${c.id}" aria-label="Ta bort check-in">${icon('trash', 12)}</button>` : ''}</div>
<div class="checkin-pad ${c.kind === 'matrix' ? 'matrix' : 'scale'}" data-chk-pad="${c.id}" role="button" tabindex="0" aria-label="Klicka för att placera din markör">
 <span class="checkin-axis" style="left:6px;bottom:4px">${esc(c.leftLabel || 'Skala')}</span>
 <span class="checkin-axis" style="right:6px;bottom:4px">${esc(c.rightLabel || '')}</span>
 ${c.kind === 'matrix' && c.topLabel ? `<span class="checkin-axis" style="left:6px;top:4px">${esc(c.topLabel)}</span>` : ''}
 ${marks}
</div>${el.isAdmin ? '<div class="resize" aria-hidden="true"></div><div class="resize-e" aria-hidden="true"></div><div class="resize-s" aria-hidden="true"></div>' : ''}`
  );
  box.querySelector('[data-chk-del]')?.addEventListener('click', () => el.op({type: 'checkin.delete', id: c.id}));
  box.querySelector('[data-chk-pad]')?.addEventListener('click', e => {
   const r = e.currentTarget.getBoundingClientRect();
   const rx = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / Math.max(1, r.width)));
   const ry = c.kind === 'matrix' ? Math.max(0.05, Math.min(0.95, (e.clientY - r.top) / Math.max(1, r.height))) : 0.5;
   el.op({type: 'checkin.move', id: c.id, nx: rx, ny: ry});
  });
 }
 for (const [id, node] of el.checkinEls) {
  if (!seen.has(id)) {
   node.remove();
   el.checkinEls.delete(id);
  }
 }
}

export function renderBoardCapsule(el) {
 const card = el.$('.capsule-card');
 if (!card) return;
 const cap = el.doc?.capsule;
 if (!cap) {
  card.hidden = true;
  return;
 }
 card.hidden = false;
 const sig = JSON.stringify([cap, el.isAdmin]);
 if (card._sig === sig) return;
 card._sig = sig;
 el._setNodeHtml(
  card,
  `<div class="checkin-head"><span>${icon('archive', 14)} ${esc(cap.sourceTitle || 'Tidskapsel')}</span>${cap.opened ? `<span class="chip">${cap.items.filter(i => i.status === 'done').length}/${cap.items.length} klara</span>` : `<span class="chip">Förseglad</span>`}</div>
${cap.opened ? `<div class="comment-list">${cap.items.map(it => `<label class="capsule-item${it.status === 'done' ? ' done' : ''}"><input type="checkbox" data-cap-item="${esc(it.id)}" ${it.status === 'done' ? 'checked' : ''}><span style="flex:1">${esc(it.text)}</span>${el.isAdmin && it.status !== 'moved' ? `<button type="button" class="mini" data-cap-move="${esc(it.id)}" title="Lägg på boardet">${icon('arrowRight', 12)}</button>` : ''}</label>`).join('')}</div>` : `<p class="muted small">Tidskapseln från förra mötet väntar på att öppnas.</p>${el.isAdmin ? `<button type="button" class="btn primary sm" data-cap-open>Öppna tidskapsel (${cap.items.length} punkter)</button>` : ''}`}`
 );
 card.querySelector('[data-cap-open]')?.addEventListener('click', () => el.op({type: 'capsule.open'}));
 card
  .querySelectorAll('[data-cap-item]')
  .forEach(cb => cb.addEventListener('change', () => el.op({type: 'capsule.item', itemId: cb.dataset.capItem, status: cb.checked ? 'done' : 'open'})));
 card
  .querySelectorAll('[data-cap-move]')
  .forEach(btn => btn.addEventListener('click', () => el.op({type: 'capsule.item', itemId: btn.dataset.capMove, status: 'moved'})));
}
