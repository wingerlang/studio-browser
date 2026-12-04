// Nollberoende PowerPoint (.pptx) → Concept | Deck-importerare för både webbläsare och Node.
// Ren ESM utan node:*-importer eller externa beroenden; använder standard Web `DecompressionStream('deflate-raw')`.

import {sanitizeImageUrl} from '../core/sanitize.mjs';

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

const MAX_ZIP_ENTRIES = 250;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
const DEFAULT_MAX_SLIDES = 60;
const DEFAULT_MAX_IMAGE_BYTES = 400_000;

const RASTER_MIME_BY_EXT = Object.freeze({
 png: 'image/png',
 jpg: 'image/jpeg',
 jpeg: 'image/jpeg',
 gif: 'image/gif',
 webp: 'image/webp'
});

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Kodar godtyckliga bytes till Base64 utan `node:buffer` eller `btoa`-stackgräns.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function bytesToBase64(bytes) {
 const chunks = [];
 const len = bytes.length;
 for (let i = 0; i < len; i += 3) {
  const a = bytes[i];
  const hasB = i + 1 < len;
  const hasC = i + 2 < len;
  const b = hasB ? bytes[i + 1] : 0;
  const c = hasC ? bytes[i + 2] : 0;
  const triple = (a << 16) | (b << 8) | c;
  chunks.push(
   BASE64_ALPHABET[(triple >> 18) & 0x3f] +
    BASE64_ALPHABET[(triple >> 12) & 0x3f] +
    (hasB ? BASE64_ALPHABET[(triple >> 6) & 0x3f] : '=') +
    (hasC ? BASE64_ALPHABET[triple & 0x3f] : '=')
  );
 }
 return chunks.join('');
}

/**
 * Normaliserar ZIP-sökvägar och stoppar path traversal (`..`, ledande `/`, backslash).
 * @param {string} rawPath
 * @returns {string}
 */
function normalizeZipPath(rawPath) {
 const replaced = String(rawPath ?? '')
  .replace(/\\/g, '/')
  .trim();
 if (!replaced || replaced.startsWith('/')) {
  throw new Error(`Ogiltig ZIP-sökväg: ${replaced || '(tom)'}`);
 }
 const parts = replaced.split('/').filter(Boolean);
 for (const part of parts) {
  if (part === '..' || part === '.') {
   throw new Error(`Otillåten path traversal i ZIP-post: ${replaced}`);
  }
 }
 return parts.join('/');
}

/**
 * Löser relativ sökväg i OOXML (`ppt/slides/../media/image1.png` -> `ppt/media/image1.png`).
 * @param {string} baseDir
 * @param {string} target
 * @returns {string | null}
 */
function resolveOoxmlTarget(baseDir, target) {
 const cleanTarget = String(target ?? '')
  .replace(/\\/g, '/')
  .trim();
 if (!cleanTarget || /^https?:\/\//i.test(cleanTarget)) return null;
 const combined = cleanTarget.startsWith('/') ? cleanTarget.slice(1) : baseDir ? `${baseDir}/${cleanTarget}` : cleanTarget;
 const resolved = [];
 for (const seg of combined.split('/')) {
  if (!seg || seg === '.') continue;
  if (seg === '..') {
   if (resolved.length === 0) return null;
   resolved.pop();
   continue;
  }
  resolved.push(seg);
 }
 return resolved.join('/');
}

/**
 * Dekomprimerar rå DEFLATE-ström med hård byte-gräns mot ZIP-bomber.
 * @param {Uint8Array} compressed
 * @param {number} maxBytes
 * @returns {Promise<Uint8Array>}
 */
async function inflateRawBounded(compressed, maxBytes) {
 if (typeof DecompressionStream !== 'function') {
  throw new Error('Miljön saknar Web Streams DecompressionStream för komprimerade .pptx-filer.');
 }
 const ds = new DecompressionStream('deflate-raw');
 const writer = ds.writable.getWriter();
 const payload = new Uint8Array(compressed.byteLength);
 payload.set(compressed);
 void writer
  .write(payload)
  .then(() => writer.close())
  .catch(() => {});

 const reader = ds.readable.getReader();
 const chunks = [];
 let total = 0;
 try {
  while (true) {
   const {value, done} = await reader.read();
   if (done) break;
   if (value) {
    total += value.byteLength;
    if (total > maxBytes) {
     throw new Error('ZIP-posten överskrider tillåten dekomprimerad storlek.');
    }
    chunks.push(value);
   }
  }
 } finally {
  reader.releaseLock();
 }

 const out = new Uint8Array(total);
 let offset = 0;
 for (const chunk of chunks) {
  out.set(chunk, offset);
  offset += chunk.byteLength;
 }
 return out;
}

/**
 * Läser alla säkra filer ur ett ZIP-arkiv (`STORE` 0 & `DEFLATE` 8).
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxEntries?: number, maxTotalBytes?: number }} [options]
 * @returns {Promise<{ entries: Map<string, Uint8Array>, warnings: string[] }>}
 */
export async function readZipEntries(input, options = {}) {
 const bytes = input instanceof Uint8Array ? input : input instanceof ArrayBuffer ? new Uint8Array(input) : null;
 if (!bytes || bytes.byteLength < 22) {
  throw new Error('Filen är tom eller för liten för att vara en giltig .pptx-fil.');
 }
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 const minOffset = Math.max(0, bytes.byteLength - 65557);
 let eocdOffset = -1;
 for (let i = bytes.byteLength - 22; i >= minOffset; i--) {
  if (view.getUint32(i, true) === EOCD_SIG) {
   eocdOffset = i;
   break;
  }
 }
 if (eocdOffset < 0) {
  throw new Error('Filen saknar giltig ZIP-signatur (är det en .pptx-fil?).');
 }

 const entryCount = view.getUint16(eocdOffset + 10, true);
 const cdSize = view.getUint32(eocdOffset + 12, true);
 const cdOffset = view.getUint32(eocdOffset + 16, true);
 const maxEntries = Math.max(1, Number(options.maxEntries) || MAX_ZIP_ENTRIES);
 const maxTotalBytes = Math.max(1024, Number(options.maxTotalBytes) || MAX_TOTAL_UNCOMPRESSED_BYTES);

 if (entryCount > maxEntries) {
  throw new Error(`Arkivet innehåller för många filer (${entryCount} > ${maxEntries}).`);
 }
 if (cdOffset + cdSize > eocdOffset) {
  throw new Error('Skadad ZIP-katalog i .pptx-filen.');
 }

 const utf8Decoder = new TextDecoder('utf-8');
 /** @type {Map<string, Uint8Array>} */
 const entries = new Map();
 /** @type {string[]} */
 const warnings = [];
 let totalUncompressed = 0;
 let cursor = cdOffset;

 for (let idx = 0; idx < entryCount; idx++) {
  if (cursor + 46 > cdOffset + cdSize || view.getUint32(cursor, true) !== CD_SIG) {
   throw new Error('Ogiltig post i .pptx-filens centralkatalog.');
  }
  const method = view.getUint16(cursor + 10, true);
  const compSize = view.getUint32(cursor + 20, true);
  const uncompSize = view.getUint32(cursor + 24, true);
  const nameLen = view.getUint16(cursor + 28, true);
  const extraLen = view.getUint16(cursor + 30, true);
  const commentLen = view.getUint16(cursor + 32, true);
  const localHeaderOffset = view.getUint32(cursor + 42, true);

  const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLen);
  const rawName = utf8Decoder.decode(nameBytes);
  cursor += 46 + nameLen + extraLen + commentLen;

  if (rawName.endsWith('/')) continue;
  const safePath = normalizeZipPath(rawName);

  if (uncompSize > maxTotalBytes || totalUncompressed + uncompSize > maxTotalBytes) {
   throw new Error('Arkivets sammanlagda storlek överstiger maxgränsen för import.');
  }

  if (localHeaderOffset + 30 > bytes.byteLength || view.getUint32(localHeaderOffset, true) !== LFH_SIG) {
   throw new Error(`Skadad filpost i ZIP för ${safePath}.`);
  }
  const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
  const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
  const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
  const dataEnd = dataStart + compSize;
  if (dataEnd > bytes.byteLength) {
   throw new Error(`Avklippt datapost i ZIP för ${safePath}.`);
  }
  const slice = bytes.subarray(dataStart, dataEnd);

  if (method === 0) {
   const copy = new Uint8Array(slice.byteLength);
   copy.set(slice);
   totalUncompressed += copy.byteLength;
   entries.set(safePath, copy);
  } else if (method === 8) {
   const maxOut = Math.min(maxTotalBytes - totalUncompressed, Math.max(uncompSize + 64 * 1024, 1024 * 1024));
   const inflated = await inflateRawBounded(slice, maxOut);
   totalUncompressed += inflated.byteLength;
   entries.set(safePath, inflated);
  } else {
   warnings.push(`Hoppade över ${safePath}: komprimeringsmetod ${method} stöds inte.`);
  }
 }

 return {entries, warnings};
}

/**
 * Avkodar vanliga XML-entiteter och numeriska kodpunkter.
 * @param {string} xmlText
 * @returns {string}
 */
export function decodeXmlEntities(xmlText) {
 return String(xmlText ?? '').replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_m, ent) => {
  if (ent === 'amp') return '&';
  if (ent === 'lt') return '<';
  if (ent === 'gt') return '>';
  if (ent === 'quot') return '"';
  if (ent === 'apos') return "'";
  if (ent.startsWith('#x')) {
   const cp = Number.parseInt(ent.slice(2), 16);
   return Number.isFinite(cp) && cp > 0 ? String.fromCodePoint(cp) : '';
  }
  if (ent.startsWith('#')) {
   const cp = Number.parseInt(ent.slice(1), 10);
   return Number.isFinite(cp) && cp > 0 ? String.fromCodePoint(cp) : '';
  }
  return '';
 });
}

/**
 * Extraherar ett XML-attributvärde från en öppen taggsträng.
 * @param {string} attrs
 * @param {string} attrName
 * @returns {string}
 */
function readXmlAttr(attrs, attrName) {
 const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
 const match = new RegExp(`(?:^|\\s)${escaped}=(?:"([^"]*)"|'([^']*)')`).exec(attrs);
 return decodeXmlEntities(match?.[1] ?? match?.[2] ?? '');
}

/**
 * Läser alla `<Relationship .../>` ur en `.rels`-XML-fil.
 * @param {string} relsXml
 * @returns {Map<string, { id: string, type: string, target: string, targetMode: string }>}
 */
function parseRelationships(relsXml) {
 /** @type {Map<string, { id: string, type: string, target: string, targetMode: string }>} */
 const map = new Map();
 const relRe = /<Relationship\b([^>]*)\/?>/g;
 for (const m of relsXml.matchAll(relRe)) {
  const attrs = m[1] || '';
  const id = readXmlAttr(attrs, 'Id');
  const type = readXmlAttr(attrs, 'Type');
  const target = readXmlAttr(attrs, 'Target');
  const targetMode = readXmlAttr(attrs, 'TargetMode');
  if (id && target) {
   map.set(id, {id, type, target, targetMode});
  }
 }
 return map;
}

/**
 * Plockar ut rena textrader per stycke `<a:p>...</a:p>` ur ett OOXML-fragment.
 * @param {string} xmlFragment
 * @returns {string[]}
 */
function extractParagraphTexts(xmlFragment) {
 const paragraphs = [];
 const pRe = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
 for (const pm of xmlFragment.matchAll(pRe)) {
  const inner = pm[1] || '';
  const parts = [];
  for (const tm of inner.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)) {
   parts.push(decodeXmlEntities(tm[1] || ''));
  }
  const joined = parts.join('').replace(/\s+/g, ' ').trim();
  if (joined) paragraphs.push(joined);
 }
 if (paragraphs.length > 0) return paragraphs;
 const fallbackParts = [];
 for (const tm of xmlFragment.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)) {
  const txt = decodeXmlEntities(tm[1] || '')
   .replace(/\s+/g, ' ')
   .trim();
  if (txt) fallbackParts.push(txt);
 }
 return fallbackParts;
}

/**
 * Extraherar tabellrader `<a:tbl>` som punktade textrader (`Kol 1 · Kol 2`).
 * @param {string} slideXml
 * @returns {string[]}
 */
function extractTableLines(slideXml) {
 const lines = [];
 for (const tblMatch of slideXml.matchAll(/<a:tbl\b[^>]*>([\s\S]*?)<\/a:tbl>/g)) {
  const tblXml = tblMatch[1] || '';
  for (const trMatch of tblXml.matchAll(/<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g)) {
   const cells = [];
   for (const tcMatch of (trMatch[1] || '').matchAll(/<a:tc\b[^>]*>([\s\S]*?)<\/a:tc>/g)) {
    const cellText = extractParagraphTexts(tcMatch[1] || '').join(' ');
    if (cellText) cells.push(cellText);
   }
   if (cells.length > 0) {
    lines.push(cells.join(' · '));
   }
  }
 }
 return lines;
}

/**
 * Resolvar slide-filordning från `ppt/presentation.xml` + `.rels` eller numerisk sortering.
 * @param {Map<string, Uint8Array>} entries
 * @param {TextDecoder} decoder
 * @returns {string[]}
 */
function resolveOrderedSlidePaths(entries, decoder) {
 const presBytes = entries.get('ppt/presentation.xml');
 const presRelsBytes = entries.get('ppt/_rels/presentation.xml.rels');
 if (presBytes && presRelsBytes) {
  const presXml = decoder.decode(presBytes);
  const rels = parseRelationships(decoder.decode(presRelsBytes));
  const ordered = [];
  for (const sldMatch of presXml.matchAll(/<p:sldId\b([^>]*)\/?>/g)) {
   const rid = readXmlAttr(sldMatch[1] || '', 'r:id') || readXmlAttr(sldMatch[1] || '', 'id');
   const rel = rid ? rels.get(rid) : null;
   const target = rel ? resolveOoxmlTarget('ppt', rel.target) : null;
   if (target && entries.has(target) && !ordered.includes(target)) {
    ordered.push(target);
   }
  }
  if (ordered.length > 0) return ordered;
 }

 return [...entries.keys()]
  .filter(path => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
  .sort((a, b) => {
   const numA = Number.parseInt(/slide(\d+)\.xml$/i.exec(a)?.[1] || '0', 10);
   const numB = Number.parseInt(/slide(\d+)\.xml$/i.exec(b)?.[1] || '0', 10);
   return numA - numB;
  });
}

/**
 * Parsar en PowerPoint `.pptx`-buffert till säkra Concept | Deck-slidebeskrivningar.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxSlides?: number, maxImageBytes?: number }} [options]
 * @returns {Promise<{
 *   slides: Array<{
 *     layout: 'title' | 'bullets',
 *     title: string,
 *     subtitle: string,
 *     body: string,
 *     notes: string,
 *     freeBlocks: Array<{ id: string, kind: 'image', imageUrl: string, text: string, x: number, y: number, w: number, h: number }>
 *   }>,
 *   warnings: string[],
 *   slideCount: number,
 *   imageCount: number
 * }>}
 */
export async function parsePptxBuffer(input, options = {}) {
 const decoder = new TextDecoder('utf-8');
 const {entries, warnings} = await readZipEntries(input);
 const slidePaths = resolveOrderedSlidePaths(entries, decoder);
 if (slidePaths.length === 0) {
  throw new Error('Hittade inga slides i .pptx-filen.');
 }

 const maxSlides = Math.max(1, Math.min(DEFAULT_MAX_SLIDES, Number(options.maxSlides) || DEFAULT_MAX_SLIDES));
 const maxImageBytes = Math.max(1024, Number(options.maxImageBytes) || DEFAULT_MAX_IMAGE_BYTES);
 if (slidePaths.length > maxSlides) {
  warnings.push(`Presentationen hade ${slidePaths.length} slides; enbart de första ${maxSlides} importerades.`);
 }

 const selectedPaths = slidePaths.slice(0, maxSlides);
 const slides = [];
 let totalImageCount = 0;

 for (let slideIdx = 0; slideIdx < selectedPaths.length; slideIdx++) {
  const slidePath = selectedPaths[slideIdx];
  const slideBytes = entries.get(slidePath);
  if (!slideBytes) continue;
  const slideXml = decoder.decode(slideBytes);

  let title = '';
  let hasCtrTitle = false;
  let subtitle = '';
  const bodyLines = [];

  for (const spMatch of slideXml.matchAll(/<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g)) {
   const spXml = spMatch[1] || '';
   const phMatch = /<p:ph\b([^>]*)\/?>/.exec(spXml);
   const phType = phMatch ? readXmlAttr(phMatch[1] || '', 'type') : '';
   const texts = extractParagraphTexts(spXml);
   if (texts.length === 0) continue;

   if ((phType === 'title' || phType === 'ctrTitle') && !title) {
    title = texts.join(' ').slice(0, 140);
    if (phType === 'ctrTitle') hasCtrTitle = true;
   } else if (phType === 'subTitle' && !subtitle) {
    subtitle = texts.join(' ').slice(0, 240);
   } else if (phType === 'sldNum' || phType === 'dt' || phType === 'ftr') {
    continue;
   } else {
    for (const line of texts) {
     bodyLines.push(line);
    }
   }
  }

  for (const tblLine of extractTableLines(slideXml)) {
   bodyLines.push(tblLine);
  }

  // Läs sidrelaterade relationer (talaranteckningar och bilder)
  const slideFileName = slidePath.split('/').pop() || '';
  const slideRelsPath = `ppt/slides/_rels/${slideFileName}.rels`;
  const slideRelsBytes = entries.get(slideRelsPath);
  const slideRels = slideRelsBytes ? parseRelationships(decoder.decode(slideRelsBytes)) : new Map();

  let notes = '';
  for (const rel of slideRels.values()) {
   if (rel.targetMode === 'External') continue;
   if (rel.type.includes('notesSlide') || /notesSlide\d+\.xml$/i.test(rel.target)) {
    const notePath = resolveOoxmlTarget('ppt/slides', rel.target);
    const noteBytes = notePath ? entries.get(notePath) : null;
    if (noteBytes) {
     const noteXml = decoder.decode(noteBytes);
     const noteParas = [];
     for (const spMatch of noteXml.matchAll(/<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g)) {
      const spXml = spMatch[1] || '';
      const phMatch = /<p:ph\b([^>]*)\/?>/.exec(spXml);
      const phType = phMatch ? readXmlAttr(phMatch[1] || '', 'type') : '';
      if (phType === 'sldImg' || phType === 'sldNum') continue;
      noteParas.push(...extractParagraphTexts(spXml));
     }
     notes = noteParas.join('\n').trim().slice(0, 2000);
    }
   }
  }

  const freeBlocks = [];
  const seenRels = new Set();
  for (const blipMatch of slideXml.matchAll(/<a:blip\b([^>]*)\/?>/g)) {
   const rid = readXmlAttr(blipMatch[1] || '', 'r:embed');
   if (!rid || seenRels.has(rid)) continue;
   seenRels.add(rid);
   const rel = slideRels.get(rid);
   if (!rel || rel.targetMode === 'External') continue;
   const mediaPath = resolveOoxmlTarget('ppt/slides', rel.target);
   const mediaBytes = mediaPath ? entries.get(mediaPath) : null;
   if (!mediaPath || !mediaBytes) continue;

   const ext = mediaPath.split('.').pop()?.toLowerCase() || '';
   const mime = RASTER_MIME_BY_EXT[ext] || '';
   if (!mime) {
    warnings.push(`Slide ${slideIdx + 1}: hoppade över bildformat .${ext || 'okänd'} (av säkerhets- och kompatibilitetsskäl).`);
    continue;
   }
   if (mediaBytes.byteLength > maxImageBytes) {
    warnings.push(
     `Slide ${slideIdx + 1}: hoppade över stor bild ${mediaPath.split('/').pop()} (${Math.round(mediaBytes.byteLength / 1024)} KB > ${Math.round(maxImageBytes / 1024)} KB).`
    );
    continue;
   }
   const dataUrl = sanitizeImageUrl(`data:${mime};base64,${bytesToBase64(mediaBytes)}`, {
    maxDataUrlLength: 1_200_000
   });
   if (!dataUrl) {
    warnings.push(`Slide ${slideIdx + 1}: bild ${mediaPath.split('/').pop()} avvisades av bildsanering.`);
    continue;
   }
   const imgIdx = freeBlocks.length;
   freeBlocks.push({
    id: `fb_pptx_${slideIdx + 1}_${imgIdx + 1}`,
    kind: 'image',
    imageUrl: dataUrl,
    text: mediaPath.split('/').pop()?.slice(0, 120) || 'Importerad bild',
    x: Math.min(62, 54 + imgIdx * 4),
    y: Math.min(72, 18 + imgIdx * 10),
    w: 320,
    h: 220
   });
   totalImageCount += 1;
  }

  if (!title && bodyLines.length > 0 && slideIdx === 0) {
   title = bodyLines.shift()?.slice(0, 140) || `Slide ${slideIdx + 1}`;
  }
  const formattedBody = bodyLines
   .map(line => (line.startsWith('- ') ? line : `- ${line}`))
   .join('\n')
   .slice(0, 2000);

  const layout = (slideIdx === 0 && hasCtrTitle) || (slideIdx === 0 && !formattedBody && Boolean(subtitle)) ? 'title' : 'bullets';

  slides.push({
   layout,
   title: title || `Slide ${slideIdx + 1}`,
   subtitle,
   body: formattedBody,
   notes,
   freeBlocks
  });
 }

 return {
  slides,
  warnings,
  slideCount: slides.length,
  imageCount: totalImageCount
 };
}

/**
 * Konverterar en `.pptx`-buffert direkt till en sekvens av `slide.add`-operationer för `applyDeckOp`.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ afterId?: string, idPrefix?: string, maxSlides?: number, maxImageBytes?: number }} [options]
 * @returns {Promise<{
 *   ops: Array<{ type: 'slide.add', id: string, afterId?: string, activate: boolean, slide: Record<string, unknown> }>,
 *   warnings: string[],
 *   slideCount: number,
 *   imageCount: number
 * }>}
 */
export async function buildDeckOpsFromPptx(input, options = {}) {
 const parsed = await parsePptxBuffer(input, options);
 const prefix = String(options.idPrefix || `pptx_${Date.now().toString(36)}`).replace(/[^A-Za-z0-9_-]/g, '');
 let prevId = typeof options.afterId === 'string' && options.afterId ? options.afterId : undefined;
 const ops = parsed.slides.map((slide, idx) => {
  const id = `${prefix}_${idx + 1}`;
  const op = {
   type: /** @type {const} */ ('slide.add'),
   id,
   ...(prevId ? {afterId: prevId} : {}),
   activate: idx === 0,
   slide: {
    id,
    layout: slide.layout,
    title: slide.title,
    subtitle: slide.subtitle,
    body: slide.body,
    notes: slide.notes,
    ...(slide.freeBlocks.length > 0 ? {freeBlocks: slide.freeBlocks} : {})
   }
  };
  prevId = id;
  return op;
 });

 return {
  ops,
  warnings: parsed.warnings,
  slideCount: parsed.slideCount,
  imageCount: parsed.imageCount
 };
}
