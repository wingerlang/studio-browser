// Klassificering av Concept-tokens (@person, /link, /data, /sum, /img, klockor och live-widgets).

import {evaluateSyncMathOrBuiltin, getLiveClockCadence, resolveBuiltinConst} from '../protocol/graph.mjs';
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
 renderQrWidgetSvg
} from './liveWidgets.mjs';
import {
 CHIP_TOKEN_RE,
 CLOCK_DESC_BY_KEY,
 findPersonEntry,
 formatPersonViewDisplay,
 parseEntraBracketToken,
 readWidgetState,
 resolveContextObject,
 safeUrl,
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
 *  now?: number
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
  now = Date.now()
 } = {}
) {
 const raw = String(rawToken || '');

 // 0. Kompakt [@namn]-kortform
 const shortMention = raw.match(/^\[@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)\]$/);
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

 // 1. [[ref:entra:id|@label|view=...]] eller .prop
 const parsedEntra = parseEntraBracketToken(raw);
 if (parsedEntra) {
  const {id, labelPart, viewMode, prop} = parsedEntra;
  const entry = findPersonEntry(catalog, {id});
  const resolved = graphResolved?.get?.(raw) || (resolveToken ? resolveToken(raw) : '');
  const baseHandle = labelPart ? (labelPart.startsWith('@') ? labelPart : `@${labelPart}`) : `@${entry?.handle || id}`;
  const fullName = String(entry?.displayName || baseHandle.replace(/^@+/, ''));
  let display;
  if (prop) {
   display = resolved && resolved !== raw ? resolved : `${baseHandle}.${prop}`;
  } else if (viewMode !== 'handle') {
   display = formatPersonViewDisplay(viewMode, {baseHandle, fullName, entry});
  } else {
   display = resolved && resolved !== raw ? resolved : baseHandle;
  }
  const compact = !prop && viewMode === 'avatar';
  return {
   kind: 'person',
   raw,
   id,
   prop,
   view: viewMode,
   compact,
   display,
   plain: prop ? display : fullName,
   meta: entry
  };
 }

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

 // 5. [[ref:ark:...]] eller {{...}} formel/uttryck
 if (raw.startsWith('[[ref:ark:') || (raw.startsWith('{{') && raw.endsWith('}}'))) {
  const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
  const inner = isMustache ? raw.slice(2, -2).trim() : '';
  if (isMustache && /^(?:today(?:\.|$)|meeting\.|office\.|period\.|daysUntil:|slide\.)/i.test(inner)) {
   return null;
  }
  const cached = graphResolved?.get?.(raw);
  const resolved = cached || (resolveToken ? resolveToken(raw) : '');
  let display = resolved && resolved !== raw ? resolved : '';
  if (!display && inner) {
   const syncRes = evaluateSyncMathOrBuiltin(inner, {catalog, constants: catalog?.constants});
   if (syncRes?.matched && syncRes.display !== undefined && syncRes.display !== '') {
    display = String(syncRes.display);
   }
  }
  if (isMustache && !display) {
   return null;
  }
  if (!display) display = inner || raw;
  const liveClock = inner ? getLiveClockCadence(raw) || getLiveClockCadence(inner) : null;
  return {
   kind: 'data',
   raw,
   ...(liveClock ? {liveClock, liveKey: inner} : {}),
   display,
   plain: display,
   meta: {expr: raw, value: display}
  };
 }

 // 5b. Live inline-widgets: [[timer:...]], @timer, [[status:...]], [[poll:...]], [[countdown:...]], [[pick:...]], @online, [[progress:...]], [[qr:...]]
 const timerInfo = parseTimerToken(raw, now);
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

 const cdInfo = parseCountdownToken(raw, now);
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
  const resolved = cached || (resolveToken ? resolveToken(raw) : '');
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

/** Returnerar true om texten innehåller minst ett person-chip. */
export function textHasPersonChips(rawText, {catalog = null} = {}) {
 const str = String(rawText ?? '');
 if (!str) return false;
 const re = new RegExp(CHIP_TOKEN_RE.source, 'gi');
 for (const m of str.matchAll(re)) {
  const chip = classifyTokenToChip(m[0], {catalog});
  if (chip?.kind === 'person') return true;
 }
 return false;
}

/** Skriver om alla person-tokens i en text till ett gemensamt visningsläge. */
export function rewritePersonViewsInText(rawText, viewMode = 'handle', {catalog = null} = {}) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const re = new RegExp(CHIP_TOKEN_RE.source, 'gi');
 return str.replace(re, full => {
  const chip = classifyTokenToChip(full, {catalog});
  if (chip?.kind !== 'person') return full;
  return setPersonChipViewMode(full, viewMode, {catalog});
 });
}
