// Kontekst- och källupplösning för konstanter, streams, meddelanden, Entra, Notes, Pulse och Board.

import {resolveNotesDocInList} from '../ark/notesFormulas.mjs';
import {ENTRA_SOURCE_ID, queryEntraTraversal} from '../source/connectors/entraConnector.mjs';
import {GRAPH_BLOCKED_LABEL, isGuestActor, normalizeColName, resolveBuiltinConst} from './graphBuiltins.mjs';

export function findConstantInCtx(ref, ctx = {}) {
 const list = Array.isArray(ctx.constants) ? ctx.constants : ctx.constants && typeof ctx.constants === 'object' ? Object.values(ctx.constants) : [];
 const byId = ref.constId ? list.find(c => c.id === ref.constId) : null;
 const lowKey = String(ref.constKey || '').toLowerCase();
 const byKey = !byId && lowKey ? list.find(c => String(c.key || '').toLowerCase() === lowKey) : null;
 const hit = byId || byKey || null;
 if (hit) {
  if (ctx.actor && isGuestActor(ctx.actor) && hit.visibility !== 'public-approved') {
   return {blocked: true, id: hit.id, key: hit.key};
  }
  return hit;
 }
 const builtinKey = lowKey || (ref.constId?.startsWith('builtin:') ? ref.constId.slice(8).toLowerCase() : '');
 return builtinKey ? resolveBuiltinConst(builtinKey, ctx.now) : null;
}

export function findStreamInCtx(ref, ctx = {}) {
 const list = Array.isArray(ctx.streams) ? ctx.streams : ctx.streams && typeof ctx.streams === 'object' ? Object.values(ctx.streams) : [];
 const idNeedle = String(ref.streamId || '').trim();
 const slugNeedle = String(ref.slug || '')
  .trim()
  .toLowerCase();
 const byId = idNeedle ? list.find(s => s && (s.id === idNeedle || s.uuid === idNeedle)) : null;
 const bySlug = !byId && slugNeedle ? list.find(s => s && String(s.slug || '').toLowerCase() === slugNeedle) : null;
 const hit = byId || bySlug || null;
 if (!hit) return null;
 if (hit.blocked) return {blocked: true, id: hit.id || hit.uuid, slug: hit.slug};
 if (ctx.actor && isGuestActor(ctx.actor)) {
  const allowPublic = hit.visibility === 'public-approved' && (hit.allowPublicGuests === true || hit.allow_public_guests === true);
  if (!allowPublic) return {blocked: true, id: hit.id || hit.uuid, slug: hit.slug};
 }
 return hit;
}

export function resolveArkDocument(ref, docsById, docsList) {
 if (ref.docId && docsById.has(ref.docId)) return docsById.get(ref.docId);
 const needle = String(ref.docName || ref.docId || '')
  .trim()
  .toLowerCase();
 if (!needle) return null;
 if (docsById.has(ref.docName)) return docsById.get(ref.docName);
 return (
  docsList.find(rec => {
   const st = rec.state || rec;
   if (!st?.sheets) return false;
   return (
    String(st.title || '')
     .trim()
     .toLowerCase() === needle || String(rec.id || '').toLowerCase() === needle
   );
  }) || null
 );
}

export function findNamedRangeInArk(arkState, ref) {
 const ranges = [];
 for (const sid of arkState.sheetOrder || Object.keys(arkState.sheets || {})) {
  const sheet = arkState.sheets?.[sid];
  if (!sheet) continue;
  for (const nr of Object.values(sheet.namedRanges || {})) {
   ranges.push({sid, sheet, nr});
  }
  for (const tbl of Object.values(sheet.tables || {})) {
   ranges.push({
    sid,
    sheet,
    nr: {
     id: tbl.id,
     name: tbl.name || tbl.id,
     range: tbl.range,
     visibility: tbl.visibility || 'org',
     isTable: true
    }
   });
  }
 }
 if (ref.rangeId) {
  const byId = ranges.find(x => x.nr.id === ref.rangeId);
  if (byId) return byId;
 }
 const rNeedle = String(ref.rangeName || '')
  .trim()
  .toLowerCase();
 if (rNeedle) {
  const byName = ranges.find(
   x =>
    String(x.nr.name || '')
     .trim()
     .toLowerCase() === rNeedle
  );
  if (byName) return byName;
 }
 return null;
}

export function checkArkGuestAccess(rec, rangeEntry, actor) {
 if (!actor || !isGuestActor(actor)) return true;
 const accessMode = rec?.access?.mode ?? (rec?.access ? 'private' : 'public');
 if (accessMode !== 'public') return false;
 if (rangeEntry && rangeEntry.nr?.visibility !== 'public-approved') return false;
 return true;
}

export function findEntraDocInCtx(activeCtx, docsById, docsList) {
 if (activeCtx.entraDoc) return activeCtx.entraDoc.state || activeCtx.entraDoc;
 const direct = docsById.get(ENTRA_SOURCE_ID);
 if (direct) return direct.state || direct;
 const hit = docsList.find(rec => {
  const st = rec?.state || rec;
  return rec?.id === ENTRA_SOURCE_ID || st?.id === ENTRA_SOURCE_ID || st?.connector?.kind === 'entra';
 });
 return hit ? hit.state || hit : null;
}

export function resolveEntraRef(ref, activeCtx, docsById, docsList) {
 const entraDoc = findEntraDocInCtx(activeCtx, docsById, docsList);
 if (!entraDoc) {
  return activeCtx.actor && isGuestActor(activeCtx.actor)
   ? {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL}
   : {ok: false, error: '#REF!'};
 }
 return queryEntraTraversal(entraDoc, ref.expr || ref.raw, {actor: activeCtx.actor, entraId: ref.entraId || ''});
}

export function resolveStreamRef(ref, activeCtx) {
 const hit = findStreamInCtx(ref, activeCtx);
 if (!hit) return {ok: false, error: '#REF!'};
 if (hit.blocked) return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
 const status = String(hit.status || 'fresh');
 if (status === 'revoked') {
  return {ok: false, blocked: true, error: '#REVOKED!', display: '🔒 Stream frånkopplad'};
 }
 const streamId = hit.id || hit.uuid || '';
 if (!ref.field && (hit.mode === 'table' || Array.isArray(hit.tableRows))) {
  const headers = Array.isArray(hit.headers) ? hit.headers : [];
  const tableRows = Array.isArray(hit.tableRows) ? hit.tableRows : [];
  const objects = Array.isArray(hit.objects)
   ? hit.objects
   : tableRows.map(row => {
      const obj = {};
      headers.forEach((h, idx) => {
       obj[normalizeColName(h)] = row?.[idx] ?? '';
      });
      return obj;
     });
  const flatValues = Array.isArray(hit.values) ? hit.values : tableRows.flat();
  return {
   ok: true,
   __table: true,
   __stream: true,
   streamId,
   slug: hit.slug || '',
   status,
   cachedAt: hit.cachedAt || hit.cached_at || null,
   rows: tableRows.length,
   cols: headers.length,
   headers,
   tableRows,
   objects,
   matrix: tableRows,
   values: flatValues
  };
 }
 const fields = hit.fields && typeof hit.fields === 'object' ? hit.fields : {};
 let entry = null;
 if (ref.field) {
  if (Object.prototype.hasOwnProperty.call(fields, ref.field)) {
   entry = fields[ref.field];
  } else {
   const lowF = ref.field.toLowerCase();
   const matchKey = Object.keys(fields).find(k => k.toLowerCase() === lowF);
   if (matchKey) entry = fields[matchKey];
  }
  if (entry === null || entry === undefined) return {ok: false, error: '#REF!'};
 } else {
  entry = hit.value !== undefined ? hit.value : (Object.values(fields)[0] ?? null);
  if (entry === null || entry === undefined) return {ok: false, error: '#REF!'};
 }
 const isObj = entry && typeof entry === 'object' && !Array.isArray(entry);
 const value = isObj ? entry.value : entry;
 const unit = isObj ? entry.unit || hit.unit || '' : hit.unit || '';
 return {
  ok: true,
  value,
  unit,
  streamId,
  slug: hit.slug || '',
  field: ref.field || '',
  status,
  cachedAt: hit.cachedAt || hit.cached_at || null
 };
}

export function resolveMsgRef(ref, activeCtx, docsList) {
 if (ref.frozenQuote) {
  return {ok: true, __msg: true, frozen: true, msgId: ref.msgId, value: ref.frozenQuote, display: ref.frozenQuote};
 }
 const actorId = String(activeCtx.actor?.principalId || activeCtx.actor?.id || activeCtx.actor?.userId || '').trim();
 const guest = Boolean(activeCtx.actor && isGuestActor(activeCtx.actor));
 const audienceView = Boolean(activeCtx.audienceView);
 const pool = [];
 if (Array.isArray(activeCtx.messages)) pool.push(...activeCtx.messages);
 for (const rec of docsList) {
  const st = rec?.state || rec;
  if (st?.kind === 'messages' || Array.isArray(st?.messages) || (st?.objects && typeof st.objects === 'object')) {
   if (Array.isArray(st?.messages)) {
    for (const m of st.messages) {
     if (m) pool.push(m);
    }
   }
   if (st?.kind === 'messages' && st?.objects && typeof st.objects === 'object') {
    for (const obj of Object.values(st.objects)) {
     if (obj && typeof obj === 'object') pool.push(obj);
    }
   }
  }
 }
 const msg = pool.find(m => m && String(m.id || '') === String(ref.msgId || ''));
 if (!msg) return {ok: false, error: '#REF!'};
 const vis = String(msg.visibility || 'org').toLowerCase();
 const part = String(msg.visibilityPartition || '').toLowerCase();
 const isPrivate = vis === 'private' || part === 'private';
 if (isPrivate) {
  const ownerId = String(msg.ownerPrincipalId || '').trim();
  if (audienceView || !activeCtx.actor || guest || !actorId || actorId !== ownerId) {
   return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
  }
 } else if (guest) {
  const statusOk = msg.status === undefined || msg.status === 'approved';
  const allowPublic = vis === 'public-approved' && msg.approvedForPublic !== false && statusOk && msg.hidden !== true && msg.redacted !== true;
  if (!allowPublic) {
   return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
  }
 }
 const displayText = String(msg.subject || msg.preview || msg.id || '');
 return {
  ok: true,
  __msg: true,
  frozen: false,
  msgId: String(msg.id || ''),
  stream: String(msg.stream || 'inbox'),
  visibility: vis,
  subject: String(msg.subject || ''),
  value: displayText,
  display: displayText
 };
}

export function resolveNotesRef(ref, activeCtx, docsList) {
 const notesRec = resolveNotesDocInList(ref, docsList);
 if (!notesRec) return {ok: false, error: '#REF!'};
 if (!checkArkGuestAccess(notesRec, null, activeCtx.actor)) {
  return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
 }
 return {
  ok: true,
  __notes: true,
  docId: notesRec.id,
  docTitle: notesRec.state?.title || notesRec.id,
  pageName: ref.pageName || '',
  doc: notesRec.state,
  access: notesRec.access,
  value: notesRec.state
 };
}

export function resolveSuiteDocRef(ref, activeCtx, docsById, docsList) {
 const isPulse = ref.kind === 'pulse';
 const matchesTool = st =>
  isPulse
   ? st?.kind === 'pulse' || Boolean(st?.questions && Array.isArray(st?.responses))
   : st?.kind === 'whiteboard' || st?.kind === 'board' || Boolean(st?.sections && st?.notes);
 let hit = ref.docId && docsById.has(ref.docId) ? docsById.get(ref.docId) : null;
 if (hit && !matchesTool(hit.state || hit)) hit = null;
 if (!hit) {
  const needle = String(ref.docName || ref.docId || '')
   .trim()
   .toLowerCase();
  hit =
   docsList.find(r => {
    const st = r?.state || r;
    if (!matchesTool(st)) return false;
    return (
     String(st.title || '')
      .trim()
      .toLowerCase() === needle || String(r.id || '').toLowerCase() === needle
    );
   }) || null;
 }
 if (!hit) return {ok: false, error: '#REF!'};
 const st = hit.state || hit;
 if (activeCtx.actor && isGuestActor(activeCtx.actor)) {
  const accessMode = hit?.access?.mode ?? (hit?.access ? 'private' : 'public');
  if (accessMode !== 'public') return {ok: false, blocked: true, error: '#AUTH!', display: GRAPH_BLOCKED_LABEL};
 }
 return {ok: true, __suiteDoc: true, kind: ref.kind, docId: hit.id || st.id || '', doc: st, access: hit.access || null};
}
