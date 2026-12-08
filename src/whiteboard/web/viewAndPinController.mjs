// Vy, zoom, tema, skärmnålar och följ-läge för Concept | Board (0 .innerHTML).

import {applyStudioTheme, getStudioTheme, normalizeStudioThemeId, renderThemeBackdrop} from '../../suite/tokens.mjs';
import {isEmbeddedBoardHost, STORE} from './boardConstants.mjs';
import {toast} from './fx.mjs';
import {collectParticipants} from './participantsDrawer.mjs';

export function setBoardLocalScreenAnonymous(el, enabled) {
 el.localScreenAnonymous = Boolean(enabled);
 STORE.setItem('emergens.board.anonScreen', el.localScreenAnonymous ? '1' : '0');
 const topbar = el.$?.('.topbar');
 if (topbar) topbar._sig = null;
 const drawer = el.$?.('.people-drawer');
 if (drawer) drawer._sig = null;
 el.queueRender();
 if (el.cursorEls) el.updateCursors({});
}

export function getBoardParticipantsList(el) {
 if (!el.doc) return [];
 const key = `${el.doc.seq}|${el.rt?.peers?.size ?? 0}|${el.isAnonymizedView()}`;
 if (el._participantsKey !== key) {
  el._participantsKey = key;
  el._participantsCache = collectParticipants(el.doc, el.rt?.peers, el.me);
 }
 return el._participantsCache;
}

export function setBoardTheme(el, pref) {
 const normalized = normalizeStudioThemeId(pref);
 el.localThemeOverride = normalized;
 STORE.setItem('emergens.studio.theme', normalized);
 STORE.setItem('emergens.board.theme', normalized);
 el.applyTheme({force: true});
 el.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
 if (el.isAdmin && el.doc) void el.op({type: 'board.settings', patch: {theme: normalized}});
 const topbar = el.$?.('.topbar');
 if (topbar) topbar._sig = null;
 const dock = el.$?.('.dock');
 if (dock) dock._sig = null;
 el.renderTopbar();
 el.renderTabs();
 el.renderDock();
 if (el.isConnected && el.doc?.notes) el.queueRender?.();
}

export function applyBoardTheme(el, {force = false} = {}) {
 const resolved = el.getThemePreference();
 el._personCardCtrl?.setThemeMode?.(getStudioTheme(resolved).mode === 'light' ? 'light' : 'dark');
 if (!force && el._appliedThemeId === resolved) return;
 el._appliedThemeId = resolved;
 applyStudioTheme(el, resolved);
 if (el.boardEl) applyStudioTheme(el.boardEl, resolved);
 if (el.docBarEl) applyStudioTheme(el.docBarEl, resolved);
 if (!isEmbeddedBoardHost(el) && globalThis.document?.documentElement) applyStudioTheme(document.documentElement, resolved);
 const backdrop = el.$?.('.theme-backdrop');
 if (backdrop) el._setNodeHtml(backdrop, renderThemeBackdrop(resolved));
 const snow = el.$?.('.snow-layer');
 if (snow) {
  if (resolved === 'christmas') {
   snow.hidden = false;
   if (!snow.childElementCount) {
    el._setNodeHtml(
     snow,
     Array.from({length: 22}, (_, i) => {
      const left = ((i * 37) % 100).toFixed(1);
      const sz = 2 + (i % 3);
      const dur = 10 + (i % 7) * 2;
      const del = -((i * 1.7) % 14).toFixed(1);
      const drift = ((i % 2 ? 1 : -1) * (15 + (i % 4) * 12)).toFixed(0);
      return `<i class="flake" style="left:${left}%;--sz:${sz}px;--dur:${dur}s;--del:${del}s;--drift:${drift}px"></i>`;
     }).join('')
    );
   }
  } else snow.hidden = true;
 }
}

export function loadLocalBoardDevicePins(el) {
 el.localScreenPins = new Map();
 try {
  const rawPins = JSON.parse(STORE.getItem(el.localScreenPinKey()) || '{}');
  if (rawPins && typeof rawPins === 'object') {
   for (const [id, box] of Object.entries(rawPins)) {
    if (box && typeof box === 'object' && Number.isFinite(Number(box.x)) && Number.isFinite(Number(box.y))) {
     el.localScreenPins.set(id, {
      x: Math.round(Number(box.x)),
      y: Math.round(Number(box.y)),
      w: Math.max(120, Math.round(Number(box.w) || 200)),
      h: Math.max(60, Math.round(Number(box.h) || 150))
     });
    }
   }
  }
 } catch {
  // ignoreras
 }
 el.localQr = null;
 try {
  const rawQr = JSON.parse(STORE.getItem(el.localQrKey()) || 'null');
  if (rawQr && typeof rawQr === 'object' && Number.isFinite(Number(rawQr.x)) && Number.isFinite(Number(rawQr.y))) {
   el.localQr = {
    x: Math.round(Number(rawQr.x)),
    y: Math.round(Number(rawQr.y)),
    w: Math.max(140, Math.round(Number(rawQr.w) || 210)),
    h: Math.max(160, Math.round(Number(rawQr.h) || 250))
   };
  }
 } catch {
  // ignoreras
 }
}

export function saveLocalBoardScreenPins(el) {
 try {
  if (el.localScreenPins.size) STORE.setItem(el.localScreenPinKey(), JSON.stringify(Object.fromEntries(el.localScreenPins)));
  else STORE.removeItem(el.localScreenPinKey());
 } catch {
  // ignoreras
 }
}

export function saveLocalBoardQr(el) {
 try {
  if (el.localQr) STORE.setItem(el.localQrKey(), JSON.stringify(el.localQr));
  else STORE.removeItem(el.localQrKey());
 } catch {
  // ignoreras
 }
}

export function toggleBoardScreenPin(el, id) {
 const note = el.doc?.notes?.[id];
 if (!note || note.masked) return;
 const vpW = el.viewport?.clientWidth || 1200;
 const vpH = el.viewport?.clientHeight || 800;
 if (el.localScreenPins.has(id)) {
  el.localScreenPins.delete(id);
  el.saveLocalScreenPins();
  toast(el.boardEl, 'Lossad från din skärm.');
 } else {
  const scr = el.worldToScreen(note.x, note.y);
  const w = Math.max(140, Math.round(note.w || 200));
  const h = Math.max(80, Math.round(note.h || 150));
  el.localScreenPins.set(id, {
   x: Math.max(12, Math.min(Math.max(12, vpW - w - 12), Math.round(scr.x))),
   y: Math.max(64, Math.min(Math.max(64, vpH - h - 12), Math.round(scr.y))),
   w,
   h
  });
  el.saveLocalScreenPins();
  toast(el.boardEl, 'Fäst på din skärm – påverkar inte andra deltagare.');
 }
 el.render();
}

export function toggleBoardQrCard(el, show) {
 if (show) {
  const vpW = el.viewport?.clientWidth || 1200;
  const vpH = el.viewport?.clientHeight || 800;
  const w = 210;
  const h = 250;
  el.localQr = !el.localQr
   ? {x: Math.max(14, vpW - w - 16), y: Math.max(70, vpH - h - 22), w, h}
   : {
      ...el.localQr,
      x: Math.max(8, Math.min(Math.max(8, vpW - el.localQr.w - 8), el.localQr.x)),
      y: Math.max(60, Math.min(Math.max(60, vpH - el.localQr.h - 8), el.localQr.y))
     };
  el.saveLocalQr();
  el.setQrPinned(false);
 } else {
  el.localQr = null;
  el.saveLocalQr();
  el.setQrPinned(false);
 }
 el.render();
}

export function stepBoardSmoothZoom(el, ts) {
 el._zoomAnimRaf = 0;
 const t = el._zoomTarget;
 if (!t) return;
 el.markZooming();
 const dt = Math.min(50, Math.max(4, ts - (el._zoomLastTs || ts)));
 el._zoomLastTs = ts;
 const curLog = Math.log(el.view.z);
 const diff = Math.log(t.z) - curLog;
 const done = Math.abs(diff) < 0.0008;
 const nextZ = done ? t.z : Math.exp(curLog + diff * (1 - Math.exp(-dt / 85)));
 el.view.z = nextZ;
 el.view.x = t.sx - t.wx * nextZ;
 el.view.y = t.sy - t.wy * nextZ;
 el.applyView(false);
 if (done) {
  el._zoomTarget = null;
  el._zoomLastTs = 0;
 } else el._zoomAnimRaf = requestAnimationFrame(nextTs => el.stepSmoothZoom(nextTs));
}

export function applyBoardView(el, animate = false) {
 if (el._viewRaf) cancelAnimationFrame(el._viewRaf);
 el._viewRaf = 0;
 const wantAnim = Boolean(animate);
 if (el._worldAnimated !== wantAnim) {
  el._worldAnimated = wantAnim;
  el.world.classList.toggle('animate', wantAnim);
 }
 el.world.style.transform = `translate3d(${el.view.x}px, ${el.view.y}px, 0) scale(${el.view.z})`;
 const pct = Math.round(el.view.z * 100);
 if (pct !== el._lastZoomPct) {
  el._lastZoomPct = pct;
  const lbl = el._zoomLabelEl || (el._zoomLabelEl = el.$('.zoom-level'));
  if (lbl) lbl.textContent = `${pct}%`;
 }
 if (el.dataset.theme === 'simple') {
  el.boardEl.style.setProperty('--grid', `${24 * el.view.z}px`);
  el.boardEl.style.setProperty('--gx', `${el.view.x}px`);
  el.boardEl.style.setProperty('--gy', `${el.view.y}px`);
 }
 if (
  el.localScreenPins.size > 0 &&
  el.doc?.connectors &&
  Object.values(el.doc.connectors).some(c => el.localScreenPins.has(c.fromId) || el.localScreenPins.has(c.toId))
 )
  el.renderConnectors();
 clearTimeout(el.viewTimer);
 el.viewTimer = setTimeout(() => el.rt?.presence({viewport: el.viewCenter()}), 80);
}

export function centerBoardOn(el, {x, y, z}, animate = true) {
 el.cancelSmoothZoom();
 el.view.z = Math.min(3, Math.max(0.1, z ?? el.view.z));
 el.view.x = el.viewport.clientWidth / 2 - x * el.view.z;
 el.view.y = el.viewport.clientHeight / 2 - y * el.view.z;
 el.applyView(animate);
}

export function zoomBoardAt(el, factor, sx = el.viewport.clientWidth / 2, sy = el.viewport.clientHeight / 2, {raf = false} = {}) {
 el.cancelSmoothZoom();
 const before = el.screenToWorld(sx, sy);
 el.view.z = Math.min(3, Math.max(0.1, el.view.z * factor));
 el.view.x = sx - before.x * el.view.z;
 el.view.y = sy - before.y * el.view.z;
 if (raf) el.scheduleView();
 else el.applyView();
}

export function fitBoardView(el, animate = true) {
 if (!el.doc) return;
 const boxes = [...Object.values(el.doc.sections), ...Object.values(el.doc.notes)];
 if (!boxes.length) return el.centerOn({x: 0, y: 0, z: 1}, animate);
 const minX = Math.min(...boxes.map(b => b.x));
 const minY = Math.min(...boxes.map(b => b.y));
 const maxX = Math.max(...boxes.map(b => b.x + b.w));
 const maxY = Math.max(...boxes.map(b => b.y + b.h));
 const pad = 80;
 const z = Math.min(1.2, (el.viewport.clientWidth - pad * 2) / (maxX - minX || 1), (el.viewport.clientHeight - pad * 2 - 60) / (maxY - minY || 1));
 el.centerOn({x: (minX + maxX) / 2, y: (minY + maxY) / 2 + 20 / z, z}, animate);
}

export function checkBoardHighFive(el, sx, sy) {
 if (!el.rt || !el.cursorEls.size) return;
 const now = Date.now();
 for (const [cid, cEl] of el.cursorEls) {
  if (!cEl._pos || cEl.hidden) continue;
  const p = el.worldToScreen(cEl._pos[0], cEl._pos[1]);
  if (Math.hypot(p.x - sx, p.y - sy) < 22 && now - (el.highfiveCooldown.get(cid) ?? 0) > 8000) {
   el.highfiveCooldown.set(cid, now);
   const w = el.screenToWorld(sx, sy);
   el.triggerFx('highfive', {to: cid, x: Math.round(w.x), y: Math.round(w.y)});
   toast(el.boardEl, `High five med ${el.isAnonymizedView() ? 'Anonym' : (el.rt?.peers?.get(cid)?.name ?? 'någon')}!`);
  }
 }
}

export function followBoardPeer(el, cid) {
 if (cid === el.me?.cid) return;
 el.following = el.following === cid ? null : cid;
 toast(el.boardEl, el.following ? `Du följer ${el.isAnonymizedView() ? 'Anonym' : el.rt?.peers?.get(cid)?.name}. Dra i ytan för att sluta.` : 'Slutade följa.');
 el.renderTopbar();
 el.renderTabs();
 el.followTick();
}
