// @ts-nocheck — legacy DOM chip module (typed incrementally in follow-up waves)
// Delade Concept-chips: renderar @person, /link, /data, /sum, /img och live-klockor som stilrena kapslar
// (utan att exponera råa `[[ref:...]]`-koder) med hovringskort, visningslägen och "Konvertera till text".

import {evaluateSyncMathOrBuiltin, getLiveClockCadence, resolveBuiltinConst} from '../protocol/graph.mjs';
import {createHoverIntent} from './hoverIntent.mjs';
import {
 STATUS_STATES,
 computeCountdownDisplay,
 computeOnlineDisplay,
 computePollDisplay,
 computeProgressDisplay,
 computeTimerStateDisplay,
 parseCountdownToken,
 parsePickToken,
 parsePollToken,
 parseQrToken,
 parseStatusToken,
 parseTimerEditSpec,
 parseTimerToken,
 renderQrWidgetSvg
} from './liveWidgets.mjs';
import {applyInlineMarkdownHtml} from './textFormat.mjs';
import {openShareQrModal} from './share.mjs';
import {escHtml, formatRelativeTimeSv} from './tokens.mjs';

export const PERSON_CHIP_VIEWS = ['handle', 'first', 'full', 'role', 'avatar'];
export const PERSON_CHIP_VIEW_LABELS = {
 handle: '@Handle',
 first: 'Förnamn',
 full: 'Fullt namn',
 role: 'Namn + roll',
 avatar: 'Initialer'
};

const CHIP_TOKEN_RE =
 /\[\[ref:(?:entra|konst|const|ark|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_-]+)*|\[\[link:[^:\]]+:[^\]]+\]\]|\[\[img:[^\]]+\]\]|\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\[@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\]|\{\{[\s\S]*?\}\}|@(?:konst|const|stream)\.[a-zA-ZåäöÅÄÖ_](?:[a-zA-Z0-9åäöÅÄÖ_:-]|(?:\.(?=[a-zA-Z0-9åäöÅÄÖ_:-])))*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@hh:mm(?::ss)?(?![A-Za-z0-9ÅÄÖåäö_:-])|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@([A-Za-zÅÄÖåäö_](?:[A-Za-z0-9ÅÄÖåäö_-]|(?:\.(?=[A-Za-z0-9ÅÄÖåäö_:-])))*)/gi;

const CLOCK_DESC_BY_KEY = {
 hhmm: 'Klockslag (HH:MM)',
 'hh:mm': 'Klockslag live (HH:MM)',
 tid: 'Klockslag (HH:MM)',
 time: 'Klockslag (HH:MM)',
 hhmmss: 'Klockslag med sekunder (HH:MM:SS)',
 'hh:mm:ss': 'Klockslag live med sekunder (HH:MM:SS)',
 klocka: 'Klockslag med sekunder (HH:MM:SS)',
 clock: 'Klockslag med sekunder (HH:MM:SS)',
 datum: 'Dagens datum (YYYY-MM-DD)',
 idag: 'Dagens datum (YYYY-MM-DD)',
 today: 'Dagens datum (YYYY-MM-DD)',
 date: 'Dagens datum (YYYY-MM-DD)',
 vecka: 'Aktuellt veckonummer',
 week: 'Aktuellt veckonummer'
};

function safeUrl(raw) {
 const s = String(raw || '').trim();
 if (!s) return '';
 if (s.startsWith('/') || s.startsWith('data:image/') || /^https?:\/\//i.test(s)) return s;
 return '';
}

function initialsOf(name) {
 const parts = String(name || '')
  .replace(/^@+/, '')
  .trim()
  .split(/[\s._-]+/)
  .filter(Boolean);
 if (!parts.length) return '?';
 if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
 return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Hjälpare som löser korta/inbyggda klock- och datumtokens via Graph-motorn. */
export function resolveClockBuiltinToken(raw, nowInput = Date.now()) {
 return resolveBuiltinConst(raw, nowInput);
}

/** Synkron utvärdering av ren matte och inbyggda klock-/datumkonstanter (utan eval). */
export function evaluateSyncChipExpression(expr, ctx = {}) {
 return evaluateSyncMathOrBuiltin(expr, ctx);
}

function findPersonEntry(catalog, {id = '', handle = ''} = {}) {
 const list = catalog?.entra || [];
 if (id) {
  const byId = list.find(p => p.id === id || String(p.insertText || '').includes(id));
  if (byId) return byId;
 }
 const low = String(handle || '').toLowerCase();
 if (!low) return null;
 return (
  list.find(p => {
   const ph = String(p.handle || '').toLowerCase();
   const dn = String(p.displayName || '').toLowerCase();
   return ph === low || dn === low || dn.split(/\s+/)[0] === low;
  }) || null
 );
}

function extractPersonRole(entry, fullName) {
 const direct = String(entry?.jobTitle || entry?.role || '').trim();
 if (direct) return direct;
 const detail = String(entry?.detail || '').trim();
 if (detail) {
  const lowName = String(fullName || '').toLowerCase();
  const lowOffice = String(entry?.office || entry?.officeLocation || '').toLowerCase();
  const parts = detail
   .split('·')
   .map(s => s.trim())
   .filter(Boolean)
   .filter(p => p.toLowerCase() !== lowName && (!lowOffice || p.toLowerCase() !== lowOffice));
  if (parts[0]) return parts[0];
 }
 return String(entry?.department || entry?.office || entry?.officeLocation || '').trim();
}

function formatPersonViewDisplay(viewMode, {baseHandle, fullName, entry}) {
 const cleanName = String(fullName || baseHandle.replace(/^@+/, '')).trim();
 if (viewMode === 'first') {
  return cleanName.split(/\s+/)[0] || baseHandle.replace(/^@+/, '');
 }
 if (viewMode === 'full') {
  return cleanName;
 }
 if (viewMode === 'role') {
  const role = extractPersonRole(entry, cleanName);
  return role ? `${cleanName} · ${role}` : cleanName;
 }
 if (viewMode === 'avatar') {
  return initialsOf(cleanName || baseHandle);
 }
 return baseHandle;
}

function parseEntraBracketToken(raw) {
 const entraBr = String(raw || '').match(/^\[\[ref:entra:([A-Za-z0-9_-]+)(?:\|([^\]]*))?\]\](?:\.([A-Za-zÅÄÖåäö0-9_.-]+))?$/i);
 if (!entraBr) return null;
 const id = entraBr[1];
 const prop = entraBr[3] || '';
 const pipeParts = String(entraBr[2] ?? '').split('|');
 let labelPart = '';
 let viewMode = 'handle';
 for (const part of pipeParts) {
  const trimmed = part.trim();
  if (!trimmed) continue;
  const vm = trimmed.match(/^view\s*=\s*([a-z0-9_-]+)$/i);
  if (vm) {
   const candidate = vm[1].toLowerCase();
   if (PERSON_CHIP_VIEWS.includes(candidate)) viewMode = candidate;
  } else if (!labelPart) {
   labelPart = trimmed;
  }
 }
 return {id, labelPart, viewMode, prop};
}

/** Konverterar valfri person-referens till kanonisk token med önskat visningsläge (`handle`, `first`, `full`, `role`, `avatar`). */
export function setPersonChipViewMode(rawToken, viewMode = 'handle', {catalog = null} = {}) {
 const raw = String(rawToken || '');
 const nextView = PERSON_CHIP_VIEWS.includes(String(viewMode || '').toLowerCase()) ? String(viewMode).toLowerCase() : 'handle';

 const parsed = parseEntraBracketToken(raw);
 if (parsed) {
  const entry = findPersonEntry(catalog, {id: parsed.id});
  const baseHandle = parsed.labelPart ? (parsed.labelPart.startsWith('@') ? parsed.labelPart : `@${parsed.labelPart}`) : `@${entry?.handle || parsed.id}`;
  const propSuffix = parsed.prop ? `.${parsed.prop}` : '';
  return nextView === 'handle'
   ? `[[ref:entra:${parsed.id}|${baseHandle}]]${propSuffix}`
   : `[[ref:entra:${parsed.id}|${baseHandle}|view=${nextView}]]${propSuffix}`;
 }

 const shortMention = raw.match(/^\[@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)\]$/);
 if (shortMention) {
  const rawHandle = shortMention[1];
  const rootHandle = rawHandle.split('.')[0];
  const propSuffix = rawHandle.includes('.') ? `.${rawHandle.slice(rootHandle.length + 1)}` : '';
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  if (!entry?.id) return raw;
  const baseHandle = `@${entry.handle || rootHandle}`;
  return nextView === 'handle'
   ? `[[ref:entra:${entry.id}|${baseHandle}]]${propSuffix}`
   : `[[ref:entra:${entry.id}|${baseHandle}|view=${nextView}]]${propSuffix}`;
 }

 if (raw.startsWith('@') && !/^@(?:konst|const)\./i.test(raw)) {
  const rawHandle = raw.slice(1);
  const rootHandle = rawHandle.split('.')[0];
  const propSuffix = rawHandle.includes('.') ? `.${rawHandle.slice(rootHandle.length + 1)}` : '';
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  if (!entry?.id) return raw;
  const baseHandle = `@${entry.handle || rootHandle}`;
  return nextView === 'handle'
   ? `[[ref:entra:${entry.id}|${baseHandle}]]${propSuffix}`
   : `[[ref:entra:${entry.id}|${baseHandle}|view=${nextView}]]${propSuffix}`;
 }

 return raw;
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

/** Växlar klock-token mellan minutupplösning (`@hh:mm` / `@const.tid`) och sekundupplösning (`@hh:mm:ss` / `@const.hhmmss`). */
export function setClockChipViewMode(rawToken, targetMode = '') {
 const raw = String(rawToken || '').trim();
 if (!raw) return raw;
 const isMustache = raw.startsWith('{{') && raw.endsWith('}}');
 const inner = isMustache ? raw.slice(2, -2).trim() : raw;
 const low = inner.toLowerCase();
 const normTarget = String(targetMode || '')
  .trim()
  .toLowerCase();
 const currentlySeconds = low === '@hh:mm:ss' || low === '@klocka' || low === '@clock' || /^@(?:konst|const)\.(?:hhmmss|klocka|clock)$/i.test(inner);
 const wantSeconds =
  normTarget === 'hh:mm:ss' || normTarget === 'hhmmss' || normTarget === 'second' || normTarget === 'klocka'
   ? true
   : normTarget === 'hh:mm' || normTarget === 'hhmm' || normTarget === 'minute' || normTarget === 'tid'
     ? false
     : !currentlySeconds;

 let nextInner = inner;
 const constMatch = inner.match(/^(@(?:konst|const))\.(tid|hhmm|time|hhmmss|klocka|clock)$/i);
 if (constMatch) {
  const prefix = constMatch[1];
  nextInner = `${prefix}.${wantSeconds ? 'hhmmss' : 'tid'}`;
 } else if (low === '@hh:mm' || low === '@hh:mm:ss' || low === '@tid' || low === '@klocka' || low === '@clock' || low === '@time') {
  nextInner = wantSeconds ? '@hh:mm:ss' : '@hh:mm';
 } else {
  return raw;
 }

 return isMustache ? `{{${nextInner}}}` : nextInner;
}

function resolveContextObject(getRoomContext) {
 if (!getRoomContext) return {};
 return typeof getRoomContext === 'function' ? getRoomContext() || {} : getRoomContext;
}

function readWidgetState(id, {getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now(), isTimer = false} = {}) {
 if (isTimer && typeof getRoomTimer === 'function') {
  const rt = getRoomTimer(id, now);
  if (rt) return rt;
 }
 if (typeof getWidgetState === 'function') {
  const ws = getWidgetState(id, now);
  if (ws) return ws;
 } else if (getWidgetState && typeof getWidgetState === 'object' && id && getWidgetState[id]) {
  return getWidgetState[id];
 }
 const ctx = resolveContextObject(getRoomContext);
 const widgetsMap = ctx?.widgets ?? ctx?.liveWidgets ?? ctx?.doc?.liveWidgets;
 if (widgetsMap && typeof widgetsMap === 'object' && id && widgetsMap[id]) {
  return widgetsMap[id];
 }
 return null;
}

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
   id: entry?.id || handle,
   view: 'handle',
   compact: false,
   display: `@${entry?.handle || handle}`,
   plain: entry?.displayName || handle,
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
  const fullName = entry?.displayName || baseHandle.replace(/^@+/, '');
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
   id: entry?.id || rootHandle,
   view: 'handle',
   compact: false,
   display,
   plain: entry?.displayName || raw.slice(1),
   meta: entry
  };
 }

 return null;
}

const CHIP_ICON_BY_KIND = {
 link: '↗',
 clock: '🕒',
 stream: '◉',
 timer: '⏱',
 status: '●',
 poll: '📊',
 countdown: '⏳',
 pick: '🎲',
 online: '👥',
 progress: '✅',
 qr: '▣'
};

export function renderChipSpanHtml(chip, occ = 0) {
 if (!chip) return '';
 const iconHtml =
  chip.kind === 'person'
   ? `<span class="c-chip-av" aria-hidden="true">${escHtml(initialsOf(chip.meta?.displayName || chip.plain || chip.display))}</span>`
   : chip.kind === 'img' && chip.url
     ? `<img class="c-chip-thumb" src="${escHtml(chip.url)}" alt="">`
     : chip.kind === 'stream'
       ? '<span class="c-chip-dot" aria-hidden="true"></span>'
       : `<span class="c-chip-ico" aria-hidden="true">${CHIP_ICON_BY_KIND[chip.kind] || '⚡'}</span>`;

 const cls = ['c-chip', `c-chip-${escHtml(chip.kind)}`, chip.compact ? 'c-chip-compact' : '', chip.done ? 'is-done' : '', chip.running ? 'is-running' : '']
  .filter(Boolean)
  .join(' ');
 const extraAttrs = [
  chip.compact && chip.plain ? `title="${escHtml(chip.plain)}" aria-label="${escHtml(chip.plain)}"` : '',
  chip.kind === 'stream' && chip.status ? `data-stream-status="${escHtml(chip.status)}"` : '',
  chip.kind === 'stream' && chip.streamId ? `data-stream-id="${escHtml(chip.streamId)}"` : '',
  chip.liveClock ? `data-live-clock="${escHtml(chip.liveClock)}"` : '',
  chip.liveKey ? `data-live-key="${escHtml(chip.liveKey)}"` : '',
  chip.liveTimer ? `data-live-timer="${escHtml(chip.liveTimer)}"` : '',
  chip.kind === 'timer' && chip.spec ? `data-timer-spec="${escHtml(chip.spec)}"` : '',
  chip.liveCountdown ? `data-live-countdown="${escHtml(chip.liveCountdown)}"` : '',
  chip.kind === 'countdown' && chip.spec ? `data-countdown-spec="${escHtml(chip.spec)}"` : '',
  chip.kind === 'status' && chip.statusKey ? `data-status="${escHtml(chip.statusKey)}"` : ''
 ]
  .filter(Boolean)
  .join(' ');

 const lblHtml =
  chip.kind === 'poll' && Array.isArray(chip.options)
   ? `<span class="c-chip-lbl">${chip.options
      .map(
       (opt, idx) =>
        `<button type="button" class="c-poll-opt${chip.myVote === idx ? ' is-voted' : ''}" data-poll-opt="${idx}" aria-pressed="${chip.myVote === idx ? 'true' : 'false'}">${escHtml(opt)} <span class="c-poll-cnt">${chip.counts?.[idx] ?? 0}</span></button>`
      )
      .join('')}</span>`
   : `<span class="c-chip-lbl">${escHtml(chip.display)}</span>`;

 return `<span class="${cls}" contenteditable="false" tabindex="0" data-chip-kind="${escHtml(chip.kind)}" data-chip-raw="${escHtml(chip.raw)}" data-chip-plain="${escHtml(chip.plain)}" data-chip-occ="${Number(occ) || 0}"${extraAttrs ? ` ${extraAttrs}` : ''}>${iconHtml}${lblHtml}</span>`;
}

/**
 * Renders raw Concept text (with [[ref:...]], [[link:...]], {{...}}, @konst.*, [[img:...]], @hh:mm och live-widgets) as safe rich HTML
 * with sleek non-editable Concept chips inside text/edit surfaces.
 */
export function renderRichConceptHtml(
 rawText,
 {
  resolveToken = null,
  graphResolved = null,
  catalog = null,
  allowUnmatchedMention = false,
  getWidgetState = null,
  getRoomTimer = null,
  getRoomContext = null,
  now = Date.now()
 } = {}
) {
 const str = String(rawText ?? '');
 if (!str) return '';

 let out = '';
 let lastIdx = 0;
 const occMap = new Map();
 const re = new RegExp(CHIP_TOKEN_RE.source, 'gi');
 for (const m of str.matchAll(re)) {
  const full = m[0];
  const idx = m.index ?? 0;
  if (idx > lastIdx) {
   out += applyInlineMarkdownHtml(escHtml(str.slice(lastIdx, idx)));
  }
  const chip = classifyTokenToChip(full, {
   resolveToken,
   graphResolved,
   catalog,
   allowUnmatchedMention,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   now
  });
  if (chip) {
   const occ = occMap.get(chip.raw) || 0;
   occMap.set(chip.raw, occ + 1);
   out += renderChipSpanHtml(chip, occ);
  } else {
   const fallback = full.startsWith('{{') && full.endsWith('}}') && typeof resolveToken === 'function' ? resolveToken(full) || full : full;
   out += applyInlineMarkdownHtml(escHtml(fallback));
  }
  lastIdx = idx + full.length;
 }
 if (lastIdx < str.length) {
  out += applyInlineMarkdownHtml(escHtml(str.slice(lastIdx)));
 }
 return out.replace(/\r?\n/g, '<br>');
}

/** Skapar ett levande DOM-chip (`<span class="c-chip ...">`) för omedelbar infogning i contenteditable. */
export function createChipElement(item, displayText, rawToken, opts = {}) {
 const chip = classifyTokenToChip(rawToken, opts) || {
  kind:
   item?.kind === 'room-link'
    ? 'link'
    : item?.kind === 'clock'
      ? 'clock'
      : item?.kind === 'stream'
        ? 'stream'
        : item?.kind === 'const' || item?.kind === 'ark-range' || item?.kind === 'formula' || item?.kind === 'deck-token'
          ? 'data'
          : 'person',
  raw: rawToken,
  streamId: item?.streamId || item?.id || '',
  status: item?.status || 'fresh',
  display: displayText || item?.label || rawToken,
  plain: String(displayText || item?.displayName || item?.title || rawToken).replace(/^@+/, ''),
  meta: item || null
 };
 if (displayText) chip.display = displayText;

 const span = document.createElement('span');
 span.className = ['c-chip', `c-chip-${chip.kind}`, chip.compact ? 'c-chip-compact' : '', chip.done ? 'is-done' : '', chip.running ? 'is-running' : '']
  .filter(Boolean)
  .join(' ');
 span.setAttribute('contenteditable', 'false');
 span.setAttribute('tabindex', '0');
 span.dataset.chipKind = chip.kind;
 span.dataset.chipRaw = rawToken;
 span.dataset.chipPlain = chip.plain || chip.display;
 if (chip.kind === 'stream' && chip.status) span.dataset.streamStatus = chip.status;
 if (chip.kind === 'stream' && chip.streamId) span.dataset.streamId = chip.streamId;
 if (chip.liveClock) span.dataset.liveClock = chip.liveClock;
 if (chip.liveKey) span.dataset.liveKey = chip.liveKey;
 if (chip.liveTimer) span.dataset.liveTimer = chip.liveTimer;
 if (chip.kind === 'timer' && chip.spec) span.dataset.timerSpec = chip.spec;
 if (chip.liveCountdown) span.dataset.liveCountdown = chip.liveCountdown;
 if (chip.kind === 'countdown' && chip.spec) span.dataset.countdownSpec = chip.spec;
 if (chip.kind === 'status' && chip.statusKey) span.dataset.status = chip.statusKey;
 if (chip.compact && chip.plain) {
  span.setAttribute('title', chip.plain);
  span.setAttribute('aria-label', chip.plain);
 }

 if (chip.kind === 'person') {
  const av = document.createElement('span');
  av.className = 'c-chip-av';
  av.setAttribute('aria-hidden', 'true');
  av.textContent = initialsOf(item?.displayName || chip.plain || chip.display);
  span.appendChild(av);
 } else if (chip.kind === 'stream') {
  const dot = document.createElement('span');
  dot.className = 'c-chip-dot';
  dot.setAttribute('aria-hidden', 'true');
  span.appendChild(dot);
 } else {
  const ico = document.createElement('span');
  ico.className = 'c-chip-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = CHIP_ICON_BY_KIND[chip.kind] || '⚡';
  span.appendChild(ico);
 }

 const lbl = document.createElement('span');
 lbl.className = 'c-chip-lbl';
 if (chip.kind === 'poll' && Array.isArray(chip.options) && typeof document?.createElement === 'function') {
  chip.options.forEach((opt, idx) => {
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = `c-poll-opt${chip.myVote === idx ? ' is-voted' : ''}`;
   btn.dataset.pollOpt = String(idx);
   btn.setAttribute('aria-pressed', chip.myVote === idx ? 'true' : 'false');
   btn.textContent = `${opt} `;
   const cnt = document.createElement('span');
   cnt.className = 'c-poll-cnt';
   cnt.textContent = String(chip.counts?.[idx] ?? 0);
   btn.appendChild(cnt);
   lbl.appendChild(btn);
  });
 } else {
  lbl.textContent = chip.display;
 }
 span.appendChild(lbl);
 return span;
}

/**
 * Walks a rich contenteditable DOM subtree and serializes `.c-chip` pills back into canonical raw tokens.
 */
export function serializeRichEditable(rootEl) {
 if (!rootEl) return '';
 const walk = node => {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent || '';
  if (node.nodeType !== 1) return '';
  const el = node;
  if (el.classList?.contains('c-chip') || el.dataset?.chipRaw) {
   return el.dataset.chipRaw || el.textContent || '';
  }
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'BR') return '\n';
  let inner = '';
  for (const child of el.childNodes || []) {
   inner += walk(child);
  }
  if ((tag === 'B' || tag === 'STRONG') && inner) return `**${inner}**`;
  if ((tag === 'I' || tag === 'EM') && inner) return `*${inner}*`;
  if (tag === 'U' && inner) return `__${inner}__`;
  if ((tag === 'S' || tag === 'DEL' || tag === 'STRIKE') && inner) return `~~${inner}~~`;
  if ((tag === 'DIV' || tag === 'P') && el.previousSibling) {
   return inner.startsWith('\n') ? inner : `\n${inner}`;
  }
  return inner;
 };
 return walk(rootEl).replace(/\u00a0/g, ' ');
}

export function convertTokenToPlainText(rawText, rawToken, plainText, occurrence = 0) {
 const src = String(rawText ?? '');
 const tok = String(rawToken ?? '');
 if (!tok) return src;
 const targetOcc = Math.max(0, Math.floor(Number(occurrence) || 0));
 const firstIdx = src.indexOf(tok);
 if (firstIdx < 0) return src;
 let matchIdx = firstIdx;
 if (targetOcc > 0) {
  let cursor = firstIdx;
  let found = true;
  for (let i = 1; i <= targetOcc; i++) {
   const nextIdx = src.indexOf(tok, cursor + tok.length);
   if (nextIdx < 0) {
    found = false;
    break;
   }
   cursor = nextIdx;
  }
  if (found) matchIdx = cursor;
 }
 const replacement = String(plainText ?? tok);
 return `${src.slice(0, matchIdx)}${replacement}${src.slice(matchIdx + tok.length)}`;
}

/** Konverterar alla [[ref:...]], [[link:...]], [[img:...]], [[timer/status/poll/countdown/pick/progress/qr:...]] och [@namn]-koder i en text till läsbar vanlig text. */
export function convertBracketTokensToReadable(
 rawText,
 {catalog = null, resolveToken = null, graphResolved = null, getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now()} = {}
) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const bracketRe =
  /\[\[ref:(?:entra|konst|const|ark|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|\[\[link:[^:\]]+:[^\]]+\]\]|\[\[img:[^\]]+\]\]|\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\[@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\]/gi;
 return str.replace(bracketRe, full => {
  const chip = classifyTokenToChip(full, {
   catalog,
   resolveToken,
   graphResolved,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   now,
   allowUnmatchedMention: true
  });
  return chip?.plain || chip?.display || full;
 });
}

const LIVE_WIDGET_CHIP_SELECTOR =
 '.c-chip[data-chip-kind="poll"], .c-chip[data-chip-kind="status"], .c-chip[data-chip-kind="pick"], .c-chip[data-chip-kind="online"], .c-chip[data-chip-kind="progress"]';

function syncWidgetChipDom(hostChip, nextInfo) {
 if (!hostChip || !nextInfo) return;
 if (hostChip.dataset) {
  const nextPlain = nextInfo.plain || nextInfo.display || hostChip.dataset.chipRaw || '';
  if (hostChip.dataset.chipPlain !== nextPlain) {
   hostChip.dataset.chipPlain = nextPlain;
  }
  if (nextInfo.kind === 'status' && nextInfo.statusKey && hostChip.dataset.status !== nextInfo.statusKey) {
   hostChip.dataset.status = nextInfo.statusKey;
  }
 }
 hostChip.classList?.toggle?.('is-done', Boolean(nextInfo.done));
 hostChip.classList?.toggle?.('is-running', Boolean(nextInfo.running));
 const lbl = hostChip.querySelector?.('.c-chip-lbl');
 if (!lbl) return;
 if (nextInfo.kind === 'poll' && Array.isArray(nextInfo.options)) {
  const btns = [...(hostChip.querySelectorAll?.('[data-poll-opt]') || [])];
  if (btns.length > 0) {
   btns.forEach((btn, idx) => {
    const rawOpt = btn.dataset?.pollOpt ?? btn.getAttribute?.('data-poll-opt');
    const optIdx = rawOpt !== undefined && rawOpt !== null && rawOpt !== '' ? Number(rawOpt) : idx;
    if (!Number.isInteger(optIdx) || optIdx < 0 || optIdx >= nextInfo.options.length) return;
    const isVoted = nextInfo.myVote === optIdx;
    btn.classList?.toggle?.('is-voted', isVoted);
    btn.setAttribute?.('aria-pressed', isVoted ? 'true' : 'false');
    const cnt = btn.querySelector?.('.c-poll-cnt');
    const nextCount = String(nextInfo.counts?.[optIdx] ?? 0);
    if (cnt && cnt.textContent !== nextCount) cnt.textContent = nextCount;
   });
  } else if (nextInfo.display !== undefined && lbl.textContent !== nextInfo.display) {
   lbl.textContent = nextInfo.display;
  }
 } else if (nextInfo.display !== undefined && lbl.textContent !== nextInfo.display) {
  lbl.textContent = nextInfo.display;
 }
}

/**
 * Synkroniserar live-widgetchips (poll, status, pick, online, progress) in-place i en DOM-behållare
 * utan att återskapa DOM-noder, omgivande textnoder eller markörposition i fokuserad `[contenteditable]`.
 */
export function syncLiveWidgetChipsInPlace(containerEl, {getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now()} = {}) {
 if (!containerEl || typeof containerEl.querySelectorAll !== 'function') return 0;
 const currentNow = typeof now === 'function' ? now() : now;
 const chips = [...containerEl.querySelectorAll(LIVE_WIDGET_CHIP_SELECTOR)];
 let synced = 0;
 for (const chipEl of chips) {
  const raw = chipEl?.dataset?.chipRaw || chipEl?.getAttribute?.('data-chip-raw') || '';
  if (!raw) continue;
  const nextInfo = classifyTokenToChip(raw, {
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   now: currentNow
  });
  if (!nextInfo) continue;
  syncWidgetChipDom(chipEl, nextInfo);
  synced += 1;
 }
 return synced;
}

/**
 * Kopplar hovrings-/fokuskort, klicknavigering, visningslägen, widget-åtgärder och "Konvertera till text" till valfri container/shadowRoot.
 */
export function bindConceptChipInteractions(
 rootEl,
 {
  getCatalog = null,
  canEdit = () => false,
  allowPollVote = null,
  getWidgetState = null,
  getRoomTimer = null,
  getRoomContext = null,
  now = () => Date.now(),
  hoverDelayMs = 240,
  hoverMaxSpeed = 180,
  onWidgetAction = null,
  onConvertToText = null,
  onUpdateToken = null,
  onNavigateRoom = null,
  onOpenView = null,
  onPingPerson = null
 } = {}
) {
 if (!rootEl || typeof rootEl.addEventListener !== 'function') return () => {};
 const readNow = () => (typeof now === 'function' ? now() : now);
 let card = null;
 let activeChip = null;
 let hideTimer = null;

 const removeCard = () => {
  clearTimeout(hideTimer);
  hideTimer = null;
  card?.remove();
  card = null;
  activeChip = null;
 };

 const scheduleHide = () => {
  clearTimeout(hideTimer);
  if (activeChip && !activeChip.isConnected) {
   removeCard();
   return;
  }
  hideTimer = setTimeout(() => removeCard(), 200);
 };

 const applyInPlaceChipUpdate = (hostChip, parentEditable, newRaw, nextInfo, fallbackPlain) => {
  if (!hostChip || !parentEditable) return;
  if (hostChip.dataset) {
   hostChip.dataset.chipRaw = newRaw;
   hostChip.dataset.chipPlain = nextInfo?.plain || fallbackPlain || nextInfo?.display || newRaw;
   if (nextInfo?.liveClock) hostChip.dataset.liveClock = nextInfo.liveClock;
   else delete hostChip.dataset.liveClock;
   if (nextInfo?.liveKey) hostChip.dataset.liveKey = nextInfo.liveKey;
   else delete hostChip.dataset.liveKey;
  }
  const lbl = hostChip.querySelector?.('.c-chip-lbl');
  if (lbl && nextInfo?.display !== undefined) {
   lbl.textContent = nextInfo.display;
  }
  hostChip.classList?.toggle?.('c-chip-compact', Boolean(nextInfo?.compact));
  if (nextInfo?.compact && (nextInfo?.plain || fallbackPlain)) {
   const label = nextInfo.plain || fallbackPlain;
   hostChip.setAttribute?.('title', label);
   hostChip.setAttribute?.('aria-label', label);
  } else {
   hostChip.removeAttribute?.('title');
   hostChip.removeAttribute?.('aria-label');
  }
  parentEditable.dispatchEvent?.(new Event('input', {bubbles: true}));
 };

 const canVoteOnPoll = chipEl => {
  if (typeof allowPollVote === 'function') return Boolean(allowPollVote(chipEl));
  if (allowPollVote !== null && allowPollVote !== undefined) return Boolean(allowPollVote);
  const editable = typeof canEdit === 'function' ? Boolean(canEdit(chipEl)) : Boolean(canEdit);
  const ctx = resolveContextObject(getRoomContext);
  return editable || ctx?.allowGuestPoll !== false;
 };

 const invokeWidgetAction = (chipEl, payload) => {
  if (!onWidgetAction) return;
  const res = onWidgetAction(payload);
  const refresh = () => {
   if (!chipEl?.isConnected) return;
   const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
   const nextInfo = classifyTokenToChip(chipEl.dataset?.chipRaw || '', {
    catalog,
    getWidgetState,
    getRoomTimer,
    getRoomContext,
    now: readNow()
   });
   if (nextInfo) syncWidgetChipDom(chipEl, nextInfo);
   if (activeChip === chipEl) showCardForChip(chipEl);
  };
  if (res && typeof res.then === 'function') {
   res.then(refresh).catch(() => {});
  } else {
   refresh();
  }
 };

 const showCardForChip = chipEl => {
  clearTimeout(hideTimer);
  if (!chipEl || !chipEl.isConnected) {
   if (activeChip && !activeChip.isConnected) removeCard();
   return;
  }
  activeChip = chipEl;
  const hostEditable = chipEl.closest?.('[contenteditable]') || null;
  const chipOccurrence = Number(chipEl.dataset?.chipOcc || 0) || 0;
  const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
  let raw = chipEl.dataset.chipRaw || '';
  const plain = chipEl.dataset.chipPlain || chipEl.textContent || '';
  let info = classifyTokenToChip(raw, {catalog, getWidgetState, getRoomTimer, getRoomContext, now: readNow()}) || {
   kind: chipEl.dataset.chipKind || 'person',
   raw,
   display: chipEl.textContent || '',
   plain
  };

  if (!card) {
   card = document.createElement('div');
   card.className = 'c-hover-card';
   card.setAttribute('role', 'dialog');
   const preventFocusSteal = ev => {
    if (!ev.target?.closest?.('input, textarea, select')) {
     ev.preventDefault();
    }
   };
   card.addEventListener('pointerdown', preventFocusSteal);
   card.addEventListener('mousedown', preventFocusSteal);
   card.addEventListener('pointerenter', () => clearTimeout(hideTimer));
   card.addEventListener('pointerleave', scheduleHide);
   (rootEl.nodeType === 11 ? rootEl : rootEl.ownerDocument?.body || document.body).appendChild(card);
  }

  const editable = typeof canEdit === 'function' ? Boolean(canEdit(chipEl)) : Boolean(canEdit);
  const pollVotable = canVoteOnPoll(chipEl);
  let headerBadge = 'CONCEPT';
  let titleText = info.display || plain;
  let metaLines = [];
  let primaryBtn = '';
  let viewsHtml = '';

  if (info.kind === 'person') {
   headerBadge = 'KOLLEGA · ENTRA';
   const p = info.meta || {};
   titleText = p.displayName || info.plain || info.display;
   if (p.jobTitle || p.department) metaLines.push([p.jobTitle, p.department].filter(Boolean).join(' · '));
   if (p.office || p.officeLocation) metaLines.push(`Kontor: ${p.office || p.officeLocation}`);
   if (p.mail || p.email) metaLines.push(p.mail || p.email);
   if (editable && onUpdateToken && !info.prop && (raw.startsWith('[[ref:entra:') || p.id || raw.startsWith('[@'))) {
    const activeView = info.view || 'handle';
    viewsHtml = `<div class="c-hc-views" role="group" aria-label="Visningsläge">${PERSON_CHIP_VIEWS.map(
     v =>
      `<button type="button" class="c-hc-view-btn${v === activeView ? ' is-active' : ''}" data-hc-person-view="${v}" aria-pressed="${v === activeView ? 'true' : 'false'}">${escHtml(PERSON_CHIP_VIEW_LABELS[v])}</button>`
    ).join('')}</div>`;
   }
  } else if (info.kind === 'link') {
   headerBadge = `LÄNK · ${String(info.tool || 'DOKUMENT').toUpperCase()}`;
   titleText = info.display;
   metaLines.push(`/c/r/${info.roomId || ''}`);
   if (info.roomId) {
    primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-nav="${escHtml(info.roomId)}">Öppna dokument ↗</button>`;
   }
  } else if (info.kind === 'img') {
   headerBadge = 'BILDBANK';
   titleText = info.display;
   if (info.url) {
    metaLines.push(`<img class="c-hc-img" src="${escHtml(info.url)}" alt="${escHtml(titleText)}">`);
   }
  } else if (info.kind === 'clock') {
   headerBadge = info.liveClock === 'second' ? 'LIVE KLOCKA · SEKUND' : 'LIVE TID & DATUM';
   titleText = chipEl.textContent || info.display;
   metaLines.push(`Token: ${raw}`);
   if (info.meta?.desc) metaLines.push(info.meta.desc);
   const supportsToggle = setClockChipViewMode(raw, 'hh:mm') !== setClockChipViewMode(raw, 'hh:mm:ss');
   if (editable && onUpdateToken && supportsToggle) {
    const isSec = info.liveClock === 'second';
    viewsHtml = `<div class="c-hc-views" role="group" aria-label="Tidsformat"><button type="button" class="c-hc-view-btn${!isSec ? ' is-active' : ''}" data-hc-clock-mode="hh:mm" aria-pressed="${!isSec ? 'true' : 'false'}">HH:MM</button><button type="button" class="c-hc-view-btn${isSec ? ' is-active' : ''}" data-hc-clock-mode="hh:mm:ss" aria-pressed="${isSec ? 'true' : 'false'}">HH:MM:SS</button></div>`;
   }
  } else if (info.kind === 'timer') {
   headerBadge = info.isRoomTimer ? 'RUMMETS DELADE TIMER' : 'FRISTÅENDE TIMER';
   titleText = chipEl.querySelector?.('.c-chip-lbl')?.textContent || info.display;
   if (info.specInfo?.targetHhMm) metaLines.push(`Måltid: ${info.specInfo.targetHhMm}`);
   metaLines.push(info.isRoomTimer ? 'Synkad för hela rummet (@timer)' : `Egen instans · #${String(info.id || '').slice(0, 12)}`);
   if (editable && onWidgetAction) {
    const isRunning = Boolean(info.running);
    primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-timer-action="${isRunning ? 'pause' : 'start'}">${isRunning ? '⏸ Pausa' : '▶ Starta'}</button><button type="button" class="c-hc-btn" data-hc-timer-action="add" data-delta-ms="-60000">-1m</button><button type="button" class="c-hc-btn" data-hc-timer-action="add" data-delta-ms="60000">+1m</button><button type="button" class="c-hc-btn" data-hc-timer-action="reset">↺ Återställ</button>`;
    viewsHtml = `<div class="c-hc-views" role="group" aria-label="Snabbval tid">${['1m', '3m', '5m', '10m', '15m']
     .map(p => `<button type="button" class="c-hc-view-btn${info.spec === p ? ' is-active' : ''}" data-hc-timer-preset="${p}">${p}</button>`)
     .join('')}</div>`;
   }
  } else if (info.kind === 'status') {
   headerBadge = 'STATUS';
   titleText = info.display;
   if (info.meta?.label) metaLines.push(info.meta.label);
   if (editable && onWidgetAction) {
    viewsHtml = `<div class="c-hc-views" role="group" aria-label="Statusläge">${STATUS_STATES.map(
     st =>
      `<button type="button" class="c-hc-view-btn${st === info.status ? ' is-active' : ''}" data-hc-status-set="${escHtml(st)}" aria-pressed="${st === info.status ? 'true' : 'false'}">${escHtml(st)}</button>`
    ).join('')}</div>`;
   }
  } else if (info.kind === 'poll') {
   headerBadge = 'SNABBOMRÖSTNING';
   titleText = 'Rösta direkt';
   metaLines.push(`Totalt ${info.totalVotes || 0} röster`);
   if (pollVotable && onWidgetAction && Array.isArray(info.options)) {
    viewsHtml = `<div class="c-hc-views" role="group" aria-label="Röstningsalternativ">${info.options
     .map(
      (opt, idx) =>
       `<button type="button" class="c-hc-view-btn${info.myVote === idx ? ' is-active' : ''}" data-hc-poll-vote="${idx}" aria-pressed="${info.myVote === idx ? 'true' : 'false'}">${escHtml(opt)} (${info.counts?.[idx] ?? 0})</button>`
     )
     .join('')}</div>`;
   }
  } else if (info.kind === 'countdown') {
   headerBadge = 'NEDRÄKNING';
   titleText = chipEl.querySelector?.('.c-chip-lbl')?.textContent || info.display;
   if (info.spec) metaLines.push(`Mål: ${info.spec}`);
  } else if (info.kind === 'pick') {
   headerBadge = 'SLUMPA DELTAGARE';
   titleText = info.display;
   if (info.meta?.state?.history?.length) metaLines.push(`Tidigare val: ${info.meta.state.history.length}`);
   if (editable && onWidgetAction) {
    primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-pick-roll="1">🎲 Slumpa ny</button>`;
   }
  } else if (info.kind === 'progress') {
   headerBadge = 'DOKUMENTPROGRESS';
   titleText = info.display;
   metaLines.push(`${info.done ?? 0} av ${info.total ?? 0} uppgifter avklarade`);
  } else if (info.kind === 'online') {
   headerBadge = 'NÄRVARO LIVE';
   titleText = info.display;
   metaLines.push('Aktiva deltagare i rummet just nu');
  } else if (info.kind === 'qr') {
   headerBadge = 'QR-KOD';
   titleText = info.meta?.label || info.safeTarget || 'Ogiltig QR';
   if (info.svg) {
    metaLines.push(`<div class="c-hc-qr-box">${info.svg}</div>`);
    if (info.safeTarget) metaLines.push(info.safeTarget);
    primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-qr-open="1">⤢ Visa stor QR</button>`;
   } else {
    metaLines.push('Ogiltig eller osäker QR-adress.');
   }
  } else if (info.kind === 'stream') {
   const statusMap = {fresh: 'LIVE', stale: 'STALE', frozen: 'FRYST', locked: 'LÅST'};
   headerBadge = `LIVE STREAM · ${statusMap[info.status] || 'LIVE'}`;
   titleText = chipEl.textContent || info.display;
   const tokenSlug = info.slug || info.streamId || 'stream';
   metaLines.push(`Token: @stream.${tokenSlug}${info.field ? `.${info.field}` : ''}`);
   if (info.meta?.title) metaLines.push(`Källa: ${info.meta.title}`);
   if (info.cachedAt) {
    const rel = formatRelativeTimeSv(info.cachedAt, readNow());
    if (rel) metaLines.push(`Uppdaterad ${rel}`);
   }
   const refreshBtn =
    editable && info.streamId
     ? `<button type="button" class="c-hc-btn primary" data-hc-stream-refresh="${escHtml(info.streamId)}">↻ Uppdatera nu</button>`
     : '';
   const viewBtn = onOpenView ? `<button type="button" class="c-hc-btn" data-hc-view="data">Hantera streams</button>` : '';
   primaryBtn = `${refreshBtn}${viewBtn}`;
  } else {
   headerBadge = 'LIVE DATA & FORMEL';
   titleText = chipEl.textContent || info.display;
   if (info.meta?.key) metaLines.push(`Nyckel: @konst.${info.meta.key}`);
   else if (raw.startsWith('{{')) metaLines.push(`Formel: ${raw}`);
   if (info.meta?.labelText || info.meta?.detail) metaLines.push(info.meta.labelText || info.meta.detail);
   if (info.meta?.sourceNote) metaLines.push(`Källa: ${info.meta.sourceNote}`);
   if (onOpenView) {
    primaryBtn = `<button type="button" class="c-hc-btn primary" data-hc-view="data">Hantera datapunkter</button>`;
   }
  }

  const isFormulaToken = raw.startsWith('{{') && raw.endsWith('}}');
  const editFormulaBtn =
   editable && onUpdateToken && isFormulaToken ? `<button type="button" class="c-hc-btn" data-hc-formula-open="1">Ändra formel</button>` : '';
  const pingBtn = info.kind === 'person' && onPingPerson ? `<button type="button" class="c-hc-btn primary" data-hc-ping-open="1">💬 Skicka notis</button>` : '';
  const convertBtn = editable && onConvertToText ? `<button type="button" class="c-hc-btn" data-hc-convert="1">Konvertera till text</button>` : '';

  card.innerHTML = `
   <div class="c-hc-head"><span>${escHtml(headerBadge)}</span></div>
   <div class="c-hc-title">${escHtml(titleText)}</div>
   ${metaLines.map(line => (line.startsWith('<img ') || line.startsWith('<div class="c-hc-qr-box">') ? line : `<div class="c-hc-meta">${escHtml(line)}</div>`)).join('')}
   ${viewsHtml}
   ${primaryBtn || pingBtn || editFormulaBtn || convertBtn ? `<div class="c-hc-actions">${primaryBtn}${pingBtn}${editFormulaBtn}${convertBtn}</div>` : ''}
   ${
    info.kind === 'person' && onPingPerson
     ? `<form class="c-hc-ping-form" data-hc-ping-form="1" hidden>
         <input type="text" class="c-hc-ping-input" data-hc-ping-input="1" placeholder="Notis till ${escHtml(titleText)}…">
         <button type="submit" class="c-hc-btn primary">Skicka</button>
        </form>`
     : ''
   }
   ${
    editable && onUpdateToken && isFormulaToken
     ? `<form class="c-hc-formula-form" data-hc-formula-form="1" hidden>
         <input type="text" class="c-hc-ping-input" data-hc-formula-input="1" value="${escHtml(raw.slice(2, -2).trim())}" placeholder="t.ex. 10 + 10 eller sum(...)">
         <button type="submit" class="c-hc-btn primary">Spara</button>
        </form>`
     : ''
   }
   ${
    info.kind === 'timer' && editable && onWidgetAction
     ? `<form class="c-hc-timer-form" data-hc-timer-form="1">
         <input type="text" class="c-hc-ping-input c-hc-timer-spec" data-hc-timer-spec="1" value="${escHtml(info.spec || (info.specInfo?.durationMs ? `${Math.max(1, Math.round(info.specInfo.durationMs / 60000))}m` : '5m'))}" placeholder="Tid (5m, 90s, 14:30)" aria-label="Timerns tid">
         <input type="text" class="c-hc-ping-input c-hc-timer-lbl" data-hc-timer-lbl="1" value="${escHtml(info.meta?.state?.label ?? info.specInfo?.label ?? '')}" placeholder="Etikett (valfri)" aria-label="Timerns etikett">
         <button type="submit" class="c-hc-btn primary">Uppdatera</button>
        </form>`
     : ''
   }
  `;

  const rect = chipEl.getBoundingClientRect();
  const vw = globalThis.innerWidth || 1200;
  const vh = globalThis.innerHeight || 800;
  card.style.left = `${Math.round(Math.max(8, Math.min(vw - 296, rect.left)))}px`;
  card.style.top = `${Math.round(Math.max(8, Math.min(vh - 190, rect.bottom + 6)))}px`;

  card.querySelectorAll('[data-hc-person-view]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const nextView = ev.currentTarget.dataset.hcPersonView;
    const hostChip = activeChip;
    const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
    const newRaw = setPersonChipViewMode(raw, nextView, {catalog});
    const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
    if (hostChip?.isConnected) {
     applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, plain);
    }
    onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, viewMode: nextView, occurrence: chipOccurrence});
    if (hostChip?.isConnected && parentEditable) showCardForChip(hostChip);
    else removeCard();
   });
  });

  card.querySelectorAll('[data-hc-clock-mode]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const targetMode = ev.currentTarget.dataset.hcClockMode;
    const hostChip = activeChip;
    const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
    const newRaw = setClockChipViewMode(raw, targetMode);
    const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
    if (hostChip?.isConnected) {
     applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, nextInfo.display);
    }
    onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, clockMode: targetMode, occurrence: chipOccurrence});
    if (hostChip?.isConnected && parentEditable) showCardForChip(hostChip);
    else removeCard();
   });
  });

  card.querySelectorAll('[data-hc-timer-action]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const action = ev.currentTarget.dataset.hcTimerAction;
    const deltaMs = ev.currentTarget.dataset.deltaMs ? Number(ev.currentTarget.dataset.deltaMs) : undefined;
    const hostChip = activeChip;
    const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
    invokeWidgetAction(hostChip, {
     kind: 'timer',
     action,
     id: info.id,
     ...(deltaMs !== undefined ? {deltaMs} : {}),
     durationMs: info.specInfo?.durationMs,
     spec: info.spec,
     label: info.specInfo?.label,
     raw,
     chipEl: hostChip,
     parentEditable,
     occurrence: chipOccurrence
    });
   });
  });

  const applyTimerEdit = (specInputRaw, labelInputRaw) => {
   const parsed = parseTimerEditSpec(specInputRaw, readNow());
   if (!parsed) return;
   const hostChip = activeChip;
   const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
   const cleanSpec = String(parsed.specText || specInputRaw)
    .replace(/[|\]]/g, '')
    .trim();
   const nextLabel = String(labelInputRaw !== undefined ? labelInputRaw : parsed.label || '')
    .replace(/[|\]]/g, '')
    .trim();
   let updatedRaw = raw;
   if (!info.isRoomTimer && info.id) {
    updatedRaw = nextLabel ? `[[timer:${info.id}|${cleanSpec}|${nextLabel}]]` : `[[timer:${info.id}|${cleanSpec}]]`;
    if (hostChip?.isConnected && onUpdateToken && updatedRaw !== raw) {
     const nextInfo = classifyTokenToChip(updatedRaw, {catalog, getWidgetState, getRoomTimer, getRoomContext, now: readNow()}) || info;
     applyInPlaceChipUpdate(hostChip, parentEditable, updatedRaw, nextInfo, nextInfo.display);
     onUpdateToken({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw: updatedRaw, occurrence: chipOccurrence});
     raw = updatedRaw;
     info = nextInfo;
    }
   }
   invokeWidgetAction(hostChip, {
    kind: 'timer',
    action: 'set',
    id: info.id,
    spec: cleanSpec,
    durationMs: parsed.durationMs,
    label: nextLabel,
    keepRunning: Boolean(info.running),
    raw: updatedRaw,
    chipEl: hostChip,
    parentEditable,
    occurrence: chipOccurrence
   });
   if (hostChip?.isConnected) showCardForChip(hostChip);
  };

  card.querySelectorAll('[data-hc-timer-preset]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const specInput = ev.currentTarget.dataset.hcTimerPreset || '5m';
    const curLabel = card.querySelector('[data-hc-timer-lbl]')?.value ?? info.specInfo?.label ?? '';
    applyTimerEdit(specInput, curLabel);
   });
  });

  card.querySelector('[data-hc-timer-form]')?.addEventListener('submit', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const specVal = ev.currentTarget.querySelector('[data-hc-timer-spec]')?.value?.trim() || '';
   const lblVal = ev.currentTarget.querySelector('[data-hc-timer-lbl]')?.value ?? '';
   applyTimerEdit(specVal, lblVal);
  });

  card.querySelectorAll('[data-hc-status-set]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const nextState = ev.currentTarget.dataset.hcStatusSet;
    const hostChip = activeChip;
    const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
    invokeWidgetAction(hostChip, {
     kind: 'status',
     action: 'set',
     id: info.id,
     state: nextState,
     raw,
     chipEl: hostChip,
     parentEditable,
     occurrence: chipOccurrence
    });
   });
  });

  card.querySelectorAll('[data-hc-poll-vote]').forEach(btn => {
   btn.addEventListener('click', ev => {
    ev.preventDefault();
    ev.stopPropagation();
    const optionIdx = Number(ev.currentTarget.dataset.hcPollVote);
    const hostChip = activeChip;
    const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
    invokeWidgetAction(hostChip, {
     kind: 'poll',
     action: 'vote',
     id: info.id,
     optionIdx,
     optionCount: info.options?.length || 2,
     raw,
     chipEl: hostChip,
     parentEditable,
     occurrence: chipOccurrence
    });
   });
  });

  card.querySelector('[data-hc-pick-roll]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostChip = activeChip;
   const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
   invokeWidgetAction(hostChip, {
    kind: 'pick',
    action: 'roll',
    id: info.id,
    mode: info.mode,
    raw,
    chipEl: hostChip,
    parentEditable,
    occurrence: chipOccurrence
   });
  });

  card.querySelector('[data-hc-qr-open]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostMount = rootEl.nodeType === 11 ? rootEl : rootEl.ownerDocument?.body || document.body;
   removeCard();
   openShareQrModal(hostMount, {
    title: `QR · ${info.meta?.label || 'Skanna för att gå med'}`,
    joinUrl: info.safeTarget
   });
  });

  card.querySelector('[data-hc-formula-open]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const form = card.querySelector('[data-hc-formula-form]');
   if (!form) return;
   form.hidden = false;
   const inp = form.querySelector('[data-hc-formula-input]');
   inp?.focus();
   inp?.select?.();
  });

  card.querySelector('[data-hc-formula-form]')?.addEventListener('submit', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const inp = ev.currentTarget.querySelector('[data-hc-formula-input]');
   const expr = inp?.value?.trim() || '';
   if (!expr) return;
   const newRaw = expr.startsWith('{{') && expr.endsWith('}}') ? expr : `{{ ${expr} }}`;
   const hostChip = activeChip;
   const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
   const nextInfo = classifyTokenToChip(newRaw, {catalog}) || info;
   if (hostChip?.isConnected) {
    applyInPlaceChipUpdate(hostChip, parentEditable, newRaw, nextInfo, nextInfo.display);
   }
   removeCard();
   onUpdateToken?.({chipEl: hostChip, parentEditable, oldRaw: raw, newRaw, occurrence: chipOccurrence});
  });

  card.querySelector('[data-hc-nav]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const rid = ev.currentTarget.dataset.hcNav;
   removeCard();
   if (rid) onNavigateRoom?.(rid);
  });
  card.querySelector('[data-hc-view]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const view = ev.currentTarget.dataset.hcView;
   removeCard();
   if (view) onOpenView?.(view);
  });
  card.querySelector('[data-hc-stream-refresh]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const streamId = ev.currentTarget.dataset.hcStreamRefresh;
   const hostChip = activeChip;
   removeCard();
   const dispatchHost = rootEl.host || hostChip || rootEl;
   dispatchHost?.dispatchEvent?.(
    new CustomEvent('concept-stream-refresh', {
     bubbles: true,
     composed: true,
     detail: {streamId, slug: info.slug || ''}
    })
   );
  });
  card.querySelector('[data-hc-convert]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const hostChip = activeChip;
   const parentEditable = (hostChip?.isConnected ? hostChip.closest?.('[contenteditable]') : null) || hostEditable || null;
   const targetRaw = raw;
   const targetPlain = hostChip?.dataset?.chipPlain || plain;
   const isConnected = Boolean(hostChip?.isConnected);
   removeCard();
   if (isConnected && hostChip && parentEditable) {
    const textNode = document.createTextNode(targetPlain);
    hostChip.replaceWith(textNode);
    parentEditable.dispatchEvent(new Event('input', {bubbles: true}));
   }
   onConvertToText?.({chipEl: hostChip, parentEditable, raw: targetRaw, plain: targetPlain, occurrence: chipOccurrence});
  });
  card.querySelector('[data-hc-ping-open]')?.addEventListener('click', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const form = card.querySelector('[data-hc-ping-form]');
   if (!form) return;
   form.hidden = false;
   form.querySelector('[data-hc-ping-input]')?.focus();
  });
  card.querySelector('[data-hc-ping-form]')?.addEventListener('submit', ev => {
   ev.preventDefault();
   ev.stopPropagation();
   const inp = ev.currentTarget.querySelector('[data-hc-ping-input]');
   const msg = inp?.value?.trim() || '';
   if (!msg) return;
   const personMeta = info.meta || {};
   const payload = {
    targetUserId: personMeta.id || null,
    targetHandle: raw,
    targetName: titleText,
    message: msg
   };
   removeCard();
   onPingPerson?.(payload);
  });
 };

 const findChip = e => {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  for (const node of path) {
   if (node?.nodeType === 1 && node.classList?.contains('c-chip')) return node;
  }
  return e.target?.closest?.('.c-chip') || null;
 };

 const findPollOptBtn = e => {
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  for (const node of path) {
   if (node?.nodeType === 1 && (node.classList?.contains('c-poll-opt') || node.dataset?.pollOpt !== undefined)) return node;
  }
  return e.target?.closest?.('[data-poll-opt]') || null;
 };

 const hoverIntent = createHoverIntent({
  delayMs: hoverDelayMs,
  maxSpeedPxPerSec: hoverMaxSpeed,
  onIntent: chipEl => {
   if (chipEl?.isConnected) showCardForChip(chipEl);
  }
 });

 const onPointerDown = e => {
  const pollBtn = findPollOptBtn(e);
  if (pollBtn) {
   e.preventDefault();
  }
 };

 const onPointerOver = e => {
  if (activeChip && !activeChip.isConnected) {
   removeCard();
  }
  const chipEl = findChip(e);
  if (!chipEl) return;
  if (chipEl === activeChip && card) {
   clearTimeout(hideTimer);
   return;
  }
  hoverIntent.enter(chipEl, e.clientX, e.clientY);
 };
 const onPointerMove = e => {
  const chipEl = findChip(e);
  if (chipEl) {
   hoverIntent.move(chipEl, e.clientX, e.clientY);
  } else {
   hoverIntent.cancel();
  }
 };
 const onPointerOut = e => {
  if (activeChip && !activeChip.isConnected) {
   removeCard();
   return;
  }
  const chipEl = findChip(e);
  if (chipEl) hoverIntent.leave(chipEl);
  if (chipEl && chipEl === activeChip) scheduleHide();
 };
 const onClick = e => {
  hoverIntent.cancel();
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
   return;
  }
  const chipEl = findChip(e);
  if (!chipEl) return;
  const pollBtn = findPollOptBtn(e);
  if (pollBtn && chipEl.dataset.chipKind === 'poll') {
   e.preventDefault();
   e.stopPropagation();
   if (canVoteOnPoll(chipEl) && onWidgetAction) {
    const raw = chipEl.dataset.chipRaw || '';
    const catalog = typeof getCatalog === 'function' ? getCatalog() : null;
    const info = classifyTokenToChip(raw, {catalog, getWidgetState, getRoomTimer, getRoomContext, now: readNow()});
    const optionIdx = Number(pollBtn.dataset?.pollOpt ?? pollBtn.getAttribute?.('data-poll-opt'));
    if (info && Number.isInteger(optionIdx)) {
     invokeWidgetAction(chipEl, {
      kind: 'poll',
      action: 'vote',
      id: info.id,
      optionIdx,
      optionCount: info.options?.length || 2,
      raw,
      chipEl,
      parentEditable: chipEl.closest?.('[contenteditable]') || null,
      occurrence: Number(chipEl.dataset?.chipOcc || 0) || 0
     });
     return;
    }
   }
   showCardForChip(chipEl);
   return;
  }
  if (chipEl.dataset.chipKind === 'link') {
   const m = String(chipEl.dataset.chipRaw || '').match(/^\[\[link:[^:\]]+:([^|\]]+)/i);
   if (m?.[1] && !chipEl.closest?.('[contenteditable]')) {
    e.preventDefault();
    e.stopPropagation();
    removeCard();
    onNavigateRoom?.(m[1]);
    return;
   }
  }
  if (chipEl.closest?.('[contenteditable]')) {
   e.stopPropagation();
  }
  showCardForChip(chipEl);
 };

 const doc = rootEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
 const onDocCheckDetached = () => {
  if (activeChip && !activeChip.isConnected) removeCard();
 };

 rootEl.addEventListener('pointerdown', onPointerDown);
 rootEl.addEventListener('pointerover', onPointerOver);
 rootEl.addEventListener('pointermove', onPointerMove, {passive: true});
 rootEl.addEventListener('pointerout', onPointerOut);
 rootEl.addEventListener('click', onClick);
 if (doc && typeof doc.addEventListener === 'function') {
  doc.addEventListener('pointermove', onDocCheckDetached);
  doc.addEventListener('click', onDocCheckDetached);
 }

 return () => {
  hoverIntent.destroy();
  removeCard();
  rootEl.removeEventListener('pointerdown', onPointerDown);
  rootEl.removeEventListener('pointerover', onPointerOver);
  rootEl.removeEventListener('pointermove', onPointerMove);
  rootEl.removeEventListener('pointerout', onPointerOut);
  rootEl.removeEventListener('click', onClick);
  if (doc && typeof doc.removeEventListener === 'function') {
   doc.removeEventListener('pointermove', onDocCheckDetached);
   doc.removeEventListener('click', onDocCheckDetached);
  }
 };
}
