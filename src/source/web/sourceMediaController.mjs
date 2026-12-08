// Mediauppladdning, Blob Store-klient, bilagefacets, formextraktor och korsapp-överföring för <emergens-source> (noll innerHTML).

import {normalizeAttachmentMeta} from '../../core/conceptLifecycle.mjs';

export const VIEW_MODE_LABELS = {
 cards: 'Kort',
 gallery: 'Galleri',
 table: 'Tabell',
 tree: 'Träd'
};

export const KIND_LABELS = {
 photo: 'Foto',
 card: 'Kort',
 event: 'Event',
 kpi: 'KPI',
 person: 'Person',
 note: 'Anteckning',
 file: 'Fil',
 'org-node': 'Org',
 mail: 'Mejl',
 decision: 'Beslut'
};

export const KIND_ICONS = {
 photo: '🖼',
 card: '🗂',
 event: '📅',
 kpi: '📊',
 person: '👤',
 note: '📝',
 file: '📎',
 'org-node': '🏢',
 mail: '✉',
 decision: '⚖'
};

export const QUICK_FILTER_KINDS = ['photo', 'file', 'mail', 'decision', 'kpi', 'event', 'person', 'card', 'note', 'org-node'];
export const INLINE_FALLBACK_MAX_BYTES = 350_000;
export const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|svg)$/i;
export const TEXT_EXT_RE = /\.(md|txt|json)$/i;

export function readFileAsDataUrl(file) {
 return new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(reader.error || new Error('Kunde inte läsa filen.'));
  reader.readAsDataURL(file);
 });
}

export function readCsrfHeaders() {
 const h = {'X-Requested-With': 'XMLHttpRequest'};
 if (typeof document !== 'undefined') {
  const metaToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
  if (metaToken) h['X-CSRF-TOKEN'] = metaToken;
  const xsrfMatch = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  if (xsrfMatch) {
   try {
    h['X-XSRF-TOKEN'] = decodeURIComponent(xsrfMatch[1]);
   } catch {
    // Ignorera ogiltig cookie-kodning
   }
  }
 }
 return h;
}

/** @param {HTMLElement & { roomId?: string }} host @param {Record<string, string>} [extra] */
export function buildSourceAuthHeaders(host, extra = {}) {
 /** @type {Record<string, string>} */
 const h = {...readCsrfHeaders(), ...extra};
 const adm = host.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${host.roomId}`) || '';
 const tkt = host.getAttribute('ticket') || '';
 if (adm) h['x-admin-key'] = adm;
 if (tkt) h.authorization = `Bearer ${tkt}`;
 return h;
}

export function formatKpiLine(o) {
 const f = o.fields || {};
 const val = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : '';
 const meta = [f.target !== undefined && f.target !== '' ? `Mål: ${f.target}${f.unit ? ` ${f.unit}` : ''}` : '', f.trend, f.period].filter(Boolean).join(' · ');
 return [val, meta].filter(Boolean).join(' · ');
}

export function buildObjectDetailLines(o) {
 const f = o.fields || {};
 const lines = [];
 if (o.kind === 'kpi') {
  const kpi = formatKpiLine(o);
  if (kpi) lines.push(kpi);
 } else if (o.kind === 'event') {
  const evt = [f.date && `📅 ${f.date}`, f.location && `📍 ${f.location}`, f.owner && `👤 ${f.owner}`].filter(Boolean).join(' · ');
  if (evt) lines.push(evt);
 } else if (o.kind === 'person') {
  const prs = [f.role, f.office, f.team, f.email].filter(Boolean).join(' · ');
  if (prs) lines.push(prs);
 } else if (o.kind === 'mail') {
  const ml = [f.sender && `Från: ${f.sender}`, f.subject].filter(Boolean).join(' · ');
  if (ml) lines.push(ml);
 }
 if (o.summary) lines.push(o.summary);
 if (o.body) lines.push(o.body);
 if (o.category && !lines.length) lines.push(o.category);
 return lines;
}

export function formatObjectMarkdown(o) {
 const f = o.fields || {};
 const lines = [`## ${o.title || 'Namnlöst objekt'}`];
 const meta = [KIND_LABELS[o.kind] || o.kind, o.category, o.status, o.visibility].filter(Boolean).join(' · ');
 if (meta) lines.push(`_${meta}_`);
 if (o.kind === 'kpi') {
  const kpi = formatKpiLine(o);
  if (kpi) lines.push(`**${kpi}**`);
 } else if (o.kind === 'event') {
  const evt = [f.date && `Datum: ${f.date}`, f.location && `Plats: ${f.location}`, f.owner && `Ansvarig: ${f.owner}`].filter(Boolean).join(' · ');
  if (evt) lines.push(evt);
 } else if (o.kind === 'person') {
  const prs = [f.role, f.office, f.email].filter(Boolean).join(' · ');
  if (prs) lines.push(prs);
 }
 if (o.summary) lines.push('', o.summary);
 if (o.body) lines.push('', o.body);
 if (o.media?.[0]?.url) lines.push('', `![${o.title || 'Bilaga'}](${o.media[0].url})`);
 return lines.join('\n');
}

export function slugifyFilename(name) {
 return (
  String(name || 'concept-source')
   .toLowerCase()
   .replace(/[^a-z0-9]+/g, '-')
   .replace(/^-+|-+$/g, '') || 'concept-source'
 );
}

export function toSourceAttachmentSummary(o) {
 const first = Array.isArray(o?.media) ? o.media[0] : null;
 return first ? normalizeAttachmentMeta(first) : null;
}

export function isAttachmentSourceObject(o) {
 if (!o || typeof o !== 'object') return false;
 return o.kind === 'photo' || o.kind === 'file' || (Array.isArray(o.media) && o.media.length > 0);
}

export function isSignalSourceObject(o) {
 if (!o || typeof o !== 'object') return false;
 return ['mail', 'event', 'decision', 'chat', 'broadcast', 'mention', 'comment'].includes(o.kind);
}

export function extractFieldsFromForm(kind, fd) {
 const fields = {};
 const keys =
  kind === 'kpi'
   ? ['value', 'unit', 'target', 'trend', 'period']
   : kind === 'event'
     ? ['date', 'location', 'owner', 'link']
     : kind === 'person'
       ? ['role', 'office', 'email', 'team']
       : kind === 'mail'
         ? ['sender', 'subject', 'folder']
         : [];
 for (const k of keys) {
  const v = String(fd.get(`field_${k}`) || '').trim();
  if (v !== '') fields[k] = v;
 }
 return fields;
}

export async function uploadSingleMediaFile(host, file) {
 const mime = file.type || (IMAGE_EXT_RE.test(file.name) ? 'image/png' : 'application/octet-stream');
 if (host.getAttribute('server') !== 'local') {
  try {
   const buf = await file.arrayBuffer();
   const res = await fetch(`${host.server}/api/blobs`, {
    method: 'POST',
    headers: host.authHeaders({
     'content-type': mime,
     'x-filename': encodeURIComponent(file.name)
    }),
    credentials: 'same-origin',
    body: buf
   });
   if (res.ok) {
    const meta = await res.json();
    if (meta?.url) {
     return {
      blobId: meta.blobId || '',
      url: meta.url,
      thumbUrl: meta.thumbUrl || meta.url,
      mime: meta.mime || mime,
      filename: file.name,
      width: meta.width ?? null,
      height: meta.height ?? null
     };
    }
   }
  } catch {
   // Fall tillbaka till lokal inbäddning för mindre bilder
  }
 }
 if (mime.startsWith('image/') && file.size <= INLINE_FALLBACK_MAX_BYTES) {
  try {
   const dataUrl = await readFileAsDataUrl(file);
   return {blobId: '', url: dataUrl, thumbUrl: dataUrl, mime, filename: file.name, width: null, height: null};
  } catch {
   return null;
  }
 }
 return null;
}

export async function attachFileToObject(host, objectId, file) {
 if (!objectId || !file || !host.canMutate) return false;
 const mediaItem = await uploadSingleMediaFile(host, file);
 if (!mediaItem) {
  host.statusBanner = 'Kunde inte bifoga filen (kontrollera format eller storlek max 350 kB offline).';
  host.render();
  return false;
 }
 await host.op({type: 'source.update', id: objectId, patch: {media: [mediaItem]}});
 host.statusBanner = `Bifogade "${file.name}".`;
 host.announceLive(host.statusBanner);
 host.render();
 return true;
}

export async function uploadFilesToSource(host, fileList) {
 const files = [...(fileList || [])];
 if (!files.length || !host.canMutate) return;
 let uploaded = 0;
 const ops = [];
 for (const file of files.slice(0, 50)) {
  const mime = file.type || (IMAGE_EXT_RE.test(file.name) ? 'image/png' : 'text/plain');
  if (mime.startsWith('image/') || file.size > 12_000) {
   const mediaItem = await uploadSingleMediaFile(host, file);
   if (!mediaItem) continue;
   uploaded += 1;
   ops.push({
    kind: mime.startsWith('image/') ? 'photo' : 'file',
    title: file.name.replace(/\.[^.]+$/, ''),
    category: host.activeCategory || '',
    tags: mime.startsWith('image/') ? ['bild', 'bilaga'] : ['fil', 'bilaga'],
    status: 'approved',
    media: [mediaItem],
    sourceRef: {connectorId: 'upload', externalId: `upload:${file.name}:${mediaItem.blobId || mediaItem.filename}`}
   });
  } else {
   const text = await file.text();
   uploaded += 1;
   ops.push({
    kind: 'note',
    title: file.name.replace(/\.[^.]+$/, ''),
    summary: text.slice(0, 220),
    body: text.slice(0, 4000),
    category: host.activeCategory || '',
    tags: ['fil'],
    status: 'approved',
    sourceRef: {connectorId: 'upload', externalId: `upload:${file.name}`}
   });
  }
 }
 if (ops.length) {
  await host.op({type: 'source.upsertBatch', objects: ops});
  host.statusBanner = `Laddade upp ${uploaded} fil${uploaded === 1 ? '' : 'er'} till Concept | Source.`;
  host.announceLive(host.statusBanner);
  host.render();
 } else {
  host.statusBanner = 'Ingen fil kunde laddas upp (större bilder kräver uppladdningsendpoint /api/blobs).';
  host.render();
 }
}

export async function syncBrowserDirectory(host) {
 if (typeof globalThis.showDirectoryPicker !== 'function') {
  host.statusBanner = 'Lokal mapp-väljare stöds inte i denna webbläsare — använd filuppladdning eller "concept source sync".';
  host.render();
  return;
 }
 try {
  const dir = await globalThis.showDirectoryPicker();
  const files = [];
  for await (const [, handle] of dir.entries()) {
   if (handle.kind !== 'file') continue;
   if (!IMAGE_EXT_RE.test(handle.name) && !TEXT_EXT_RE.test(handle.name)) continue;
   files.push(await handle.getFile());
  }
  await uploadFilesToSource(host, files);
  host.statusBanner = `Synkade ${files.length} filer från "${dir.name}".`;
  host.render();
 } catch (err) {
  if (err?.name !== 'AbortError') {
   host.statusBanner = err?.message || 'Kunde inte läsa mappen.';
   host.render();
  }
 }
}

export function sendSourceItemsToTarget(host, targetTool = null, items = []) {
 if (!items.length) return;
 const rows = [['Titel', 'Typ', 'Värde / Detalj', 'Mål / Info', 'Kategori', 'Status']];
 /** @type {Array<Record<string, unknown>>} */
 const transferItems = items.map(o => {
  const f = o.fields || {};
  const imgUrl = o.media?.[0]?.url || '';
  const detailLines = buildObjectDetailLines(o);
  const base = {
   fields: {...f},
   text: detailLines.join(' · '),
   items: detailLines,
   imageUrl: imgUrl,
   sourceTool: 'source',
   sourceRoomId: host.roomId,
   sourceEntityId: o.id,
   sourceLabel: host.doc?.title || 'Concept | Source',
   viewId: host.activeViewId || 'v_approved'
  };
  if (o.kind === 'kpi') {
   const valStr = f.value !== undefined && f.value !== '' ? `${f.value}${f.unit ? ` ${f.unit}` : ''}` : o.summary || '';
   const tgtStr = [f.target !== undefined && f.target !== '' ? `Mål: ${f.target}` : '', f.trend, f.period].filter(Boolean).join(' · ');
   rows.push([o.title, 'KPI', valStr, tgtStr, o.category || '', o.status || '']);
   return {
    ...base,
    kind: 'kpi',
    title: o.title,
    value: f.value ?? '',
    unit: f.unit ?? '',
    target: f.target ?? '',
    trend: f.trend ?? '',
    period: f.period ?? ''
   };
  }
  if (o.kind === 'event') {
   const valStr = [f.date, f.location].filter(Boolean).join(' · ');
   rows.push([o.title, 'Event', valStr, f.owner || o.summary || '', o.category || '', o.status || '']);
   return {...base, kind: 'event', title: o.title, text: detailLines.join('\n')};
  }
  if (o.kind === 'person') {
   const valStr = [f.role, f.office].filter(Boolean).join(' · ');
   rows.push([o.title, 'Person', valStr, f.email || '', o.category || '', o.status || '']);
   return {...base, kind: 'person', title: o.title, personName: o.title, personRole: valStr};
  }
  rows.push([o.title, KIND_LABELS[o.kind] || o.kind, o.summary || (o.body || '').slice(0, 120), imgUrl, o.category || '', o.status || '']);
  return {...base, kind: imgUrl ? 'image' : 'quote', title: o.title, text: detailLines.join('\n')};
 });
 if (targetTool === 'ark' && transferItems.length > 0) {
  transferItems[0] = {...transferItems[0], rows: rows.slice(1), headers: rows[0]};
 }
 host.dispatchEvent(
  new CustomEvent('studio-transfer', {
   bubbles: true,
   composed: true,
   detail: {
    sourceTool: 'source',
    sourceRoomId: host.roomId,
    sourceLabel: items.length === 1 ? items[0].title : `${host.doc?.title || 'Source'} (${items.length})`,
    targetTool: targetTool || undefined,
    viewId: host.activeViewId || 'v_approved',
    items: transferItems,
    rawItems: items,
    supportsLiveLink: true
   }
  })
 );
}
