// Topbar, flikar, dock och hörnets QR-kort för Concept | Board (0 .innerHTML).

import {escHtml, sanitizeCssColor, sanitizeImageUrl} from '../../core/sanitize.mjs';
import {qrSvg} from '../../qr/qr.mjs';
import {createTimerToken} from '../../suite/liveWidgets.mjs';
import {resolveShareInfo} from '../../suite/share.mjs';
import {getStudioTheme, getThemePalette, resolveColorTone, THEME_PALETTE_SIZE} from '../../suite/tokens.mjs';
import {canEdit, hasScatteredItems, picksLeft, pointsLeft} from '../model.mjs';
import {isSoundEnabled, setSoundEnabled} from './audio.mjs';
import {formatClock, initials, STORE} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {icon} from './icons.mjs';
import {confirmDialog, openAdminDrawer, openExport, openInserter, openReplay, openShare} from './panels.mjs';
import {openBoardLiveArkProjection} from './syncAndHistoryController.mjs';

const esc = escHtml;

export function renderBoardStatus(el) {
 const pill = el.$('.status');
 if (!pill || !el.rt) return;
 const st = el.rt.status;
 pill.dataset.status = st;
 pill.textContent =
  st === 'open' ? `Live${el.rt.rtt ? ` · ${el.rt.rtt} ms` : ''}` : st === 'reconnecting' ? 'Återansluter…' : st === 'connecting' ? 'Ansluter…' : 'Frånkopplad';
}

export function renderBoardTimerTick(el) {
 const pill = el.$('[data-timer-pill]');
 const timer = el.doc?.settings.timer;
 if (!pill || !timer) return;
 const rem = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
 const pct = timer.duration ? Math.max(0, Math.min(100, (rem / timer.duration) * 100)) : 0;
 const timeEl = pill.querySelector('.timer-time');
 const next = formatClock(rem);
 if (timeEl && timeEl.textContent !== next) timeEl.textContent = next;
 pill.classList.toggle('urgent', rem <= 10);
 pill.style.setProperty('--pct', `${pct.toFixed(1)}%`);
}

export function renderBoardTopbar(el) {
 const bar = el.$('.topbar');
 if (!el.doc || !el.me || !el.rt || el.editingTitle) return;
 const peers = [...el.rt.peers.values()];
 const unique = new Map();
 for (const p of peers) if (!unique.has(p.id)) unique.set(p.id, p);
 const list = [...unique.values()];
 const shown = list.slice(0, 7);
 const timer = el.doc.settings.timer;
 const themePref = el.getThemePreference();
 const themeDef = getStudioTheme(themePref);
 const soundOn = isSoundEnabled();
 const roomRate = list.reduce((sum, p) => sum + (p.typingRate ?? 0), 0);
 const notesList = Object.values(el.doc.notes ?? {});
 const noteCount = notesList.filter(n => n.kind !== 'heading' && n.kind !== 'text').length;
 const secCount = Object.keys(el.doc.sections ?? {}).length;
 const voteTotal = notesList.reduce((sum, n) => sum + (n.picks?.length ?? 0), 0);
 const statsLabel = `${noteCount} kort · ${secCount} sek${voteTotal > 0 ? ` · ${voteTotal} röst` : ''}`;
 const anonView = el.isAnonymizedView();
 const lensLabels = {normal: 'Normal', heat: 'Värme', resonance: 'Resonans', owners: 'Ägare'};
 const liveArkBinding = (el.doc.projections || []).find(b => b && b.targetTool === 'ark' && !b.paused) || null;
 el.boardEl.dataset.font = el.doc.settings.font || 'consid';
 const sig = JSON.stringify([
  el.doc.title,
  el.doc.closedAt,
  el.isAdmin,
  el.following,
  el.lens,
  soundOn,
  roomRate,
  noteCount,
  secCount,
  voteTotal,
  (el.doc.history ?? []).length,
  themePref,
  el.doc.settings.font,
  el.doc.settings.anonymous,
  anonView,
  liveArkBinding?.targetRoomId || '',
  timer ? [timer.startedAt, timer.endsAt, timer.duration] : null,
  shown.map(p => [p.cid, anonView ? 'Anonym' : p.name, p.color, p.role]),
  list.length,
  el.hasAttribute('embed'),
  hasScatteredItems(el.doc, el.activeTabId),
  el.history.canUndo(),
  el.history.canRedo()
 ]);
 if (bar._sig !== sig) {
  bar._sig = sig;
  const timerHtml = timer
   ? `<div class="top-timer"><div class="timer-pill" data-timer-pill>${icon('clock', 13)}${el.isAdmin ? `<button type="button" class="timer-time timer-time-btn" data-top="timer-menu" title="Klicka för att ändra timer-tid">${formatClock(Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)))}</button><button type="button" data-top="timer-add" title="Lägg till 1 minut">+1m</button><button type="button" data-top="timer-stop" aria-label="Stoppa timer" title="Stoppa timer">${icon('square', 11)}</button>` : `<span class="timer-time">${formatClock(Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)))}</span>`}</div></div>`
   : el.isAdmin
     ? `<div class="top-timer"><button class="btn rail" data-top="timer-menu" title="Starta timer">${icon('clock', 15)}<span>Timer</span></button></div>`
     : '';
  const peopleHtml = shown
   .map(p => {
    const safeColor = anonView ? '#64748b' : sanitizeCssColor(p.color, '#64748b');
    const safeAvatar = !anonView ? sanitizeImageUrl(p.avatar) : '';
    const label = anonView ? 'Anonym' : p.name;
    return `<button class="avatar${p.cid === el.me.cid ? ' me' : ''}${el.following === p.cid ? ' following' : ''}" style="--c:${esc(safeColor)}" data-cid="${esc(p.cid)}" title="${esc(label)}${p.role === 'admin' ? ' (facilitator)' : ''}${p.cid === el.me.cid ? ' – du' : ' – klicka för att följa'}" aria-label="${esc(label)}">${safeAvatar ? `<img src="${esc(safeAvatar)}" alt="">` : esc(initials(anonView ? '?' : p.name))}${p.role === 'admin' ? `<i aria-hidden="true">${icon('starFilled', 8)}</i>` : ''}</button>`;
   })
   .join('');
  el._setNodeHtml(
   bar,
   `<div class="brand"><span class="logo" aria-hidden="true">${icon('boardMark', 19)}</span><h1 class="title" ${el.isAdmin ? 'title="Klicka för att byta namn på sessionen" tabindex="0" role="button"' : ''}><span>${esc(el.doc.title)}</span>${el.isAdmin ? `<span class="title-edit-ico" aria-hidden="true">${icon('pencil', 12)}</span>` : ''}</h1>${el.doc.closedAt ? '<span class="chip">Stängt</span>' : ''}<span class="stats-chip" title="Sammanfattning för boardet">${statsLabel}</span><span class="status" aria-live="polite"></span></div>
${timerHtml}
${roomRate > 0 ? `<span class="energy-chip${roomRate >= 6 ? ' hot' : ''}" title="Rumspuls (skrivaktivitet senaste minuten)">${icon('activity', 12)} ${roomRate}/m</span>` : ''}
<div class="people" aria-label="${list.length} deltagare">${peopleHtml}${list.length > shown.length ? `<span class="avatar more">+${list.length - shown.length}</span>` : ''}</div>
<div class="actions"><span class="suite-history-group" role="group" aria-label="Historik"><button type="button" class="suite-history-btn" data-top="undo" aria-label="Ångra (Ctrl+Z)" title="Ångra (Ctrl+Z)" ${el.history.canUndo() ? '' : 'disabled'}>${icon('undo', 14)}</button><button type="button" class="suite-history-btn" data-top="redo" aria-label="Gör om (Ctrl+Y)" title="Gör om (Ctrl+Y)" ${el.history.canRedo() ? '' : 'disabled'}>${icon('redo', 14)}</button></span><button type="button" class="suite-save-btn icon-only" data-top="save" data-save-state="saved" aria-label="Sparat" title="Sparat">${icon('check', 14)}</button><button type="button" class="btn rail${el.lens !== 'normal' ? ' on' : ' icon-only'}" data-top="lens-menu" aria-label="Perspektivlins" title="Perspektivlinser (Normal, Värme, Resonans, Ägare)">${icon('eye', 15)}${el.lens !== 'normal' ? ` ${esc(lensLabels[el.lens] || el.lens)}` : ''}</button><button type="button" class="btn rail icon-only${anonView ? ' on' : ''}" data-top="anon-menu" aria-label="Anonymt läge" title="${anonView ? 'Anonymt läge aktivt – klicka för att ändra' : 'Anonymt läge (för skärm eller alla)'}">${icon('eyeOff', 15)}</button>${hasScatteredItems(el.doc, el.activeTabId) ? `<button class="btn rail icon-only" data-top="gather" aria-label="Fösa ihop objekt" title="Fösa ihop objekt i ordning">${icon('magnet', 15)}</button>` : ''}<button class="btn rail icon-only" data-top="search" aria-label="Sök och filtrera (Ctrl+F)" title="Sök och filtrera (Ctrl+F)">${icon('search', 15)}</button><button class="btn rail icon-only" data-top="prefs" aria-label="Personliga inställningar" title="Personliga inställningar (Enter, blur, tema)">${icon('sliders', 15)}</button><button class="btn rail icon-only" data-top="sound" aria-label="${soundOn ? 'Stäng av ljud' : 'Slå på ljud'}" title="${soundOn ? 'Ljud: på' : 'Ljud: av (opt-in)'}">${icon(soundOn ? 'volume2' : 'volumeX', 15)}</button><button class="btn rail icon-only" data-top="theme" aria-label="Tema: ${esc(themeDef.label)}" title="Tema: ${esc(themeDef.label)}">${icon(themeDef.ico || 'palette', 15)}</button><button type="button" class="btn rail${liveArkBinding ? ' on' : ''}" data-top="live-ark" aria-label="${liveArkBinding ? 'Öppna synkat live-Ark' : 'Öppna som live-Ark (1:1)'}" title="${liveArkBinding ? 'Synkad 1:1 med Live-Ark — klicka för att öppna' : 'Öppna som live-Ark (synka 1:1)'}">${icon('table', 14)}<span>${liveArkBinding ? '⇄ Live-Ark' : 'Live-Ark'}</span></button><button class="btn rail icon-only" data-top="share" aria-label="Bjud in och dela" title="Bjud in och dela">${icon('share', 15)}</button>${el.isAdmin ? `<button class="btn rail icon-only" data-top="export" aria-label="Exportera rapport" title="Exportera rapport">${icon('download', 15)}</button><button class="btn primary" data-top="admin" aria-label="Facilitatorpanel">${icon('sliders', 15)} Facilitera</button>` : ''}</div>`
  );
  for (const btn of bar.querySelectorAll('[data-top]')) {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    void runBoardTopbarAction(el, btn.dataset.top);
   });
  }
 }
 el.updateSaveBtn();
 renderBoardStatus(el);
 renderBoardTimerTick(el);
}

export async function runBoardTopbarAction(el, act) {
 const bar = el.$('.topbar');
 if (act === 'undo') return el.undo();
 if (act === 'redo') return el.redo();
 if (act === 'save') return el.saveNow();
 if (act === 'gather') {
  const r = await el.op({type: 'board.gather', tabId: el.activeTabId || 'tab_main'});
  el.fit();
  if (r.ok) toast(el.boardEl, 'Objekt samlade.');
  return;
 }
 if (act === 'search') return el.openSearch();
 if (act === 'lens-menu') return el.toggleLensMenu();
 if (act === 'anon-menu') return el.toggleAnonPop();
 if (act === 'lens-info') return el.toggleLensInfoPop?.();
 if (act === 'prefs') return el.togglePrefsPop();
 if (act === 'sound') {
  setSoundEnabled(!isSoundEnabled());
  if (bar) bar._sig = null;
  return renderBoardTopbar(el);
 }
 if (act === 'replay') return openReplay(el);
 if (act === 'theme') return el.toggleThemePop();
 if (act === 'share') return openShare(el);
 if (act === 'live-ark') return openBoardLiveArkProjection(el);
 if (act === 'export') return openExport(el);
 if (act === 'admin') return openAdminDrawer(el);
 if (act === 'timer-menu') return el.toggleTimerPop();
 if (act === 'timer-add') return el.op({type: 'timer.add', seconds: 60});
 if (act === 'timer-stop') return el.op({type: 'timer.stop'});
}

export function handleBoardTopbarClick(el, e) {
 const lens = e.target.closest('[data-lens]')?.dataset.lens;
 if (lens) {
  el.lens = lens;
  return el.render();
 }
 const av = e.target.closest('.avatar[data-cid]');
 if (av) return el.follow(Number(av.dataset.cid));
 if (e.target.closest('.people')) {
  el.drawerPinned = !el.drawerOpen || !el.drawerPinned;
  if (el.drawerPinned) el.openParticipantsDrawer(true);
  else el.closeParticipantsDrawer(true);
  return;
 }
 const act = e.target.closest('[data-top]')?.dataset.top;
 if (act) return runBoardTopbarAction(el, act);
 if (e.target.closest('.title') && el.isAdmin) el.startTitleEdit();
}

export function startBoardTabEdit(el, id) {
 if (!el.isAdmin) return;
 el.editingTabId = id;
 renderBoardTabs(el);
 const inp = el.root.querySelector(`[data-tab-edit-inp="${id}"]`);
 if (!inp) return;
 inp.focus();
 inp.select();
 let finished = false;
 const finish = async save => {
  if (finished) return;
  finished = true;
  const next = inp.value.trim();
  el.editingTabId = null;
  if (save && next) await el.op({type: 'tab.rename', id, title: next});
  renderBoardTabs(el);
 };
 inp.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
   e.preventDefault();
   void finish(true);
  } else if (e.key === 'Escape') {
   e.preventDefault();
   void finish(false);
  }
 });
 inp.addEventListener('click', e => e.stopPropagation());
 inp.addEventListener('blur', () => void finish(true));
}

export function hasMergeableBoardTabContent(el) {
 if (!el.doc) return false;
 const allTabs = Array.isArray(el.doc.settings?.tabs) && el.doc.settings.tabs.length ? el.doc.settings.tabs : [{id: 'tab_main', title: 'Huvudvy'}];
 if (allTabs.length <= 1) return false;
 const targetId = allTabs[0]?.id || 'tab_main';
 for (const n of Object.values(el.doc.notes ?? {})) if ((n.tabId || 'tab_main') !== targetId) return true;
 for (const s of Object.values(el.doc.sections ?? {})) if ((s.tabId || 'tab_main') !== targetId) return true;
 for (const e of Object.values(el.doc.embeds ?? {})) if ((e.tabId || 'tab_main') !== targetId) return true;
 for (const c of Object.values(el.doc.checkins ?? {})) if ((c.tabId || 'tab_main') !== targetId) return true;
 return false;
}

export function renderBoardTabs(el) {
 const bar = el.$('.tabbar');
 if (!bar || !el.doc) return;
 const allTabs = Array.isArray(el.doc.settings?.tabs) && el.doc.settings.tabs.length ? el.doc.settings.tabs : [{id: 'tab_main', title: 'Huvudvy'}];
 const visibleTabs = allTabs.filter(t => !t.hidden || el.isAdmin || (Array.isArray(t.members) && t.members.includes(el.me?.name)));
 const tabs = visibleTabs.length ? visibleTabs : [allTabs[0]];
 if (!tabs.some(t => t.id === el.activeTabId)) el.activeTabId = tabs[0].id;
 const canMerge = el.isAdmin && hasMergeableBoardTabContent(el);
 const sig = `${tabs.map(t => `${t.id}:${t.title}:${Boolean(t.hidden)}`).join('|')}@${el.activeTabId}@${el.isAdmin}@${el.editingTabId || ''}@${canMerge}`;
 if (bar._sig === sig) return;
 bar._sig = sig;
 el._setNodeHtml(
  bar,
  tabs
   .map(t => {
    const on = t.id === el.activeTabId;
    const hidBadge = t.hidden ? `<span title="Dold för övriga lag" style="opacity:.7;margin-left:3px">${icon('eyeOff', 11)}</span>` : '';
    const visBtn =
     on && el.isAdmin && t.id !== 'tab_main'
      ? `<button type="button" class="tab-act" data-tab-act="toggle-vis" data-tab-id="${esc(t.id)}" title="${t.hidden ? 'Dold för övriga — klicka för att visa för alla' : 'Synlig för alla — klicka för att dölja för övriga'}" aria-label="Växla synlighet">${icon(t.hidden ? 'eyeOff' : 'eye', 11)}</button>`
      : '';
    const isEditingThis = el.editingTabId === t.id;
    const labelHtml = isEditingThis
     ? `<input type="text" class="tab-edit-inp" data-tab-edit-inp="${esc(t.id)}" value="${esc(t.title)}" maxlength="40" aria-label="Nytt namn på flik">`
     : `<button type="button" class="tab-btn" role="tab" aria-selected="${on}" data-tab-id="${esc(t.id)}">${on ? '<span class="tab-dot" aria-hidden="true"></span>' : ''}${esc(t.title)}${hidBadge}</button>`;
    return `<div class="tab-pill${on ? ' on' : ''}">${labelHtml}${!isEditingThis && on && el.isAdmin ? `${visBtn}<button type="button" class="tab-act" data-tab-act="rename" data-tab-id="${esc(t.id)}" title="Byt namn på flik (eller dubbelklicka)" aria-label="Byt namn på flik">${icon('pencil', 11)}</button><button type="button" class="tab-act" data-tab-act="clear" data-tab-id="${esc(t.id)}" title="Rensa flik" aria-label="Rensa flik">${icon('trash', 11)}</button>${tabs.length > 1 && t.id !== 'tab_main' ? `<button type="button" class="tab-act" data-tab-act="delete" data-tab-id="${esc(t.id)}" title="Ta bort flik" aria-label="Ta bort flik">${icon('x', 11)}</button>` : ''}` : ''}</div>`;
   })
   .join('') +
   `<button type="button" class="tab-add" data-tab-act="create" title="Skapa ny flik / grupp">${icon('plus', 12)} Ny flik</button>` +
   (canMerge
    ? `<button type="button" class="tab-add" data-tab-act="merge-all" title="Slå ihop alla gruppflikar tillbaka till Huvudvy" style="border-style:solid;color:var(--accent)">${icon('check', 12)} Merga till Huvudvy</button>`
    : '')
 );
 bar.ondblclick = e => {
  const tabBtn = e.target.closest('.tab-btn[data-tab-id]');
  if (tabBtn && el.isAdmin) {
   e.stopPropagation();
   startBoardTabEdit(el, tabBtn.dataset.tabId);
  }
 };
 bar.onclick = async e => {
  if (e.target.closest('.tab-edit-inp')) return;
  const actBtn = e.target.closest('[data-tab-act]');
  if (actBtn) {
   e.stopPropagation();
   const act = actBtn.dataset.tabAct;
   const tid = actBtn.dataset.tabId;
   if (act === 'create') {
    const nextId = `tab_${Date.now().toString(36)}`;
    const r = await el.op({type: 'tab.create', id: nextId, title: `Grupp ${allTabs.length}`});
    if (r.ok) {
     el.activeTabId = nextId;
     el.render();
     el.fit();
    }
   } else if (act === 'toggle-vis' && tid) {
    const cur = allTabs.find(t => t.id === tid);
    if (cur) await el.op({type: 'tab.visibility', id: tid, hidden: !cur.hidden});
   } else if (act === 'merge-all') {
    const ok = await confirmDialog(el, {
     title: 'Merga alla flikar till Huvudvy?',
     body: 'Allt innehåll från gruppflikarna samlas snyggt på Huvudvy så alla ser samma gemensamma tavla igen.',
     confirmLabel: 'Merga nu'
    });
    if (ok) {
     const targetId = allTabs[0]?.id || 'tab_main';
     const r = await el.op({type: 'tab.merge', targetTabId: targetId, deleteSources: true});
     if (r.ok) {
      el.activeTabId = targetId;
      el.render();
      el.fit();
      clearTimeout(el._mergeFadeTimer);
      el._mergeFadeTimer = setTimeout(() => el.queueRender(), 5100);
      toast(el.boardEl, 'Flikarna sammanslagna till Huvudvy!');
     }
    }
   } else if (act === 'rename' && tid) startBoardTabEdit(el, tid);
   else if (act === 'clear' && tid) {
    const ok = await confirmDialog(el, {
     title: 'Rensa flik?',
     body: 'Alla kort och sektioner på denna flik tas bort.',
     confirmLabel: 'Rensa flik',
     danger: true
    });
    if (ok) await el.op({type: 'tab.clear', id: tid});
   } else if (act === 'delete' && tid) {
    const ok = await confirmDialog(el, {title: 'Ta bort flik?', body: 'Fliken och dess innehåll tas bort permanent.', confirmLabel: 'Ta bort', danger: true});
    if (ok) {
     el.activeTabId = tabs.find(t => t.id !== tid)?.id || 'tab_main';
     await el.op({type: 'tab.delete', id: tid});
     el.render();
     el.fit();
    }
   }
   return;
  }
  const tabBtn = e.target.closest('[data-tab-id]');
  if (tabBtn) {
   e.stopPropagation();
   el.activeTabId = tabBtn.dataset.tabId;
   el.render();
   el.fit();
  }
 };
}

export function renderBoardDock(el) {
 const dock = el.$('.dock');
 const s = el.doc.settings;
 const assigned = s.colorMode === 'assigned' && !el.isAdmin;
 const current = el.myColor();
 const curTone = resolveColorTone(current);
 const left = s.pickMode === 'board' ? picksLeft(el.doc, el.me.id) : null;
 const ptsLeftVal = s.pickMode === 'points' ? pointsLeft(el.doc, el.me.id) : null;
 const canCreate = el.isAdmin || (s.allowMemberCreate && !s.frozen && !el.doc.closedAt);
 const paletteItems = getThemePalette(el.getThemePreference()).slice(0, THEME_PALETTE_SIZE);
 const sig = [
  current,
  curTone,
  assigned,
  left,
  ptsLeftVal,
  canCreate,
  s.pickLimit,
  s.pointBudget,
  s.pickMode,
  el.isAdmin,
  el.dockPaletteOpen,
  paletteItems.map(p => p.hex).join(',')
 ].join('|');
 if (dock._sig === sig) return;
 dock._sig = sig;
 const stars =
  left !== null && s.pickLimit > 0 && s.pickLimit <= 5
   ? `<span class="votes-stars">${icon('starFilled', 12).repeat(left)}${`<span class="dim">${icon('star', 12)}</span>`.repeat(Math.max(0, s.pickLimit - left))}</span>`
   : `<span class="votes-stars">${icon('starFilled', 12)}</span>`;
 const voteInfo =
  s.pickMode === 'board'
   ? `<span class="votes-left${left === 0 ? ' empty' : ''}" aria-live="polite" title="Klicka på stjärnan på en lapp för att rösta">${stars}<small>${left} av ${s.pickLimit} röster kvar</small></span>`
   : s.pickMode === 'section'
     ? `<span class="votes-left" title="Röstning sker per sektion">${icon('starFilled', 12)}<small>Rösta per sektion (${s.pickLimit} st)</small></span>`
     : s.pickMode === 'points'
       ? `<span class="votes-left${ptsLeftVal === 0 ? ' empty' : ''}" aria-live="polite" title="Fördela poäng direkt på lapparna">${icon('flame', 12)}<small>${ptsLeftVal} av ${s.pointBudget ?? 100} poäng kvar</small></span>`
       : '';
 const palettePop = paletteItems
  .map(
   (p, idx) =>
    `<button type="button" class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" role="menuitemradio" aria-checked="${curTone === idx}" data-color="tone:${idx}" title="${esc(p.label)}" aria-label="Färg ${esc(p.label)}"></button>`
  )
  .join('');
 el._setNodeHtml(
  dock,
  `${assigned ? `<span class="swatch big on" style="--c:${current}" title="Din tilldelade färg"></span>` : `<div class="swatches" role="radiogroup" aria-label="Färg på nya lappar">${paletteItems.map((p, idx) => `<button class="swatch tone-${idx}${curTone === idx ? ' on' : ''}" role="radio" aria-checked="${curTone === idx}" data-color="tone:${idx}" title="${esc(p.label)}" aria-label="Färg ${esc(p.label)}"></button>`).join('')}</div><div class="dock-palette-wrap"><button type="button" class="dock-palette-btn" data-dock-palette aria-expanded="${el.dockPaletteOpen ? 'true' : 'false'}" aria-label="Välj färg på ny lapp" title="Färgpalett"><span class="dock-palette-dot tone-${curTone ?? 0}" style="--c:${paletteItems[curTone ?? 0]?.hex || current}"></span>${icon('palette', 14)}</button><div class="dock-palette-pop" role="menu" aria-label="Färgpalett" ${el.dockPaletteOpen ? '' : 'hidden'}>${palettePop}</div></div>`}
<span class="dock-sep" aria-hidden="true"></span>
<div class="dock-note-wrap"><button class="btn primary" data-dock="note" ${canCreate ? '' : 'disabled'} title="Ny lapp (N) – hovra för former">${icon('stickyNote', 15)} Lapp</button><div class="dock-shape-flyout" role="menu" aria-label="Välj lappform"><button type="button" class="dock-shape-btn" data-dock-shape="rect" ${canCreate ? '' : 'disabled'}>${icon('stickyNote', 14)} Lapp</button><button type="button" class="dock-shape-btn" data-dock="ticket" ${canCreate ? '' : 'disabled'}>${icon('ticket', 14)} Ticket</button><button type="button" class="dock-shape-btn" data-dock-shape="cloud" ${canCreate ? '' : 'disabled'}>${icon('cloud', 14)} Moln</button><button type="button" class="dock-shape-btn" data-dock-shape="diamond" ${canCreate ? '' : 'disabled'}>${icon('diamond', 14)} Romb</button><button type="button" class="dock-shape-btn" data-dock="timer-card" ${canCreate ? '' : 'disabled'}>${icon('clock', 14)} Timer</button><button type="button" class="dock-shape-btn" data-dock="qr" ${canCreate ? '' : 'disabled'}>${icon('qrCode', 14)} QR-kod</button></div></div>
<div class="dock-note-wrap"><button class="btn rail" data-dock="text" ${canCreate ? '' : 'disabled'} title="Ny text (X) – hovra för Rubrik">${icon('typeText', 15)}<span class="btn-label-extra"> Text</span></button><div class="dock-shape-flyout" role="menu" aria-label="Texttyp"><button type="button" class="dock-shape-btn" data-dock="text" ${canCreate ? '' : 'disabled'}>${icon('typeText', 14)} Text</button><button type="button" class="dock-shape-btn" data-dock="heading" ${canCreate ? '' : 'disabled'}>${icon('heading', 14)} Rubrik</button></div></div>
<button class="btn rail" data-dock="table" ${canCreate ? '' : 'disabled'} title="Ny tabell">📊<span class="btn-label-extra"> Tabell</span></button>
<button class="btn rail" data-dock="checklist" ${canCreate ? '' : 'disabled'} title="Ny checklista">☑<span class="btn-label-extra"> Checklista</span></button>
${el.isAdmin ? `<button class="btn rail" data-dock="section" title="Ny sektion">${icon('layoutSection', 15)}<span class="btn-label-extra"> Sektion</span></button>` : ''}
${el.hasAnyInsertable() ? `<button class="btn rail" data-dock="insert" ${canCreate ? '' : 'disabled'} title="Infoga verktyg eller data (/)">+ Infoga</button>` : ''}
<button type="button" class="btn rail icon-only dock-fit-btn" data-dock="fit" aria-label="Visa allt" title="Visa allt">${icon('maximize', 15)}</button>
${voteInfo ? `<span class="dock-sep" aria-hidden="true"></span>${voteInfo}` : ''}`
 );
 if (!el._dockPaletteOutsideBound && el.boardEl) {
  el._dockPaletteOutsideBound = true;
  el.boardEl.addEventListener('pointerdown', e => {
   if (el.dockPaletteOpen && !e.target.closest('.dock-palette-wrap')) {
    el.dockPaletteOpen = false;
    renderBoardDock(el);
   }
  });
 }
 dock.onclick = e => {
  if (e.target.closest('[data-dock-palette]')) {
   el.dockPaletteOpen = !el.dockPaletteOpen;
   return renderBoardDock(el);
  }
  const color = e.target.closest('[data-color]')?.dataset.color;
  if (color) {
   STORE.setItem('emergens.board.color', color);
   el.dockPaletteOpen = false;
   dock._sig = null;
   renderBoardDock(el);
   if (el.selectedIds.size > 1) {
    for (const sid of el.selectedIds) {
     const sn = el.doc?.notes[sid];
     if (sn && canEdit(el.doc, sn, el.me).ok) el.op({type: 'note.update', id: sid, patch: {color}});
    }
   } else if (el.selected && canEdit(el.doc, el.doc.notes[el.selected], el.me).ok) el.op({type: 'note.update', id: el.selected, patch: {color}});
   return;
  }
  const shape = e.target.closest('[data-dock-shape]')?.dataset.dockShape;
  if (shape) return el.createNote({shape});
  const act = e.target.closest('[data-dock]')?.dataset.dock;
  if (act === 'note') el.createNote();
  if (act === 'ticket') el.createNote({kind: 'ticket'});
  if (act === 'heading') el.createNote({kind: 'heading'});
  if (act === 'text') el.createNote({kind: 'text'});
  if (act === 'table') el.createNote({kind: 'table', edit: false});
  if (act === 'checklist') el.createNote({kind: 'checklist', edit: false});
  if (act === 'timer-card') el.createNote({kind: 'note', w: 260, h: 154, text: createTimerToken('5m'), edit: false});
  if (act === 'qr') el.createNote({kind: 'qr', edit: false});
  if (act === 'section') el.createSection();
  if (act === 'insert') openInserter(el);
  if (act === 'fit') el.fit();
 };
}

export function renderBoardQr(el) {
 const box = el.$('.qr-corner');
 if (!box) return;
 const activeTab = el.activeTabId || 'tab_main';
 const hasQrCard = Object.values(el.doc?.notes ?? {}).some(n => n.kind === 'qr' && (n.tabId || 'tab_main') === activeTab);
 const pinned = el.getQrPinned();
 box.dataset.pinned = pinned ? 'true' : 'false';
 box.dataset.backdrop = el.getQrBackdrop();
 if (el.isLocalQrVisible() || hasQrCard || (!pinned && el.hasAttribute('no-qr')) || !el.doc || (!pinned && STORE.getItem('emergens.board.qr.hidden') === '1')) {
  box.hidden = true;
  return;
 }
 box.hidden = false;
 if (box._done) return;
 box._done = true;
 const fallback = resolveShareInfo({
  roomId: el.boardId,
  tool: 'whiteboard',
  server: el.server,
  shareUrl: el.getAttribute('share-url') || '',
  code: el.getAttribute('room-code') || ''
 });
 const url = el.meta?.joinUrl || fallback.joinUrl;
 const code = el.meta?.code || fallback.code;
 const host = url.replace(/^https?:\/\//, '').replace(/\/(b|tools)\/.*$/, '');
 el._setNodeHtml(
  box,
  `<button class="qr" aria-label="Visa QR-kod i stort">${qrSvg(url)}</button><div class="qr-text"><small>Gå med på</small><b>${esc(host)}/j/</b><b class="code">${esc(code)}</b></div><button class="mini close" aria-label="Dölj QR-kod">${icon('x', 13)}</button>`
 );
 box.querySelector('.qr').onclick = () => openShare(el);
 box.querySelector('.close').onclick = () => {
  STORE.setItem('emergens.board.qr.pinned', '0');
  STORE.setItem('emergens.board.qr.hidden', '1');
  box.dataset.pinned = 'false';
  box.hidden = true;
 };
}
