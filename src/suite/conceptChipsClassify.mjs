// Klassificering av Concept-tokens (@person, /link, /data, /sum, /img, klockor och live-widgets).

import {evaluateSyncMathOrBuiltin, getLiveClockCadence, parseGraphRefToken, resolveBuiltinConst} from '../protocol/graph.mjs';
import {
 STATUS_STATES,
 computeCountdownDisplay,
 computeDiceDisplay,
 computeOnlineDisplay,
 computePollDisplay,
 computeProgressDisplay,
 computeTimerStateDisplay,
 parseCountdownToken,
 parseDiceToken,
 parsePickToken,
 parsePollToken,
 parseQrToken,
 parseStatusToken,
 parseTimerToken,
 renderQrWidgetSvg,
 classifyWorkflowWidgetChip,
 scanConceptTokens
} from './liveWidgets.mjs';
import {
 CLOCK_DESC_BY_KEY,
 buildEntraBracketChip,
 buildMustachePersonChip,
 classifyDataOrLivingToken,
 findPersonEntry,
 readWidgetState,
 resolveContextObject,
 safeUrl,
 setPersonChipAvatar,
 setPersonChipViewMode
} from './conceptChipsTokens.mjs';

/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
/** @typedef {import('./conceptChipsTokens.mjs').ChipCatalog} ChipCatalog */

/**
 * @param {string} rawToken
 * @param {{
 *  resolveToken?: ((tok: string) => string) | null,
 *  graphResolved?: Map<string, string> | null,
 *  catalog?: ChipCatalog,
 *  allowUnmatchedMention?: boolean,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | Record<string, Record<string, unknown>> | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  widgetScope?: string,
 *  now?: number,
 *  preserveContextTokens?: boolean
 * }} [opts]
 * @returns {ConceptChip | null}
 */
export function classifyTokenToChip(
 rawToken,
 {
  resolveToken = null,
  graphResolved = null,
  catalog = null,
  allowUnmatchedMention = false,
  getWidgetState = null,
  getRoomTimer = null,
  getRoomContext = null,
  widgetScope = '',
  now = Date.now(),
  preserveContextTokens = false
 } = {}
) {
 const raw = String(rawToken || '');

 // 0. Kompakt [@namn]-kortform
 const shortMention = raw.match(/^\[@([A-Za-z\u00C0-\u024F_][A-Za-z0-9\u00C0-\u024F_.-]*)\]$/);
 if (shortMention) {
  const handle = shortMention[1];
  const entry = findPersonEntry(catalog, {handle});
  return {
   kind: 'person',
   raw,
   id: String(entry?.id || handle),
   view: 'handle',
   compact: false,
   display: `@${entry?.handle || handle}`,
   plain: String(entry?.displayName || handle),
   meta: entry
  };
 }

 // 1. [[ref:entra:id|@label|view=...]] eller {{@namn}}
 const entraChip = buildEntraBracketChip(raw, {resolveToken, graphResolved, catalog});
 if (entraChip) return entraChip;

 const mustachePerson = buildMustachePersonChip(raw, catalog);
 if (mustachePerson) return mustachePerson;

 // 2. [[link:tool:roomId|title]]
 const linkBr = raw.match(/^\[\[link:([^:\]]+):([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (linkBr) {
  const tool = linkBr[1];
  const roomId = linkBr[2];
  const title = String(linkBr[3] || roomId).trim() || roomId;
  const entry = (catalog?.links || []).find(l => l.id === roomId) || null;
  return {
   kind: 'link',
   raw,
   tool,
   roomId,
   display: title,
   plain: title,
   meta: entry || {tool, id: roomId, title, url: `/c/r/${encodeURIComponent(roomId)}`}
  };
 }

 // 3. [[img:url|alt]]
 const imgBr = raw.match(/^\[\[img:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (imgBr) {
  const url = safeUrl(imgBr[1]);
  const alt = String(imgBr[2] || 'Bild').trim() || 'Bild';
  return {
   kind: 'img',
   raw,
   url,
   display: alt,
   plain: alt,
   meta: {url, title: alt}
  };
 }

 // 4a. Korta live-klockor och datum-tokens (@hh:mm, @hh:mm:ss, @tid, @klocka, @datum, @vecka)
 if (/^@(?:hh:mm(?::ss)?|tid|klocka|clock|time|datum|vecka)$/i.test(raw)) {
  const builtin = resolveBuiltinConst(raw);
  const cadence = getLiveClockCadence(raw) || 'minute';
  const cached = graphResolved?.get?.(raw);
  const directRes = cached || (resolveToken ? resolveToken(raw) : '');
  const display = directRes && directRes !== raw ? directRes : builtin ? String(builtin.value) : raw;
  const key = builtin?.key || raw.slice(1).toLowerCase();
  return {
   kind: 'clock',
   raw,
   key,
   liveClock: cadence,
   liveKey: key,
   display,
   plain: display,
   meta: {...(builtin || {}), key, desc: CLOCK_DESC_BY_KEY[key] || 'Live-tid'}
  };
 }

 // 4b. [[ref:konst:id|@konst.key]] / [[ref:const:...]] / @konst.key / @const.key
 const constBr = raw.match(/^\[\[ref:(?:konst|const):([A-Za-z0-9_:-]+)(?:\|([^\]]*))?\]\]$/i);
 const constPlain = raw.match(/^@(?:konst|const)\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.:-]*)$/i);
 if (constBr || constPlain) {
  const constId = constBr?.[1] || '';
  const key = (constBr?.[2] || constPlain?.[1] || '').replace(/^@?(?:konst|const)\./i, '') || (constId.startsWith('builtin:') ? constId.slice(8) : '');
  const entry = (catalog?.constants || []).find(c => (constId && c.id === constId) || String(c.key || '').toLowerCase() === key.toLowerCase()) || null;
  const isCustomOrgConst = Boolean(entry && !entry.builtin);
  const builtin = !isCustomOrgConst ? resolveBuiltinConst(raw) || resolveBuiltinConst(key) : null;
  const cadence = !isCustomOrgConst ? getLiveClockCadence(raw) : null;

  const cached = graphResolved?.get?.(raw);
  const directRes = cached || (resolveToken ? resolveToken(raw) : '');
  let display = directRes && directRes !== raw ? directRes : '';
  if (!display || display === raw) {
   if (entry?.value !== undefined && !String(entry.value).startsWith('=')) {
    display = String(entry.value);
   } else if (builtin) {
    display = String(builtin.value);
   } else {
    display = `@konst.${key}`;
   }
  }
  if (builtin && cadence) {
   return {
    kind: 'clock',
    raw,
    key: builtin.key,
    liveClock: cadence,
    liveKey: builtin.key,
    display,
    plain: display,
    meta: {...(entry || {}), ...builtin, desc: CLOCK_DESC_BY_KEY[builtin.key] || entry?.detail || 'Live-tid & datum'}
   };
  }
  const unit = entry?.unit ? ` ${entry.unit}` : '';
  const fullDisplay = unit && !display.endsWith(entry.unit) ? `${display}${unit}` : display;
  return {
   kind: 'data',
   raw,
   key,
   display: fullDisplay,
   plain: fullDisplay,
   meta: entry || {key, value: display}
  };
 }

 // 4c. [[ref:stream:id(:field)?|@stream.slug.field]] / @stream.slug(.field)?
 const streamBr = raw.match(/^\[\[ref:stream:([A-Za-z0-9_-]+)(?::([A-Za-zÅÄÖåäö0-9_.-]+))?(?:\|([^\]]*))?\]\]$/i);
 const streamPlain = raw.match(/^@stream\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*)(?:\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*))?$/i);
 if (streamBr || streamPlain) {
  const streamId = streamBr?.[1] || '';
  const lbl = String(streamBr?.[3] || '').trim();
  const lblMatch = lbl.match(/^@?stream\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_-]*)(?:\.([a-zA-ZåäöÅÄÖ_][a-zA-Z0-9åäöÅÄÖ_.-]*))?$/i);
  const slug = streamPlain?.[1] || lblMatch?.[1] || '';
  const field = streamBr?.[2] || streamPlain?.[2] || lblMatch?.[2] || '';
  const entry =
   (catalog?.streams || []).find(s => {
    const idMatch = streamId && (s.streamId === streamId || s.id === streamId);
    const slugMatch = slug && String(s.slug || '').toLowerCase() === slug.toLowerCase();
    if (!idMatch && !slugMatch) return false;
    if (!field) return true;
    return String(s.field || '').toLowerCase() === field.toLowerCase();
   }) || null;
  const cached = graphResolved?.get?.(raw);
  const directRes = cached || (resolveToken ? resolveToken(raw) : '');
  let display = directRes && directRes !== raw ? directRes : '';
  if (!display || display === raw) {
   display =
    entry?.value !== undefined && entry?.value !== null && entry?.value !== ''
     ? String(entry.value)
     : field
       ? `@stream.${slug || streamId}.${field}`
       : `@stream.${slug || streamId}`;
  }
  const unit = entry?.unit ? ` ${entry.unit}` : '';
  const fullDisplay = unit && !display.endsWith(entry.unit) ? `${display}${unit}` : display;
  const status = entry?.blocked || display === '🔒 Intern data' || display === '🔒 Stream frånkopplad' ? 'locked' : entry?.status || 'fresh';
  return {
   kind: 'stream',
   raw,
   streamId: entry?.streamId || entry?.id || streamId,
   slug: entry?.slug || slug,
   field,
   status,
   cachedAt: entry?.cachedAt || null,
   display: fullDisplay,
   plain: fullDisplay,
   meta: entry || {streamId, slug, field, value: display, status}
  };
 }

 // 4d. [[ref:msg:id|@msg.label]] eller [[ref:msg:id|@msg.label|snapshot=...]]
 const parsedMsg = /^\[\[ref:msg:/i.test(raw) ? parseGraphRefToken(raw) : null;
 if (parsedMsg?.kind === 'msg') {
  const {msgId, label, frozenQuote} = parsedMsg;
  const entry = (catalog?.messages || []).find(m => m && (m.msgId === msgId || m.id === msgId)) || null;
  const direct = graphResolved?.get?.(raw) || (resolveToken ? resolveToken(raw) : '');
  const display = frozenQuote || (direct && direct !== raw ? direct : '') || entry?.subject || label || msgId;
  return {kind: 'msg', raw, id: msgId, display, plain: display, meta: {msgId, frozen: Boolean(frozenQuote), ...(entry || {})}};
 }

 // 4c. Inline interaktiv tärning: {{dice}}, {{tärning}}, {{d20}}, {{2d6}}
 const diceInfo = parseDiceToken(raw, {scopeId: widgetScope});
 if (diceInfo) {
  const wState = readWidgetState(diceInfo.id, {getWidgetState, getRoomTimer, getRoomContext, now});
  const disp = computeDiceDisplay(diceInfo, wState);
  return {
   kind: 'dice',
   raw,
   id: diceInfo.id,
   count: diceInfo.count,
   sides: diceInfo.sides,
   spec: diceInfo.spec,
   rolled: disp.rolled,
   total: disp.total,
   rolls: disp.rolls,
   rollCount: disp.rollCount,
   history: disp.history,
   faceSvg: disp.faceSvg,
   faceKey: disp.faceKey,
   display: disp.display,
   plain: disp.plain,
   meta: {...diceInfo, state: wState}
  };
 }

 // 4d. 12 universella arbetsflödeswidgets + mustache timer/countdown
 const timerInfo = parseTimerToken(raw, now, {scopeId: widgetScope});
 if (timerInfo) {
  const wState = readWidgetState(timerInfo.id, {getWidgetState, getRoomTimer, getRoomContext, now, isTimer: true});
  const disp = computeTimerStateDisplay(wState, timerInfo.specInfo, now);
  return {
   kind: 'timer',
   raw,
   id: timerInfo.id,
   spec: timerInfo.spec,
   specInfo: timerInfo.specInfo,
   liveTimer: timerInfo.id,
   running: disp.running,
   done: disp.done,
   display: disp.text,
   plain: disp.text,
   meta: {state: wState, specInfo: timerInfo.specInfo, isRoomTimer: timerInfo.isRoomTimer}
  };
 }

 const cdInfo = parseCountdownToken(raw, now, {scopeId: widgetScope});
 if (cdInfo) {
  const wState = readWidgetState(cdInfo.id, {getWidgetState, getRoomContext, now});
  const mergedCd = wState && typeof wState === 'object' ? {...cdInfo, ...wState, label: wState.label || cdInfo.label} : cdInfo;
  const disp = computeCountdownDisplay(mergedCd, now);
  return {
   kind: 'countdown',
   raw,
   id: cdInfo.id,
   spec: cdInfo.spec,
   liveCountdown: cdInfo.id,
   done: disp.done,
   display: disp.text,
   plain: disp.text,
   meta: {cdInfo, disp, state: wState}
  };
 }

 const wfChip = raw.startsWith('{{') && raw.endsWith('}}') ? classifyWorkflowWidgetChip(raw, {getWidgetState, getRoomContext, widgetScope, now}) : null;
 if (wfChip) return wfChip;

 // 5. [[ref:ark:...]] eller {{...}} formel/uttryck
 if (raw.startsWith('[[ref:ark:') || (raw.startsWith('{{') && raw.endsWith('}}'))) {
  return classifyDataOrLivingToken(raw, {resolveToken, graphResolved, catalog, preserveContextTokens});
 }

 // 5b. Live inline-widgets: [[status:...]], [[poll:...]], [[pick:...]], @online, [[progress:...]], [[qr:...]]

 const statusInfo = parseStatusToken(raw);
 if (statusInfo) {
  const wState = readWidgetState(statusInfo.id, {getWidgetState, getRoomContext, now});
  const stateVal = STATUS_STATES.find(s => s.toLowerCase() === String(wState?.state || '').toLowerCase()) || statusInfo.initialState;
  return {
   kind: 'status',
   raw,
   id: statusInfo.id,
   status: stateVal,
   statusKey: stateVal.toLowerCase(),
   display: stateVal,
   plain: stateVal,
   meta: {state: wState, label: statusInfo.label}
  };
 }

 const pollInfo = parsePollToken(raw);
 if (pollInfo) {
  const wState = readWidgetState(pollInfo.id, {getWidgetState, getRoomContext, now});
  const ctx = resolveContextObject(getRoomContext);
  const actorId = String(ctx?.actorId || ctx?.actor?.id || '').trim();
  const pollData = computePollDisplay(pollInfo, wState, actorId);
  const display = pollData.options.map((o, i) => `${o} ${pollData.counts[i]}`).join(' · ');
  return {
   kind: 'poll',
   raw,
   id: pollInfo.id,
   options: pollData.options,
   counts: pollData.counts,
   myVote: pollData.myVote,
   totalVotes: pollData.totalVotes,
   display,
   plain: display,
   meta: {state: wState, pollData}
  };
 }

 const pickInfo = parsePickToken(raw);
 if (pickInfo) {
  const wState = readWidgetState(pickInfo.id, {getWidgetState, getRoomContext, now});
  const winner = wState?.winner || null;
  const display = winner?.name || pickInfo.label || 'Slumpa';
  return {
   kind: 'pick',
   raw,
   id: pickInfo.id,
   mode: pickInfo.mode,
   winner,
   display,
   plain: winner?.name ? `🎲 ${winner.name}` : display,
   meta: {state: wState, pickInfo}
  };
 }

 if (/^@online$/i.test(raw)) {
  const ctx = resolveContextObject(getRoomContext);
  const disp = computeOnlineDisplay(ctx);
  return {
   kind: 'online',
   raw,
   count: disp.count,
   display: disp.label,
   plain: disp.label,
   meta: disp
  };
 }

 if (/^\[\[progress:[^\]]+\]\]$/i.test(raw)) {
  const ctx = resolveContextObject(getRoomContext);
  const disp = computeProgressDisplay(raw, ctx);
  return {
   kind: 'progress',
   raw,
   done: disp.done,
   total: disp.total,
   display: disp.label,
   plain: disp.label,
   meta: disp
  };
 }

 const roomCtxForQr = resolveContextObject(getRoomContext);
 const qrInfo = parseQrToken(raw, {joinUrl: roomCtxForQr?.joinUrl || roomCtxForQr?.roomUrl || ''});
 if (qrInfo) {
  const svg = qrInfo.valid ? renderQrWidgetSvg(qrInfo.safeTarget, {size: 136, border: 2}) : '';
  return {
   kind: 'qr',
   raw,
   target: qrInfo.rawTarget,
   safeTarget: qrInfo.safeTarget,
   valid: qrInfo.valid,
   svg,
   display: qrInfo.label,
   plain: `QR: ${qrInfo.label}`,
   meta: qrInfo
  };
 }

 // 6. Fristående @Handle som matchar en kollega i katalogen
 if (raw.startsWith('@')) {
  const handle = raw.slice(1).toLowerCase();
  const rootHandle = handle.split('.')[0];
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  if (!entry && !allowUnmatchedMention) return null;
  const cached = graphResolved?.get?.(raw);
  const resolved = cached || (typeof resolveToken === 'function' ? resolveToken(raw) : '');
  const display = resolved && resolved !== raw ? resolved : raw;
  return {
   kind: 'person',
   raw,
   id: String(entry?.id || rootHandle),
   view: 'handle',
   compact: false,
   display,
   plain: String(entry?.displayName || raw.slice(1)),
   meta: entry
  };
 }

 return null;
}

function mapPersonTokensInText(rawText, mapper, catalog = null) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const tokens = scanConceptTokens(str);
 if (!tokens.length) return str;
 let [out, last] = ['', 0];
 for (const tok of tokens) {
  if (tok.start > last) out += str.slice(last, tok.start);
  const chip = classifyTokenToChip(tok.raw, {catalog});
  out += chip?.kind === 'person' ? mapper(tok.raw) : tok.raw;
  last = tok.end;
 }
 return last < str.length ? out + str.slice(last) : out;
}

/** Returnerar true om texten innehåller minst ett person-chip. */
export function textHasPersonChips(rawText, {catalog = null} = {}) {
 const str = String(rawText ?? '');
 return Boolean(str && scanConceptTokens(str).some(tok => classifyTokenToChip(tok.raw, {catalog})?.kind === 'person'));
}

/** Skriver om alla person-tokens i en text så att initialer visas eller döljs. */
export function rewritePersonAvatarInText(rawText, hideAvatar = true, {catalog = null} = {}) {
 return mapPersonTokensInText(rawText, tok => setPersonChipAvatar(tok, hideAvatar, {catalog}), catalog);
}

/** Skriver om alla person-tokens i en text till ett gemensamt visningsläge. */
export function rewritePersonViewsInText(rawText, viewMode = 'handle', {catalog = null} = {}) {
 return mapPersonTokensInText(rawText, tok => setPersonChipViewMode(tok, viewMode, {catalog}), catalog);
}
