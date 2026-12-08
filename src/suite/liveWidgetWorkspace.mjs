// Arbetsflödes-, närvaro-, mål-, vy-, QR- och godkännande-widgets för Concept-sviten (< 500 rader).
// Ren, deterministisk ESM utan DOM-beroenden eller .innerHTML.

import {parseActionSyntax} from '../core/actions.mjs';
import {extractDocumentReferences} from '../protocol/referenceIndex.mjs';
import {qrSvg} from '../qr/qr.mjs';
import {hashWidgetKey, splitMustacheParams} from './liveWidgetClock.mjs';

export const DECISION_STATUSES = Object.freeze(['proposed', 'decided', 'revisited']);
const DECISION_LABELS = {proposed: 'Föreslaget', decided: 'Beslutat', revisited: 'Omprövas'};
const WEEKDAY_DUE_RE = /(?:^|\s)@(idag|imorgon|måndag|tisdag|onsdag|torsdag|fredag|lördag|söndag|mandag|lordag|sondag|\d{4}-\d{2}-\d{2})(?=$|\s|[.,;])/i;

function extractTagSuffix(raw) {
 const m = String(raw || '').match(/#([A-Za-z0-9_-]+)\s*$/);
 return m ? {clean: raw.slice(0, m.index).trim(), tag: m[1].trim()} : {clean: String(raw || '').trim(), tag: ''};
}

function scopedId(kind, scopeId, key) {
 const cleanScope = String(scopeId || '').trim();
 return cleanScope ? `${kind}:${cleanScope}:${key}` : `${kind}:${key}`;
}

/** Beräknar dokumentprogress (`done/total klara`) från `ctx.docProgress` eller `extractDocumentReferences(ctx.doc)`. */
export function computeProgressDisplay(_rawToken = '[[progress:doc]]', ctx = {}) {
 const direct = typeof ctx?.docProgress === 'function' ? ctx.docProgress() : ctx?.docProgress;
 if (direct && Number.isFinite(Number(direct.done)) && Number.isFinite(Number(direct.total))) {
  const done = Math.max(0, Math.floor(Number(direct.done)));
  const total = Math.max(done, Math.floor(Number(direct.total)));
  return {done, total, label: `${done}/${total} klara`};
 }
 if (ctx?.doc && typeof ctx.doc === 'object') {
  const {todos = []} = extractDocumentReferences(ctx.doc, {entraDoc: ctx.entraDoc || null});
  const done = todos.filter(t => t.done).length;
  return {done, total: todos.length, label: `${done}/${todos.length} klara`};
 }
 return {done: 0, total: 0, label: '0/0 klara'};
}

/** Beräknar antal aktiva användare för `@online`. */
export function computeOnlineDisplay(ctx = {}) {
 let count = 1;
 if (Number.isFinite(Number(ctx?.onlineCount))) count = Math.max(0, Math.floor(Number(ctx.onlineCount)));
 else if (Array.isArray(ctx?.peers)) count = ctx.peers.length || 1;
 return {count, label: `${count} online`};
}

/** Validerar QR-mål mot XSS (`javascript:`, `data:` etc.). */
export function sanitizeQrTarget(rawTarget) {
 const s = String(rawTarget ?? '').trim();
 if (!s || s.length > 512 || /[\u0000-\u001f\u007f]/.test(s)) return '';
 if (s.startsWith('/')) return /^\/[\\/]/.test(s) ? '' : s;
 if (/^[A-Za-z0-9_-]{1,128}$/.test(s)) return `/c/r/${s}`;
 if (/^https?:\/\//i.test(s)) {
  try {
   const u = new URL(s);
   if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch {
   return '';
  }
 }
 return '';
}

/** Tolkar `[[qr:<target>|<label>]]`. */
export function parseQrToken(rawToken, opts = {}) {
 const m = String(rawToken || '')
  .trim()
  .match(/^\[\[qr:([^|\]]+)(?:\|([^\]]*))?\]\]$/i);
 if (!m) return null;
 const rawTarget = m[1].trim();
 const low = rawTarget.toLowerCase();
 const isCurrentRoom = low === 'room' || low === '@room' || rawTarget === '/';
 const fallbackUrl = String(opts?.joinUrl || opts?.roomUrl || globalThis.location?.href || '').trim();
 const safeTarget = isCurrentRoom ? sanitizeQrTarget(fallbackUrl) || '/' : sanitizeQrTarget(rawTarget);
 const label = String(m[2] || '').trim();
 return {
  rawTarget,
  safeTarget,
  isCurrentRoom,
  valid: Boolean(safeTarget),
  label: label || (isCurrentRoom ? 'Skanna för att gå med' : safeTarget || 'Ogiltig QR')
 };
}

/** Extraherar en ensam giltig `[[qr:...]]`-token när hela texten enbart består av en QR-token. */
export function extractSingleQrToken(rawText, opts = {}) {
 const trimmed = String(rawText || '').trim();
 if (!trimmed.startsWith('[[') || !trimmed.endsWith(']]')) return null;
 const parsed = parseQrToken(trimmed, opts);
 return parsed && parsed.valid ? {raw: trimmed, ...parsed} : null;
}

/** Skapar `[[qr:<target>|<label>]]`-token om målet är säkert. */
export function createQrToken(rawTarget, label = '') {
 const raw = String(rawTarget ?? '').trim();
 const isAlias = raw.toLowerCase() === 'room' || raw.toLowerCase() === '@room' || raw === '/';
 const cleanTarget = isAlias ? (raw === '/' ? '/' : 'room') : sanitizeQrTarget(raw).replace(/[|\]]/g, '');
 if (!cleanTarget) return '';
 const cleanLabel = String(label || '')
  .replace(/[|\]]/g, '')
  .trim();
 return cleanLabel ? `[[qr:${cleanTarget}|${cleanLabel}]]` : `[[qr:${cleanTarget}]]`;
}

/** Renderar SVG-sträng för säker QR-måladdress. */
export function renderQrWidgetSvg(rawTarget, opts = {}) {
 const safe = sanitizeQrTarget(rawTarget);
 if (!safe) return '';
 try {
  return qrSvg(safe, {size: opts.size || 136, border: opts.border ?? 2, ecl: opts.ecl || 'M', dark: opts.dark || '#0f172a', light: opts.light || '#ffffff'});
 } catch {
  return '';
 }
}

/** Tolkar `{{todo:Titel !@Anna @fredag}}` / `{{attgöra:...}}`. */
export function parseTodoToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(todo|attgöra|attgora)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const body = splitMustacheParams(clean)[0] || '';
 if (!body) return null;
 const parsedAct = parseActionSyntax(body, {forceAction: true});
 const due = parsedAct.dueAt || body.match(WEEKDAY_DUE_RE)?.[1] || '';
 const title = body
  .replace(/!@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*/g, '')
  .replace(/(?:^|\s)(?:due:|deadline:|w:|weight:|blocked-by:|waiting:)[^\s]+/gi, '')
  .replace(WEEKDAY_DUE_RE, '')
  .replace(/\s+/g, ' ')
  .trim();
 return {
  kind: 'todo',
  id: scopedId('todo', scopeId, tag || hashWidgetKey(body)),
  title: title || body,
  assignees: parsedAct.assignees,
  due,
  weight: parsedAct.weight,
  blockedBy: parsedAct.blockedBy,
  tag,
  raw: str
 };
}

/** Beräknar visning för `{{todo:...}}`. */
export function computeTodoDisplay(parsed, state) {
 const done = Boolean(state?.done || state?.status === 'done');
 const blocked = !done && (state?.status === 'blocked' || (Array.isArray(parsed?.blockedBy) && parsed.blockedBy.some(b => !b.resolved)));
 const status = done ? 'done' : blocked ? 'blocked' : 'open';
 const title = String(state?.title || parsed?.title || '').trim();
 const assignees = Array.isArray(state?.assignees) ? state.assignees : parsed?.assignees || [];
 const due = String(state?.due ?? parsed?.due ?? '').trim();
 const suffix = [assignees[0], due ? `@${due}` : ''].filter(Boolean).join(' ');
 const icon = done ? '☑' : blocked ? '⏸' : '☐';
 return {done, blocked, status, title, assignees, due, display: suffix ? `${icon} ${title} · ${suffix}` : `${icon} ${title}`};
}

/** Tolkar `{{beslut:Vi kör alternativ B !@Eva}}` / `{{decision:...}}`. */
export function parseDecisionToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(beslut|decision)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const parts = splitMustacheParams(clean);
 const body = parts[0] || '';
 if (!body) return null;
 const parsedAct = parseActionSyntax(body);
 const title =
  body
   .replace(/!@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*/g, '')
   .replace(/\s+/g, ' ')
   .trim() || body;
 let initialStatus = 'proposed';
 for (const p of parts.slice(1)) {
  const sm = p.match(/^status\s*[:=]\s*(proposed|decided|revisited|föreslaget|beslutat|omprövas)$/i);
  if (sm) {
   const v = sm[1].toLowerCase();
   initialStatus = v === 'decided' || v === 'beslutat' ? 'decided' : v === 'revisited' || v === 'omprövas' ? 'revisited' : 'proposed';
  }
 }
 return {
  kind: 'decision',
  id: scopedId('decision', scopeId, tag || hashWidgetKey(body)),
  title,
  owner: parsedAct.assignees[0] || '',
  initialStatus,
  tag,
  raw: str
 };
}

/** Beräknar visning för `{{beslut:...}}`. */
export function computeDecisionDisplay(parsed, state) {
 const rawStatus = String(state?.status || parsed?.initialStatus || 'proposed').toLowerCase();
 const status = DECISION_STATUSES.includes(rawStatus) ? rawStatus : 'proposed';
 const statusLabel = DECISION_LABELS[status] || 'Föreslaget';
 const title = String(state?.title || parsed?.title || '').trim();
 const owner = String(state?.owner ?? parsed?.owner ?? '').trim();
 return {
  status,
  statusLabel,
  decided: status === 'decided',
  title,
  owner,
  decidedAt: state?.decidedAt || null,
  decidedBy: state?.decidedBy || '',
  display: `${statusLabel}: ${title}`
 };
}

/** Tolkar `{{checka-in:Friskvård Padel}}` / `{{checkin:...}}`. */
export function parseCheckinToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(checka-in|checkain|checkin)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const title = splitMustacheParams(clean)[0] || '';
 return {kind: 'checkin', id: scopedId('checkin', scopeId, tag || (title ? hashWidgetKey(title) : 'default')), title, tag, raw: str};
}

/** Beräknar antal incheckade och egen incheckning (Per-Actor CRDT Map). */
export function computeCheckinDisplay(parsed, state, actorId = '') {
 const checkins = state?.checkins && typeof state.checkins === 'object' ? state.checkins : {};
 const entries = Object.values(checkins).filter(Boolean);
 const title = String(state?.title || parsed?.title || '').trim();
 return {
  count: entries.length,
  myCheckedIn: Boolean(actorId && Object.hasOwn(checkins, actorId)),
  entries,
  names: entries.map(e => String(e?.name || e?.actorId || '')).filter(Boolean),
  checkins,
  title,
  display: title ? `✓ ${entries.length} incheckade · ${title}` : `✓ ${entries.length} incheckade`
 };
}

/** Tolkar `{{mål:#Friskvård 2026 | mål 10}}` / `{{goal:...}}` (bevarar `|` som DSL-pipe). */
export function parseGoalToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(mål|mal|goal)\s*:\s*([\s\S]+?)\s*\}\}$/i);
 if (!m) return null;
 const dsl = m[2].trim();
 const tm = dsl.match(/\|\s*(?:mål|mal|goal)\s+(\d+)(?:\s+([A-Za-zÅÄÖåäö_-]+))?/i);
 return {
  kind: 'goal',
  id: scopedId('goal', scopeId, hashWidgetKey(dsl)),
  dsl,
  target: tm ? Math.max(0, Number(tm[1])) : 0,
  unit: tm?.[2] ? String(tm[2]).trim() : '',
  raw: str
 };
}

/** Projicerar `{{mål:...}}` statuslöst mot DSL-upplösning eller kontext. */
export function computeGoalDisplay(parsed, state, ctx = {}) {
 const resolved =
  typeof ctx?.resolveGoal === 'function'
   ? ctx.resolveGoal(parsed?.dsl || '', parsed)
   : ctx?.goalResults?.[parsed?.id] || ctx?.goalResults?.[parsed?.dsl] || null;
 const current = Number(resolved?.current ?? state?.current ?? 0) || 0;
 const target = Number(resolved?.target ?? state?.target ?? parsed?.target ?? 0) || 0;
 const unit = String(resolved?.unit ?? state?.unit ?? parsed?.unit ?? '').trim();
 const percent = target > 0 ? Math.min(999, Math.round((current / target) * 100)) : 0;
 const label = target > 0 ? `${current} / ${target}${unit ? ` ${unit}` : ''} (${percent}%)` : `${current}${unit ? ` ${unit}` : ''}`;
 return {current, target, unit, percent, ratio: target > 0 ? Math.max(0, current / target) : 0, label, display: label, dsl: parsed?.dsl || ''};
}

/** Tolkar `{{vy:typ:beslut status:öppen | visa kort}}` / `{{view:...}}` (bevarar `|` som DSL-pipe). */
export function parseViewToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(vy|view)\s*:\s*([\s\S]+?)\s*\}\}$/i);
 if (!m) return null;
 const dsl = m[2].trim();
 const mm = dsl.match(/\|\s*(?:visa|view)\s+([A-Za-zÅÄÖåäö_-]+)/i);
 return {kind: 'view', id: scopedId('view', scopeId, hashWidgetKey(dsl)), dsl, viewMode: mm ? mm[1].toLowerCase() : 'kort', raw: str};
}

/** Projicerar `{{vy:...}}` med `maxEmbedDepth = 1` och `visitedIds`-cykelvakt. */
export function computeViewDisplay(parsed, ctx = {}) {
 const embedDepth = Number(ctx?.embedDepth || 0);
 const maxEmbedDepth = Number.isFinite(Number(ctx?.maxEmbedDepth)) ? Number(ctx.maxEmbedDepth) : 1;
 const visitedIds = ctx?.visitedIds instanceof Set ? ctx.visitedIds : new Set(Array.isArray(ctx?.visitedIds) ? ctx.visitedIds : []);
 const viewId = parsed?.id || `view:${parsed?.dsl || ''}`;
 const viewMode = parsed?.viewMode || 'kort';
 const dsl = parsed?.dsl || '';
 if (embedDepth >= maxEmbedDepth) return {blocked: true, reason: 'max-depth', items: [], count: 0, viewMode, dsl, display: 'Vy (max inbäddningsdjup)'};
 if (visitedIds.has(viewId)) return {blocked: true, reason: 'cycle', items: [], count: 0, viewMode, dsl, display: 'Vy (cykel blockerad)'};
 const nextCtx = {...ctx, embedDepth: embedDepth + 1, visitedIds: new Set([...visitedIds, viewId])};
 const resolved = typeof ctx?.resolveView === 'function' ? ctx.resolveView(dsl, nextCtx) : ctx?.viewResults?.[viewId] || ctx?.viewResults?.[dsl] || null;
 const items = Array.isArray(resolved?.items) ? resolved.items : [];
 const count = Number.isFinite(Number(resolved?.count)) ? Number(resolved.count) : items.length;
 return {blocked: false, reason: '', items, count, viewMode, dsl, display: `${count} träffar · ${String(resolved?.title || dsl || 'Smart vy').trim()}`};
}

/** Tolkar `{{signera:@Eva; Godkänn budget}}` / `{{approve:...}}`. */
export function parseApproveToken(rawToken, {scopeId = ''} = {}) {
 const str = String(rawToken ?? '').trim();
 const m = str.match(/^\{\{\s*(signera|approve|godkänn|godkann)(?:\s*:\s*([\s\S]*?))?\s*\}\}$/i);
 if (!m) return null;
 const {clean, tag} = extractTagSuffix(m[2] || '');
 const parts = splitMustacheParams(clean);
 const requiredSigners = [];
 let label = '';
 for (const part of parts) {
  const handles = [...part.matchAll(/@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/g)].map(x => `@${x[1]}`);
  if (handles.length > 0 && part.replace(/@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*/g, '').replace(/[,;\s]/g, '') === '') {
   for (const h of handles) if (!requiredSigners.includes(h)) requiredSigners.push(h);
  } else if (!label) label = part;
 }
 if (!label && parts.length === 1 && requiredSigners.length === 0) label = parts[0] || '';
 return {
  kind: 'approve',
  id: scopedId('approve', scopeId, tag || hashWidgetKey(`${requiredSigners.join(',')}:${label}`)),
  requiredSigners,
  label: label || 'Godkänn',
  tag,
  raw: str
 };
}

/** Beräknar signeringsstatus (Per-Actor CRDT Map) kopplad till provenance & befordran. */
export function computeApproveDisplay(parsed, state) {
 const signatures = state?.signatures && typeof state.signatures === 'object' ? state.signatures : {};
 const entries = Object.values(signatures).filter(Boolean);
 const approved = entries.filter(e => e.status === 'approved');
 const rejected = entries.filter(e => e.status === 'rejected');
 const requiredSigners = Array.isArray(parsed?.requiredSigners) ? parsed.requiredSigners : [];
 const matchSigner = req => {
  const cleanReq = req.replace(/^@+/, '').toLowerCase();
  return approved.some(e => {
   const h = String(e.handle || e.actorId || '')
    .replace(/^@+/, '')
    .toLowerCase();
   const n = String(e.name || '').toLowerCase();
   return h === cleanReq || n.split(/\s+/)[0] === cleanReq || n === cleanReq;
  });
 };
 const isFullySigned = rejected.length === 0 && (requiredSigners.length > 0 ? requiredSigners.every(matchSigner) : approved.length > 0);
 const label = String(state?.label || parsed?.label || 'Godkänn').trim();
 const prefix = rejected.length > 0 ? '✕ Avvisad' : isFullySigned ? '✓ Signerad' : `✍ Signera (${approved.length}/${Math.max(1, requiredSigners.length)})`;
 return {
  requiredSigners,
  signatures,
  approvedCount: approved.length,
  rejectedCount: rejected.length,
  isFullySigned,
  promoteReady: isFullySigned,
  label,
  signerNames: approved.map(e => e.name || e.actorId),
  display: label ? `${prefix} · ${label}` : prefix
 };
}

/** Reducerar arbetsflödes-widgets (`todo`, `decision`, `checkin`, `approve`). */
export function applyWorkspaceWidgetUpdate(kind, cur, id, p, action, actorId, actorName, nowMs, updatedBy) {
 if (kind === 'todo') {
  const nextDone =
   action === 'done' || action === 'complete'
    ? true
    : action === 'open' || action === 'reopen'
      ? false
      : action === 'set' && p.done !== undefined
        ? Boolean(p.done)
        : !Boolean(cur.done || cur.status === 'done');
  return {
   ok: true,
   widget: {
    ...cur,
    kind,
    id,
    done: nextDone,
    status: nextDone ? 'done' : p.status === 'blocked' ? 'blocked' : 'open',
    ...(p.title ? {title: String(p.title)} : {}),
    updatedAt: nowMs,
    updatedBy
   }
  };
 }
 if (kind === 'decision') {
  const curStatus = DECISION_STATUSES.includes(cur.status) ? cur.status : 'proposed';
  const nextStatus =
   action === 'decide'
    ? 'decided'
    : action === 'revisit'
      ? 'revisited'
      : action === 'propose'
        ? 'proposed'
        : action === 'set' && DECISION_STATUSES.includes(String(p.status || p.state || '').toLowerCase())
          ? String(p.status || p.state).toLowerCase()
          : DECISION_STATUSES[(DECISION_STATUSES.indexOf(curStatus) + 1) % DECISION_STATUSES.length];
  return {
   ok: true,
   widget: {
    ...cur,
    kind,
    id,
    status: nextStatus,
    ...(nextStatus === 'decided' ? {decidedAt: nowMs, decidedBy: actorName || updatedBy} : {}),
    updatedAt: nowMs,
    updatedBy
   }
  };
 }
 if (kind === 'checkin') {
  if (!actorId) return {ok: false, error: 'Saknar identitet för att checka in.'};
  const nextMap = {...(cur.checkins && typeof cur.checkins === 'object' ? cur.checkins : {})};
  if (action === 'checkout' || (action === 'toggle' && Object.hasOwn(nextMap, actorId))) delete nextMap[actorId];
  else nextMap[actorId] = {actorId, name: actorName || actorId, method: p.method === 'qr' ? 'qr' : 'click', at: nextMap[actorId]?.at || nowMs};
  return {ok: true, widget: {...cur, kind, id, ...(p.title ? {title: String(p.title)} : {}), checkins: nextMap, updatedAt: nowMs, updatedBy}};
 }
 if (kind === 'approve') {
  if (!actorId) return {ok: false, error: 'Saknar identitet för att signera.'};
  const nextSigs = {...(cur.signatures && typeof cur.signatures === 'object' ? cur.signatures : {})};
  if (action === 'revoke' || action === 'clear') delete nextSigs[actorId];
  else
   nextSigs[actorId] = {
    actorId,
    name: actorName || actorId,
    handle: p.handle || '',
    status: action === 'reject' || action === 'decline' ? 'rejected' : 'approved',
    at: nowMs
   };
  return {ok: true, widget: {...cur, kind, id, signatures: nextSigs, updatedAt: nowMs, updatedBy}};
 }
 return {ok: false, error: `Okänd arbetsflödeswidget: ${kind}`};
}
