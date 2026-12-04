// Ansvarsmotorn för Concept Core v2:
// Förstklassiga ActionItem (!@person, @action, dueAt, weight, blockedBy),
// deterministisk Actionable/Väntar-beräkning, cykelskydd, action.unlocked-notiser,
// samt behörighetsfiltrerad aggregering och statistik. Ren ESM utan externa beroenden.

import {getAncestors, getDescendants, getNode} from './node.mjs';
import {evaluateAccess} from './security.mjs';

export const BLOCKER_KINDS = Object.freeze(['date', 'action', 'principal', 'event']);
export const ACTION_STATUSES = Object.freeze(['open', 'done', 'blocked']);

/** @param {number | string} [now] */
function toIso(now = Date.now()) {
 if (typeof now === 'string' && now.trim()) {
  const ms = Date.parse(now);
  if (Number.isFinite(ms)) return new Date(ms).toISOString();
 }
 const ms = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 return new Date(ms).toISOString();
}

function toMs(val) {
 if (typeof val === 'number' && Number.isFinite(val)) return val;
 if (typeof val === 'string' && val.trim()) {
  const parsed = Date.parse(val);
  if (Number.isFinite(parsed)) return parsed;
 }
 return NaN;
}

function uniqueStrings(list) {
 if (!Array.isArray(list)) return [];
 const out = [];
 const seen = new Set();
 for (const v of list) {
  const s = String(v ?? '').trim();
  if (!s || seen.has(s)) continue;
  seen.add(s);
  out.push(s);
 }
 return out;
}

function normalizeBlocker(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const kind = String(raw.kind ?? '').trim();
 if (!BLOCKER_KINDS.includes(kind)) {
  throw new Error(`Ogiltig blocker-typ "${kind}". Giltiga: ${BLOCKER_KINDS.join(', ')}.`);
 }
 const resolved = Boolean(raw.resolved);
 if (kind === 'date') {
  const until = String(raw.until ?? '').trim();
  if (!until || !Number.isFinite(Date.parse(until))) {
   throw new Error('Datum-blocker måste ange ett giltigt datum i `until`.');
  }
  return {kind: 'date', until, resolved};
 }
 if (kind === 'action') {
  const actionId = String(raw.actionId ?? '').trim();
  if (!actionId) throw new Error('Action-blocker måste ange `actionId`.');
  return {kind: 'action', actionId, resolved};
 }
 if (kind === 'principal') {
  const principalId = String(raw.principalId ?? '').trim();
  if (!principalId) throw new Error('Principal-blocker måste ange `principalId`.');
  return {
   kind: 'principal',
   principalId,
   ...(raw.note ? {note: String(raw.note).trim()} : {}),
   resolved
  };
 }
 // event
 const nodeId = String(raw.nodeId ?? '').trim();
 if (!nodeId) throw new Error('Event-blocker måste ange `nodeId`.');
 return {
  kind: 'event',
  nodeId,
  ...(raw.condition ? {condition: String(raw.condition).trim()} : {}),
  resolved
 };
}

const SKIP_ACTION_AT_PREFIXES = new Set([
 'action',
 'konst',
 'const',
 'offices',
 'kontor',
 'tid',
 'klocka',
 'clock',
 'time',
 'datum',
 'vecka',
 'timer',
 'online',
 'hh',
 'mm',
 'ss',
 'hh:mm',
 'hh:mm:ss'
]);

/**
 * Tolkar kompakt action-syntax ur fritext, tabellceller eller checklistor:
 * `!@person`, `@action`, `due:YYYY-MM-DD` / `@YYYY-MM-DD`, `w:1..5` / `weight:1..5`,
 * `blocked-by:YYYY-MM-DD`, `blocked-by:action:<id>`, `blocked-by:event:<nodeId>`, `waiting:@person`.
 * @param {string} text
 * @param {{ forceAction?: boolean }} [opts]
 */
export function parseActionSyntax(text, {forceAction = false} = {}) {
 const raw = String(text ?? '');
 const assignees = [];
 const blockedBy = [];
 let dueAt = null;
 let weight = null;
 let hasActionMarker = false;

 const addAssignee = token => {
  const clean = String(token || '')
   .replace(/^[!@]+/, '')
   .trim();
  if (!clean) return;
  const normalized = `@${clean}`;
  if (!assignees.includes(normalized)) assignees.push(normalized);
 };

 // 1. !@person
 for (const m of raw.matchAll(/!@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*)/g)) {
  hasActionMarker = true;
  addAssignee(m[1]);
 }

 // 2. @action-markör
 if (/(?:^|\s)@action\b/i.test(raw)) {
  hasActionMarker = true;
 }

 // 3. due:YYYY-MM-DD / deadline:YYYY-MM-DD / @YYYY-MM-DD
 const dueMatch = raw.match(/(?:^|\s)(?:due:|deadline:|@)(\d{4}-\d{2}-\d{2})(?=$|\s|[.,;])/i);
 if (dueMatch) {
  dueAt = dueMatch[1];
 }

 // 4. w:1..5 / weight:1..5
 const weightMatch = raw.match(/(?:^|\s)(?:w|weight):([1-5])(?=$|\s|[.,;])/i);
 if (weightMatch) {
  weight = Number(weightMatch[1]);
 }

 // 5. blocked-by:... & waiting:@person
 for (const m of raw.matchAll(/(?:^|\s)blocked-by:([^\s]+)/gi)) {
  const val = m[1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
   blockedBy.push({kind: 'date', until: val, resolved: false});
  } else if (val.startsWith('action:') && val.slice(7)) {
   blockedBy.push({kind: 'action', actionId: val.slice(7), resolved: false});
  } else if (val.startsWith('event:') && val.slice(6)) {
   blockedBy.push({kind: 'event', nodeId: val.slice(6), resolved: false});
  }
 }
 for (const m of raw.matchAll(/(?:^|\s)waiting:@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*)/gi)) {
  blockedBy.push({kind: 'principal', principalId: `@${m[1]}`, resolved: false});
 }

 // 6. Vanliga @person om raden ser ut som checkbox eller TODO (ignorera waiting:@person och due:@datum)
 const isDoneCheck = /^\s*(?:[-*•]\s*)?(?:\[[xX]\]|✅|☑️|☑|DONE\b:?)/.test(raw);
 const isOpenCheck = /^\s*(?:[-*•]\s*)?(?:\[\s\]|☐|\bTODO\b:?)/i.test(raw);
 if (isDoneCheck || isOpenCheck || hasActionMarker || forceAction) {
  const withoutWaitings = raw.replace(/(?:^|\s)waiting:@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*/gi, ' ');
  for (const m of withoutWaitings.matchAll(/(^|[^A-Za-z0-9ÅÄÖåäö_!])@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/g)) {
   const tok = m[2];
   const lowTok = tok.toLowerCase();
   const firstSeg = lowTok.split(/[:.]/)[0];
   if (SKIP_ACTION_AT_PREFIXES.has(lowTok) || SKIP_ACTION_AT_PREFIXES.has(firstSeg)) continue;
   addAssignee(tok);
  }
 }

 const cleanedTitle = raw
  .replace(/^\s*(?:[-*•]\s*)?(?:\[[xX\s]\]|✅|☑️|☑|☐)?\s*/, '')
  .replace(/^\b(?:TODO|DONE)\b:?\s*/i, '')
  .replace(/^(?:\s*!@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*\s*)+/, '')
  .replace(/(?:^|\s)@action\b/gi, ' ')
  .replace(/(?:^|\s)(?:due:|deadline:|@)\d{4}-\d{2}-\d{2}(?=$|\s|[.,;])/gi, ' ')
  .replace(/(?:^|\s)(?:w|weight):[1-5](?=$|\s|[.,;])/gi, ' ')
  .replace(/(?:^|\s)blocked-by:[^\s]+/gi, ' ')
  .replace(/(?:^|\s)waiting:@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.:-]*/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();

 return {
  isAction: hasActionMarker || isDoneCheck || isOpenCheck || Boolean(forceAction),
  done: isDoneCheck,
  title: cleanedTitle || raw.trim(),
  assignees,
  dueAt,
  weight,
  blockedBy
 };
}

/**
 * Skapar en behållare för strukturerade ActionItems.
 * @param {Array<Record<string, any>>} [initialActions]
 */
export function createActionStore(initialActions = []) {
 const store = {
  actions: new Map(),
  seq: 0
 };
 for (const a of initialActions) {
  createAction(store, a);
 }
 return store;
}

/**
 * Kontrollerar om en enskild blocker fortfarande är aktiv vid tidpunkten `now`.
 * @param {Record<string, any>} blocker
 * @param {ReturnType<typeof createActionStore>} store
 * @param {{ now?: number | string }} [opts]
 */
export function isBlockerActive(blocker, store, {now = Date.now()} = {}) {
 if (!blocker || blocker.resolved) return false;
 if (blocker.kind === 'date') {
  const nowMs = toMs(now);
  const untilMs = toMs(blocker.until);
  if (!Number.isFinite(untilMs) || !Number.isFinite(nowMs)) return true;
  return nowMs < untilMs;
 }
 if (blocker.kind === 'action') {
  const dep = store?.actions?.get(blocker.actionId);
  if (!dep) return true;
  return dep.status !== 'done';
 }
 // principal eller event kräver explicit upplösning (resolved: true)
 return true;
}

/**
 * Kontrollerar om `actionId` blockerad av `depActionId` skulle skapa en cykel i beroendegrafen.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {string} depActionId
 */
export function wouldCreateActionCycle(store, actionId, depActionId) {
 if (!actionId || !depActionId) return false;
 if (actionId === depActionId) return true;
 const visited = new Set([actionId]);
 const queue = [depActionId];
 while (queue.length > 0) {
  const curId = queue.shift();
  if (!curId) continue;
  if (visited.has(curId)) return true;
  visited.add(curId);
  const cur = store?.actions?.get(curId);
  if (!cur) continue;
  for (const b of cur.blockedBy || []) {
   if (b.kind === 'action' && b.actionId) {
    if (b.actionId === actionId) return true;
    if (!visited.has(b.actionId)) queue.push(b.actionId);
   }
  }
 }
 return false;
}

/**
 * Utvärderar status och `isActionable` deterministiskt utifrån aktiva blockers.
 * @param {Record<string, any>} action
 * @param {ReturnType<typeof createActionStore>} store
 * @param {{ now?: number | string }} [opts]
 */
export function evaluateActionState(action, store, {now = Date.now()} = {}) {
 if (action.status === 'done') {
  return {status: 'done', isActionable: false, activeBlockers: []};
 }
 const activeBlockers = (action.blockedBy || []).filter(b => isBlockerActive(b, store, {now}));
 if (activeBlockers.length > 0) {
  return {status: 'blocked', isActionable: false, activeBlockers};
 }
 return {status: 'open', isActionable: true, activeBlockers: []};
}

/** @param {ReturnType<typeof createActionStore>} store @param {{ now?: number | string, reason?: string, triggerId?: string | null }} [opts] */
function recomputeAll(store, {now = Date.now(), reason = 'recompute', triggerId = null} = {}) {
 const unlockedEvents = [];
 const isoNow = toIso(now);
 for (const action of store.actions.values()) {
  if (action.status === 'done') continue;
  const wasBlocked = action.status === 'blocked' || !action.isActionable;
  const next = evaluateActionState(action, store, {now});
  action.status = next.status;
  action.isActionable = next.isActionable;
  if (wasBlocked && next.isActionable) {
   action.updatedAt = isoNow;
   unlockedEvents.push({
    type: 'action.unlocked',
    actionId: action.id,
    sourceNodeId: action.sourceNodeId,
    title: action.title,
    assignees: [...action.assignees],
    reason,
    triggerId,
    at: isoNow
   });
  }
 }
 return {unlockedEvents};
}

/**
 * Skapar en ny ActionItem i store med cykelskydd och beräknad `isActionable`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {Record<string, any>} input
 * @param {{ now?: number | string }} [opts]
 */
export function createAction(store, input, {now = Date.now()} = {}) {
 if (!input || typeof input !== 'object') {
  throw new Error('createAction kräver ett objekt.');
 }
 store.seq += 1;
 const id = String(input.id ?? `act_${store.seq}`).trim();
 if (!id) throw new Error('ActionItem måste ha ett id.');
 if (store.actions.has(id)) {
  throw new Error(`ActionItem "${id}" finns redan.`);
 }
 const sourceNodeId = String(input.sourceNodeId ?? '').trim();
 if (!sourceNodeId) {
  throw new Error('ActionItem måste ange `sourceNodeId`.');
 }

 const blockedBy = Array.isArray(input.blockedBy) ? input.blockedBy.map(normalizeBlocker).filter(Boolean) : [];
 for (const b of blockedBy) {
  if (b.kind === 'action' && wouldCreateActionCycle(store, id, b.actionId)) {
   throw new Error(`Cirkulärt action-beroende upptäckt mellan "${id}" och "${b.actionId}".`);
  }
 }

 const weight = input.weight === undefined || input.weight === null ? null : Math.min(5, Math.max(1, Number(input.weight) || 1));

 const isoNow = toIso(now);
 const rawStatus = input.status === 'done' ? 'done' : 'open';
 const action = {
  id,
  sourceNodeId,
  conceptNodeId: input.conceptNodeId ? String(input.conceptNodeId).trim() : null,
  ownerPrincipalId: input.ownerPrincipalId ? String(input.ownerPrincipalId).trim() : null,
  sourceAnchor: input.sourceAnchor !== undefined ? structuredClone(input.sourceAnchor) : null,
  title: String(input.title ?? '').trim(),
  assignees: uniqueStrings(input.assignees),
  dueAt: input.dueAt ? String(input.dueAt).trim() : null,
  weight,
  status: rawStatus,
  blockedBy,
  isActionable: false,
  createdAt: input.createdAt ? toIso(input.createdAt) : isoNow,
  updatedAt: input.updatedAt ? toIso(input.updatedAt) : isoNow,
  completedAt: rawStatus === 'done' ? (input.completedAt ? toIso(input.completedAt) : isoNow) : null
 };

 const evaluated = evaluateActionState(action, store, {now});
 action.status = evaluated.status;
 action.isActionable = evaluated.isActionable;
 store.actions.set(action.id, action);
 return action;
}

/**
 * Lägger till en blockerare på en befintlig ActionItem (med cykelskydd).
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {Record<string, any>} rawBlocker
 * @param {{ now?: number | string }} [opts]
 */
export function addBlocker(store, actionId, rawBlocker, {now = Date.now()} = {}) {
 const action = store.actions.get(actionId);
 if (!action) throw new Error(`Okänd ActionItem "${actionId}".`);
 const blocker = normalizeBlocker(rawBlocker);
 if (!blocker) throw new Error('Ogiltig blocker.');
 if (blocker.kind === 'action' && wouldCreateActionCycle(store, action.id, blocker.actionId)) {
  throw new Error(`Cirkulärt action-beroende upptäckt mellan "${action.id}" och "${blocker.actionId}".`);
 }
 action.blockedBy.push(blocker);
 const evaluated = evaluateActionState(action, store, {now});
 action.status = evaluated.status;
 action.isActionable = evaluated.isActionable;
 action.updatedAt = toIso(now);
 return action;
}

/**
 * Markerar en ActionItem som klar och låser upp nedströms uppgifter (emittar `action.unlocked`).
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {{ now?: number | string }} [opts]
 */
export function completeAction(store, actionId, {now = Date.now()} = {}) {
 const action = store.actions.get(actionId);
 if (!action) throw new Error(`Okänd ActionItem "${actionId}".`);
 const isoNow = toIso(now);
 action.status = 'done';
 action.isActionable = false;
 action.completedAt = isoNow;
 action.updatedAt = isoNow;
 const {unlockedEvents} = recomputeAll(store, {now, reason: 'action-completed', triggerId: action.id});
 return {action, unlockedEvents};
}

/**
 * Återöppnar en avklarad ActionItem och sätter nedströms beroende actions tillbaka till `blocked`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {{ now?: number | string }} [opts]
 */
export function reopenAction(store, actionId, {now = Date.now()} = {}) {
 const action = store.actions.get(actionId);
 if (!action) throw new Error(`Okänd ActionItem "${actionId}".`);
 const isoNow = toIso(now);
 action.completedAt = null;
 action.status = 'open';
 const evaluated = evaluateActionState(action, store, {now});
 action.status = evaluated.status;
 action.isActionable = evaluated.isActionable;
 action.updatedAt = isoNow;

 // Nedströms uppgifter som väntade på denna kan nu återgå till blocked
 for (const other of store.actions.values()) {
  if (other.id === action.id || other.status === 'done') continue;
  const ev = evaluateActionState(other, store, {now});
  other.status = ev.status;
  other.isActionable = ev.isActionable;
 }
 return action;
}

/**
 * Löser upp en specifik blocker (t.ex. `principal` eller `event`) och returnerar ev. `action.unlocked`.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} actionId
 * @param {(blocker: any) => boolean} matcher
 * @param {{ now?: number | string }} [opts]
 */
export function resolveBlocker(store, actionId, matcher, {now = Date.now()} = {}) {
 const action = store.actions.get(actionId);
 if (!action) throw new Error(`Okänd ActionItem "${actionId}".`);
 let changed = false;
 for (const b of action.blockedBy) {
  if (!b.resolved && matcher(b)) {
   b.resolved = true;
   changed = true;
  }
 }
 if (!changed) return {action, unlockedEvents: []};
 const {unlockedEvents} = recomputeAll(store, {now, reason: 'blocker-resolved', triggerId: actionId});
 return {action, unlockedEvents};
}

/**
 * Utvärderar alla datum-blockers mot `now` och låser upp de som passerat sitt datum.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {number | string} [now]
 */
export function tickDateBlockers(store, now = Date.now()) {
 return recomputeAll(store, {now, reason: 'date-reached', triggerId: toIso(now)});
}

/**
 * Signalerar en koncept-händelse (t.ex. "efter Månadsmöte Dec") så matchande event-blockers låses upp.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {string} nodeId
 * @param {string | null} [condition]
 * @param {{ now?: number | string }} [opts]
 */
export function emitEvent(store, nodeId, condition = null, {now = Date.now()} = {}) {
 const targetNodeId = String(nodeId ?? '').trim();
 for (const action of store.actions.values()) {
  for (const b of action.blockedBy) {
   if (b.kind === 'event' && b.nodeId === targetNodeId && !b.resolved) {
    if (!condition || !b.condition || b.condition === condition) {
     b.resolved = true;
    }
   }
  }
 }
 return recomputeAll(store, {now, reason: 'event-emitted', triggerId: targetNodeId});
}

/**
 * Beräknar kombinerad prioritetspoäng utifrån `weight` (1–5), `dueAt` och om den är actionable.
 * @param {Record<string, any>} action
 * @param {{ now?: number | string }} [opts]
 */
export function computePriorityScore(action, {now = Date.now()} = {}) {
 if (!action || action.status === 'done') return 0;
 const w = Number.isFinite(Number(action.weight)) ? Math.min(5, Math.max(1, Number(action.weight))) : 3;
 let score = w * 20;
 if (action.dueAt) {
  const nowMs = toMs(now);
  const dueMs = toMs(action.dueAt);
  if (Number.isFinite(nowMs) && Number.isFinite(dueMs)) {
   const days = (dueMs - nowMs) / 86_400_000;
   if (days <= 0) score += 50;
   else if (days <= 1) score += 40;
   else if (days <= 3) score += 30;
   else if (days <= 7) score += 20;
   else if (days <= 30) score += 10;
   else score += 2;
  }
 }
 if (action.isActionable) score += 15;
 return score;
}

function principalCanSeeAction(graph, action, principalId, {directory = null, labelRegistry = null} = {}) {
 if (!graph) return true;
 if (!principalId) return false;
 const res = evaluateAccess(graph, action.sourceNodeId, principalId, 'READ', {directory, labelRegistry});
 return Boolean(res?.allowed);
}

/**
 * Returnerar endast actions vars källnod användaren har behörighet att läsa, rankade efter prioritet.
 * @param {ReturnType<typeof createActionStore>} store
 * @param {any} graph
 * @param {string} principalId
 * @param {{
 *  directory?: any,
 *  labelRegistry?: any,
 *  assignee?: string | null,
 *  onlyActionable?: boolean,
 *  includeDone?: boolean,
 *  now?: number | string
 * }} [opts]
 */
export function listActionsForPrincipal(
 store,
 graph,
 principalId,
 {directory = null, labelRegistry = null, assignee = null, onlyActionable = false, includeDone = false, now = Date.now()} = {}
) {
 const out = [];
 const targetAssignee = assignee ? String(assignee).trim().toLowerCase() : null;

 for (const action of store.actions.values()) {
  if (!principalCanSeeAction(graph, action, principalId, {directory, labelRegistry})) continue;
  const ev = evaluateActionState(action, store, {now});
  if (!includeDone && ev.status === 'done') continue;
  if (onlyActionable && !ev.isActionable) continue;
  if (targetAssignee) {
   const match = action.assignees.some(a => a.toLowerCase() === targetAssignee || a.replace(/^@/, '').toLowerCase() === targetAssignee.replace(/^@/, ''));
   if (!match) continue;
  }
  out.push({
   ...action,
   status: ev.status,
   isActionable: ev.isActionable,
   activeBlockers: ev.activeBlockers,
   priorityScore: computePriorityScore({...action, status: ev.status, isActionable: ev.isActionable}, {now})
  });
 }

 out.sort((a, b) => {
  if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
  const da = a.dueAt || '9999-12-31';
  const db = b.dueAt || '9999-12-31';
  if (da !== db) return da < db ? -1 : 1;
  return a.id.localeCompare(b.id);
 });
 return out;
}

/**
 * Aggregerar synliga actions uppåt på en Koncept- eller org-nod (tightast deadline, max weight, antal).
 * Beräknas strikt över källnoder som `principalId` får läsa.
 */
export function computeNodeActionRollup(
 store,
 graph,
 nodeId,
 principalId,
 {directory = null, labelRegistry = null, includeDescendants = true, now = Date.now()} = {}
) {
 const visibleNodeIds = new Set();
 if (graph) {
  const root = getNode(graph, nodeId);
  if (root && evaluateAccess(graph, root.id, principalId, 'READ', {directory, labelRegistry}).allowed) {
   visibleNodeIds.add(root.id);
  }
  if (includeDescendants && root) {
   for (const d of getDescendants(graph, root.id)) {
    if (evaluateAccess(graph, d.id, principalId, 'READ', {directory, labelRegistry}).allowed) {
     visibleNodeIds.add(d.id);
    }
   }
  }
 }

 let totalCount = 0;
 let openCount = 0;
 let actionableCount = 0;
 let blockedCount = 0;
 let doneCount = 0;
 let tightestDeadline = null;
 let maxWeight = null;
 let topPriorityScore = 0;

 for (const action of store.actions.values()) {
  if (graph && !visibleNodeIds.has(action.sourceNodeId)) continue;
  if (!graph && action.sourceNodeId !== nodeId) continue;

  const ev = evaluateActionState(action, store, {now});
  totalCount += 1;
  if (ev.status === 'done') {
   doneCount += 1;
   continue;
  }
  openCount += 1;
  if (ev.isActionable) actionableCount += 1;
  else blockedCount += 1;

  if (action.dueAt && (!tightestDeadline || action.dueAt < tightestDeadline)) {
   tightestDeadline = action.dueAt;
  }
  if (action.weight !== null && (maxWeight === null || action.weight > maxWeight)) {
   maxWeight = action.weight;
  }
  const pScore = computePriorityScore({...action, status: ev.status, isActionable: ev.isActionable}, {now});
  if (pScore > topPriorityScore) topPriorityScore = pScore;
 }

 return {
  nodeId,
  totalCount,
  openCount,
  actionableCount,
  blockedCount,
  doneCount,
  tightestDeadline,
  maxWeight,
  topPriorityScore
 };
}

/**
 * Beräknar statistik per person, koncept eller blocker-typ över behörighetsfiltrerade actions.
 */
export function computeActionStats(store, graph, principalId, {directory = null, labelRegistry = null, groupBy = 'assignee', now = Date.now()} = {}) {
 const visible = listActionsForPrincipal(store, graph, principalId, {
  directory,
  labelRegistry,
  includeDone: true,
  now
 });

 const groups = new Map();
 const bumpGroup = (key, item) => {
  let g = groups.get(key);
  if (!g) {
   g = {key, total: 0, openCount: 0, actionableCount: 0, blockedCount: 0, doneCount: 0};
   groups.set(key, g);
  }
  g.total += 1;
  if (item.status === 'done') g.doneCount += 1;
  else {
   g.openCount += 1;
   if (item.isActionable) g.actionableCount += 1;
   else g.blockedCount += 1;
  }
 };

 let openCount = 0;
 let actionableCount = 0;
 let blockedCount = 0;
 let doneCount = 0;
 let leadSum = 0;
 let leadCount = 0;
 const bottleneckCounts = {};

 for (const item of visible) {
  if (item.status === 'done') {
   doneCount += 1;
   const cMs = toMs(item.createdAt);
   const dMs = toMs(item.completedAt);
   if (Number.isFinite(cMs) && Number.isFinite(dMs) && dMs >= cMs) {
    leadSum += dMs - cMs;
    leadCount += 1;
   }
  } else {
   openCount += 1;
   if (item.isActionable) actionableCount += 1;
   else {
    blockedCount += 1;
    for (const b of item.activeBlockers) {
     bottleneckCounts[b.kind] = (bottleneckCounts[b.kind] || 0) + 1;
    }
   }
  }

  if (groupBy === 'assignee') {
   const keys = item.assignees.length > 0 ? item.assignees : ['unassigned'];
   for (const k of keys) bumpGroup(k, item);
  } else if (groupBy === 'blockerKind') {
   const kinds = item.activeBlockers.length > 0 ? [...new Set(item.activeBlockers.map(b => b.kind))] : ['none'];
   for (const k of kinds) bumpGroup(k, item);
  } else {
   // concept: närmaste concept_instance-förälder eller sourceNodeId
   let key = item.sourceNodeId;
   if (graph) {
    const src = getNode(graph, item.sourceNodeId);
    if (src?.kind === 'concept_instance') key = src.id;
    else {
     const ci = getAncestors(graph, item.sourceNodeId).findLast(a => a.kind === 'concept_instance');
     if (ci) key = ci.id;
    }
   }
   bumpGroup(key, item);
  }
 }

 const total = visible.length;
 return {
  total,
  openCount,
  actionableCount,
  blockedCount,
  doneCount,
  completionRate: total > 0 ? Number((doneCount / total).toFixed(4)) : 0,
  avgLeadTimeMs: leadCount > 0 ? Math.round(leadSum / leadCount) : null,
  bottlenecks: bottleneckCounts,
  groups: [...groups.values()]
 };
}
