// Bygger den sökbara referenskatalogen för @- och {{-väljaren (respekterar gästbehörighet).

import {ENTRA_SOURCE_ID, buildEntraCatalogEntries} from '../source/connectors/entraConnector.mjs';
import {isGuestActor, listBuiltinConstCatalogEntries} from './graphBuiltins.mjs';
import {formatStableArkRef, formatStableConstRef, formatStableMsgRef, formatStableStreamRef} from './graphRefs.mjs';

/** Bygger den sökbara referenskatalogen för @- och {{-väljaren (respekterar gästbehörighet). */
export function buildGraphCatalog(
 records = [],
 constants = [],
 {actor = null, entraDoc = null, streams = [], messages = [], audienceView = false, now = Date.now()} = {}
) {
 const guest = actor ? isGuestActor(actor) : false;
 const orgConstants = (Array.isArray(constants) ? constants : [])
  .filter(c => !guest || c.visibility === 'public-approved')
  .map(c => ({
   kind: 'const',
   id: c.id,
   key: c.key,
   value: c.value,
   unit: c.unit || '',
   labelText: c.label || '',
   category: c.category || '',
   sourceNote: c.sourceNote || c.source_note || '',
   visibility: c.visibility || 'org',
   label: `@konst.${c.key}`,
   insertText: formatStableConstRef(c),
   formulaToken: `@konst.${c.key}`,
   detail: `${c.value}${c.unit ? ` ${c.unit}` : ''}${c.label ? ` · ${c.label}` : ''}`
  }));
 const seenConstKeys = new Set(orgConstants.map(c => String(c.key || '').toLowerCase()));
 const builtinConstants = !guest ? listBuiltinConstCatalogEntries(now).filter(c => !seenConstKeys.has(c.key.toLowerCase())) : [];
 const outConstants = [...orgConstants, ...builtinConstants];

 const outRanges = [];
 let detectedEntra = entraDoc?.state || entraDoc || null;
 for (const rec of Array.isArray(records) ? records : []) {
  const doc = rec?.state || rec;
  if (!detectedEntra && (rec?.id === ENTRA_SOURCE_ID || doc?.id === ENTRA_SOURCE_ID || doc?.connector?.kind === 'entra')) {
   detectedEntra = doc;
  }
  if (!doc?.sheets) continue;
  const docId = rec?.id || doc.id || '';
  const accessMode = rec?.access?.mode ?? (rec?.access ? 'private' : 'public');
  if (guest && accessMode !== 'public') continue;

  for (const sid of doc.sheetOrder || Object.keys(doc.sheets)) {
   const sheet = doc.sheets[sid];
   if (!sheet) continue;
   for (const nr of Object.values(sheet.namedRanges || {})) {
    const vis = nr.visibility || 'org';
    if (guest && vis !== 'public-approved') continue;
    outRanges.push({
     kind: 'ark-range',
     docId,
     docTitle: doc.title || 'Ark',
     sheetId: sid,
     sheetName: sheet.name,
     rangeId: nr.id,
     rangeName: nr.name,
     range: nr.range,
     visibility: vis,
     label: `Ark@${doc.title || docId}@${nr.name}`,
     insertText: formatStableArkRef({docId, rangeId: nr.id, docTitle: doc.title, rangeName: nr.name}),
     countSnippet: `{{count(${formatStableArkRef({docId, rangeId: nr.id, docTitle: doc.title, rangeName: nr.name})})}}`,
     detail: `${sheet.name} (${nr.range})`
    });
   }
  }
 }
 const outEntra = detectedEntra ? buildEntraCatalogEntries(detectedEntra, {actor}) : [];
 const outStreams = [];
 for (const st of Array.isArray(streams) ? streams : []) {
  if (!st || typeof st !== 'object') continue;
  const allowGuest = st.visibility === 'public-approved' && (st.allowPublicGuests === true || st.allow_public_guests === true);
  if (guest && !allowGuest) continue;
  if (st.status === 'revoked' || st.blocked) continue;
  const id = String(st.id || st.uuid || '');
  const slug = String(st.slug || id);
  const title = String(st.title || slug);
  const scope = st.scope || 'personal';
  const visibility = st.visibility || 'org';
  const status = st.status || 'fresh';
  const cachedAt = st.cachedAt || st.cached_at || null;
  if (st.mode === 'table' || Array.isArray(st.tableRows)) {
   const stableRef = formatStableStreamRef({id, slug, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: '',
    isTable: true,
    scope,
    visibility,
    status,
    cachedAt,
    title,
    label: `@stream.${slug}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}`,
    countSnippet: `{{count(${stableRef})}}`,
    detail: `${title} (${Array.isArray(st.tableRows) ? st.tableRows.length : 0} rader)`
   });
   continue;
  }
  const fieldsObj = st.fields && typeof st.fields === 'object' ? st.fields : {};
  const entries = Object.entries(fieldsObj);
  if (entries.length === 0 && st.value !== undefined) {
   const stableRef = formatStableStreamRef({id, slug, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: '',
    value: st.value,
    unit: st.unit || '',
    scope,
    visibility,
    status,
    cachedAt,
    title,
    label: `@stream.${slug}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}`,
    detail: `${st.value}${st.unit ? ` ${st.unit}` : ''} · ${title}`
   });
   continue;
  }
  for (const [fKey, fVal] of entries) {
   const isObj = fVal && typeof fVal === 'object' && !Array.isArray(fVal);
   const val = isObj ? fVal.value : fVal;
   const unit = isObj ? fVal.unit || st.unit || '' : st.unit || '';
   const fLabel = isObj && fVal.label ? fVal.label : fKey;
   const stableRef = formatStableStreamRef({id, slug, field: fKey, title});
   outStreams.push({
    kind: 'stream',
    id,
    streamId: id,
    slug,
    field: fKey,
    value: val,
    unit,
    scope,
    visibility,
    status,
    cachedAt,
    title,
    labelText: fLabel,
    label: `@stream.${slug}.${fKey}`,
    insertText: stableRef,
    formulaToken: `@stream.${slug}.${fKey}`,
    detail: `${val ?? '—'}${unit ? ` ${unit}` : ''} · ${title}`
   });
  }
 }
 const outMessages = [];
 const seenMsgIds = new Set();
 const actorId = String(actor?.principalId || actor?.id || actor?.userId || '').trim();
 const collectMessages = list => {
  for (const m of Array.isArray(list) ? list : []) {
   if (!m || typeof m !== 'object') continue;
   const id = String(m.id || '').trim();
   if (!id || seenMsgIds.has(id)) continue;
   const vis = String(m.visibility || 'org').toLowerCase();
   const part = String(m.visibilityPartition || '').toLowerCase();
   const isPrivate = vis === 'private' || part === 'private';
   if (isPrivate) {
    const ownerId = String(m.ownerPrincipalId || '').trim();
    if (audienceView || guest || !actorId || actorId !== ownerId) continue;
   } else if (guest) {
    const statusOk = m.status === undefined || m.status === 'approved';
    if (!(vis === 'public-approved' && m.approvedForPublic !== false && statusOk && m.hidden !== true && m.redacted !== true)) continue;
   }
   seenMsgIds.add(id);
   const subject = String(m.subject || m.preview || id);
   // Private messages always default to a frozen snapshot when referenced in shared docs.
   const stableRef = formatStableMsgRef({
    id,
    subject,
    frozenQuote: isPrivate ? String(m.preview || subject) : ''
   });
   outMessages.push({
    kind: 'msg',
    id,
    msgId: id,
    stream: String(m.stream || 'inbox'),
    visibility: vis,
    frozen: isPrivate,
    subject,
    label: subject,
    insertText: stableRef,
    detail: `${String(m.stream || 'inbox')}${isPrivate ? ' · Fryst citat' : ''}`
   });
  }
 };
 collectMessages(messages);
 for (const rec of Array.isArray(records) ? records : []) {
  const doc = rec?.state || rec;
  if (Array.isArray(doc?.messages)) {
   collectMessages(doc.messages);
  }
  if (doc?.kind === 'messages' && doc?.objects && typeof doc.objects === 'object') {
   collectMessages(Object.values(doc.objects));
  }
 }
 return {constants: outConstants, ranges: outRanges, entra: outEntra, streams: outStreams, messages: outMessages};
}
