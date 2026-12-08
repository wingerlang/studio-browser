// Grafkatalog, live tokens, mediauppladdning, Source-vyer och kommande händelser för Concept | Deck.

import {escHtml} from '../../core/sanitize.mjs';
import {evaluateSyncMathOrBuiltin, getLiveClockCadence, resolveBuiltinConst} from '../../protocol/graph.mjs';
import {convertBracketTokensToReadable, renderRichConceptHtml} from '../../suite/conceptChips.mjs';
import {evalGraphExpression, fetchGraphCatalog, queryLiveSpaceDocs} from '../../suite/graphClient.mjs';
import {getHostAdapter} from '../../suite/hostAdapter.mjs';
import {buildWidgetUpdateOp, parsePomodoroToken, parseStopwatchToken, parseTimerEditSpec, renderLiveWidgetsToPlainText} from '../../suite/liveWidgets.mjs';
import {buildWorkspaceEmbedContext} from '../../suite/workspaceEmbedBridge.mjs';
import {resolveDeckTokens, toIsoDateStockholm} from '../model.mjs';

function scheduleSoftDeckRender(el) {
 if (!el.isConnected || typeof globalThis.document?.createElement !== 'function') return;
 const until = Number(el._slideAnimUntil) || 0;
 const remain = until - Date.now();
 if (remain <= 0) {
  el.render();
  return;
 }
 clearTimeout(el._deferredBgRenderTimer);
 el._deferredBgRenderTimer = setTimeout(() => {
  el._deferredBgRenderTimer = null;
  if (el.isConnected && typeof globalThis.document?.createElement === 'function') el.render();
 }, remain + 16);
 el._deferredBgRenderTimer.unref?.();
}

export function ensureDeckGraphCatalog(el, force = false) {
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
   const active = el.root?.activeElement;
   if (active?.closest?.('.deck-embed-picker')) {
    el.refreshEmbedPickerList?.(el.currentSlide);
    return;
   }
   if (el._lastRenderedDocSig !== undefined) scheduleSoftDeckRender(el);
   else el.render();
  })
  .catch(() => {})
  .finally(() => {
   el._catalogLoading = false;
  });
 return el._graphCatalog;
}

export async function uploadDeckWorkspaceImage(el, file) {
 if (!file) return null;
 try {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', String(file.name || 'Bild').replace(/\.[^.]+$/, ''));
  const hdrs = {...el.graphHeaders(), ...el.csrfHeaders()};
  delete hdrs['content-type'];
  const res = await fetch(`${el.apiBase}/api/workspace/media`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: hdrs,
   body: fd
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const asset = data?.asset || data;
  if (!asset?.url) return null;
  globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
  void ensureDeckGraphCatalog(el, true);
  return {url: asset.url, title: asset.title || file.name || 'Bild'};
 } catch {
  return null;
 }
}

function inferMaterialKind(file) {
 const mime = String(file?.type || '').toLowerCase();
 const name = String(file?.name || '').toLowerCase();
 if (mime.startsWith('audio/') || /\.(?:mp3|wav|ogg|m4a|aac|flac)$/i.test(name)) return 'audio';
 if (mime.startsWith('video/') || /\.(?:mp4|webm|mov|ogv)$/i.test(name)) return 'video';
 if (mime.startsWith('image/') || /\.(?:png|jpe?g|gif|webp|avif)$/i.test(name)) return 'image';
 return 'document';
}

export async function uploadDeckWorkspaceMedia(el, file) {
 if (!file) return null;
 const materialKind = inferMaterialKind(file);
 try {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('title', String(file.name || 'Media').replace(/\.[^.]+$/, ''));
  fd.append('material_kind', materialKind);
  const hdrs = {...el.graphHeaders(), ...el.csrfHeaders()};
  delete hdrs['content-type'];
  const res = await fetch(`${el.apiBase}/api/workspace/media`, {
   method: 'POST',
   credentials: 'same-origin',
   headers: hdrs,
   body: fd
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  const asset = data?.asset || data;
  if (!asset?.url) return null;
  globalThis.dispatchEvent?.(new CustomEvent('concept-catalog-dirty'));
  void ensureDeckGraphCatalog(el, true);
  return {
   url: asset.url,
   title: asset.title || file.name || 'Fil',
   kind: materialKind,
   mime: asset.mime_type || file.type || '',
   name: file.name || asset.title || ''
  };
 } catch {
  return null;
 }
}

export async function insertDeckImageFreeBlock(el, slide, item) {
 if (!slide || !item?.url || !el.canInteractiveEdit) return;
 const id = `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
 el.activeFreeBlockId = id;
 await el.op({
  type: 'slide.addFreeBlock',
  slideId: slide.id,
  block: {id, kind: 'image', imageUrl: item.url, text: item.title || '', x: 18, y: 20, w: 360}
 });
}

export async function resolveDeckGraphTokensAsync(el, tokens = []) {
 const missing = tokens.filter(t => !el.graphResolved.has(t) && !el._graphPending.has(t));
 if (!missing.length) return;
 for (const t of missing) el._graphPending.add(t);
 try {
  let changed = false;
  const queryDocs = queryLiveSpaceDocs(el);
  for (const raw of missing) {
   const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
   const expr = isMustache ? raw.slice(2, -2) : raw;
   const data = await evalGraphExpression(expr, {server: el.server, getHeaders: () => el.graphHeaders(), queryDocs}).catch(() => null);
   if (data?.matched) {
    el.graphResolved.set(raw, data.display ?? '');
    changed = true;
   } else {
    el.graphResolved.set(raw, raw);
   }
  }
  if (changed) scheduleSoftDeckRender(el);
 } catch {
  // Ignorera offline-fel tills nästa push/render
 } finally {
  for (const t of missing) el._graphPending.delete(t);
 }
}

export async function fetchDeckLiveSourceView(el, binding, {force = false} = {}) {
 if (!binding?.sourceId || binding.mode === 'snapshot') return;
 const viewId = binding.viewId || 'v_approved';
 const cacheKey = `${binding.sourceId}:${viewId}:${binding.limit || 12}`;
 if (!force && (el.sourceViewFetching.has(cacheKey) || el.sourceViewCache.has(cacheKey))) return;
 el.sourceViewFetching.add(cacheKey);
 try {
  const headers = {};
  const tkt = el.getAttribute('ticket') || '';
  const adm = localStorage.getItem(`emergens.board.admin.${binding.sourceId}`) || '';
  if (tkt) headers.authorization = `Bearer ${tkt}`;
  if (adm) headers['x-admin-key'] = adm;
  const limitParam = binding.limit ? `?limit=${encodeURIComponent(binding.limit)}` : '';
  const res = await fetch(`${el.server}/api/sources/${encodeURIComponent(binding.sourceId)}/views/${encodeURIComponent(viewId)}${limitParam}`, {headers});
  const data = await res.json().catch(() => ({}));
  el.sourceViewCache.set(cacheKey, {
   ok: res.ok,
   items: Array.isArray(data.items) ? data.items : [],
   title: data.title || '',
   error: res.ok ? '' : data.error || 'Kunde inte hämta Source-vy.',
   fetchedAt: Date.now()
  });
 } catch (err) {
  el.sourceViewCache.set(cacheKey, {ok: false, items: [], error: err?.message || 'Nätverksfel.', fetchedAt: Date.now()});
 } finally {
  el.sourceViewFetching.delete(cacheKey);
  scheduleSoftDeckRender(el);
 }
}

export async function loadDeckAvailableSources(el, {force = false} = {}) {
 if (!force && (el.availableSourcesLoading || Array.isArray(el.availableSources))) return;
 el.availableSourcesLoading = true;
 try {
  const headers = {};
  const tkt = el.getAttribute('ticket') || '';
  if (tkt) headers.authorization = `Bearer ${tkt}`;
  const res = await fetch(`${el.server}/api/sources`, {headers, credentials: 'same-origin'});
  const list = res.ok ? await res.json().catch(() => []) : [];
  el.availableSources = Array.isArray(list) ? list : [];
 } catch {
  el.availableSources = [];
 } finally {
  el.availableSourcesLoading = false;
  if (el.modalKind === 'edit') el.render();
 }
}

export function resolveDeckTok(el, val, slide = null, idx = 0) {
 const total = (el.doc?.slides ?? []).length || 1;
 let out = resolveDeckTokens(val, el.doc, {
  fallbackOfficeName: el.officeFallback,
  slideNumber: idx + 1,
  slideTotal: total,
  sectionName: slide?.sectionGroup || ''
 });
 if (
  typeof out === 'string' &&
  (out.includes('{{') ||
   out.includes('[[ref:') ||
   /@(?:konst|const|offices|kontor)\b/i.test(out) ||
   /@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])/i.test(out) ||
   /@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\./i.test(out))
 ) {
  const uncached = [];
  const ctx = el.deckContext;
  const frozenNow = ctx?.frozenAt ? new Date(`${ctx.frozenValues?.nowIso || toIsoDateStockholm(new Date())}T12:00:00Z`) : undefined;
  const syncCtx = {constants: el._graphCatalog?.constants, ...(frozenNow ? {now: frozenNow} : {})};
  const tokenRe =
   /\{\{[\s\S]*?\}\}|\[\[ref:(?:ark|konst|const|entra):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.:-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])|(?:offices|kontor)(?:\.[A-Za-zÅÄÖåäö0-9_.-]+)*|[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\.(?:KC|CS|team|reports|directReports|medarbetare|manager|chef|office|kontor|email|mail|epost|upn|role|roll|title|jobTitle|department|dept|avdelning|name|displayName|namn|handle))/gi;
  out = out.replace(tokenRe, match => {
   if (
    (match.startsWith('{{') && match.endsWith('}}')) ||
    /^@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)$/i.test(match) ||
    /^@(?:konst|const)\./i.test(match) ||
    /^\[\[ref:(?:konst|const):/i.test(match)
   ) {
    const syncRes = evaluateSyncMathOrBuiltin(match, syncCtx);
    if (syncRes?.matched && syncRes.display !== undefined) return String(syncRes.display);
   }
   if (el.graphResolved.has(match)) return el.graphResolved.get(match);
   if (
    match.startsWith('[[ref:') ||
    /^@(?:konst|const|offices|kontor)\b/i.test(match) ||
    match.startsWith('@') ||
    /\[\[ref:|ref:(?:ark|konst|const|entra):|Ark@|@?(?:konst|const)\.|@[A-Za-zÅÄÖåäö_]|\b(?:count|antal|filter|filtrera|sum|summa|avg|average|medel|min|max|first|första|join|sammanfoga|round|avrunda)\s*\(/i.test(
     match
    )
   ) {
    uncached.push(match);
   }
   return match;
  });
  if (uncached.length) void el.resolveGraphTokensAsync(uncached);
 }
 return out;
}

export function humanizeDeckLabel(el, val, slide = null, idx = 0) {
 const raw = String(val ?? '');
 if (!raw) return '';
 const resolved = resolveDeckTok(el, raw, slide, idx);
 const ctxOpts = {
  catalog: el._graphCatalog,
  getWidgetState: id => el.getWidgetStateValue(id),
  getRoomTimer: id => el.getRoomTimerValue(id),
  getRoomContext: () => el.getRoomContextValue()
 };
 let out = convertBracketTokensToReadable(resolved, ctxOpts);
 out = renderLiveWidgetsToPlainText(out, ctxOpts);
 if ((parseStopwatchToken(raw) || /\{\{\s*(?:tidtagning|stopwatch)\b/i.test(raw)) && !out.includes('⏱')) return `⏱ ${out}`;
 if ((parsePomodoroToken(raw) || /\{\{\s*pomodoro\b/i.test(raw)) && !out.includes('🍅')) return `🍅 ${out}`;
 return out;
}

export function renderDeckChromeTokens(el, val, slide = null, idx = 0) {
 const str = String(val ?? '');
 if (!str) return '';
 if (el.deckContext?.frozenAt) return escHtml(humanizeDeckLabel(el, str, slide, idx));
 const liveTokRe =
  /\{\{[\s\S]*?\}\}|\[\[ref:(?:konst|const):[^\]]+\]\]|@(?:konst|const)\.[a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.:-]*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)(?![A-Za-z0-9ÅÄÖåäö_:-])/gi;
 let out = '';
 let lastIdx = 0;
 for (const m of str.matchAll(liveTokRe)) {
  const full = m[0];
  const mIdx = m.index ?? 0;
  if (mIdx > lastIdx) out += escHtml(humanizeDeckLabel(el, str.slice(lastIdx, mIdx), slide, idx));
  const cadence = getLiveClockCadence(full);
  if (cadence) {
   const inner = full.startsWith('{{') && full.endsWith('}}') ? full.slice(2, -2).trim() : full;
   const hit = resolveBuiltinConst(inner);
   const liveKey = full.startsWith('{{') ? inner : hit?.key || inner;
   out += `<span class="c-chip c-chip-clock c-live-tok" data-live-clock="${escHtml(cadence)}" data-live-key="${escHtml(liveKey)}"><span class="c-chip-lbl">${escHtml(resolveDeckTok(el, full, slide, idx))}</span></span>`;
  } else {
   out += escHtml(humanizeDeckLabel(el, full, slide, idx));
  }
  lastIdx = mIdx + full.length;
 }
 if (lastIdx < str.length) out += escHtml(humanizeDeckLabel(el, str.slice(lastIdx), slide, idx));
 return out;
}

export function getDeckRoomTimerValue(el, id) {
 if (id && id !== 'room') return null;
 const t = el.doc?.timer;
 if (!t || !Number.isFinite(Number(t.endsAt))) return null;
 const rem = Math.max(0, Number(t.endsAt) - Date.now());
 return {...t, running: t.running !== undefined ? Boolean(t.running) : rem > 0, durationMs: Number(t.durationMs) || 0};
}

export function getDeckRoomContextValue(el) {
 const map = new Map();
 const add = p => {
  if (!p) return;
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (!id || !name) return;
  if (!map.has(id)) map.set(id, {id, name});
 };
 add(el.me);
 const peerList = Array.isArray(el.rt?.peers) ? el.rt.peers : [...(el.rt?.peers?.values?.() || [])];
 for (const p of peerList) add(p);
 for (const p of el.getSearchPeople()) add(p);
 const onlineIds = new Set();
 const onlineMap = new Map();
 const addOnline = p => {
  if (!p) return;
  onlineIds.add(p.cid || p.id || p.name || 'me');
  const name = String(p.displayName || p.name || p.handle || p.id || '').trim();
  const id = String(p.id || p.userId || name).trim();
  if (id && name && !onlineMap.has(id)) onlineMap.set(id, {id, name, online: true});
 };
 if (el.me) addOnline(el.me);
 for (const p of peerList) addOnline(p);
 return buildWorkspaceEmbedContext(
  {
   doc: el.doc,
   actorId: el.me?.id || el.me?.userId || el.me?.name || '',
   actor: el.me || null,
   onlineCount: Math.max(1, onlineIds.size || peerList.length + (el.me ? 1 : 0)),
   onlineParticipants: [...onlineMap.values()],
   participants: [...map.values()],
   roomUrl: el.getShareJoinUrl?.() || ''
  },
  el
 );
}

export function handleDeckWidgetAction(el, act) {
 if (!act || !el.doc) return;
 const widgetId = act.id || act.widgetId || '';
 const isRoomTimer = act.kind === 'room-timer' || (act.kind === 'timer' && (widgetId === 'room' || /^@timer$/i.test(String(act.raw || ''))));
 if (isRoomTimer) {
  if (!el.isAdmin) return;
  const cur = el.doc?.timer || null;
  const now = Date.now();
  const curRem = cur?.endsAt ? Math.max(0, Number(cur.endsAt) - now) : Number(cur?.durationMs || 0);
  if (act.action === 'set') {
   const parsed = act.spec !== undefined ? parseTimerEditSpec(act.spec, now) : null;
   const hasMs =
    act.durationMs !== null &&
    act.durationMs !== undefined &&
    act.durationMs !== '' &&
    typeof act.durationMs !== 'boolean' &&
    Number.isFinite(Number(act.durationMs));
   const ms = Math.max(5000, hasMs ? Number(act.durationMs) : parsed?.durationMs || 300_000);
   const lbl = act.label !== undefined ? String(act.label).trim() : parsed?.label || '';
   return el.op({type: 'deck.timer', timer: {endsAt: now + ms, durationMs: ms, ...(lbl ? {label: lbl} : {})}});
  }
  if (act.action === 'start') {
   const ms = curRem > 0 ? curRem : Number(act.durationMs) || 300_000;
   return el.op({type: 'deck.timer', timer: {endsAt: now + ms, durationMs: ms}});
  }
  if (act.action === 'pause' || act.action === 'reset') return el.op({type: 'deck.timer', timer: null});
  if (act.action === 'add') {
   const nextRem = Math.max(1000, curRem + (Number(act.deltaMs) || 60_000));
   return el.op({type: 'deck.timer', timer: {endsAt: now + nextRem, durationMs: Math.max(Number(cur?.durationMs) || 0, nextRem)}});
  }
  return;
 }
 const op = buildWidgetUpdateOp(act, getDeckRoomContextValue(el));
 if (!op) return;
 return el.op(op);
}

export function renderDeckRichHtml(el, val, slide = null, idx = 0) {
 ensureDeckGraphCatalog(el);
 const str = String(val ?? '');
 if (str.includes('[[') || str.includes('{{') || str.includes('@')) resolveDeckTok(el, str, slide, idx);
 return renderRichConceptHtml(str, {
  resolveToken: t => resolveDeckTok(el, t, slide, idx),
  graphResolved: el.graphResolved,
  catalog: el._graphCatalog,
  getWidgetState: id => el.getWidgetStateValue(id),
  getRoomTimer: id => getDeckRoomTimerValue(el, id),
  getRoomContext: () => getDeckRoomContextValue(el),
  preserveContextTokens: true
 });
}

export async function syncDeckUpcomingEvents(el, slide) {
 if (!slide || slide.layout !== 'upcoming' || el.upcomingSyncing) return;
 const ctx = el.deckContext;
 const b = slide.dataBinding || {};
 const from = ctx.meetingDate || toIsoDateStockholm(new Date());
 const d = new Date(`${from}T12:00:00Z`);
 d.setUTCDate(d.getUTCDate() + (b.horizonDays || 60));
 const to = d.toISOString().slice(0, 10);
 const sourceKey = encodeURIComponent(b.source || getHostAdapter().eventsSourceKey || 'upcoming_events');
 const url = `${el.apiBase}/api/data-sources/${sourceKey}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&include_outlook=${b.includeOutlook !== false ? '1' : '0'}`;
 el.upcomingSyncing = true;
 el.upcomingStatus = null;
 el.render();
 try {
  const res = await fetch(url, {headers: {Accept: 'application/json'}, credentials: 'same-origin'});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const items = Array.isArray(data?.items) ? data.items : [];
  const hadPrevSelection = (b.selectedUids?.length ?? 0) > 0 || Boolean(b.lastSyncedAt);
  const prevSet = new Set(b.selectedUids ?? []);
  const nextSelected = hadPrevSelection
   ? items
      .filter(it => prevSet.has(it.uid))
      .map(it => it.uid)
      .concat((b.manualItems ?? []).map(m => m.uid).filter(uid => prevSet.has(uid)))
   : items.filter(it => it.defaultSelected !== false).map(it => it.uid);
  el.upcomingSyncing = false;
  el.upcomingStatus = `${items.length} händelser hämtade`;
  await el.op({
   type: 'slide.update',
   slideId: slide.id,
   patch: {dataBinding: {...b, cachedItems: items, selectedUids: [...new Set(nextSelected)], lastSyncedAt: new Date().toISOString()}}
  });
 } catch (err) {
  el.upcomingSyncing = false;
  el.upcomingStatus = `Kunde inte synka C3 (${err?.message || 'offline'}) — använd "+ Lägg till egen rad".`;
  el.render();
 }
}
