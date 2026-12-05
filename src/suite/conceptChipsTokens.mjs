// Token-hjälpare, personvisningslägen, klockformat och kontextupplösning för Concept-chips.

import {evaluateSyncMathOrBuiltin, resolveBuiltinConst} from '../protocol/graph.mjs';

export const PERSON_CHIP_VIEWS = ['handle', 'first', 'full', 'role', 'avatar'];
export const PERSON_CHIP_VIEW_LABELS = {
 handle: '@Handle',
 first: 'Förnamn',
 full: 'Fullt namn',
 role: 'Namn + roll',
 avatar: 'Initialer'
};

export const CHIP_TOKEN_RE =
 /\[\[ref:(?:entra|konst|const|ark|stream):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_-]+)*|\[\[link:[^:\]]+:[^\]]+\]\]|\[\[img:[^\]]+\]\]|\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\[@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\]|\{\{[\s\S]*?\}\}|@(?:konst|const|stream)\.[a-zA-ZåäöÅÄÖ_](?:[a-zA-Z0-9åäöÅÄÖ_:-]|(?:\.(?=[a-zA-Z0-9åäöÅÄÖ_:-])))*|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@hh:mm(?::ss)?(?![A-Za-z0-9ÅÄÖåäö_:-])|(?:^|(?<=[^A-Za-z0-9ÅÄÖåäö_.]))@([A-Za-zÅÄÖåäö_](?:[a-zA-Z0-9ÅÄÖåäö_-]|(?:\.(?=[a-zA-Z0-9ÅÄÖåäö_:-])))*)/gi;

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
 *  winner?: {name?: string} | null
 * }} ConceptChip
 */

/**
 * @typedef {{
 *  links?: Array<Record<string, unknown>>,
 *  constants?: Array<Record<string, unknown> & { id?: string, key?: string, unit?: string, value?: unknown, builtin?: boolean, detail?: string }>,
 *  streams?: Array<Record<string, unknown> & { id?: string, streamId?: string, slug?: string, field?: string, value?: unknown, unit?: string, blocked?: boolean, status?: string, cachedAt?: number | null }>,
 *  entra?: Array<Record<string, unknown>>,
 *  people?: Array<Record<string, unknown>>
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

export function parseEntraBracketToken(raw) {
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
