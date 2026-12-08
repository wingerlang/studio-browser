// Kortåtgärder, skapande av kort/sektioner, FX, lagflikar, faser och spotlight för Concept | Board (0 .innerHTML).

import {findOpenSpot, newId} from '../model.mjs';
import {pushClipboardEntry} from '../../suite/clipboardHistory.mjs';
import {openMediaViewer} from '../../suite/mediaViewer.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {computeChecklistHeight, computeTableHeight} from './boardConstants.mjs';
import {burst, confetti, toast} from './fx.mjs';
import {DEFAULT_PHASES, openComments, openTwinMerge} from './panels.mjs';
import {resolveBoardQrNoteInfo} from './renderNotes.mjs';
import {findOpenSpotInSection} from './spatialIntel.mjs';

export function runBoardNoteAction(el, act, id, btn) {
 const note = id ? el.doc.notes[id] : null;
 if (id && !note) return;
 switch (act) {
  case 'pick':
   return el.op({type: note.picks.includes(el.me.id) ? 'note.unpick' : 'note.pick', id}).then(r => {
    if (r.ok && !note.picks.includes(el.me.id)) triggerBoardFx(el, 'burst', {id, emoji: '⭐', count: 6});
   });
  case 'claim':
   if (note.claimedBy?.id === el.me.id || (note.claimedBy && el.isAdmin)) return el.op({type: 'note.release', id});
   return el.op({type: 'note.claim', id}).then(r => r.ok && triggerBoardFx(el, 'burst', {id, emoji: '✋', count: 6}));
  case 'delete':
   return el.op({type: 'note.delete', id}).then(r => r.ok && el.select(null));
  case 'collapse':
   return el.op({type: 'note.update', id, patch: {collapsed: !note.collapsed}});
  case 'style':
   return el.openNoteStylePop(id);
  case 'ticket':
   return el.op({type: 'note.update', id, patch: {kind: note.kind === 'ticket' ? 'note' : 'ticket'}});
  case 'pin':
   return el.op({type: 'note.update', id, patch: {pinned: !note.pinned}});
  case 'screen-pin':
   return el.toggleScreenPin(id);
  case 'edit':
   return el.startEdit(id);
  case 'enlarge':
   if (note?.imageUrl) openMediaViewer(el.root, {src: note.imageUrl, title: note.title || 'Bild', caption: note.text || ''});
   return;
  case 'enlarge-qr':
   if (note?.kind === 'qr') {
    const info = resolveBoardQrNoteInfo(el, note);
    openShareQrModal(el.root, {
     title: note.title || 'QR-kod',
     joinUrl: info.qrUrl,
     code: info.qrCode,
     themeSourceEl: el.boardEl
    });
   }
   return;
  case 'copy':
   if (note) {
    const qrInfo = note.kind === 'qr' ? resolveBoardQrNoteInfo(el, note) : null;
    const rawQrSetting = note.kind === 'qr' ? String(note.qrUrl || '').trim() : '';
    const qrUrl = note.kind === 'qr' ? (!rawQrSetting || rawQrSetting === 'room' ? 'room' : qrInfo.qrUrl) : '';
    const qrCode = note.kind === 'qr' ? qrInfo.qrCode : '';
    const plain =
     note.kind === 'qr'
      ? [note.title || 'QR-kod', qrCode ? `Kod: ${qrCode}` : '', qrInfo.qrUrl].filter(Boolean).join('\n')
      : note.imageUrl || [note.title, note.text].filter(Boolean).join('\n');
    if (plain) void navigator.clipboard?.writeText?.(plain);
    pushClipboardEntry({
     kind: note.kind === 'image' ? 'image' : 'board-item',
     sourceTool: 'whiteboard',
     sourceTitle: el.doc?.title || 'Tavla',
     preview: note.title || note.text || (note.kind === 'qr' ? `QR · ${qrCode || 'rum'}` : note.imageUrl ? 'Bild' : 'Lapp'),
     plainText: plain,
     imageUrl: note.imageUrl || '',
     payload: note.kind === 'qr' ? {...note, title: note.title || el.doc?.title || 'QR-kod', qrUrl, qrCode} : note
    });
   }
   return;
  case 'merge-twin':
   return openTwinMerge(el, id, btn.dataset.other);
  case 'pts':
   return el.op({type: 'note.points.set', id, points: Math.max(0, (note.points?.[el.me.id] ?? 0) + Number(btn.dataset.delta || 0))});
  case 'connect':
   return el.startConnect(id);
  case 'spotlight':
   return el.op({type: 'spotlight.set', noteId: el.doc.settings.spotlight?.noteId === id ? null : id});
  case 'comment':
   return openComments(el, id);
  case 'react':
  case 'color':
   return el.openNotePopover(act, id, btn);
  case 'react-pick':
   el.closePopover();
   triggerBoardFx(el, 'burst', {id, emoji: btn.dataset.v, count: 6});
   return el.op({type: 'note.react', id, emoji: btn.dataset.v});
  case 'color-pick':
   el.closePopover();
   return el.op({type: 'note.update', id, patch: {color: btn.dataset.v}});
 }
}

export function playBoardFxLocal(el, kind, data, from = null, byName = null) {
 if (kind === 'celebrate') confetti(el.boardEl);
 else if (kind === 'summon' && data) {
  if (!el.isAdmin) {
   el.centerOn(data, true);
   toast(el.boardEl, 'Facilitatorn samlade alla här.');
  }
 } else if ((kind === 'burst' || kind === 'react') && data?.id) {
  el.burstAtNote(data.id, data.emoji || '⭐', Number(data.count) || 5);
 } else if (kind === 'highfive' && data) {
  const p = el.worldToScreen(data.x ?? 0, data.y ?? 0);
  burst(el.boardEl, p.x, p.y, ['🙌', '✋', '✨'], 10);
  if (data.to === el.me?.cid) {
   const peer = from ? el.rt?.peers?.get(from) : null;
   const who = el.isAnonymizedView() ? 'Anonym' : (peer?.name ?? byName ?? 'någon');
   toast(el.boardEl, `High five från ${who}!`);
  }
 }
}

export function triggerBoardFx(el, kind, data = null, {persist = true} = {}) {
 const fxId = newId('fx');
 el.rememberFxId(fxId);
 playBoardFxLocal(el, kind, data);
 el.rt?.signal(kind, {...(data && typeof data === 'object' ? data : {}), fxId});
 if (persist && el.rt?.op) void el.op({type: 'fx.trigger', id: fxId, kind, data}, {skipHistory: true});
}

/**
 * @param {import('./element.mjs').EmergensWhiteboard} el
 * @param {{ x?: number, y?: number, w?: number | null, h?: number | null, kind?: string, shape?: string, text?: string, title?: string, headers?: string[], rows?: string[][], checklist?: Array<{ id?: string, text?: string, done?: boolean }>, color?: string | null, pinned?: boolean, screenPin?: unknown, sectionId?: string | null, edit?: boolean }} [opts]
 */
export async function createBoardNote(
 el,
 {
  x = undefined,
  y = undefined,
  w: customW = null,
  h: customH = null,
  kind = 'note',
  shape = 'rect',
  text = '',
  title = '',
  headers = undefined,
  rows = undefined,
  checklist = undefined,
  color = null,
  pinned = false,
  screenPin = null,
  sectionId = null,
  edit = true
 } = {}
) {
 if (!el.doc || !el.me) return;
 const center = el.screenToWorld(el.viewport.clientWidth / 2, el.viewport.clientHeight / 2);
 const w =
  customW ??
  (kind === 'qr'
   ? 210
   : kind === 'table'
     ? 460
     : kind === 'checklist'
       ? 300
       : kind === 'heading'
         ? 360
         : kind === 'text'
           ? 280
           : kind === 'ticket'
             ? 220
             : shape === 'cloud'
               ? 270
               : shape === 'diamond'
                 ? 280
                 : 200);
 const chkItems = kind === 'checklist' ? (Array.isArray(checklist) && checklist.length ? checklist : [{id: newId('chk'), text: '', done: false}]) : null;
 const tblRows = kind === 'table' ? (Array.isArray(rows) && rows.length ? rows : [['', '']]) : null;
 const h =
  customH ??
  (kind === 'qr'
   ? 250
   : kind === 'table'
     ? computeTableHeight(tblRows.length, 260, true)
     : kind === 'checklist'
       ? computeChecklistHeight(chkItems.length, 220)
       : kind === 'heading'
         ? 60
         : kind === 'text'
           ? 96
           : kind === 'ticket'
             ? 140
             : shape === 'cloud'
               ? 195
               : shape === 'diamond'
                 ? 260
                 : 150);
 const id = newId('n');
 const tabId = el.activeTabId || 'tab_main';
 const targetSecId = !screenPin
  ? sectionId ||
    (x !== undefined && y !== undefined
     ? Object.values(el.doc.sections || {})
        .filter(s => (s.tabId || 'tab_main') === tabId && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)
        .sort((a, b) => a.w * a.h - b.w * b.h)[0]?.id || null
     : el.activeSectionId)
  : null;
 const targetSec = targetSecId ? el.doc.sections?.[targetSecId] : null;
 const secSpot = !screenPin && x === undefined && y === undefined && targetSec ? findOpenSpotInSection(el.doc, targetSec.id, w, h) : null;
 const openSpot = !secSpot && !screenPin && kind === 'qr' && x === undefined && y === undefined ? findOpenSpot(el.doc, tabId, w, h, center) : null;
 const jitter = () => (x !== undefined ? 0 : Math.round(Math.random() * 60 - 30));
 const pos = secSpot
  ? {x: Math.round(secSpot.x), y: Math.round(secSpot.y)}
  : openSpot
    ? {x: Math.round(openSpot.x), y: Math.round(openSpot.y)}
    : {x: Math.round((x ?? center.x + jitter()) - w / 2), y: Math.round((y ?? center.y + jitter()) - h / 2)};
 if (x !== undefined && y !== undefined && targetSec) {
  const topPad = targetSec.hint ? 84 : 68;
  const minX = targetSec.w >= w + 24 ? targetSec.x + 12 : targetSec.x - w / 2 + 2;
  const maxX = targetSec.w >= w + 24 ? targetSec.x + targetSec.w - w - 12 : targetSec.x + targetSec.w - w / 2 - 2;
  const minY = targetSec.h >= h + topPad + 12 ? targetSec.y + topPad : targetSec.y - h / 2 + 2;
  const maxY = targetSec.h >= h + topPad + 12 ? targetSec.y + targetSec.h - h - 12 : targetSec.y + targetSec.h - h / 2 - 2;
  pos.x = Math.round(Math.max(minX, Math.min(maxX, pos.x)));
  pos.y = Math.round(Math.max(minY, Math.min(maxY, pos.y)));
 }
 const inheritSecColor =
  targetSec?.color && targetSec.color !== 'tone:9' && !(el.doc?.settings?.colorMode === 'assigned' && !el.isAdmin) && (kind === 'note' || kind === 'ticket');
 const noteColor =
  color ??
  (kind === 'heading' || kind === 'text'
   ? '#18181b'
   : kind === 'table' || kind === 'checklist' || kind === 'qr'
     ? 'tone:0'
     : inheritSecColor
       ? targetSec.color
       : el.myColor());
 /** @type {Record<string, unknown>} */
 const opPayload = {
  type: 'note.create',
  id,
  kind,
  shape,
  text,
  title,
  color: noteColor,
  pinned,
  tabId,
  ...pos,
  w,
  h,
  ...(targetSec ? {sectionId: targetSec.id} : {}),
  ...(screenPin ? {screenPin} : {})
 };
 if (kind === 'table') {
  opPayload.headers = Array.isArray(headers) && headers.length ? headers : ['Kolumn 1', 'Kolumn 2'];
  opPayload.rows = tblRows;
 }
 if (kind === 'checklist') opPayload.items = chkItems;
 const r = await el.op(opPayload);
 if (r?.ok && edit && kind !== 'table' && kind !== 'checklist' && kind !== 'qr') {
  el.render();
  el.select(id);
  el.startEdit(id, {fresh: true});
 } else if (r?.ok && kind === 'checklist') {
  el.render();
  el.select(id);
  const firstId = chkItems?.[0]?.id;
  if (firstId) /** @type {HTMLElement | null} */ (el.root.querySelector(`[data-bchk-text="${id}"][data-item-id="${firstId}"]`))?.focus({preventScroll: true});
 } else if (r?.ok && kind === 'table') {
  el.render();
  el.select(id);
  /** @type {HTMLElement | null} */ (el.root.querySelector(`[data-btbl-cell="${id}"][data-row="0"][data-col="0"]`))?.focus({preventScroll: true});
 } else if (r?.ok) {
  el.render();
  el.select(id);
 }
 return r;
}

export async function createBoardSection(el) {
 if (!el.doc || !el.isAdmin) return;
 const center = el.screenToWorld(el.viewport.clientWidth / 2, el.viewport.clientHeight / 2);
 const id = `s_${Date.now().toString(36)}`;
 const spot = findOpenSpot(el.doc, el.activeTabId || 'tab_main', 520, 600, center);
 const r = await el.op({
  type: 'section.create',
  id,
  title: 'Ny sektion',
  color: 'tone:9',
  tabId: el.activeTabId || 'tab_main',
  x: spot.x,
  y: spot.y,
  w: 520,
  h: 600
 });
 if (r.ok) {
  const topLeft = el.worldToScreen(spot.x, spot.y);
  const botRight = el.worldToScreen(spot.x + 520, spot.y + 600);
  const vpW = el.viewport?.clientWidth || 1200;
  const vpH = el.viewport?.clientHeight || 800;
  if (botRight.x < 40 || topLeft.x > vpW - 40 || botRight.y < 60 || topLeft.y > vpH - 40) el.centerOn({x: spot.x + 260, y: spot.y + 300, z: el.view.z}, true);
  el.render();
  el.startSectionEdit(id, 'title');
 }
}

export function shuffleBoardTeams(el, count = el.pdTeamCount) {
 const safeCount = Math.max(2, Math.min(6, Number(count) || 2));
 const rawPeople = [...(el.rt?.peers?.values?.() ?? [])].map(p => p.name).filter(Boolean);
 if (el.me?.name && !rawPeople.includes(el.me.name)) rawPeople.unshift(el.me.name);
 const shuffled = [...rawPeople].sort(() => Math.random() - 0.5);
 const teams = Array.from({length: safeCount}, (_, i) => ({title: `Lag ${i + 1}`, members: []}));
 shuffled.forEach((name, idx) => teams[idx % safeCount].members.push(name));
 return teams;
}

export async function createBoardTeamGroups(el, {count = el.pdTeamCount, mode = 'tabs', hidden = el.pdTeamsHidden, teams = null} = {}) {
 if (!el.isAdmin || !el.doc) return;
 const list = Array.isArray(teams) && teams.length ? teams : shuffleBoardTeams(el, count);
 if (mode === 'tabs') {
  for (let i = 0; i < list.length; i++) {
   const t = list[i];
   const label = t.members.length ? `${t.title} (${t.members.slice(0, 2).join(', ')})` : t.title;
   await el.op({type: 'tab.create', id: `tab_${Date.now().toString(36)}_${i}`, title: label.slice(0, 32), hidden: Boolean(hidden), members: t.members});
  }
  toast(el.boardEl, `${list.length} lagflikar skapade${hidden ? ' (dolda för övriga)' : ''}.`);
 } else {
  const center = el.viewCenter();
  const colors = ['tone:2', 'tone:3', 'tone:0', 'tone:5', 'tone:4', 'tone:1'];
  for (let i = 0; i < list.length; i++) {
   const t = list[i];
   const spot = findOpenSpot(el.doc, el.activeTabId || 'tab_main', 420, 420, center);
   await el.op({
    type: 'section.create',
    id: `sec_team_${Date.now().toString(36)}_${i}`,
    title: t.title,
    hint: t.members.length ? `Deltagare: ${t.members.join(', ')}` : 'Öppet lag',
    tabId: el.activeTabId || 'tab_main',
    color: colors[i % colors.length],
    x: spot.x,
    y: spot.y,
    w: 420,
    h: 420,
    layout: 'grid',
    autoGrow: true
   });
  }
  toast(el.boardEl, `${list.length} lagsektioner skapade.`);
 }
}

export async function mergeBoardTabsToMain(el) {
 if (!el.isAdmin || !el.doc) return false;
 const targetId = el.doc.settings?.tabs?.[0]?.id || 'tab_main';
 const r = await el.op({type: 'tab.merge', targetTabId: targetId, deleteSources: true});
 if (r.ok) {
  el.activeTabId = targetId;
  el.render();
  el.fit();
  toast(el.boardEl, 'Flikarna sammanslagna till Huvudvy!');
  return true;
 }
 return false;
}

export async function applyBoardPhase(el, index, phases = DEFAULT_PHASES) {
 const step = phases[index];
 if (!step) return;
 const patch = {...(step.patch ?? {})};
 const clearSpot = patch.spotlight === null;
 if ('spotlight' in patch) delete patch.spotlight;
 await el.op({type: 'phase.set', phase: {index, steps: phases.map(p => p.label)}, ...(Object.keys(patch).length ? {settingsPatch: patch} : {})});
 if (clearSpot && el.doc?.settings.spotlight) await el.op({type: 'spotlight.set', noteId: null});
 if (index === 3 && !el.doc?.settings.spotlight) await spotlightTopBoardNote(el);
}

export function topBoardNotesForSpotlight(el) {
 return Object.values(el.doc?.notes ?? {})
  .filter(n => !n.masked && n.kind !== 'heading' && n.kind !== 'text')
  .sort((a, b) => b.picks.length - a.picks.length || a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
}

export async function spotlightTopBoardNote(el) {
 const ranked = topBoardNotesForSpotlight(el);
 const target = ranked.find(n => n.id === el.selected) && !ranked[0]?.picks.length ? el.doc.notes[el.selected] : ranked[0];
 if (!target) return toast(el.boardEl, 'Det finns inga lappar att fokusera på ännu.', {tone: 'warn'});
 await el.op({type: 'spotlight.set', noteId: target.id});
}

export async function nextBoardSpotlightNote(el) {
 const ranked = topBoardNotesForSpotlight(el);
 if (!ranked.length) return el.op({type: 'spotlight.set', noteId: null});
 const idx = ranked.findIndex(n => n.id === el.doc?.settings.spotlight?.noteId);
 await el.op({type: 'spotlight.set', noteId: ranked[(idx + 1) % ranked.length].id});
}
