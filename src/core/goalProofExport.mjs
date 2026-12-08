// 1-klicks Bevisrapport för Mål i två strikta lägen (T-1798):
// - `internal_named`: intern rapport med namngivna deltagare, godkänd av behörig roll.
// - `anonymized_aggregate`: extern/koncern-rapport där ALL PII (namn, principalId, e-post, webLink,
//   avsändare, itemMeta-författare, telefon, personnummer) strippas 100 % (0 bytes PII-läcka + 0 privata poster).
// Export i struktur, Markdown, CSV (`sanitizeCsvCell`) & HTML (`escHtml`). Ren ESM (< 500 rader).

import {evaluateGoal} from './goals.mjs';
import {escHtml, sanitizeCsvCell} from './sanitize.mjs';
import {expandPrincipalIds} from './security.mjs';

export const PROOF_EXPORT_MODES = Object.freeze(['internal_named', 'anonymized_aggregate']);

const ELEVATED_ROLES = new Set(['admin', 'hr', 'manager', 'owner', 'office_admin', 'office:admin', 'coordinator', 'kc', 'cs']);
const ELEVATED_EXPANDED_IDS = new Set(['role:admin', 'role:hr', 'role:manager', 'role:owner', 'role:proof_export', 'role:office_admin']);

const EMAIL_RE = /[A-Za-z0-9ÅÄÖåäö._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi;
const URL_RE = /https?:\/\/[^\s"'<>)]+/gi;
const PNR_RE = /(?<!\d)(?:19|20)?\d{6}[-+]\d{4}(?!\d)|(?<!\d)(?:19|20)\d{10}(?!\d)/g;
const PHONE_RE = /(?:\+46[\s-]?\d{1,3}|07\d)[\s-]?\d{2,3}[\s-]?\d{2,4}(?:[\s-]?\d{2})?|(?<!\d)0[1-9]\d{0,2}[-\s]\d{2,3}[-\s]?\d{2,4}(?:[-\s]?\d{2})?(?!\d)/g;
const PRINCIPAL_ID_RE = /\b(?:u|g|email|ent|guest|external_guest):[A-Za-z0-9ÅÄÖåäö_.@:-]+/gi;
const PERSON_HANDLE_RE = /(^|\s)@(?!kontoret\b|delat\b|alla\b)[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*/gi;

const safeStr = v => (v === null || v === undefined ? '' : String(v));
const escapeRx = str => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function isGuestActor(actor, directory = null) {
 if (!actor || typeof actor !== 'object') return true;
 const role = safeStr(actor.role).toLowerCase();
 if (role === 'guest' || role === 'external' || role === 'anonymous' || role === 'viewer') return true;
 if (actor.isGuest === true || actor.isExternal === true || actor.via === 'name') return true;
 const pid = safeStr(actor.principalId || actor.id).trim();
 if (!pid || pid === 'anonymous' || pid.startsWith('g:') || pid.startsWith('guest:') || pid.startsWith('external_guest:')) return true;
 if (directory?.principals?.get?.(pid)?.kind === 'external_guest') return true;
 return false;
}

/**
 * Kontrollerar om aktören får exportera valt bevisrapportläge.
 * `anonymized_aggregate` är alltid tillåtet för behöriga läsare; `internal_named` kräver behörig roll/ägarskap och aldrig Audience View.
 * @param {'internal_named' | 'anonymized_aggregate'} mode
 * @param {Record<string, unknown> | null} [actor]
 * @param {{ directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null, goal?: Record<string, unknown> | null, audienceView?: boolean, allowedRoles?: string[], allowedPrincipalIds?: string[] }} [opts]
 */
export function canExportProofMode(mode, actor = null, opts = {}) {
 if (mode === 'anonymized_aggregate') return true;
 if (mode !== 'internal_named') return false;
 if (opts.audienceView) return false;
 if (isGuestActor(actor, opts.directory)) return false;

 const pid = safeStr(actor?.principalId || actor?.id).trim();
 const role = safeStr(actor?.role).toLowerCase();
 const actorRoles = Array.isArray(actor?.roles) ? actor.roles.map(r => safeStr(r).toLowerCase()) : [];
 const customRoles = new Set((opts.allowedRoles || []).map(r => safeStr(r).toLowerCase()));
 if (ELEVATED_ROLES.has(role) || customRoles.has(role)) return true;
 if (actorRoles.some(r => ELEVATED_ROLES.has(r) || customRoles.has(r))) return true;
 if (Array.isArray(opts.allowedPrincipalIds) && opts.allowedPrincipalIds.includes(pid)) return true;

 if (opts.directory && pid) {
  const expanded = expandPrincipalIds(opts.directory, pid);
  for (const id of expanded) {
   if (ELEVATED_EXPANDED_IDS.has(id.toLowerCase())) return true;
  }
 }
 if (opts.goal?.ownerPrincipalId && safeStr(opts.goal.ownerPrincipalId).trim() === pid) {
  return true;
 }
 return false;
}

function collectPiiTokens(goalEval, opts = {}) {
 const tokens = new Set();
 const addTok = raw => {
  const s = safeStr(raw).trim();
  if (s.length >= 2) tokens.add(s);
 };
 const addNameParts = rawName => {
  const s = safeStr(rawName).trim();
  if (!s) return;
  addTok(s);
  for (const part of s.split(/\s+/)) {
   if (part.length >= 3) addTok(part);
  }
 };

 for (const p of goalEval?.participantDetails || []) {
  addNameParts(p.name);
  addTok(p.email);
  addTok(p.principalId);
 }
 for (const ev of goalEval?.events || []) {
  addTok(ev.ownerPrincipalId);
  addTok(ev.authorId);
  addTok(ev.createdBy);
  addTok(ev.webLink);
  addNameParts(ev.senderName);
  addNameParts(ev.organizerName);
  addTok(ev.sender?.email || ev.sender);
  addNameParts(ev.sender?.name);
  addTok(ev.from?.email || ev.from);
  addNameParts(ev.from?.name);
  addTok(ev.provenance?.createdBy);
  addTok(ev.provenance?.updatedBy);
  for (const p of ev.participants || []) {
   addNameParts(p.name);
   addTok(p.email);
   addTok(p.principalId);
  }
  const meta = ev.meta;
  if (meta && typeof meta === 'object') {
   for (const c of Array.isArray(meta.comments) ? meta.comments : []) {
    addTok(c?.by);
    addNameParts(c?.byName);
   }
   for (const u of Array.isArray(meta.likes) ? meta.likes : []) addTok(u);
   if (meta.votes && typeof meta.votes === 'object') for (const u of Object.keys(meta.votes)) addTok(u);
   if (meta.reactions && typeof meta.reactions === 'object') {
    for (const arr of Object.values(meta.reactions)) {
     if (Array.isArray(arr)) for (const u of arr) addTok(u);
    }
   }
  }
 }
 if (opts.directory?.principals instanceof Map) {
  for (const [id, ent] of opts.directory.principals.entries()) {
   if (ent?.kind === 'user' || ent?.kind === 'external_guest') {
    addTok(id);
    addNameParts(ent?.label);
    addNameParts(ent?.name);
    addTok(ent?.email);
   }
  }
 }
 for (const extra of Array.isArray(opts.extraPiiTerms) ? opts.extraPiiTerms : []) addTok(extra);
 return [...tokens].sort((a, b) => b.length - a.length);
}

function scrubPiiString(raw, piiTokens) {
 let out = safeStr(raw);
 if (!out) return '';
 out = out
  .replace(EMAIL_RE, '[borttagen]')
  .replace(URL_RE, '[borttagen]')
  .replace(PNR_RE, '[borttagen]')
  .replace(PHONE_RE, '[borttagen]')
  .replace(PRINCIPAL_ID_RE, '[borttagen]')
  .replace(PERSON_HANDLE_RE, '$1[borttagen]');
 for (const tok of piiTokens) {
  if (!tok || tok.length < 2) continue;
  const rx = new RegExp(escapeRx(tok), 'gi');
  out = out.replace(rx, '[borttagen]');
 }
 return out.replace(/\s{2,}/g, ' ').trim();
}

function escapeCsvField(value) {
 const safe = sanitizeCsvCell(value);
 return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const escMd = v => safeStr(v).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|');

/** Renderar en färdig Bevisrapport-struktur som Markdown. */
export function goalProofToMarkdown(structure) {
 if (!structure) return '';
 const s = structure.summary;
 const lines = [
  `# Bevisrapport: ${escMd(structure.goalTitle)}`,
  '',
  `- **Läge:** ${structure.mode === 'anonymized_aggregate' ? 'Anonymiserat aggregat (extern/koncern)' : 'Internt med namn'}`,
  `- **Måluppfyllnad:** ${escMd(s.summaryText)} (${s.pct}%)`,
  `- **Status:** ${escMd(s.statusLabel)}`,
  `- **Bidragande händelser:** ${s.eventCount}`,
  `- **Unika deltagare:** ${s.uniqueParticipants}`,
  `- **Totala deltaganden:** ${s.totalParticipants}`,
  ''
 ];

 if (structure.milestones?.length) {
  lines.push('## Milstolpar', '');
  for (const ms of structure.milestones) {
   lines.push(`- ${ms.met ? '[x]' : '[ ]'} **${escMd(ms.label)}:** ${ms.current} / ${ms.target} (${ms.pct}%)`);
  }
  lines.push('');
 }

 lines.push('## Bidragande händelser', '');
 if (!structure.events?.length) {
  lines.push('_Inga händelser matchade målet._', '');
 } else {
  lines.push('| # | Händelse | Datum | Typ | Källa | Unika deltagare | Totala deltaganden |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const ev of structure.events) {
   lines.push(
    `| ${ev.index} | ${escMd(ev.title)} | ${escMd(ev.dateIso)} | ${escMd(ev.itemType)} | ${escMd(ev.sourceKind)} | ${ev.uniqueParticipants} | ${ev.totalParticipants} |`
   );
  }
  lines.push('');
 }

 if (structure.mode === 'internal_named' && Array.isArray(structure.participants)) {
  lines.push('## Namngivna deltagare (Internt)', '');
  if (!structure.participants.length) {
   lines.push('_Inga registrerade deltagare._', '');
  } else {
   lines.push('| Deltagare | E-post | Principal | Antal händelser | Källor |');
   lines.push('| --- | --- | --- | --- | --- |');
   for (const p of structure.participants) {
    lines.push(
     `| ${escMd(p.name || p.principalId)} | ${escMd(p.email || '')} | ${escMd(p.principalId)} | ${p.eventCount} | ${escMd((p.sources || []).join(', '))} |`
    );
   }
   lines.push('');
  }
 }

 return lines.join('\n');
}

/** Renderar en färdig Bevisrapport-struktur som formelsäker RFC 4180 CSV (`sanitizeCsvCell`). */
export function goalProofToCsv(structure) {
 if (!structure) return '';
 const headers = ['Sektion', 'Nr/ID', 'Titel/Namn', 'Datum/E-post', 'Typ/Principal', 'Källa/Källor', 'Unika deltagare', 'Totala deltaganden'];
 const lines = [headers.map(escapeCsvField).join(',')];

 lines.push(
  [
   'Sammanfattning',
   structure.goalId,
   structure.goalTitle,
   structure.generatedAt,
   structure.summary.statusLabel,
   structure.mode,
   structure.summary.uniqueParticipants,
   structure.summary.totalParticipants
  ]
   .map(escapeCsvField)
   .join(',')
 );

 for (const ev of structure.events || []) {
  lines.push(
   ['Händelse', ev.index, ev.title, ev.dateIso, ev.itemType, ev.sourceKind, ev.uniqueParticipants, ev.totalParticipants].map(escapeCsvField).join(',')
  );
 }

 if (structure.mode === 'internal_named' && Array.isArray(structure.participants)) {
  for (const p of structure.participants) {
   lines.push(
    ['Deltagare', p.principalId, p.name || p.principalId, p.email || '', p.principalId, (p.sources || []).join('; '), 1, p.totalAttendances]
     .map(escapeCsvField)
     .join(',')
   );
  }
 }

 return lines.join('\r\n');
}

/** Renderar en färdig Bevisrapport-struktur som fristående HTML med `escHtml`. */
export function goalProofToHtml(structure) {
 if (!structure) return '';
 const s = structure.summary;
 const modeLabel = structure.mode === 'anonymized_aggregate' ? 'Anonymiserat aggregat (extern/koncern)' : 'Internt med namn';
 const evRows = (structure.events || [])
  .map(
   ev =>
    `<tr><td>${escHtml(ev.index)}</td><td>${escHtml(ev.title)}</td><td>${escHtml(ev.dateIso)}</td><td>${escHtml(ev.itemType)}</td><td>${escHtml(ev.sourceKind)}</td><td>${escHtml(ev.uniqueParticipants)}</td><td>${escHtml(ev.totalParticipants)}</td></tr>`
  )
  .join('');

 const partSection =
  structure.mode === 'internal_named' && Array.isArray(structure.participants)
   ? `<section><h2>Namngivna deltagare (Internt)</h2><table><thead><tr><th>Deltagare</th><th>E-post</th><th>Principal</th><th>Händelser</th><th>Källor</th></tr></thead><tbody>${structure.participants
      .map(
       p =>
        `<tr><td>${escHtml(p.name || p.principalId)}</td><td>${escHtml(p.email || '')}</td><td>${escHtml(p.principalId)}</td><td>${escHtml(p.eventCount)}</td><td>${escHtml((p.sources || []).join(', '))}</td></tr>`
      )
      .join('')}</tbody></table></section>`
   : '';

 return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>${escHtml(structure.goalTitle)}</title><style>body{font-family:system-ui,-apple-system,sans-serif;max-width:960px;margin:28px auto;padding:0 18px;color:#0f172a;background:#f8fafc}h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:6px 10px;text-align:left}th{background:#f1f5f9}.kpis{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.kpi{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:10px 14px}</style></head><body><h1>${escHtml(structure.goalTitle)}</h1><p>${escHtml(modeLabel)} · ${escHtml(s.statusLabel)}</p><div class="kpis"><div class="kpi"><strong>Resultat</strong><div>${escHtml(s.summaryText)}</div></div><div class="kpi"><strong>Händelser</strong><div>${escHtml(s.eventCount)}</div></div><div class="kpi"><strong>Unika deltagare</strong><div>${escHtml(s.uniqueParticipants)}</div></div><div class="kpi"><strong>Totala deltaganden</strong><div>${escHtml(s.totalParticipants)}</div></div></div><section><h2>Bidragande händelser</h2><table><thead><tr><th>#</th><th>Händelse</th><th>Datum</th><th>Typ</th><th>Källa</th><th>Unika</th><th>Totala</th></tr></thead><tbody>${evRows}</tbody></table></section>${partSection}</body></html>`;
}

/**
 * Exporterar 1-klicks Bevisrapport i läget `internal_named` eller `anonymized_aggregate`.
 * @param {ReturnType<typeof evaluateGoal> | string | Record<string, unknown>} goalOrEval
 * @param {Array<Record<string, unknown>> | Record<string, unknown>} [workspaceOrCtx]
 * @param {{ mode?: 'internal_named' | 'anonymized_aggregate', actor?: Record<string, unknown> | null, viewerPrincipalId?: string, directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null, labelRegistry?: import('../types/core.d.mts').LabelRegistryLike | null, audienceView?: boolean, allowedRoles?: string[], allowedPrincipalIds?: string[], extraPiiTerms?: string[], now?: number | string }} [opts]
 */
export function exportGoalProof(goalOrEval, workspaceOrCtx = [], opts = {}) {
 const mode = opts.mode === 'internal_named' ? 'internal_named' : 'anonymized_aggregate';
 const rawActor = opts.actor || (!Array.isArray(workspaceOrCtx) && workspaceOrCtx && typeof workspaceOrCtx === 'object' ? workspaceOrCtx.actor : null);
 const actor = rawActor && typeof rawActor === 'object' ? /** @type {Record<string, unknown>} */ (rawActor) : null;
 const ctx = {
  ...(!Array.isArray(workspaceOrCtx) && workspaceOrCtx && typeof workspaceOrCtx === 'object' ? workspaceOrCtx : {}),
  ...opts,
  actor
 };

 const isAnon = mode === 'anonymized_aggregate';
 const evalCtx = isAnon ? {...ctx, audienceView: true} : ctx;
 const goalEval =
  goalOrEval && typeof goalOrEval === 'object' && 'allowed' in goalOrEval && 'events' in goalOrEval
   ? /** @type {ReturnType<typeof evaluateGoal>} */ (goalOrEval)
   : evaluateGoal(goalOrEval, workspaceOrCtx, evalCtx);

 if (!goalEval.allowed || goalEval.blocked || goalEval.redacted) {
  return {ok: false, blocked: true, error: '#ÅTKOMST!', reason: 'goal_access_denied', mode, structure: null, markdown: '', csv: '', html: ''};
 }

 if (!canExportProofMode(mode, actor, {...ctx, goal: /** @type {Record<string, unknown>} */ (goalEval.goal)})) {
  return {ok: false, blocked: true, error: '#ÅTKOMST!', reason: 'unauthorized_role', mode, structure: null, markdown: '', csv: '', html: ''};
 }

 const piiTokens = isAnon ? collectPiiTokens(goalEval, ctx) : [];
 const scrub = v => (isAnon ? scrubPiiString(v, piiTokens) : safeStr(v));
 const nowIso = new Date(typeof ctx.now === 'string' ? Date.parse(ctx.now) : Number(ctx.now) || Date.now()).toISOString();

 const rawEvents = goalEval.events || [];
 const filteredEvents = isAnon ? rawEvents.filter(ev => ev.visibilityPartition !== 'private' && !ev.hidden && !ev.redacted) : rawEvents;
 const strippedPrivate = isAnon && filteredEvents.length !== rawEvents.length;

 let effEventCount = goalEval.eventCount;
 let effUniqueParticipants = goalEval.uniqueParticipants;
 let effTotalParticipants = goalEval.totalParticipants;
 let effCurrent = goalEval.current;
 let effRemaining = goalEval.remaining;
 let effPct = goalEval.pct;
 let effMet = goalEval.met;
 let effStatus = goalEval.status;
 let effStatusLabel = goalEval.statusLabel;
 let effSummaryText = goalEval.summaryText;
 let effMilestones = goalEval.milestones || [];

 if (strippedPrivate) {
  const uKeys = new Set();
  let tPart = 0;
  for (const ev of filteredEvents) {
   tPart += Number(ev.totalParticipants) || 0;
   for (const p of ev.participants || []) {
    const k = safeStr(p.key || p.principalId || p.email || p.name).toLowerCase();
    if (k) uKeys.add(k);
   }
  }
  effEventCount = filteredEvents.length;
  effUniqueParticipants = uKeys.size;
  effTotalParticipants = tPart;
  const metric = safeStr(goalEval.goal?.metric || 'events');
  effCurrent = metric === 'unique_participants' ? effUniqueParticipants : metric === 'total_participants' ? effTotalParticipants : effEventCount;
  const target = Number(goalEval.target) || 0;
  effRemaining = target > 0 ? Math.max(0, target - effCurrent) : 0;
  effPct = target > 0 ? Math.min(100, Math.round((effCurrent / target) * 1000) / 10) : 0;
  effMet = target > 0 ? effCurrent >= target : effCurrent > 0;
  effStatus =
   target <= 0
    ? effCurrent > 0
     ? 'on_track'
     : 'not_started'
    : effCurrent > target
      ? 'exceeded'
      : effCurrent >= target
        ? 'met'
        : effCurrent <= 0
          ? 'not_started'
          : 'on_track';
  effStatusLabel = effStatus === 'exceeded' ? 'Överträffat' : effStatus === 'met' ? 'Uppnått' : effStatus === 'on_track' ? 'I fas' : 'Ej påbörjat';
  effSummaryText =
   target > 0 ? `${effCurrent} / ${target} · ${effUniqueParticipants} unika deltagare` : `${effCurrent} händelser · ${effUniqueParticipants} unika deltagare`;
  effMilestones = effMilestones.map(ms => ({
   ...ms,
   current: effCurrent,
   pct: ms.target > 0 ? Math.min(100, Math.round((effCurrent / ms.target) * 1000) / 10) : 0,
   met: effCurrent >= ms.target,
   remaining: Math.max(0, ms.target - effCurrent)
  }));
 }

 const safeEvents = filteredEvents.map((ev, idx) => {
  const base = {
   index: idx + 1,
   title: scrub(ev.title),
   dateIso: safeStr(ev.dateIso),
   itemType: scrub(ev.itemType),
   sourceKind: scrub(ev.sourceKind),
   status: scrub(ev.status),
   uniqueParticipants: Number(ev.uniqueParticipants) || 0,
   totalParticipants: Number(ev.totalParticipants) || 0,
   attendanceBreakdown: ev.attendanceBreakdown ? {...ev.attendanceBreakdown} : {outlook_rsvp: 0, qr_checkin: 0, manual_confirm: 0}
  };
  if (isAnon) return base;
  return {
   ...base,
   id: ev.id,
   conceptId: ev.conceptId || null,
   webLink: ev.webLink || null,
   participants: (ev.participants || []).map(p => ({principalId: p.principalId, name: p.name, email: p.email, sources: [...(p.sources || [])]}))
  };
 });

 const structure = {
  schemaVersion: 1,
  mode,
  generatedAt: nowIso,
  goalId: isAnon ? `goal_anon_${safeEvents.length}` : goalEval.goal.id,
  goalTitle: scrub(goalEval.goal.title),
  dsl: scrub(goalEval.goal.dsl),
  summary: {
   current: effCurrent,
   target: goalEval.target,
   remaining: effRemaining,
   unit: scrub(goalEval.unit),
   pct: effPct,
   met: effMet,
   status: effStatus,
   statusLabel: effStatusLabel,
   eventCount: effEventCount,
   uniqueParticipants: effUniqueParticipants,
   totalParticipants: effTotalParticipants,
   summaryText: scrub(effSummaryText)
  },
  milestones: effMilestones.map(ms => ({
   id: isAnon ? undefined : ms.id,
   label: scrub(ms.label),
   target: ms.target,
   current: ms.current,
   pct: ms.pct,
   met: ms.met,
   remaining: ms.remaining
  })),
  events: safeEvents,
  ...(isAnon
   ? {}
   : {
      participants: (goalEval.participantDetails || []).map(p => ({
       principalId: p.principalId,
       name: p.name,
       email: p.email,
       eventCount: p.eventCount,
       totalAttendances: p.totalAttendances,
       sources: [...(p.sources || [])]
      }))
     })
 };

 return {
  ok: true,
  blocked: false,
  error: null,
  mode,
  structure,
  markdown: goalProofToMarkdown(structure),
  csv: goalProofToCsv(structure),
  html: goalProofToHtml(structure)
 };
}
