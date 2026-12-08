// Token-hjälpare, personvisningslägen, klockformat och kontextupplösning för Concept-chips.

import {evaluateSyncMathOrBuiltin, resolveBuiltinConst} from '../protocol/graph.mjs';

export {
 classifyDataOrLivingToken,
 classifyLivingProseChip,
 deriveSliderBounds,
 parseLivingChartToken,
 parseLivingSliderToken
} from './conceptChipsLiving.mjs';

export const PERSON_CHIP_VIEWS = ['handle', 'first', 'full', 'role', 'avatar'];
export const PERSON_CHIP_VIEW_LABELS = {
 handle: '@Handle',
 first: 'Förnamn',
 full: 'Fullt namn',
 role: 'Namn + roll',
 avatar: 'Initialer'
};

export const CHIP_TOKEN_RE =
 /\[\[ref:(?:entra|konst|const|ark|stream|msg):[^\]]+\]\](?:\.[A-Za-z\u00C0-\u024F0-9_-]+)*|\[\[link:[^:\]]+:[^\]]+\]\]|\[\[img:[^\]]+\]\]|\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\[@[A-Za-z\u00C0-\u024F_][A-Za-z0-9\u00C0-\u024F_.-]*\]|\{\{[\s\S]*?\}\}|@(?:konst|const|stream)\.[a-zA-Z\u00C0-\u024F_](?:[a-zA-Z0-9\u00C0-\u024F_:-]|(?:\.(?=[a-zA-Z0-9\u00C0-\u024F_:-])))*|(?:^|(?<=[^A-Za-z0-9\u00C0-\u024F_.]))@hh:mm(?::ss)?(?![A-Za-z0-9\u00C0-\u024F_:-])|(?:^|(?<=[^A-Za-z0-9\u00C0-\u024F_.]))@([A-Za-z\u00C0-\u024F_](?:[a-zA-Z0-9\u00C0-\u024F_-]|(?:\.(?=[a-zA-Z0-9\u00C0-\u024F_:-])))*)/gi;

export const CLOCK_DESC_BY_KEY = {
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

/**
 * @typedef {{
 *  kind: string,
 *  raw: string,
 *  display: string,
 *  plain: string,
 *  id?: string,
 *  key?: string,
 *  prop?: string,
 *  view?: string,
 *  compact?: boolean,
 *  hideAvatar?: boolean,
 *  backlinkCount?: number,
 *  meta?: (Record<string, unknown> & {
 *   state?: { history?: unknown[], label?: string },
 *   label?: string,
 *   displayName?: string,
 *   jobTitle?: string,
 *   department?: string,
 *   office?: string,
 *   officeLocation?: string,
 *   mail?: string,
 *   email?: string,
 *   id?: string,
 *   backlinkCount?: number,
 *   desc?: string,
 *   key?: string,
 *   labelText?: string,
 *   detail?: string,
 *   sourceNote?: string,
 *   title?: string
 *  }) | null,
 *  tool?: string,
 *  roomId?: string,
 *  url?: string,
 *  liveClock?: string,
 *  liveKey?: string,
 *  liveTimer?: string,
 *  liveCountdown?: string,
 *  spec?: string,
 *  specInfo?: { durationMs?: number, label?: string, targetHhMm?: string } & Record<string, unknown>,
 *  isRoomTimer?: boolean,
 *  done?: boolean | number,
 *  running?: boolean,
 *  status?: string,
 *  statusKey?: string,
 *  streamId?: string,
 *  slug?: string,
 *  field?: string,
 *  cachedAt?: number,
 *  options?: string[],
 *  myVote?: number | null,
 *  counts?: number[],
 *  totalVotes?: number,
 *  count?: number,
 *  sides?: number,
 *  rolled?: boolean,
 *  total?: number,
 *  rolls?: number[],
 *  rollCount?: number,
 *  history?: Array<{total?: number}>,
 *  faceSvg?: string,
 *  faceKey?: string,
 *  target?: string,
 *  safeTarget?: string,
 *  valid?: boolean,
 *  svg?: string,
 *  mode?: string,
 *  winner?: {name?: string} | null,
 *  min?: number,
 *  max?: number,
 *  step?: number,
 *  value?: number,
 *  unit?: string,
 *  label?: string,
 *  dirty?: boolean,
 *  chartType?: string,
 *  isArkNumeric?: boolean
 * }} ConceptChip
 */

/**
 * @typedef {{
 *  links?: Array<Record<string, unknown>>,
 *  constants?: Array<Record<string, unknown> & { id?: string, key?: string, unit?: string, value?: unknown, builtin?: boolean, detail?: string }>,
 *  streams?: Array<Record<string, unknown> & { id?: string, streamId?: string, slug?: string, field?: string, value?: unknown, unit?: string, blocked?: boolean, status?: string, cachedAt?: number | null }>,
 *  messages?: Array<Record<string, unknown> & { id?: string, msgId?: string, subject?: string }>,
 *  entra?: Array<Record<string, unknown>>,
 *  people?: Array<Record<string, unknown>>,
 *  livingProseResolve?: ((raw: string) => Record<string, unknown> | string | null) | null
 * } | null} ChipCatalog
 */

export function safeUrl(raw) {
 const s = String(raw || '').trim();
 if (!s) return '';
 if (s.startsWith('/') || s.startsWith('data:image/') || /^https?:\/\//i.test(s)) return s;
 return '';
}

export function initialsOf(name) {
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

export function findPersonEntry(catalog, {id = '', handle = ''} = {}) {
 const list = catalog?.entra || [];
 if (id) {
  const byId = list.find(p => p.id === id || String(p.insertText || '').includes(id));
  if (byId) return byId;
 }
 const low = String(handle || '').toLowerCase();
 if (!low) return null;
 const fold = s =>
  String(s || '')
   .toLowerCase()
   .normalize('NFD')
   .replace(/[\u0300-\u036f]/g, '');
 const folded = fold(low);
 return (
  list.find(p => {
   const ph = String(p.handle || '').toLowerCase();
   const dn = String(p.displayName || '').toLowerCase();
   return ph === low || dn === low || dn.split(/\s+/)[0] === low;
  }) ||
  list.find(p => {
   const ph = fold(p.handle);
   const dn = fold(p.displayName);
   return ph === folded || dn === folded || dn.split(/\s+/)[0] === folded;
  }) ||
  null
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

export function formatPersonViewDisplay(viewMode, {baseHandle, fullName, entry}) {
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

/** @returns {{id: string, labelPart: string, viewMode: string, prop: string, hideAvatar?: boolean} | null} */
export function parseEntraBracketToken(raw) {
 const entraBr = String(raw || '').match(/^\[\[ref:entra:([A-Za-z0-9_.:@-]+)(?:\|([^\]]*))?\]\](?:\.([A-Za-zÅÄÖåäö0-9_.-]+))?$/i);
 if (!entraBr) return null;
 const id = entraBr[1];
 const prop = entraBr[3] || '';
 const pipeParts = String(entraBr[2] ?? '').split('|');
 let labelPart = '';
 let viewMode = 'handle';
 let hideAvatar = false;
 for (const part of pipeParts) {
  const trimmed = part.trim();
  if (!trimmed) continue;
  const vm = trimmed.match(/^view\s*=\s*([a-z0-9_-]+)$/i);
  if (vm) {
   const candidate = vm[1].toLowerCase();
   if (PERSON_CHIP_VIEWS.includes(candidate)) viewMode = candidate;
  } else if (/^(?:av(?:atar)?\s*=\s*(?:0|off|false|none)|noav|initials\s*=\s*0)$/i.test(trimmed)) {
   hideAvatar = true;
  } else if (!labelPart) {
   labelPart = trimmed;
  }
 }
 return hideAvatar ? {id, labelPart, viewMode, prop, hideAvatar: true} : {id, labelPart, viewMode, prop};
}

/** Bygger ett färdigt `person`-chip för `[[ref:entra:id|@label|view=...|av=0]]`. */
export function buildEntraBracketChip(raw, {resolveToken = null, graphResolved = null, catalog = null} = {}) {
 const parsed = parseEntraBracketToken(raw);
 if (!parsed) return null;
 const {id, labelPart, viewMode, prop} = parsed;
 const entry = findPersonEntry(catalog, {id});
 const resolved = graphResolved?.get?.(raw) || (resolveToken ? resolveToken(raw) : '');
 const baseHandle = labelPart ? (labelPart.startsWith('@') ? labelPart : `@${labelPart}`) : `@${entry?.handle || id}`;
 const fullName = String(entry?.displayName || baseHandle.replace(/^@+/, ''));
 const display = prop
  ? resolved && resolved !== raw
   ? resolved
   : `${baseHandle}.${prop}`
  : viewMode !== 'handle'
    ? formatPersonViewDisplay(viewMode, {baseHandle, fullName, entry})
    : resolved && resolved !== raw
      ? resolved
      : baseHandle;
 const compact = !prop && viewMode === 'avatar';
 return {
  kind: 'person',
  raw,
  id,
  prop,
  view: viewMode,
  compact,
  hideAvatar: Boolean(parsed.hideAvatar && !compact),
  display,
  plain: prop ? display : fullName,
  meta: entry
 };
}

/** Tolkar `{{@andré}}`, `{{@andré|view=first}}` eller `{{@andré|av=0}}`. */
export function parseMustachePersonToken(raw) {
 const m = String(raw || '').match(/^\{\{\s*@([A-Za-z\u00C0-\u024F_][A-Za-z0-9\u00C0-\u024F_-]*)(?:\s*\|\s*([^}]+))?\s*\}\}$/);
 if (!m) return null;
 const rawHandle = m[1];
 const parts = String(m[2] || '').split('|');
 let viewMode = 'handle';
 let hideAvatar = false;
 for (const part of parts) {
  const trimmed = part.trim();
  if (!trimmed) continue;
  const vm = trimmed.match(/^view\s*=\s*([a-z0-9_-]+)$/i);
  if (vm) {
   const candidate = vm[1].toLowerCase();
   if (PERSON_CHIP_VIEWS.includes(candidate)) viewMode = candidate;
  } else if (/^(?:av(?:atar)?\s*=\s*(?:0|off|false|none)|noav|initials\s*=\s*0)$/i.test(trimmed)) {
   hideAvatar = true;
  }
 }
 return {rawHandle, viewMode, hideAvatar};
}

/** Bygger ett färdigt `person`-chip för `{{@namn}}` / `{{@namn|av=0}}`. */
export function buildMustachePersonChip(raw, catalog = null) {
 const parsed = parseMustachePersonToken(raw);
 if (!parsed) return null;
 const {rawHandle, viewMode, hideAvatar} = parsed;
 const entry = findPersonEntry(catalog, {handle: rawHandle});
 const baseHandle = `@${rawHandle}`;
 const fullName = String(entry?.displayName || rawHandle);
 const compact = viewMode === 'avatar';
 const display = viewMode !== 'handle' ? formatPersonViewDisplay(viewMode, {baseHandle, fullName, entry}) : baseHandle;
 return {
  kind: 'person',
  raw,
  id: String(entry?.id || rawHandle),
  view: viewMode,
  compact,
  hideAvatar: Boolean(hideAvatar && !compact),
  display,
  plain: fullName,
  meta: entry
 };
}

function buildPersonTokenParams(viewMode, hideAvatar) {
 const parts = [];
 if (viewMode !== 'handle') parts.push(`view=${viewMode}`);
 if (hideAvatar && viewMode !== 'avatar') parts.push('av=0');
 return parts.length ? `|${parts.join('|')}` : '';
}

/** Konverterar valfri person-referens till kanonisk token med önskat visningsläge och initial-alternativ. */
export function setPersonChipViewMode(rawToken, viewMode = 'handle', {catalog = null, hideAvatar = undefined} = {}) {
 const raw = String(rawToken || '');
 const nextView = PERSON_CHIP_VIEWS.includes(String(viewMode || '').toLowerCase()) ? String(viewMode).toLowerCase() : 'handle';

 const parsed = parseEntraBracketToken(raw);
 if (parsed) {
  const entry = findPersonEntry(catalog, {id: parsed.id});
  const baseHandle = parsed.labelPart ? (parsed.labelPart.startsWith('@') ? parsed.labelPart : `@${parsed.labelPart}`) : `@${entry?.handle || parsed.id}`;
  const propSuffix = parsed.prop ? `.${parsed.prop}` : '';
  const effHide = nextView === 'avatar' ? false : hideAvatar !== undefined ? Boolean(hideAvatar) : Boolean(parsed.hideAvatar);
  return `[[ref:entra:${parsed.id}|${baseHandle}${buildPersonTokenParams(nextView, effHide)}]]${propSuffix}`;
 }

 const mustachePerson = parseMustachePersonToken(raw);
 if (mustachePerson) {
  const rootHandle = mustachePerson.rawHandle.split('.')[0];
  const propSuffix = mustachePerson.rawHandle.includes('.') ? `.${mustachePerson.rawHandle.slice(rootHandle.length + 1)}` : '';
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  const effHide = nextView === 'avatar' ? false : hideAvatar !== undefined ? Boolean(hideAvatar) : Boolean(mustachePerson.hideAvatar);
  const suffix = buildPersonTokenParams(nextView, effHide);
  if (entry?.id && !propSuffix) {
   const baseHandle = `@${rootHandle}`;
   return `[[ref:entra:${entry.id}|${baseHandle}${suffix}]]`;
  }
  return `{{@${mustachePerson.rawHandle}${suffix}}}`;
 }

 const shortMention = raw.match(/^\[@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)\]$/);
 if (shortMention) {
  const rawHandle = shortMention[1];
  const rootHandle = rawHandle.split('.')[0];
  const propSuffix = rawHandle.includes('.') ? `.${rawHandle.slice(rootHandle.length + 1)}` : '';
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  const effHide = nextView === 'avatar' ? false : Boolean(hideAvatar);
  const suffix = buildPersonTokenParams(nextView, effHide);
  if (!entry?.id) return effHide || nextView !== 'handle' ? `{{@${rawHandle}${suffix}}}` : raw;
  const baseHandle = `@${entry.handle || rootHandle}`;
  return `[[ref:entra:${entry.id}|${baseHandle}${suffix}]]${propSuffix}`;
 }

 if (raw.startsWith('@') && !/^@(?:konst|const)\./i.test(raw)) {
  const rawHandle = raw.slice(1);
  const rootHandle = rawHandle.split('.')[0];
  const propSuffix = rawHandle.includes('.') ? `.${rawHandle.slice(rootHandle.length + 1)}` : '';
  const entry = findPersonEntry(catalog, {handle: rootHandle});
  const effHide = nextView === 'avatar' ? false : Boolean(hideAvatar);
  const suffix = buildPersonTokenParams(nextView, effHide);
  if (!entry?.id) return effHide || nextView !== 'handle' ? `{{@${rawHandle}${suffix}}}` : raw;
  const baseHandle = `@${entry.handle || rootHandle}`;
  return `[[ref:entra:${entry.id}|${baseHandle}${suffix}]]${propSuffix}`;
 }

 return raw;
}

export function setPersonChipAvatar(rawToken, hideAvatar, {catalog = null} = {}) {
 const raw = String(rawToken || '');
 const parsed = parseEntraBracketToken(raw) || parseMustachePersonToken(raw);
 const viewMode = parsed?.viewMode && parsed.viewMode !== 'avatar' ? parsed.viewMode : 'handle';
 return setPersonChipViewMode(raw, viewMode, {catalog, hideAvatar: Boolean(hideAvatar)});
}

export function togglePersonChipAvatar(rawToken, {catalog = null} = {}) {
 const raw = String(rawToken || '');
 const parsed = parseEntraBracketToken(raw) || parseMustachePersonToken(raw);
 const curHide = Boolean(parsed?.hideAvatar);
 return setPersonChipAvatar(raw, !curHide, {catalog});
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

export function resolveContextObject(getRoomContext) {
 if (!getRoomContext) return {};
 return typeof getRoomContext === 'function' ? getRoomContext() || {} : getRoomContext;
}

export function readWidgetState(id, {getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now(), isTimer = false} = {}) {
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

export function resolveChipWidgetScope(chipEl) {
 return chipEl?.closest?.('[data-widget-scope]')?.dataset?.widgetScope || '';
}
