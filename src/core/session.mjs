// Fristående Session-motor för Concept Core v2:
// Sessionen äger rummet (en enda QR-kod), håller stageNodeIds för körschema & Alt-Tab-rutnät,
// stöder Board-som-slide (RefNode + returnStack), automatisk mobil-morf och
// "Present with Audience View" så storskärmen aldrig läcker chefens låsta celler.
// Ren ESM utan externa beroenden.

import {getNode, resolveRefTarget} from './node.mjs';
import {projectNodeForPrincipal} from './projection.mjs';

export const INTERACTION_MODES = Object.freeze(['present', 'collaborate']);
export const STAGE_TRANSITIONS = Object.freeze(['twist', 'zoom', 'fade', 'instant']);
export const SESSION_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** @param {number | string} [now] */
function toIso(now = Date.now()) {
 const ms = Number.isFinite(Number(now)) ? Number(now) : Date.now();
 return new Date(ms).toISOString();
}

/** Genererar en entydig 6-teckens sessionskod utan förväxlingsbara tecken (0/O/1/I/L). */
export function generateSessionJoinCode(length = 6, rng = Math.random) {
 const n = Math.max(4, Math.min(12, Math.floor(Number(length) || 6)));
 let code = '';
 for (let i = 0; i < n; i++) {
  const idx = Math.floor(rng() * SESSION_CODE_ALPHABET.length) % SESSION_CODE_ALPHABET.length;
  code += SESSION_CODE_ALPHABET[idx];
 }
 return code;
}

function uniqueStrings(list) {
 if (!Array.isArray(list)) return [];
 const out = [];
 const seen = new Set();
 for (const item of list) {
  const s = String(item ?? '').trim();
  if (!s || seen.has(s)) continue;
  seen.add(s);
  out.push(s);
 }
 return out;
}

/**
 * Skapar en fristående Live-session som äger rummet oberoende av enskild app.
 * @param {{
 *  id?: string,
 *  contextNodeId?: string | null,
 *  hostPrincipalId: string,
 *  audiencePrincipalId?: string,
 *  stageNodeIds?: string[],
 *  activeNodeId?: string | null,
 *  subTargetId?: string | null,
 *  interactionMode?: 'present' | 'collaborate',
 *  transition?: 'twist' | 'zoom' | 'fade' | 'instant',
 *  joinCode?: string | null,
 *  allowAnonymous?: boolean,
 *  presentWithAudienceView?: boolean,
 *  now?: number | string
 * }} spec
 */
export function createSession(spec) {
 if (!spec || typeof spec !== 'object' || !spec.hostPrincipalId) {
  throw new Error('createSession kräver minst `hostPrincipalId`.');
 }
 const stageNodeIds = uniqueStrings(spec.stageNodeIds);
 const contextNodeId = spec.contextNodeId ? String(spec.contextNodeId).trim() : null;
 const initialNodeId = spec.activeNodeId ? String(spec.activeNodeId).trim() : stageNodeIds[0] || contextNodeId || null;
 if (initialNodeId && !stageNodeIds.includes(initialNodeId) && stageNodeIds.length > 0) {
  stageNodeIds.unshift(initialNodeId);
 }

 const interactionMode = INTERACTION_MODES.includes(spec.interactionMode) ? spec.interactionMode : 'present';
 const transition = STAGE_TRANSITIONS.includes(spec.transition) ? spec.transition : 'twist';
 const isoNow = toIso(spec.now);

 return {
  id: String(spec.id || `sess_${Date.now().toString(36)}`).trim(),
  contextNodeId,
  hostPrincipalId: String(spec.hostPrincipalId).trim(),
  audiencePrincipalId: String(spec.audiencePrincipalId || 'g:audience').trim(),
  joinCode: spec.joinCode ? String(spec.joinCode).trim().toUpperCase() : generateSessionJoinCode(),
  allowAnonymous: spec.allowAnonymous !== false,
  presentWithAudienceView: spec.presentWithAudienceView !== false,
  stageNodeIds,
  participants: new Map(),
  returnStack: [],
  active: {
   nodeId: initialNodeId,
   embeddedFromRefId: null,
   subTargetId: spec.subTargetId ? String(spec.subTargetId).trim() : null,
   interactionMode,
   transition,
   switchedAt: isoNow
  },
  status: 'open',
  createdAt: isoNow,
  closedAt: null
 };
}

/**
 * Ansluter en deltagare (t.ex. via QR-kod) och landar direkt i aktuellt läge.
 */
export function joinSession(session, {id = undefined, principalId = null, name = 'Deltagare', isGuest = false, now = Date.now()} = {}) {
 if (!session || session.status !== 'open') {
  throw new Error('Sessionen är stängd.');
 }
 if (isGuest && !session.allowAnonymous) {
  throw new Error('Inloggning krävs för denna session.');
 }
 const pid = String(id || principalId || `part_${session.participants.size + 1}`).trim();
 const effPrincipal = String(principalId || (isGuest ? `g:${pid}` : pid)).trim();
 const participant = {
  id: pid,
  principalId: effPrincipal,
  name: String(name || 'Deltagare'),
  isGuest: Boolean(isGuest),
  joinedAt: toIso(now)
 };
 session.participants.set(pid, participant);
 return {
  participant,
  landedAt: {
   ...session.active,
   contextNodeId: session.contextNodeId,
   status: session.status
  }
 };
}

/** Tar bort en deltagare ur sessionen. */
export function leaveSession(session, participantId) {
 return session?.participants?.delete(String(participantId ?? '')) ?? false;
}

/**
 * Växlar aktiv app/nod (t.ex. via Alt-Tab-rutnätet) med vald övergång.
 */
export function switchStage(
 session,
 targetNodeId,
 {subTargetId = null, transition = 'twist', interactionMode = null, clearReturnStack = true, now = Date.now()} = {}
) {
 if (!session || session.status !== 'open') {
  throw new Error('Sessionen är stängd.');
 }
 const nodeId = String(targetNodeId ?? '').trim();
 if (!nodeId) throw new Error('targetNodeId får inte vara tomt.');
 if (!session.stageNodeIds.includes(nodeId)) {
  session.stageNodeIds.push(nodeId);
 }
 if (clearReturnStack) {
  session.returnStack.length = 0;
 }
 session.active = {
  nodeId,
  embeddedFromRefId: null,
  subTargetId: subTargetId ? String(subTargetId).trim() : null,
  interactionMode: INTERACTION_MODES.includes(interactionMode) ? interactionMode : session.active.interactionMode,
  transition: STAGE_TRANSITIONS.includes(transition) ? transition : 'twist',
  switchedAt: toIso(now)
 };
 return session.active;
}

/** Stegar framåt i sessionens linjära körschema (`stageNodeIds`). */
export function nextInRunOrder(session, {transition = 'fade', now = Date.now()} = {}) {
 if (!session || session.status !== 'open') return {ok: false, reason: 'closed'};
 if (session.stageNodeIds.length === 0) return {ok: false, reason: 'empty-stage'};
 const idx = session.stageNodeIds.indexOf(session.active.nodeId);
 if (idx < 0) {
  const active = switchStage(session, session.stageNodeIds[0], {transition, now});
  return {ok: true, active};
 }
 if (idx + 1 >= session.stageNodeIds.length) {
  return {ok: false, reason: 'end-of-run'};
 }
 const active = switchStage(session, session.stageNodeIds[idx + 1], {transition, now});
 return {ok: true, active};
}

/** Stegar bakåt i sessionens linjära körschema (`stageNodeIds`). */
export function prevInRunOrder(session, {transition = 'fade', now = Date.now()} = {}) {
 if (!session || session.status !== 'open') return {ok: false, reason: 'closed'};
 if (session.stageNodeIds.length === 0) return {ok: false, reason: 'empty-stage'};
 const idx = session.stageNodeIds.indexOf(session.active.nodeId);
 if (idx <= 0) {
  return {ok: false, reason: 'start-of-run'};
 }
 const active = switchStage(session, session.stageNodeIds[idx - 1], {transition, now});
 return {ok: true, active};
}

/**
 * Kliver in i en inbäddad nod (t.ex. Board-som-slide via RefNode) och sparar återhopp i `returnStack`.
 */
export function enterEmbeddedNode(
 session,
 refOrNodeId,
 {graph = null, subTargetId = null, interactionMode = 'collaborate', transition = 'twist', now = Date.now()} = {}
) {
 if (!session || session.status !== 'open') {
  throw new Error('Sessionen är stängd.');
 }
 const inputId = String(refOrNodeId ?? '').trim();
 if (!inputId) throw new Error('refOrNodeId får inte vara tomt.');

 let targetNodeId = inputId;
 let embeddedFromRefId = null;
 if (graph) {
  const node = getNode(graph, inputId);
  if (node?.kind === 'ref') {
   const resolved = resolveRefTarget(graph, inputId);
   if (!resolved.ok || !resolved.target) {
    throw new Error(`Kunde inte öppna inbäddad RefNode "${inputId}" (${resolved.reason}).`);
   }
   targetNodeId = resolved.target.id;
   embeddedFromRefId = inputId;
  }
 }

 session.returnStack.push({...session.active});
 session.active = {
  nodeId: targetNodeId,
  embeddedFromRefId,
  subTargetId: subTargetId ? String(subTargetId).trim() : null,
  interactionMode: INTERACTION_MODES.includes(interactionMode) ? interactionMode : 'collaborate',
  transition: STAGE_TRANSITIONS.includes(transition) ? transition : 'twist',
  switchedAt: toIso(now)
 };
 return session.active;
}

/** Lämnar den inbäddade vyn och återgår sömlöst till föregående scen (t.ex. Deck-sliden). */
export function exitEmbeddedNode(session, {transition = 'twist', now = Date.now()} = {}) {
 if (!session || session.status !== 'open') return {ok: false, reason: 'closed'};
 if (session.returnStack.length === 0) return {ok: false, reason: 'empty-stack'};
 const prev = session.returnStack.pop();
 session.active = {
  ...prev,
  transition: STAGE_TRANSITIONS.includes(transition) ? transition : prev.transition,
  switchedAt: toIso(now)
 };
 return {ok: true, active: session.active};
}

/** Växlar mellan presentationsläge (`present`) och publikinteraktivt läge (`collaborate`). */
export function setInteractionMode(session, mode, {now = Date.now()} = {}) {
 if (!INTERACTION_MODES.includes(mode)) {
  throw new Error(`Ogiltigt interaktionsläge "${mode}".`);
 }
 session.active = {
  ...session.active,
  interactionMode: mode,
  switchedAt: toIso(now)
 };
 return session.active;
}

/** Slår på/av "Present with Audience View" för storskärmen. */
export function setAudienceViewMode(session, enabled) {
 session.presentWithAudienceView = Boolean(enabled);
 return session.presentWithAudienceView;
}

/** Stänger live-sessionen utan att röra eller ta bort några bakomliggande Koncept-noder. */
export function closeSession(session, {now = Date.now()} = {}) {
 session.status = 'closed';
 session.closedAt = toIso(now);
 return session;
}

/** Mappar aktiv applikation och interaktionsläge till deltagarens mobilvy. */
export function mobileViewForAppType(appType, interactionMode = 'present') {
 const app = String(appType || 'concept').toLowerCase();
 const collab = interactionMode === 'collaborate';
 if (app === 'deck') return collab ? 'deck-interact' : 'deck-companion';
 if (app === 'board' || app === 'whiteboard') return collab ? 'board-collaborate' : 'board-watch';
 if (app === 'pulse') return collab ? 'pulse-vote' : 'pulse-watch';
 if (app === 'ark') return collab ? 'ark-edit' : 'ark-read';
 if (app === 'notes') return collab ? 'notes-edit' : 'notes-read';
 if (app === 'mindmap') return collab ? 'mindmap-collaborate' : 'mindmap-watch';
 return collab ? `${app}-collaborate` : `${app}-watch`;
}

/**
 * Projicerar sessionens aktuella tillstånd för en betraktare (storskärm eller deltagarmobil).
 * Vid `isBigScreen && session.presentWithAudienceView` används alltid `audiencePrincipalId`
 * så chefens låsta celler eller styrelseslides aldrig läcker på projektorn.
 * @param {ReturnType<typeof createSession>} session
 * @param {object} graph
 * @param {string} viewerParticipantIdOrPrincipal
 * @param {{ directory?: object | null, labelRegistry?: object | null, partitionStore?: object | null, isBigScreen?: boolean, demoAnonymize?: boolean, demoSeed?: string | null }} [opts]
 */
export function projectSessionForViewer(
 session,
 graph,
 viewerParticipantIdOrPrincipal,
 {directory = null, labelRegistry = null, partitionStore = null, isBigScreen = false, demoAnonymize = false, demoSeed = null} = {}
) {
 if (!session || session.status !== 'open') {
  return {
   sessionId: session?.id ?? null,
   status: 'closed',
   active: null,
   activeNode: null,
   stageCards: [],
   mobileView: 'session-closed'
  };
 }

 const participant = session.participants.get(String(viewerParticipantIdOrPrincipal ?? ''));
 const viewerPrincipalId = participant ? participant.principalId : String(viewerParticipantIdOrPrincipal ?? '');
 const audienceViewActive = Boolean(isBigScreen && session.presentWithAudienceView);
 const effectivePrincipalId = audienceViewActive ? session.audiencePrincipalId : viewerPrincipalId;

 const activeNode = session.active.nodeId
  ? projectNodeForPrincipal(graph, session.active.nodeId, effectivePrincipalId, {
     directory,
     labelRegistry,
     partitionStore,
     includeChildren: true,
     demoAnonymize,
     demoSeed,
     stripSpeakerNotes: audienceViewActive
    })
  : null;

 const effectiveAppType = activeNode ? activeNode.appType || null : null;

 const stageCards = [];
 for (const sid of session.stageNodeIds) {
  const card = projectNodeForPrincipal(graph, sid, effectivePrincipalId, {
   directory,
   labelRegistry,
   partitionStore,
   includeChildren: false,
   demoAnonymize,
   demoSeed,
   stripSpeakerNotes: audienceViewActive
  });
  if (card !== null) {
   stageCards.push(card);
  }
 }

 const active = activeNode
  ? {...session.active}
  : {
     ...session.active,
     nodeId: null,
     subTargetId: null,
     embeddedFromRefId: null
    };

 return {
  sessionId: session.id,
  contextNodeId: session.contextNodeId,
  joinCode: session.joinCode,
  status: session.status,
  effectivePrincipalId,
  audienceViewActive,
  active,
  activeNode,
  stageCards,
  canReturnFromEmbed: session.returnStack.length > 0,
  mobileView: isBigScreen ? 'big-screen' : mobileViewForAppType(effectiveAppType, session.active.interactionMode)
 };
}
