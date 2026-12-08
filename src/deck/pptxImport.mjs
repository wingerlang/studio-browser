// PowerPoint (.pptx) → Concept | Deck-importerare med layout-, box-, ram-, typografi- och bildgeometriarv (< 500 rader).
// Ren ESM utan node:*-importer; använder standard Web `DecompressionStream('deflate-raw')`.

import {sanitizeImageUrl} from '../core/sanitize.mjs';
import {buildMasterLayoutIndex, extractOrderedSlideElements, extractSlideNotes} from './pptxLayout.mjs';
import {decodeXmlEntities, parseRelationships, parseSlideSizeEmu, pickContrastTextColor, readXmlAttr, resolveOoxmlTarget} from './pptxOoxml.mjs';

export {decodeXmlEntities};

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;
const MAX_ZIP_ENTRIES = 2500;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const DEFAULT_MAX_SLIDES = 60;
const DEFAULT_MAX_IMAGE_BYTES = 4_500_000;

const RASTER_MIME_BY_EXT = Object.freeze({
 png: 'image/png',
 jpg: 'image/jpeg',
 jpeg: 'image/jpeg',
 gif: 'image/gif',
 webp: 'image/webp',
 avif: 'image/avif'
});

const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Kodar godtyckliga bytes till Base64 utan `node:buffer` eller `btoa`-stackgräns. @param {Uint8Array} bytes */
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

function normalizeZipPath(rawPath) {
 const replaced = String(rawPath ?? '')
  .replace(/\\/g, '/')
  .trim();
 if (!replaced || replaced.startsWith('/')) throw new Error(`Ogiltig ZIP-sökväg: ${replaced || '(tom)'}`);
 const parts = replaced.split('/').filter(Boolean);
 for (const part of parts) {
  if (part === '..' || part === '.') throw new Error(`Otillåten path traversal i ZIP-post: ${replaced}`);
 }
 return parts.join('/');
}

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
    if (total > maxBytes) throw new Error('ZIP-posten överskrider tillåten dekomprimerad storlek.');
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

/** Läser säkra filer ur ett ZIP-arkiv (`STORE` 0 & `DEFLATE` 8). */
export async function readZipEntries(input, options = {}) {
 const bytes = input instanceof Uint8Array ? input : input instanceof ArrayBuffer ? new Uint8Array(input) : null;
 if (!bytes || bytes.byteLength < 22) throw new Error('Filen är tom eller för liten för att vara en giltig .pptx-fil.');
 const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
 const minOffset = Math.max(0, bytes.byteLength - 65557);
 let eocdOffset = -1;
 for (let i = bytes.byteLength - 22; i >= minOffset; i--) {
  if (view.getUint32(i, true) === EOCD_SIG) {
   eocdOffset = i;
   break;
  }
 }
 if (eocdOffset < 0) throw new Error('Filen saknar giltig ZIP-signatur (är det en .pptx-fil?).');

 const entryCount = view.getUint16(eocdOffset + 10, true);
 const cdSize = view.getUint32(eocdOffset + 12, true);
 const cdOffset = view.getUint32(eocdOffset + 16, true);
 const maxEntries = Math.max(1, Number(options.maxEntries) || MAX_ZIP_ENTRIES);
 const maxTotalBytes = Math.max(1024, Number(options.maxTotalBytes) || MAX_TOTAL_UNCOMPRESSED_BYTES);
 const filterPath = typeof options.filterPath === 'function' ? options.filterPath : null;

 if (entryCount > maxEntries) throw new Error(`Arkivet innehåller för många filer (${entryCount} > ${maxEntries}).`);
 if (cdOffset + cdSize > eocdOffset) throw new Error('Skadad ZIP-katalog i .pptx-filen.');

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
  const rawName = utf8Decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
  cursor += 46 + nameLen + extraLen + commentLen;

  if (rawName.endsWith('/')) continue;
  const safePath = normalizeZipPath(rawName);
  if (filterPath && !filterPath(safePath)) continue;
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
  if (dataEnd > bytes.byteLength) throw new Error(`Avklippt datapost i ZIP för ${safePath}.`);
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
   if (target && entries.has(target) && !ordered.includes(target)) ordered.push(target);
  }
  if (ordered.length > 0) return ordered;
 }
 return [...entries.keys()]
  .filter(path => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
  .sort((a, b) => Number.parseInt(/slide(\d+)\.xml$/i.exec(a)?.[1] || '0', 10) - Number.parseInt(/slide(\d+)\.xml$/i.exec(b)?.[1] || '0', 10));
}

function shouldReadPptxEntry(safePath) {
 if (safePath === 'ppt/presentation.xml') return true;
 if (safePath.startsWith('ppt/_rels/') || safePath.startsWith('ppt/theme/')) return true;
 if (safePath.startsWith('ppt/slideMasters/') || safePath.startsWith('ppt/slideLayouts/')) return true;
 if (safePath.startsWith('ppt/slides/') || safePath.startsWith('ppt/notesSlides/')) return true;
 if (safePath.startsWith('ppt/media/') && /\.(?:png|jpe?g|gif|webp|avif)$/i.test(safePath)) return true;
 return false;
}

/**
 * Parsar en `.pptx`-buffert till både semantiska slides och fidelitetstrogna canvas-element.
 * @param {ArrayBuffer | Uint8Array} input
 * @param {{ maxSlides?: number, maxImageBytes?: number, filterPath?: (path: string) => boolean, processImage?: (info: { bytes: Uint8Array, mime: string, fileName: string, mediaPath: string, isBackground: boolean }) => Promise<string | null> }} [options]
 */
export async function parsePptxBuffer(input, options = {}) {
 const decoder = new TextDecoder('utf-8');
 const filterPath = typeof options.filterPath === 'function' ? options.filterPath : shouldReadPptxEntry;
 const {entries, warnings} = await readZipEntries(input, {filterPath});
 const slidePaths = resolveOrderedSlidePaths(entries, decoder);
 if (slidePaths.length === 0) throw new Error('Hittade inga slides i .pptx-filen.');

 const maxSlides = Math.max(1, Math.min(DEFAULT_MAX_SLIDES, Number(options.maxSlides) || DEFAULT_MAX_SLIDES));
 const maxImageBytes = Math.max(1024, Number(options.maxImageBytes) || DEFAULT_MAX_IMAGE_BYTES);
 if (slidePaths.length > maxSlides) {
  warnings.push(`Presentationen hade ${slidePaths.length} slides; enbart de första ${maxSlides} importerades.`);
 }

 const slideSize = parseSlideSizeEmu(decoder.decode(entries.get('ppt/presentation.xml') || new Uint8Array()));
 const stageSize = {w: 960, h: Math.max(360, Math.min(720, Math.round((960 * slideSize.h) / slideSize.w)))};
 const mlIndex = buildMasterLayoutIndex(entries, decoder);
 const mediaCache = new Map();

 const resolveMediaDataUrl = async (mediaPath, slideIdx, {isBackground = false, warnOnSkip = true} = {}) => {
  if (!mediaPath) return '';
  if (mediaCache.has(mediaPath)) return mediaCache.get(mediaPath) || '';
  const fileName = mediaPath.split('/').pop() || 'bild';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const mime = RASTER_MIME_BY_EXT[ext] || '';
  if (!mime) {
   if (warnOnSkip) warnings.push(`Slide ${slideIdx + 1}: hoppade över bildformat .${ext || 'okänd'} (av säkerhets- och kompatibilitetsskäl).`);
   mediaCache.set(mediaPath, '');
   return '';
  }
  const mediaBytes = entries.get(mediaPath);
  if (!mediaBytes) {
   mediaCache.set(mediaPath, '');
   return '';
  }
  let candidateUrl = '';
  if (typeof options.processImage === 'function') {
   try {
    const customUrl = await options.processImage({bytes: mediaBytes, mime, fileName, mediaPath, isBackground});
    if (customUrl) candidateUrl = sanitizeImageUrl(customUrl, {maxDataUrlLength: 5_500_000, maxLength: 2000});
   } catch {
    candidateUrl = '';
   }
  }
  if (!candidateUrl) {
   if (mediaBytes.byteLength > maxImageBytes) {
    if (warnOnSkip) {
     warnings.push(
      `Slide ${slideIdx + 1}: hoppade över stor bild ${fileName} (${Math.round(mediaBytes.byteLength / 1024)} KB > ${Math.round(maxImageBytes / 1024)} KB).`
     );
    }
    mediaCache.set(mediaPath, '');
    return '';
   }
   candidateUrl = sanitizeImageUrl(`data:${mime};base64,${bytesToBase64(mediaBytes)}`, {maxDataUrlLength: 5_500_000});
   if (!candidateUrl && warnOnSkip) warnings.push(`Slide ${slideIdx + 1}: bild ${fileName} avvisades av bildsanering.`);
  }
  mediaCache.set(mediaPath, candidateUrl || '');
  return candidateUrl || '';
 };

 const selectedPaths = slidePaths.slice(0, maxSlides);
 const slides = [];
 let totalImageCount = 0;

 for (let slideIdx = 0; slideIdx < selectedPaths.length; slideIdx++) {
  const slidePath = selectedPaths[slideIdx];
  const slideBytes = entries.get(slidePath);
  if (!slideBytes) continue;
  const slideXml = decoder.decode(slideBytes);
  const slideFileName = slidePath.split('/').pop() || '';
  const slideRelsBytes = entries.get(`ppt/slides/_rels/${slideFileName}.rels`);
  const slideRels = slideRelsBytes ? parseRelationships(decoder.decode(slideRelsBytes)) : new Map();

  let layoutCtx = null;
  for (const rel of slideRels.values()) {
   if (rel.type.includes('slideLayout') || /slideLayout\d+\.xml$/i.test(rel.target)) {
    layoutCtx = mlIndex.layouts.get(resolveOoxmlTarget('ppt/slides', rel.target) || '') || null;
    break;
   }
  }

  const elements = extractOrderedSlideElements(slideXml, slideRels, layoutCtx, slideSize);
  const notes = extractSlideNotes(slideRels, entries, decoder);

  const bgColor = layoutCtx?.bg?.bgColor || '';
  let bgMediaPath = layoutCtx?.bg?.bgMediaPath || '';
  const ownBgMatch = /<p:bg\b[^>]*>([\s\S]*?)<\/p:bg>/.exec(slideXml);
  if (ownBgMatch) {
   const ownBlip = /<a:blip\b[^>]*\br:embed="([^"]+)"/.exec(ownBgMatch[1])?.[1];
   if (ownBlip && slideRels.get(ownBlip)) bgMediaPath = resolveOoxmlTarget('ppt/slides', slideRels.get(ownBlip).target) || bgMediaPath;
  }

  let promotedBgIdx = -1;
  for (let i = 0; i < elements.length; i++) {
   const el = elements[i];
   if (el.kind === 'shape') break;
   if (el.kind === 'image' && el.box && el.box.wPct >= 92 && el.box.hPct >= 92 && el.box.x <= 5 && el.box.y <= 5) {
    bgMediaPath = el.mediaPath;
    promotedBgIdx = i;
    break;
   }
  }
  const bgImage = bgMediaPath ? await resolveMediaDataUrl(bgMediaPath, slideIdx, {isBackground: true}) : '';
  const bgTextColor = bgColor ? pickContrastTextColor(bgColor) : bgImage ? '#FFFFFF' : '';

  let title = '';
  let hasCtrTitle = false;
  let subtitle = '';
  const bodyLines = [];
  const canvasBlocks = [];
  const freeBlocks = [];
  let zCursor = 1;

  const slideImgPaths = new Set(elements.filter(e => e.kind === 'image').map(e => e.mediaPath));
  for (const layPic of layoutCtx?.pics || []) {
   if (slideImgPaths.has(layPic.mediaPath)) continue;
   const x = Math.round((layPic.xfrm.offX / slideSize.w) * 1000) / 10;
   const y = Math.round((layPic.xfrm.offY / slideSize.h) * 1000) / 10;
   const wPct = Math.round((layPic.xfrm.extW / slideSize.w) * 1000) / 10;
   const hPct = Math.round((layPic.xfrm.extH / slideSize.h) * 1000) / 10;
   if (x < 0 || y < 0 || wPct > 60) continue;
   const url = await resolveMediaDataUrl(layPic.mediaPath, slideIdx, {warnOnSkip: false});
   if (!url) continue;
   const fileName = layPic.mediaPath.split('/').pop() || 'bild';
   const wPx = Math.max(12, Math.round((layPic.xfrm.extW / slideSize.w) * 960));
   const hPx = Math.max(12, Math.round((layPic.xfrm.extH / slideSize.h) * stageSize.h));
   freeBlocks.push({
    id: `fb_pptx_${slideIdx + 1}_lay_${freeBlocks.length + 1}`,
    kind: 'image',
    imageUrl: url,
    text: '',
    alt: fileName,
    metaLabel: `${wPx}×${hPx} px`,
    x,
    y,
    w: wPx,
    h: hPx,
    wPct,
    hPct,
    objectFit: 'contain',
    zIndex: zCursor++
   });
   totalImageCount += 1;
  }

  for (let i = 0; i < elements.length; i++) {
   if (i === promotedBgIdx) continue;
   const el = elements[i];
   if (el.kind === 'image') {
    const url = await resolveMediaDataUrl(el.mediaPath, slideIdx);
    if (!url) continue;
    const fileName = el.mediaPath.split('/').pop() || 'bild';
    const imgIdx = freeBlocks.length;
    freeBlocks.push({
     id: `fb_pptx_${slideIdx + 1}_${imgIdx + 1}`,
     kind: 'image',
     imageUrl: url,
     text: '',
     alt: fileName,
     metaLabel: el.box ? `${el.box.wPx}×${el.box.hPx} px` : '320×220 px',
     x: el.box ? el.box.x : Math.min(62, 54 + imgIdx * 4),
     y: el.box ? el.box.y : Math.min(72, 18 + imgIdx * 10),
     w: el.box ? Math.max(110, Math.min(900, el.box.wPx)) : 320,
     h: el.box ? Math.max(60, Math.min(760, el.box.hPx)) : 220,
     ...(el.box ? {wPct: el.box.wPct, hPct: el.box.hPct, rotation: el.box.rotation, objectFit: 'contain'} : {}),
     zIndex: zCursor++
    });
    totalImageCount += 1;
   } else {
    const plain = el.rich.plainLines.join(' ').trim();
    if ((el.phType === 'title' || el.phType === 'ctrTitle') && !title && plain) {
     title = plain.slice(0, 140);
     if (el.phType === 'ctrTitle') hasCtrTitle = true;
    } else if (el.phType === 'subTitle' && !subtitle && plain) {
     subtitle = plain.slice(0, 240);
    } else if (el.phType !== 'ftr') {
     bodyLines.push(...el.rich.plainLines.map(l => l.replace(/^[•▪]\s*/, '').trim()).filter(Boolean));
    }
    if (el.box) {
     const boxBg = el.boxStyle.bg;
     const txtClr = el.rich.color || (boxBg ? pickContrastTextColor(boxBg) : bgTextColor);
     const isHeading = el.phType === 'title' || el.phType === 'ctrTitle' || el.rich.fontSize >= 28;
     canvasBlocks.push({
      id: `fb_pptx_txt_${slideIdx + 1}_${canvasBlocks.length + 1}`,
      kind: isHeading ? 'heading' : 'text',
      text: el.rich.text,
      x: el.box.x,
      y: el.box.y,
      w: Math.max(110, Math.min(900, el.box.wPx)),
      wPct: el.box.wPct,
      hPct: el.box.hPct,
      align: el.rich.align || 'left',
      fontSize: el.rich.fontSize,
      fontWeight: el.rich.fontWeight,
      fontStyle: el.rich.fontStyle,
      ...(txtClr ? {color: txtClr} : {}),
      ...(boxBg ? {bg: boxBg} : {}),
      ...(el.boxStyle.borderColor ? {borderColor: el.boxStyle.borderColor} : {}),
      ...(el.boxStyle.borderWidth ? {borderWidth: el.boxStyle.borderWidth} : {}),
      ...(el.boxStyle.radius ? {radius: el.boxStyle.radius} : {}),
      ...(el.boxStyle.padding !== undefined ? {padding: el.boxStyle.padding} : {}),
      ...(el.box.rotation ? {rotation: el.box.rotation} : {}),
      zIndex: zCursor++
     });
    }
   }
  }

  if (!title) {
   const topHeading = [...canvasBlocks].filter(b => b.fontSize >= 28 && b.text).sort((a, b) => b.fontSize - a.fontSize || a.y - b.y)[0];
   if (topHeading) {
    title = topHeading.text
     .replace(/\*\*|\*/g, '')
     .replace(/\s+/g, ' ')
     .trim()
     .slice(0, 140);
   } else if (bodyLines.length > 0 && slideIdx === 0) {
    title = bodyLines.shift()?.slice(0, 140) || `Slide ${slideIdx + 1}`;
   }
  }
  const formattedBody = bodyLines
   .map(line => (line.startsWith('- ') ? line : `- ${line}`))
   .join('\n')
   .slice(0, 2000);
  const semanticLayout = (slideIdx === 0 && hasCtrTitle) || (slideIdx === 0 && !formattedBody && Boolean(subtitle)) ? 'title' : 'bullets';
  const hasVisualFidelity = Boolean(bgColor || bgImage || canvasBlocks.length > 0 || freeBlocks.some(b => b.wPct !== undefined));

  slides.push({
   layout: hasVisualFidelity ? 'canvas' : semanticLayout,
   semanticLayout,
   title: title || `Slide ${slideIdx + 1}`,
   subtitle,
   body: formattedBody,
   notes,
   ...(bgColor ? {bgColor} : {}),
   ...(bgImage ? {bgImage} : {}),
   ...(bgTextColor ? {bgTextColor} : {}),
   ...(hasVisualFidelity ? {stageSize, canvasBlocks} : {}),
   freeBlocks
  });
 }

 return {slides, warnings, slideCount: slides.length, imageCount: totalImageCount};
}

/** Konverterar en `.pptx`-buffert direkt till en sekvens av `slide.add`-operationer för `applyDeckOp`. */
export async function buildDeckOpsFromPptx(input, options = {}) {
 const parsed = await parsePptxBuffer(input, options);
 const prefix = String(options.idPrefix || `pptx_${Date.now().toString(36)}`).replace(/[^A-Za-z0-9_-]/g, '');
 let prevId = typeof options.afterId === 'string' && options.afterId ? options.afterId : undefined;
 const ops = parsed.slides.map((slide, idx) => {
  const id = `${prefix}_${idx + 1}`;
  const mergedBlocks =
   slide.layout === 'canvas'
    ? [...(slide.canvasBlocks || []), ...(slide.freeBlocks || [])].sort((a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)).slice(0, 24)
    : slide.freeBlocks;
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
    ...(slide.bgColor ? {bgColor: slide.bgColor} : {}),
    ...(slide.bgImage ? {bgImage: slide.bgImage} : {}),
    ...(slide.bgTextColor ? {bgTextColor: slide.bgTextColor} : {}),
    ...(slide.stageSize ? {stageSize: slide.stageSize} : {}),
    ...(mergedBlocks.length > 0 ? {freeBlocks: mergedBlocks} : {})
   }
  };
  prevId = id;
  return op;
 });
 return {ops, warnings: parsed.warnings, slideCount: parsed.slideCount, imageCount: parsed.imageCount};
}
