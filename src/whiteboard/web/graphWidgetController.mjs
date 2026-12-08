// Graph-tokens, live-widgets, timerkort och mediainfogning för Concept | Board (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {buildWidgetUpdateOp, computeTimerStateDisplay, createTimerToken, extractSingleTimerToken, parseTimerEditSpec} from '../../suite/liveWidgets.mjs';
import {buildWorkspaceEmbedContext} from '../../suite/workspaceEmbedBridge.mjs';
import {evaluateSyncMathOrBuiltin} from '../../protocol/graph.mjs';
import {toast} from './fx.mjs';
import {collectParticipants} from './participantsDrawer.mjs';

export function ensureBoardGraphCatalog(el, force = false) {
 if (el._graphCatalog && !force) return el._graphCatalog;
 if (el._catalogLoading) return el._graphCatalog;
 el._catalogLoading = true;
 fetchGraphCatalog({
  server: el.server,
  getHeaders: () => el.graphHeaders(),
  queryDocs: queryLiveSpaceDocs(el),
  force
 })
  .then(cat => {
   el._graphCatalog = cat;
   el._graphRev++;
   el.queueRender();
  })
  .catch(() => {})
  .finally(() => {
   el._catalogLoading = false;
  });
 return el._graphCatalog;
}

export async function resolveBoardGraphTokensAsync(el, tokens = []) {
 const missing = tokens.filter(t => !el.graphResolved.has(t) && !el._graphPending.has(t));
 if (!missing.length) return;
 for (const t of missing) el._graphPending.add(t);
 try {
  let changed = false;
  const queryDocs = queryLiveSpaceDocs(el);
  for (const raw of missing) {
   const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
   const expr = isMustache ? raw.slice(2, -2) : raw;
   const data = await evalGraphExpression(expr, {
    server: el.server,
    getHeaders: () => el.graphHeaders(),
    queryDocs
   }).catch(() => null);
   if (data?.matched) {
    el.graphResolved.set(raw, data.display ?? '');
    changed = true;
   } else {
    el.graphResolved.set(raw, raw);
   }
  }
  if (changed) {
   el._graphRev++;
   el.queueRender();
  }
 } catch {
  // Ignorera offline-fel
 } finally {
  for (const t of missing) el._graphPending.delete(t);
 }
}

export function getBoardRoomTimerValue(el, id) {
 if (id && id !== 'room') return null;
 const t = el.doc?.settings?.timer;
 if (!t || !Number.isFinite(Number(t.endsAt))) return null;
 const rem = Math.max(0, Number(t.endsAt) - Date.now());
 return {
  ...t,
  running: t.running !== undefined ? Boolean(t.running) : rem > 0,
  durationMs: Number(t.durationMs) || (Number(t.duration) ? Number(t.duration) * 1000 : 0)
 };
}

export function getBoardRoomContextValue(el) {
 const participants = collectParticipants(el.doc, el.rt?.peers, el.me);
 const onlineCount = Math.max(1, participants.filter(p => p.online).length);
 const onlineMap = new Map();
 const addOnline = p => {
  if (!p) return;
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
 };
 addOnline(el.me);
 const peers = Array.isArray(el.rt?.peers) ? el.rt.peers : [...(el.rt?.peers?.values?.() || [])];
 for (const p of peers) addOnline(p);
 return buildWorkspaceEmbedContext(
  {
   doc: el.doc,
   actorId: el.me?.id || el.me?.userId || el.me?.name || '',
   actor: el.me || null,
   onlineCount,
   onlineParticipants: [...onlineMap.values()],
   participants: participants.map(p => ({id: p.id || p.name, name: p.name})),
   roomUrl: el.getRoomUrl()
  },
  el
 );
}

export function updateBoardOnlineChips(el) {
 if (!el.root) return;
 const label = `${getBoardRoomContextValue(el).onlineCount} online`;
 for (const chip of el.root.querySelectorAll('.c-chip-online')) {
  const lbl = chip.querySelector('.c-chip-lbl');
  if (lbl && lbl.textContent !== label) lbl.textContent = label;
  if (chip.dataset?.chipPlain !== undefined) chip.dataset.chipPlain = label;
 }
}

export function handleBoardWidgetAction(el, act) {
 if (!act || !el.doc) return;
 const widgetId = act.id || act.widgetId || '';
 const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
 if (isRoomTimer) {
  if (!el.isAdmin) return;
  const cur = el.doc?.settings?.timer || null;
  const now = Date.now();
  if (act.action === 'set') {
   const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
   const hasMs =
    act.durationMs !== null &&
    act.durationMs !== undefined &&
    act.durationMs !== '' &&
    typeof act.durationMs !== 'boolean' &&
    Number.isFinite(Number(act.durationMs));
   const ms = hasMs ? Number(act.durationMs) : parsed?.durationMs || 180_000;
   const sec = Math.max(5, Math.round(ms / 1000));
   const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
   return el.op({type: 'timer.start', seconds: sec, ...(lbl ? {label: lbl} : {})});
  }
  if (act.action === 'start') {
   const curRemSec = cur?.endsAt ? Math.max(0, Math.round((Number(cur.endsAt) - now) / 1000)) : 0;
   const sec = curRemSec > 0 ? curRemSec : Math.max(5, Math.round((Number(act.durationMs) || 180_000) / 1000));
   return el.op({type: 'timer.start', seconds: sec, ...(act.label ? {label: act.label} : {})});
  }
  if (act.action === 'add') {
   const deltaSec = Math.round((Number(act.deltaMs) || 60_000) / 1000);
   if (cur) return el.op({type: 'timer.add', seconds: deltaSec});
   return el.op({type: 'timer.start', seconds: Math.max(5, deltaSec)});
  }
  if (act.action === 'pause' || act.action === 'reset') {
   if (cur) return el.op({type: 'timer.stop'});
   return;
  }
  return;
 }
 const op = buildWidgetUpdateOp(act, getBoardRoomContextValue(el));
 if (op) return el.op(op);
}

export function openBoardTimerEditor(el, noteId, focusInput = true) {
 if (!noteId || !el.doc?.notes?.[noteId]) return;
 if (!el._editingTimerNoteIds) el._editingTimerNoteIds = new Set();
 el._editingTimerNoteIds.add(noteId);
 el._forceNoteRenderId = noteId;
 el.render();
 if (focusInput) {
  const inp = el.root.querySelector(`[data-btimer-spec="${noteId}"]`);
  inp?.focus({preventScroll: true});
  inp?.select?.();
 }
}

export function closeBoardTimerEditor(el, noteId) {
 if (!noteId || !el._editingTimerNoteIds?.has(noteId)) return;
 el._editingTimerNoteIds.delete(noteId);
 el._forceNoteRenderId = noteId;
 el.render();
}

export async function applyBoardTimerEdit(el, noteId, specInput, labelInput = '', explicitDurationMs = null) {
 const note = el.doc?.notes?.[noteId];
 if (!note || !canEdit(el.doc, note, el.me).ok) return false;
 const tok = extractSingleTimerToken(note.text);
 if (!tok) return false;
 const parsed = parseTimerEditSpec(specInput);
 if (!parsed) {
  toast(el.boardEl, 'Ange tid som t.ex. 5m, 90s, 14:30 eller antal minuter.', {tone: 'warn'});
  return false;
 }
 const specText = parsed.specText;
 const cleanLabel = String(labelInput ?? '').trim() || parsed.label || '';
 const hasExplicitMs =
  explicitDurationMs !== null &&
  explicitDurationMs !== undefined &&
  explicitDurationMs !== '' &&
  typeof explicitDurationMs !== 'boolean' &&
  Number.isFinite(Number(explicitDurationMs));
 const durationMs = hasExplicitMs ? Number(explicitDurationMs) : parsed.durationMs;
 el._editingTimerNoteIds?.delete(noteId);
 if (tok.isRoomTimer) {
  await handleBoardWidgetAction(el, {kind: 'room-timer', id: 'room', action: 'set', spec: specText, durationMs, label: cleanLabel});
  el._forceNoteRenderId = noteId;
  el.render();
  return true;
 }
 const nextToken = createTimerToken(cleanLabel ? `${specText} ${cleanLabel}` : specText, tok.id);
 el._forceNoteRenderId = noteId;
 if (nextToken !== note.text) await el.op({type: 'note.update', id: noteId, patch: {text: nextToken}});
 await handleBoardWidgetAction(el, {
  kind: 'timer',
  id: tok.id,
  raw: nextToken,
  action: 'set',
  spec: specText,
  durationMs,
  label: cleanLabel,
  keepRunning: true
 });
 el._forceNoteRenderId = noteId;
 el.render();
 return true;
}

export function handleBoardTimerClick(el, e) {
 const actBtn = e.target.closest?.('[data-btimer-act]');
 if (actBtn) {
  e.stopPropagation();
  const act = actBtn.dataset.btimerAct;
  const nid = actBtn.dataset.nid || actBtn.closest?.('.note')?.dataset?.id;
  const note = nid ? el.doc?.notes?.[nid] : null;
  const tok = note ? extractSingleTimerToken(note.text) : null;
  if (!note || !tok) return true;
  if (act === 'edit') {
   if (!canEdit(el.doc, note, el.me).ok) return true;
   if (el._editingTimerNoteIds?.has(nid)) closeBoardTimerEditor(el, nid);
   else openBoardTimerEditor(el, nid, true);
   return true;
  }
  const st = tok.isRoomTimer ? getBoardRoomTimerValue(el, 'room') : el.getWidgetStateValue(tok.id);
  const disp = computeTimerStateDisplay(st, tok.specInfo);
  const base = {
   kind: tok.isRoomTimer ? 'room-timer' : 'timer',
   id: tok.id,
   raw: String(note.text || '').trim(),
   spec: tok.spec,
   label: tok.label,
   durationMs: tok.specInfo?.durationMs
  };
  if (act === 'toggle') void handleBoardWidgetAction(el, {...base, action: disp.running ? 'pause' : 'start'});
  else if (act === 'sub1m') void handleBoardWidgetAction(el, {...base, action: 'add', deltaMs: -60_000});
  else if (act === 'add1m') void handleBoardWidgetAction(el, {...base, action: 'add', deltaMs: 60_000});
  else if (act === 'reset') void handleBoardWidgetAction(el, {...base, action: 'reset'});
  return true;
 }
 const presetBtn = e.target.closest?.('[data-btimer-preset]');
 if (presetBtn) {
  e.stopPropagation();
  const nid = presetBtn.dataset.nid || presetBtn.closest?.('.note')?.dataset?.id;
  const form = presetBtn.closest?.('.b-timer-editor')?.querySelector?.('[data-btimer-form]');
  const lblVal = form?.querySelector?.('[data-btimer-label]')?.value ?? '';
  void applyBoardTimerEdit(el, nid, presetBtn.dataset.btimerPreset, lblVal);
  return true;
 }
 return false;
}

export function handleBoardTimerSubmit(el, e) {
 const form = e.target?.closest?.('[data-btimer-form]');
 if (!form) return false;
 e.preventDefault();
 e.stopPropagation();
 const nid = form.dataset.btimerForm || form.closest?.('.note')?.dataset?.id;
 const specVal = form.querySelector('[data-btimer-spec]')?.value ?? '';
 const labelVal = form.querySelector('[data-btimer-label]')?.value ?? '';
 void applyBoardTimerEdit(el, nid, specVal, labelVal);
 return true;
}

export function handleBoardTimerKeydown(el, e) {
 const editor = e.target?.closest?.('.b-timer-editor');
 if (!editor) return false;
 if (e.key === 'Escape') {
  e.preventDefault();
  e.stopPropagation();
  closeBoardTimerEditor(el, editor.closest?.('.note')?.dataset?.id);
  return true;
 }
 e.stopPropagation();
 return true;
}

export function renderBoardRichText(el, raw) {
 const str = String(raw ?? '');
 ensureBoardGraphCatalog(el);
 if (str.includes('{{') || str.includes('[[ref:') || /@(?:konst|const|offices|kontor)\b/i.test(str) || /@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\./i.test(str)) {
  const uncached = [];
  const tokenRe =
   /\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst|const|entra):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi;
  for (const m of str.matchAll(tokenRe)) {
   const match = m[0];
   if (evaluateSyncMathOrBuiltin(match, {constants: el._graphCatalog?.constants})?.matched) continue;
   if (!el.graphResolved.has(match)) uncached.push(match);
  }
  if (uncached.length) void resolveBoardGraphTokensAsync(el, uncached);
 }
 return renderRichConceptHtml(str, {
  graphResolved: el.graphResolved,
  catalog: el._graphCatalog,
  getWidgetState: id => el.getWidgetStateValue(id),
  getRoomTimer: id => getBoardRoomTimerValue(el, id),
  getRoomContext: () => getBoardRoomContextValue(el)
 });
}

export async function uploadBoardWorkspaceImage(el, file) {
 if (!file) return null;
 try {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', String(file.name || 'Bild').replace(/\.[^.]+$/, ''));
  const hdrs = {...el.graphHeaders(), ...el.csrfHeaders()};
  delete hdrs['content-type'];
  const res = await fetch(`${el.apiBase}/api/workspace/media`, {method: 'POST', credentials: 'same-origin', headers: hdrs, body: fd});
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const asset = data?.asset || data;
  if (!asset?.url) return null;
  globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
  void ensureBoardGraphCatalog(el, true);
  return {url: asset.url, title: asset.title || file.name || 'Bild'};
 } catch {
  return null;
 }
}

export async function createBoardImageCard(el, item, nearNote = null) {
 if (!el.doc || !el.me || !item?.url) return;
 const center = el.screenToWorld(el.viewport.clientWidth / 2, el.viewport.clientHeight / 2);
 const w = 280;
 const h = 220;
 await el.op({
  type: 'note.create',
  id: newId('n'),
  kind: 'image',
  imageUrl: item.url,
  title: item.title || 'Bild',
  text: item.title || '',
  color: 'tone:0',
  tabId: el.activeTabId || 'tab_main',
  x: nearNote ? Math.round(nearNote.x + (nearNote.w || 220) + 24) : Math.round(center.x - w / 2),
  y: nearNote ? Math.round(nearNote.y) : Math.round(center.y - h / 2),
  w,
  h
 });
}
