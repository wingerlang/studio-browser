// Kadens- och ritualmotor för Concept Core v2 (T-1794):
// Återkommande krav (vecko/månads/kvartals/års-cykel i Europe/Stockholm med måndag-veckostart),
// idempotent periodgenerering utan fildubblering, för-/eftermötesritualer
// samt projektion av förfallna uppgifter till *Idag & Måsten* under strikt Zero-Leak ReBAC.
// Ren ESM utan Node-beroenden.

import {completeAction, createAction, listActionsForPrincipal} from './actions.mjs';
import {evaluateAccess, expandPrincipalIds} from './security.mjs';

/** @typedef {import('../types/core.d.mts').CadenceFrequency} CadenceFrequency */
/** @typedef {import('../types/core.d.mts').CadenceOccurrence} CadenceOccurrence */
/** @typedef {import('../types/core.d.mts').CadencePeriod} CadencePeriod */
/** @typedef {import('../types/core.d.mts').CadenceSpec} CadenceSpec */
/** @typedef {import('../types/core.d.mts').MessageVisibilityPartition} CadencePartition */
/** @typedef {ReturnType<typeof import('./actions.mjs').createActionStore>} CadenceActionStore */

export const STOCKHOLM_TZ = 'Europe/Stockholm';
export const CADENCE_FREQUENCIES = Object.freeze(['weekly', 'monthly', 'quarterly', 'yearly']);

/** @type {Record<string, CadenceFrequency>} */
const FREQ_ALIASES = {
 ...Object.fromEntries(['weekly', 'vecka', 'veckovis'].map(k => [k, 'weekly'])),
 ...Object.fromEntries(['monthly', 'manad', 'månad', 'manadsvis', 'månadsvis'].map(k => [k, 'monthly'])),
 ...Object.fromEntries(['quarterly', 'kvartal', 'kvartalsvis'].map(k => [k, 'quarterly'])),
 ...Object.fromEntries(['yearly', 'ar', 'år', 'arsvis', 'årsvis'].map(k => [k, 'yearly']))
};
const PARTITIONS = new Set(['private', 'office', 'shared']);
const STHLM_FMT = new Intl.DateTimeFormat('en-CA', {
 timeZone: STOCKHOLM_TZ,
 year: 'numeric',
 month: '2-digit',
 day: '2-digit',
 hour: '2-digit',
 minute: '2-digit',
 second: '2-digit',
 hourCycle: 'h23'
});

/** @param {number | string} [val] */
function toMs(val = Date.now()) {
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'string' && val.trim()) {
  const s = val.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(`${s}T12:00:00+01:00`);
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return parsed;
 }
 return Date.now();
}

/** @param {number | string} [now] */
const toIso = (now = Date.now()) => new Date(toMs(now)).toISOString();
const pad2 = n => String(Math.trunc(n)).padStart(2, '0');
const fmtUtcDate = ms => {
 const d = new Date(ms);
 return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
};

/** Lägger till `deltaDays` kalenderdagar till ett ISO-datum (`YYYY-MM-DD`). @param {string} isoDate @param {number} deltaDays */
export function addIsoDays(isoDate, deltaDays) {
 const m = String(isoDate ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
 if (!m) return String(isoDate ?? '');
 return fmtUtcDate(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + Math.trunc(Number(deltaDays) || 0) * 86_400_000);
}

/** Returnerar lokala datumkomponenter i `Europe/Stockholm` med måndag = 0 .. söndag = 6. @param {number | string} [now] */
export function getStockholmDateParts(now = Date.now()) {
 const map = {};
 for (const p of STHLM_FMT.formatToParts(new Date(toMs(now)))) {
  if (p.type !== 'literal') map[p.type] = Number(p.value);
 }
 const year = map.year || 1970;
 const month = map.month || 1;
 const day = map.day || 1;
 const weekdayMon0 = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
 return {year, month, day, hour: map.hour || 0, minute: map.minute || 0, second: map.second || 0, weekdayMon0, isoDate: `${year}-${pad2(month)}-${pad2(day)}`};
}

/** Beräknar ISO-8601-vecka (måndag som veckostart) i `Europe/Stockholm`. @param {number | string} [now] */
export function getStockholmIsoWeek(now = Date.now()) {
 const p = getStockholmDateParts(now);
 const thu = new Date(Date.UTC(p.year, p.month - 1, p.day));
 thu.setUTCDate(thu.getUTCDate() + 4 - (thu.getUTCDay() || 7));
 const isoYear = thu.getUTCFullYear();
 const isoWeek = Math.ceil(((thu.getTime() - Date.UTC(isoYear, 0, 1)) / 86_400_000 + 1) / 7);
 const weekStartDate = addIsoDays(p.isoDate, -p.weekdayMon0);
 return {isoYear, isoWeek, weekStartDate, weekEndDate: addIsoDays(weekStartDate, 6), todayIso: p.isoDate};
}

/** Normaliserar frekvenssträng (stöder både engelska och svenska beteckningar). @param {unknown} raw @returns {CadenceFrequency} */
export function normalizeCadenceFrequency(raw) {
 const key = String(raw ?? 'monthly')
  .trim()
  .toLowerCase();
 return /** @type {CadenceFrequency} */ (FREQ_ALIASES[key] || 'monthly');
}

/** Löser ut aktuell period i `Europe/Stockholm` med måndag-veckostart. @param {CadenceFrequency | string} frequency @param {number | string} [now] @returns {CadencePeriod} */
export function resolveCadencePeriod(frequency, now = Date.now()) {
 const freq = normalizeCadenceFrequency(frequency);
 const p = getStockholmDateParts(now);
 if (freq === 'weekly') {
  const wk = getStockholmIsoWeek(now);
  return {
   periodKey: `${wk.isoYear}-W${pad2(wk.isoWeek)}`,
   frequency: 'weekly',
   label: `v.${wk.isoWeek} ${wk.isoYear}`,
   startDate: wk.weekStartDate,
   endDate: wk.weekEndDate,
   dueDate: wk.weekEndDate,
   isoYear: wk.isoYear,
   isoWeek: wk.isoWeek
  };
 }
 if (freq === 'monthly') {
  const mm = pad2(p.month);
  const end = `${p.year}-${mm}-${pad2(new Date(Date.UTC(p.year, p.month, 0)).getUTCDate())}`;
  return {periodKey: `${p.year}-${mm}`, frequency: 'monthly', label: `${p.year}-${mm}`, startDate: `${p.year}-${mm}-01`, endDate: end, dueDate: end};
 }
 if (freq === 'quarterly') {
  const q = Math.floor((p.month - 1) / 3) + 1;
  const sm = (q - 1) * 3 + 1;
  const em = sm + 2;
  const end = `${p.year}-${pad2(em)}-${pad2(new Date(Date.UTC(p.year, em, 0)).getUTCDate())}`;
  return {periodKey: `${p.year}-Q${q}`, frequency: 'quarterly', label: `Q${q} ${p.year}`, startDate: `${p.year}-${pad2(sm)}-01`, endDate: end, dueDate: end};
 }
 return {periodKey: `${p.year}`, frequency: 'yearly', label: `${p.year}`, startDate: `${p.year}-01-01`, endDate: `${p.year}-12-31`, dueDate: `${p.year}-12-31`};
}

function uniqueStrings(list) {
 if (!Array.isArray(list)) return [];
 return [...new Set(list.map(v => String(v ?? '').trim()).filter(Boolean))];
}

function isExternalGuest(directory, principalId) {
 const entry = directory?.principals?.get(principalId);
 if (entry) return entry.kind === 'external_guest';
 const s = String(principalId || '').trim();
 return !s || s.startsWith('g:') || s.startsWith('guest:') || s.startsWith('external_guest:');
}

function canViewerSeeItem(item, {principalId = '', graph = null, directory = null, labelRegistry = null, audienceView = false} = {}) {
 const part = item?.visibilityPartition || 'office';
 if (audienceView && part === 'private') return false;
 if (isExternalGuest(directory, principalId) && part !== 'shared') return false;
 if (part === 'private') {
  const pid = String(principalId || '').trim();
  if (!pid) return false;
  const expanded = expandPrincipalIds(directory, pid);
  const owners = [item?.ownerPrincipalId, item?.ownerId].filter(Boolean);
  if (!owners.length || !owners.some(o => expanded.has(String(o)))) return false;
 }
 const nodeId = item?.sourceNodeId || item?.conceptNodeId || null;
 if (graph && nodeId && !evaluateAccess(graph, nodeId, principalId, 'READ', {directory, labelRegistry})?.allowed) return false;
 return true;
}

/** Normaliserar en `CadenceSpec`. @param {Record<string, unknown>} raw @param {string} [fallbackId] @param {number | string} [now] @returns {CadenceSpec} */
export function normalizeCadenceSpec(raw, fallbackId = 'cad_1', now = Date.now()) {
 if (!raw || typeof raw !== 'object') throw new Error('CadenceSpec kräver ett objekt.');
 const title = String(raw.title ?? '').trim();
 if (!title) throw new Error('CadenceSpec måste ange `title`.');
 const rawPart = String(raw.visibilityPartition ?? 'office').trim();
 const rawRitual = raw.ritual && typeof raw.ritual === 'object' ? /** @type {Record<string, unknown>} */ (raw.ritual) : null;
 const isoNow = toIso(now);
 return {
  id: String(raw.id ?? fallbackId).trim() || fallbackId,
  title,
  kind: raw.kind === 'meeting_ritual' || raw.kind === 'checklist' ? raw.kind : 'requirement',
  frequency: normalizeCadenceFrequency(raw.frequency),
  sourceNodeId: raw.sourceNodeId ? String(raw.sourceNodeId).trim() : null,
  conceptNodeId: raw.conceptNodeId ? String(raw.conceptNodeId).trim() : null,
  ownerId: raw.ownerId ? String(raw.ownerId).trim() : null,
  assignees: uniqueStrings(raw.assignees),
  weight: Number.isFinite(Number(raw.weight)) ? Math.min(5, Math.max(1, Math.round(Number(raw.weight)))) : 3,
  dueOffsetDays: Number.isFinite(Number(raw.dueOffsetDays)) ? Math.trunc(Number(raw.dueOffsetDays)) : null,
  dueBeforeEndDays: Number.isFinite(Number(raw.dueBeforeEndDays)) ? Math.max(0, Math.trunc(Number(raw.dueBeforeEndDays))) : null,
  ritual: rawRitual
   ? {
      preMeetingDays: Number.isFinite(Number(rawRitual.preMeetingDays)) ? Math.max(0, Math.trunc(Number(rawRitual.preMeetingDays))) : 2,
      postMeetingDays: Number.isFinite(Number(rawRitual.postMeetingDays)) ? Math.max(0, Math.trunc(Number(rawRitual.postMeetingDays))) : 1,
      ...(rawRitual.preTitle ? {preTitle: String(rawRitual.preTitle).trim()} : {}),
      ...(rawRitual.postTitle ? {postTitle: String(rawRitual.postTitle).trim()} : {}),
      preChecklist: uniqueStrings(rawRitual.preChecklist),
      postChecklist: uniqueStrings(rawRitual.postChecklist)
     }
   : null,
  visibilityPartition: /** @type {CadencePartition} */ (PARTITIONS.has(rawPart) ? rawPart : 'office'),
  ownerPrincipalId: raw.ownerPrincipalId ? String(raw.ownerPrincipalId).trim() : raw.ownerId ? String(raw.ownerId).trim() : null,
  tags: uniqueStrings(raw.tags),
  active: raw.active !== false,
  createdAt: raw.createdAt ? toIso(/** @type {number | string} */ (raw.createdAt)) : isoNow,
  updatedAt: raw.updatedAt ? toIso(/** @type {number | string} */ (raw.updatedAt)) : isoNow
 };
}

/** Skapar en behållare för `CadenceSpec` och materialiserade periodförekomster. @param {Array<Record<string, unknown>>} [initialSpecs] */
export function createCadenceStore(initialSpecs = []) {
 /** @type {{ specs: Map<string, CadenceSpec>, instances: Map<string, CadenceOccurrence>, seq: number }} */
 const store = {specs: new Map(), instances: new Map(), seq: 0};
 for (const spec of initialSpecs) registerCadenceSpec(store, spec);
 return store;
}

/** Registrerar eller uppdaterar en `CadenceSpec` utan att duplicera dokumentfiler. @param {ReturnType<typeof createCadenceStore>} store @param {Record<string, unknown>} rawSpec @param {{ now?: number | string }} [opts] @returns {CadenceSpec} */
export function registerCadenceSpec(store, rawSpec, {now = Date.now()} = {}) {
 store.seq += 1;
 const spec = normalizeCadenceSpec(rawSpec, `cad_${store.seq}`, now);
 store.specs.set(spec.id, spec);
 return spec;
}

function makeAndStoreOccurrence(store, fields, actionStore, isoNow) {
 if (store.instances.has(fields.id)) {
  return {created: false, occurrence: /** @type {CadenceOccurrence} */ (store.instances.get(fields.id))};
 }
 /** @type {CadenceOccurrence} */
 const occ = {
  ...fields,
  actionId: null,
  checklist: uniqueStrings(fields.checklist).map(text => ({text, done: false})),
  documentFileCreated: false,
  completedAt: null,
  completedBy: null,
  createdAt: isoNow,
  updatedAt: isoNow
 };
 if (actionStore && occ.sourceNodeId) {
  const actionId = `act_${occ.id}`;
  if (!actionStore.actions.has(actionId)) {
   createAction(actionStore, {
    id: actionId,
    sourceNodeId: occ.sourceNodeId,
    conceptNodeId: occ.conceptNodeId,
    ownerPrincipalId: occ.ownerPrincipalId,
    title: occ.title,
    assignees: occ.assignees.length > 0 ? occ.assignees : occ.ownerId ? [occ.ownerId] : [],
    dueAt: occ.dueAt,
    weight: occ.weight,
    status: 'open'
   });
  }
  occ.actionId = actionId;
 }
 store.instances.set(occ.id, occ);
 return {created: true, occurrence: occ};
}

/**
 * Genererar periodförekomster idempotent för aktiva `CadenceSpec` utan att duplicera dokumentfiler.
 * @param {ReturnType<typeof createCadenceStore>} store
 * @param {{ now?: number | string, actionStore?: CadenceActionStore | null, cadenceIds?: string[] | null }} [opts]
 */
export function generateCadenceOccurrences(store, {now = Date.now(), actionStore = null, cadenceIds = null} = {}) {
 const created = [];
 const reused = [];
 const targetSet = Array.isArray(cadenceIds) && cadenceIds.length > 0 ? new Set(cadenceIds) : null;
 const isoNow = toIso(now);

 for (const spec of store.specs.values()) {
  if (!spec.active || (targetSet && !targetSet.has(spec.id))) continue;
  const period = resolveCadencePeriod(spec.frequency, now);
  const baseDue =
   spec.dueOffsetDays !== null
    ? addIsoDays(period.startDate, spec.dueOffsetDays)
    : spec.dueBeforeEndDays !== null
      ? addIsoDays(period.endDate, -spec.dueBeforeEndDays)
      : period.dueDate;
  const entries =
   spec.kind === 'meeting_ritual' && spec.ritual
    ? [
       {
        id: `${spec.id}::${period.periodKey}::pre`,
        phase: /** @type {'pre'} */ ('pre'),
        title: spec.ritual.preTitle || `Förberedelser: ${spec.title} (${period.label})`,
        dueAt: addIsoDays(baseDue, -(spec.ritual.preMeetingDays ?? 2)),
        checklist: spec.ritual.preChecklist || ['Samla status & KPI', 'Sätt agenda']
       },
       {
        id: `${spec.id}::${period.periodKey}::post`,
        phase: /** @type {'post'} */ ('post'),
        title: spec.ritual.postTitle || `Uppföljning: ${spec.title} (${period.label})`,
        dueAt: addIsoDays(baseDue, spec.ritual.postMeetingDays ?? 1),
        checklist: spec.ritual.postChecklist || ['Signera beslut', 'Fördela nästa steg']
       }
      ]
    : [
       {
        id: `${spec.id}::${period.periodKey}::requirement`,
        phase: /** @type {'requirement'} */ ('requirement'),
        title: `${spec.title} (${period.label})`,
        dueAt: baseDue,
        checklist: []
       }
      ];
  const baseFields = {
   cadenceId: spec.id,
   periodKey: period.periodKey,
   status: /** @type {'open'} */ ('open'),
   sourceNodeId: spec.sourceNodeId,
   conceptNodeId: spec.conceptNodeId,
   ownerId: spec.ownerId,
   assignees: [...spec.assignees],
   weight: spec.weight,
   visibilityPartition: spec.visibilityPartition,
   ownerPrincipalId: spec.ownerPrincipalId
  };
  for (const e of entries) {
   const res = makeAndStoreOccurrence(store, {...baseFields, ...e}, actionStore, isoNow);
   if (res.created) created.push(res.occurrence);
   else reused.push(res.occurrence);
  }
 }
 return {created, reused, totalInstances: store.instances.size, createdDocumentFiles: 0};
}

/**
 * Skapar idempotenta för- och eftermötesritualer för ett enskilt möte utan att duplicera mötesdokumentet.
 * @param {ReturnType<typeof createCadenceStore>} store
 * @param {{ id?: string, title: string, meetingDate: string, sourceNodeId?: string | null, conceptNodeId?: string | null, ownerId?: string | null, assignees?: string[], visibilityPartition?: CadencePartition, ownerPrincipalId?: string | null }} meeting
 * @param {{ preMeetingDays?: number, postMeetingDays?: number, preChecklist?: string[], postChecklist?: string[], actionStore?: CadenceActionStore | null, now?: number | string }} [opts]
 */
export function createMeetingRituals(
 store,
 meeting,
 {preMeetingDays = 2, postMeetingDays = 1, preChecklist = undefined, postChecklist = undefined, actionStore = null, now = Date.now()} = {}
) {
 const meetingId = String(meeting?.id || meeting?.conceptNodeId || meeting?.sourceNodeId || `mtg_${store.seq + 1}`).trim();
 const meetingDate = String(meeting?.meetingDate || '').trim();
 if (!/^\d{4}-\d{2}-\d{2}$/.test(meetingDate)) throw new Error('createMeetingRituals kräver `meetingDate` på formatet YYYY-MM-DD.');
 const title = String(meeting?.title || 'Möte').trim();
 const isoNow = toIso(now);
 const part = /** @type {CadencePartition} */ (PARTITIONS.has(String(meeting?.visibilityPartition || '')) ? meeting.visibilityPartition : 'office');
 const baseFields = {
  cadenceId: meetingId,
  periodKey: meetingDate,
  status: /** @type {'open'} */ ('open'),
  sourceNodeId: meeting?.sourceNodeId ? String(meeting.sourceNodeId) : null,
  conceptNodeId: meeting?.conceptNodeId ? String(meeting.conceptNodeId) : null,
  ownerId: meeting?.ownerId ? String(meeting.ownerId) : null,
  assignees: uniqueStrings(meeting?.assignees),
  weight: 4,
  visibilityPartition: part,
  ownerPrincipalId: meeting?.ownerPrincipalId ? String(meeting.ownerPrincipalId) : meeting?.ownerId ? String(meeting.ownerId) : null
 };
 const specs = [
  {
   id: `${meetingId}::${meetingDate}::pre`,
   phase: /** @type {'pre'} */ ('pre'),
   title: `Förberedelser: ${title}`,
   dueAt: addIsoDays(meetingDate, -Math.max(0, Math.trunc(preMeetingDays))),
   checklist: preChecklist || ['Förbered agenda', 'Dela underlag före mötet']
  },
  {
   id: `${meetingId}::${meetingDate}::post`,
   phase: /** @type {'post'} */ ('post'),
   title: `Uppföljning: ${title}`,
   dueAt: addIsoDays(meetingDate, Math.max(0, Math.trunc(postMeetingDays))),
   checklist: postChecklist || ['Fastställ beslut', 'Följ upp tilldelade åtgärder']
  }
 ];
 const out = specs.map(s => makeAndStoreOccurrence(store, {...baseFields, ...s}, actionStore, isoNow).occurrence);
 return {pre: out[0], post: out[1], createdDocumentFiles: 0};
}

/** Markerar en kadensförekomst/ritual som avklarad (och synkar länkad ActionItem). @param {ReturnType<typeof createCadenceStore>} store @param {string} occurrenceId @param {{ actorId?: string, actionStore?: CadenceActionStore | null, now?: number | string }} [opts] */
export function completeCadenceOccurrence(store, occurrenceId, {actorId = 'system', actionStore = null, now = Date.now()} = {}) {
 const occ = store.instances.get(occurrenceId);
 if (!occ) throw new Error(`Okänd kadensförekomst "${occurrenceId}".`);
 const isoNow = toIso(now);
 occ.status = 'done';
 occ.completedAt = isoNow;
 occ.completedBy = String(actorId || 'system');
 occ.updatedAt = isoNow;
 occ.checklist = occ.checklist.map(item => ({...item, done: true}));
 if (actionStore && occ.actionId && actionStore.actions.has(occ.actionId)) completeAction(actionStore, occ.actionId, {now});
 return occ;
}

/** Projicerar *Idag & Måsten* i `Europe/Stockholm` (måndag-veckostart) under strikt Zero-Leak ReBAC-filtrering. */
export function buildTodayAndMusts({
 cadenceStore = null,
 actionStore = null,
 graph = null,
 principalId = '',
 directory = null,
 labelRegistry = null,
 audienceView = false,
 now = Date.now()
} = {}) {
 const week = getStockholmIsoWeek(now);
 const todayIso = week.todayIso;
 const weekEnd = week.weekEndDate;
 const overdue = [];
 const today = [];
 const thisWeek = [];
 const rituals = [];
 const seenActionIds = new Set();

 const pushBucket = entry => {
  if (entry.dueAt && entry.dueAt < todayIso) overdue.push(entry);
  else if (entry.dueAt === todayIso) today.push(entry);
  else if (entry.dueAt && entry.dueAt <= weekEnd) thisWeek.push(entry);
  if (entry.phase === 'pre' || entry.phase === 'post') rituals.push(entry);
 };

 for (const occ of cadenceStore?.instances?.values() || []) {
  if (occ.status === 'done' || !canViewerSeeItem(occ, {principalId, graph, directory, labelRegistry, audienceView})) continue;
  if (occ.actionId) seenActionIds.add(occ.actionId);
  pushBucket({
   id: occ.id,
   kind: occ.phase === 'requirement' ? 'cadence' : 'ritual',
   phase: occ.phase,
   title: occ.title,
   dueAt: occ.dueAt,
   overdue: Boolean(occ.dueAt && occ.dueAt < todayIso),
   weight: occ.weight,
   ownerId: occ.ownerId,
   assignees: [...occ.assignees],
   sourceNodeId: occ.sourceNodeId,
   conceptNodeId: occ.conceptNodeId
  });
 }

 if (actionStore) {
  for (const act of listActionsForPrincipal(actionStore, graph, principalId, {directory, labelRegistry, includeDone: false, now})) {
   if (seenActionIds.has(act.id) || !canViewerSeeItem(act, {principalId, directory, labelRegistry, audienceView})) continue;
   const dueDate = act.dueAt ? String(act.dueAt).slice(0, 10) : null;
   if (!dueDate || dueDate > weekEnd) continue;
   pushBucket({
    id: act.id,
    kind: 'action',
    phase: 'action',
    title: act.title,
    dueAt: dueDate,
    overdue: dueDate < todayIso,
    weight: act.weight ?? 3,
    ownerId: act.ownerPrincipalId,
    assignees: [...(act.assignees || [])],
    sourceNodeId: act.sourceNodeId,
    conceptNodeId: act.conceptNodeId,
    isActionable: act.isActionable
   });
  }
 }

 const sortUrgency = (a, b) =>
  a.overdue !== b.overdue
   ? a.overdue
    ? -1
    : 1
   : (a.dueAt || '') !== (b.dueAt || '')
     ? (a.dueAt || '') < (b.dueAt || '')
      ? -1
      : 1
     : (b.weight || 0) - (a.weight || 0) || String(a.id).localeCompare(String(b.id));
 overdue.sort(sortUrgency);
 today.sort(sortUrgency);
 thisWeek.sort(sortUrgency);
 rituals.sort(sortUrgency);
 const musts = [...overdue, ...today, ...thisWeek].sort(sortUrgency);
 return {
  todayIso,
  weekStartDate: week.weekStartDate,
  weekEndDate: weekEnd,
  overdue,
  today,
  thisWeek,
  rituals,
  musts,
  counts: {overdue: overdue.length, today: today.length, thisWeek: thisWeek.length, rituals: rituals.length, total: musts.length}
 };
}

/** Beräknar avklaringsgrad över synliga kadensförekomster (Zero-Leak: dolda räknas aldrig). */
export function getCadenceCompletionStats(
 store,
 {periodKey = null, principalId = '', graph = null, directory = null, labelRegistry = null, audienceView = false} = {}
) {
 let total = 0;
 let done = 0;
 for (const occ of store.instances.values()) {
  if (periodKey && occ.periodKey !== periodKey) continue;
  if (!canViewerSeeItem(occ, {principalId, graph, directory, labelRegistry, audienceView})) continue;
  total += 1;
  if (occ.status === 'done') done += 1;
 }
 return {periodKey, total, done, open: total - done, completionRate: total > 0 ? Math.round((done / total) * 1000) / 1000 : 0};
}
