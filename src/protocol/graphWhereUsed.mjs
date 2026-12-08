// Where-used-index och beroende rumsutvärderingar tvärs över Concept-sviten.

import {extractProjectedDocumentSnippets} from '../core/entityBacklinks.mjs';
import {ENTRA_SOURCE_ID} from '../source/connectors/entraConnector.mjs';
import {extractGraphRefs, parseGraphRefToken} from './graphRefs.mjs';

/** Indexerar "Var används detta?" för ett namngivet Ark-område, @konst.* eller @person/@offices tvärs över hela sviten. */
export function findWhereUsed(records = [], targetQuery = '') {
 const q = String(targetQuery || '').trim();
 const parsedQ = parseGraphRefToken(q);
 const lowQ = q.toLowerCase();
 const usages = [];

 const matchesRef = ref => {
  if (!q) return true;
  if (parsedQ) {
   if (parsedQ.kind === 'const' && ref.kind === 'const') {
    if (parsedQ.constId && ref.constId) return parsedQ.constId === ref.constId;
    return String(parsedQ.constKey || '').toLowerCase() === String(ref.constKey || '').toLowerCase();
   }
   if (parsedQ.kind === 'ark-range' && ref.kind === 'ark-range') {
    if (parsedQ.rangeId && ref.rangeId) return parsedQ.docId === ref.docId && parsedQ.rangeId === ref.rangeId;
    if (parsedQ.docId && ref.docId === parsedQ.docId && !parsedQ.rangeId) return true;
    return (
     String(parsedQ.docName || '').toLowerCase() === String(ref.docName || '').toLowerCase() &&
     String(parsedQ.rangeName || '').toLowerCase() === String(ref.rangeName || '').toLowerCase()
    );
   }
   if (parsedQ.kind === 'entra' && ref.kind === 'entra') {
    if (parsedQ.entraId && ref.entraId) return parsedQ.entraId === ref.entraId;
    const qExpr = String(parsedQ.expr || '').toLowerCase();
    const rExpr = String(ref.expr || '').toLowerCase();
    if (qExpr && rExpr && (rExpr === qExpr || rExpr.startsWith(`${qExpr}.`))) return true;
    if (parsedQ.handle && ref.handle && parsedQ.handle.toLowerCase() === ref.handle.toLowerCase()) return true;
   }
   if (parsedQ.kind === 'stream' && ref.kind === 'stream') {
    if (parsedQ.streamId && ref.streamId) return parsedQ.streamId === ref.streamId && (!parsedQ.field || parsedQ.field === ref.field);
    if (parsedQ.slug && ref.slug) {
     return parsedQ.slug.toLowerCase() === ref.slug.toLowerCase() && (!parsedQ.field || parsedQ.field.toLowerCase() === String(ref.field || '').toLowerCase());
    }
   }
   if (parsedQ.kind === 'notes' && ref.kind === 'notes') {
    if (parsedQ.docId && ref.docId) return parsedQ.docId === ref.docId;
    if (parsedQ.docName && ref.docName) return parsedQ.docName.toLowerCase() === ref.docName.toLowerCase();
   }
   if (parsedQ.kind === 'msg' && ref.kind === 'msg') {
    if (parsedQ.msgId && ref.msgId) return parsedQ.msgId === ref.msgId;
   }
  }
  return (
   String(ref.docId || '').toLowerCase() === lowQ ||
   String(ref.rangeId || '').toLowerCase() === lowQ ||
   String(ref.constId || '').toLowerCase() === lowQ ||
   String(ref.streamId || '').toLowerCase() === lowQ ||
   String(ref.msgId || '').toLowerCase() === lowQ ||
   String(ref.entraId || '').toLowerCase() === lowQ ||
   (lowQ === ENTRA_SOURCE_ID && ref.kind === 'entra') ||
   String(ref.constKey || '').toLowerCase() === lowQ.replace(/^@?konst\./, '') ||
   String(ref.slug || '').toLowerCase() === lowQ.replace(/^@?stream\./, '').split('.')[0] ||
   String(ref.raw || '')
    .toLowerCase()
    .includes(lowQ)
  );
 };

 for (const rec of Array.isArray(records) ? records : []) {
  const doc = rec?.state || rec;
  if (!doc) continue;
  const docId = rec?.id || doc.id || '';
  const tool = rec?.meta?.kind || doc.kind || 'whiteboard';
  for (const snip of extractProjectedDocumentSnippets(doc)) {
   const refs = extractGraphRefs(snip.text);
   for (const r of refs) {
    if (matchesRef(r)) {
     usages.push({docId, tool, title: doc.title || docId, anchor: snip.anchor, raw: r.raw, ref: r});
    }
   }
  }
 }
 return {target: q, count: usages.length, usages};
}

/** Returnerar öppna rums-ID:n som refererar till ett ändrat Ark-dokument, Entra eller en ändrad konstant. */
export function findDependentRoomEvaluations(activeRooms = [], changed = {}, ctx = {}) {
 const {changedDocId = '', changedConstId = '', changedConstKey = ''} = changed;
 const lowKey = String(changedConstKey || '')
  .replace(/^@?konst\./i, '')
  .toLowerCase();
 const results = [];

 for (const {roomId, doc} of activeRooms) {
  if (!doc || roomId === changedDocId) continue;
  const snippets = extractProjectedDocumentSnippets(doc);
  const matchingTexts = [];
  for (const s of snippets) {
   const refs = extractGraphRefs(s.text);
   const hitsChanged = refs.some(r => {
    if (changedDocId === ENTRA_SOURCE_ID && r.kind === 'entra') return true;
    if (changedDocId && r.docId === changedDocId) return true;
    if (changedDocId && r.docName && r.docName.toLowerCase() === String(changedDocId).toLowerCase()) return true;
    if (changedDocId && r.docName && String(ctx.changedDocTitle || '').toLowerCase() === r.docName.toLowerCase()) return true;
    if (changedConstId && r.constId === changedConstId) return true;
    if (lowKey && r.constKey && r.constKey.toLowerCase() === lowKey) return true;
    return false;
   });
   if (hitsChanged) matchingTexts.push(s.text);
  }
  if (!matchingTexts.length) continue;
  results.push({
   roomId,
   doc,
   snippets: [...new Set(matchingTexts)]
  });
 }
 return results;
}
