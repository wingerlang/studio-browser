// Ren OOXML-hjälpare för XML, temafärger, box-stilar och rich text vid .pptx-import (< 500 rader, 0 node:*-importer).

/** @typedef {{ align?: string, fontSize?: number, bold?: boolean, italic?: boolean, color?: string, bulletChar?: string, hasBuNone?: boolean }} OoxmlTextStyle */

/** Avkodar vanliga XML-entiteter och numeriska kodpunkter. */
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

/** Läser ett attributvärde ur en öppen XML-taggsträng. */
export function readXmlAttr(attrs, attrName) {
 const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
 const match = new RegExp(`(?:^|\\s)${escaped}=(?:"([^"]*)"|'([^']*)')`).exec(attrs);
 return decodeXmlEntities(match?.[1] ?? match?.[2] ?? '');
}

/** Löser en relativ OOXML-sökväg (`ppt/slides/../media/image1.png` -> `ppt/media/image1.png`). */
export function resolveOoxmlTarget(baseDir, target) {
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

/** Läser alla `<Relationship .../>` ur en `.rels`-XML-fil. */
export function parseRelationships(relsXml) {
 /** @type {Map<string, { id: string, type: string, target: string, targetMode: string }>} */
 const map = new Map();
 for (const m of relsXml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
  const attrs = m[1] || '';
  const id = readXmlAttr(attrs, 'Id');
  const type = readXmlAttr(attrs, 'Type');
  const target = readXmlAttr(attrs, 'Target');
  const targetMode = readXmlAttr(attrs, 'TargetMode');
  if (id && target) map.set(id, {id, type, target, targetMode});
 }
 return map;
}

/** Extraherar innehållet i det första matchande balanserade XML-elementet `<tagName ...>...</tagName>`. */
export function extractTagBlock(xml, tagName) {
 const openM = new RegExp(`<${tagName}\\b[^>]*>`, 'g').exec(xml);
 if (!openM) return '';
 const fullOpen = openM[0];
 if (fullOpen.endsWith('/>')) return fullOpen;
 const start = openM.index;
 const closeTag = `</${tagName}>`;
 let depth = 1;
 let pos = start + fullOpen.length;
 while (pos < xml.length && depth > 0) {
  const nextClose = xml.indexOf(closeTag, pos);
  if (nextClose < 0) break;
  const nextOpenIdx = xml.indexOf(`<${tagName}`, pos);
  if (nextOpenIdx >= 0 && nextOpenIdx < nextClose) {
   const nextCh = xml[nextOpenIdx + tagName.length + 1];
   if (nextCh === '>' || nextCh === ' ' || nextCh === '\t' || nextCh === '\n' || nextCh === '\r' || nextCh === '/') {
    const gt = xml.indexOf('>', nextOpenIdx);
    if (gt >= 0 && xml[gt - 1] !== '/') depth += 1;
    pos = gt >= 0 ? gt + 1 : nextOpenIdx + tagName.length + 1;
    continue;
   }
  }
  depth -= 1;
  pos = nextClose + closeTag.length;
  if (depth === 0) return xml.slice(start, pos);
 }
 return '';
}

/** Itererar direkta `<p:sp>`, `<p:pic>`, `<p:grpSp>` och `<p:graphicFrame>` i dokumentordning. */
export function iterSpTreeChildren(spTreeXml) {
 const out = [];
 const innerStart = spTreeXml.indexOf('>') + 1;
 const innerEnd = spTreeXml.lastIndexOf('</p:spTree>');
 const body = innerStart > 0 && innerEnd > innerStart ? spTreeXml.slice(innerStart, innerEnd) : spTreeXml;
 let pos = 0;
 const tags = ['p:sp', 'p:pic', 'p:grpSp', 'p:graphicFrame', 'a:tbl'];
 while (pos < body.length) {
  let bestIdx = -1;
  let bestTag = '';
  for (const t of tags) {
   const m = new RegExp(`<${t}\\b`).exec(body.slice(pos));
   if (m && (bestIdx < 0 || pos + m.index < bestIdx)) {
    bestIdx = pos + m.index;
    bestTag = t;
   }
  }
  if (bestIdx < 0) break;
  const block = extractTagBlock(body.slice(bestIdx), bestTag);
  if (!block) break;
  out.push({tag: bestTag, xml: block});
  pos = bestIdx + block.length;
 }
 return out;
}

/** @type {Record<string, string>} */
export const DEFAULT_CLR_MAP = Object.freeze({
 bg1: 'lt1',
 tx1: 'dk1',
 bg2: 'lt2',
 tx2: 'dk2',
 accent1: 'accent1',
 accent2: 'accent2',
 accent3: 'accent3',
 accent4: 'accent4',
 accent5: 'accent5',
 accent6: 'accent6',
 hlink: 'hlink',
 folHlink: 'folHlink'
});

const clampByte = n => Math.max(0, Math.min(255, Math.round(n)));
const byteToHex = n => clampByte(n).toString(16).padStart(2, '0').toUpperCase();

function hexToRgb(hex) {
 const clean = String(hex || '').replace(/^#/, '');
 if (clean.length !== 6) return null;
 return {r: Number.parseInt(clean.slice(0, 2), 16), g: Number.parseInt(clean.slice(2, 4), 16), b: Number.parseInt(clean.slice(4, 6), 16)};
}

function rgbToHsl(r, g, b) {
 const [rn, gn, bn] = [r / 255, g / 255, b / 255];
 const max = Math.max(rn, gn, bn);
 const min = Math.min(rn, gn, bn);
 const l = (max + min) / 2;
 if (max === min) return {h: 0, s: 0, l};
 const d = max - min;
 const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
 const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
 return {h: h / 6, s, l};
}

function hslToRgb(h, s, l) {
 if (s === 0) {
  const v = clampByte(l * 255);
  return {r: v, g: v, b: v};
 }
 const hue2rgb = (p, q, t) => {
  const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
 };
 const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
 const p = 2 * l - q;
 return {
  r: clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
  g: clampByte(hue2rgb(p, q, h) * 255),
  b: clampByte(hue2rgb(p, q, h - 1 / 3) * 255)
 };
}

/** Beräknar läsbar kontrastfärg (`#FFFFFF` eller `#1E1B18`) mot given hex-bakgrund. */
export function pickContrastTextColor(bgHex) {
 const rgb = hexToRgb(bgHex);
 if (!rgb) return '#1E1B18';
 const lum = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
 return lum < 0.54 ? '#FFFFFF' : '#1E1B18';
}

/** Läser `<a:clrScheme>` ur `ppt/theme/theme*.xml`. */
export function parseThemeColors(themeXml) {
 const scheme = extractTagBlock(themeXml, 'a:clrScheme');
 /** @type {Record<string, string>} */
 const out = {};
 if (!scheme) return out;
 for (const m of scheme.matchAll(/<a:([a-zA-Z0-9]+)>([\s\S]*?)<\/a:\1>/g)) {
  const inner = m[2] || '';
  const srgb = /<a:srgbClr\b[^>]*\bval="([0-9A-Fa-f]{6})"/.exec(inner)?.[1];
  const sys = /<a:sysClr\b[^>]*\blastClr="([0-9A-Fa-f]{6})"/.exec(inner)?.[1];
  if (srgb || sys) out[m[1]] = `#${(srgb || sys).toUpperCase()}`;
 }
 return out;
}

/** Läser `<p:clrMap ...>` eller `<p:clrMapOvr><a:overrideClrMapping .../></p:clrMapOvr>`. */
export function parseColorMap(xml, fallbackMap = DEFAULT_CLR_MAP) {
 const base = {...DEFAULT_CLR_MAP, ...fallbackMap};
 const ovr = extractTagBlock(xml, 'p:clrMapOvr');
 if (ovr) {
  const ovrTag = /<a:overrideClrMapping\b([^>]*)/.exec(ovr);
  if (ovrTag) {
   for (const k of Object.keys(DEFAULT_CLR_MAP)) {
    const v = readXmlAttr(ovrTag[1] || '', k);
    if (v) base[k] = v;
   }
  }
  return base;
 }
 const mapTag = /<p:clrMap\b([^>]*)/.exec(xml);
 if (mapTag) {
  for (const k of Object.keys(DEFAULT_CLR_MAP)) {
   const v = readXmlAttr(mapTag[1] || '', k);
   if (v) base[k] = v;
  }
 }
 return base;
}

/** Löser `<a:solidFill>...</a:solidFill>` eller `<a:srgbClr>`/`<a:schemeClr>` inklusive `lumMod`/`lumOff`/`tint`/`shade`. */
export function resolveFillColor(fillXml, themeColors = {}, clrMap = DEFAULT_CLR_MAP) {
 if (!fillXml || /<a:noFill\s*\/>/.test(fillXml)) return '';
 const srgbM = /<a:srgbClr\b([^>]*)(?:\/>|>([\s\S]*?)<\/a:srgbClr>)/.exec(fillXml);
 const schM = /<a:schemeClr\b([^>]*)(?:\/>|>([\s\S]*?)<\/a:schemeClr>)/.exec(fillXml);
 let baseHex = '';
 let modsXml = '';
 if (srgbM) {
  baseHex = `#${(readXmlAttr(srgbM[1] || '', 'val') || '').toUpperCase()}`;
  modsXml = srgbM[2] || '';
 } else if (schM) {
  const rawName = readXmlAttr(schM[1] || '', 'val');
  const mapped = clrMap[rawName] || rawName;
  baseHex = themeColors[mapped] || '';
  if (!baseHex && (mapped === 'lt1' || mapped === 'bg1')) baseHex = '#FFFFFF';
  if (!baseHex && (mapped === 'dk1' || mapped === 'tx1')) baseHex = '#111111';
  modsXml = schM[2] || '';
 }
 const rgb = hexToRgb(baseHex);
 if (!rgb) return '';
 let {r, g, b} = rgb;
 if (modsXml) {
  const tintV = Number(/<a:tint\b[^>]*\bval="(\d+)"/.exec(modsXml)?.[1] || 0);
  if (tintV > 0) {
   const f = tintV / 100000;
   [r, g, b] = [clampByte(r * f + 255 * (1 - f)), clampByte(g * f + 255 * (1 - f)), clampByte(b * f + 255 * (1 - f))];
  }
  const shadeV = Number(/<a:shade\b[^>]*\bval="(\d+)"/.exec(modsXml)?.[1] || 0);
  if (shadeV > 0) {
   const f = shadeV / 100000;
   [r, g, b] = [clampByte(r * f), clampByte(g * f), clampByte(b * f)];
  }
  const lumModV = /<a:lumMod\b[^>]*\bval="(\d+)"/.exec(modsXml)?.[1];
  const lumOffV = /<a:lumOff\b[^>]*\bval="(-?\d+)"/.exec(modsXml)?.[1];
  if (lumModV || lumOffV) {
   const hsl = rgbToHsl(r, g, b);
   const nextL = Math.max(0, Math.min(1, hsl.l * (lumModV ? Number(lumModV) / 100000 : 1) + (lumOffV ? Number(lumOffV) / 100000 : 0)));
   ({r, g, b} = hslToRgb(hsl.h, hsl.s, nextL));
  }
 }
 return `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
}

/** Läser slidedimensioner i EMU ur `ppt/presentation.xml`. */
export function parseSlideSizeEmu(presXml) {
 const m = /<p:sldSz\b([^>]*)/.exec(presXml || '');
 const w = Number(readXmlAttr(m?.[1] || '', 'cx'));
 const h = Number(readXmlAttr(m?.[1] || '', 'cy'));
 return {w: Number.isFinite(w) && w > 0 ? w : 12192000, h: Number.isFinite(h) && h > 0 ? h : 6858000};
}

/** Läser `<a:xfrm>` (off, ext, rotation) från en `<p:spPr>`/`<p:grpSpPr>`. */
export function parseXfrmEmu(spPrXml) {
 const xfrm = extractTagBlock(spPrXml, 'a:xfrm') || spPrXml;
 const offM = /<a:off\b([^>]*)/.exec(xfrm);
 const extM = /<a:ext\b([^>]*)/.exec(xfrm);
 const rotRaw = readXmlAttr(/<a:xfrm\b([^>]*)/.exec(spPrXml)?.[1] || '', 'rot');
 const rotation = rotRaw ? Math.round(Number(rotRaw) / 60000) : 0;
 if (!offM || !extM) return {hasXfrm: false, offX: 0, offY: 0, extW: 0, extH: 0, rotation};
 const [offX, offY, extW, extH] = [
  Number(readXmlAttr(offM[1] || '', 'x')),
  Number(readXmlAttr(offM[1] || '', 'y')),
  Number(readXmlAttr(extM[1] || '', 'cx')),
  Number(readXmlAttr(extM[1] || '', 'cy'))
 ];
 if (![offX, offY, extW, extH].every(Number.isFinite) || extW <= 0 || extH <= 0) {
  return {hasXfrm: false, offX: 0, offY: 0, extW: 0, extH: 0, rotation};
 }
 return {hasXfrm: true, offX, offY, extW, extH, rotation};
}

/** Läser nivåstil (`<a:lvl1pPr>`). @returns {OoxmlTextStyle} */
export function parseTextLevelStyle(lvlXml, themeColors, clrMap) {
 if (!lvlXml) return {};
 const lvlAttrs = /^<a:lvl\d+pPr\b([^>]*)/.exec(lvlXml)?.[1] || '';
 const algnRaw = readXmlAttr(lvlAttrs, 'algn');
 const align = algnRaw === 'ctr' ? 'center' : algnRaw === 'r' ? 'right' : algnRaw === 'l' ? 'left' : '';
 const defRPr = extractTagBlock(lvlXml, 'a:defRPr');
 const defAttrs = /^<a:defRPr\b([^>]*)/.exec(defRPr)?.[1] || '';
 const szRaw = readXmlAttr(defAttrs, 'sz');
 return {
  align,
  fontSize: szRaw ? Number(szRaw) / 100 : 0,
  bold: readXmlAttr(defAttrs, 'b') === '1',
  italic: readXmlAttr(defAttrs, 'i') === '1',
  color: resolveFillColor(extractTagBlock(defRPr, 'a:solidFill'), themeColors, clrMap),
  bulletChar: /<a:buChar\b[^>]*\bchar="([^"]*)"/.exec(lvlXml)?.[1] || '',
  hasBuNone: /<a:buNone\s*\/>/.test(lvlXml)
 };
}

/** Extraherar box-fyllning, kantlinje och hörnradie från `<p:spPr>` (isolerad från textfärg). */
export function extractShapeBoxStyle(spXml, opts = {}) {
 const {themeColors = {}, clrMap = DEFAULT_CLR_MAP} = opts || {};
 const spPr = extractTagBlock(spXml, 'p:spPr');
 const noFill = /<a:noFill\s*\/>/.test(spPr);
 let bg = noFill ? '' : resolveFillColor(extractTagBlock(spPr, 'a:solidFill'), themeColors, clrMap);
 if (!bg && !noFill) {
  const fillRef = extractTagBlock(extractTagBlock(spXml, 'p:style'), 'a:fillRef');
  const idx = readXmlAttr(fillRef, 'idx');
  if (fillRef && idx && idx !== '0') bg = resolveFillColor(fillRef, themeColors, clrMap);
 }
 const lnXml = extractTagBlock(spPr, 'a:ln');
 let borderColor = '';
 let borderWidth = 0;
 if (lnXml && !/<a:noFill\s*\/>/.test(lnXml)) {
  borderColor = resolveFillColor(extractTagBlock(lnXml, 'a:solidFill'), themeColors, clrMap);
  if (borderColor) {
   const wEmu = Number(/<a:ln\b[^>]*\bw="(\d+)"/.exec(lnXml)?.[1] || 12700);
   borderWidth = Math.max(1, Math.min(8, Math.round(wEmu / 12700)));
  }
 }
 const prst = readXmlAttr(spPr, 'prst');
 const radius = prst === 'ellipse' ? 999 : prst === 'roundRect' || prst === 'snipRoundRect' ? 12 : 0;
 return {bg, borderColor, borderWidth, radius, padding: bg || borderWidth > 0 ? 14 : 4};
}

const WINGDINGS_MAP = Object.freeze({
 J: '☺',
 K: '😐',
 L: '☹',
 C: '👍',
 D: '👎',
 '\uF04A': '☺',
 '\uF04B': '😐',
 '\uF04C': '☹',
 '\uF043': '👍',
 '\uF044': '👎',
 '\uF0E0': '→',
 '\uF0E8': '→',
 '\uF0FC': '✓',
 '\uF0FB': '✗',
 '\uF0A7': '▪',
 '\uF0B7': '•',
 '\uF0D8': '➤'
});

function mapSymbolText(text, isSymbolFont) {
 let out = '';
 for (const ch of String(text || '')) {
  if (WINGDINGS_MAP[ch] && (isSymbolFont || ch.charCodeAt(0) >= 0xf000)) out += WINGDINGS_MAP[ch];
  else if (ch.charCodeAt(0) >= 0xf000 && ch.charCodeAt(0) <= 0xf0ff) {
   out += WINGDINGS_MAP[String.fromCharCode(ch.charCodeAt(0) - 0xf000)] || '';
  } else out += ch;
 }
 return out;
}

/**
 * Extraherar stycken med `<a:br/>`, fet/kursiv stil, storlek, färg, justering och Wingdings-symboler.
 * @param {string} txBodyXml
 * @param {{ themeColors?: Record<string, string>, clrMap?: Record<string, string>, defaultStyle?: OoxmlTextStyle, isBody?: boolean }} [opts]
 */
export function extractRichTextFromTxBody(txBodyXml, {themeColors = {}, clrMap = DEFAULT_CLR_MAP, defaultStyle = {}, isBody = false} = {}) {
 const lstLvl1 = parseTextLevelStyle(extractTagBlock(extractTagBlock(txBodyXml, 'a:lstStyle'), 'a:lvl1pPr'), themeColors, clrMap);
 /** @type {OoxmlTextStyle} */
 const baseStyle = {
  align: lstLvl1.align || defaultStyle.align || 'left',
  fontSize: lstLvl1.fontSize || defaultStyle.fontSize || 16,
  bold: lstLvl1.bold ?? defaultStyle.bold ?? false,
  italic: lstLvl1.italic ?? defaultStyle.italic ?? false,
  color: lstLvl1.color || defaultStyle.color || '',
  bulletChar: lstLvl1.bulletChar || defaultStyle.bulletChar || ''
 };
 const paraMatches = [...txBodyXml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)];
 const [richLines, plainLines, sizes, colors] = [[], [], [], []];
 let align = baseStyle.align;
 let [totalChars, boldChars, italicChars] = [0, 0, 0];

 for (const pm of paraMatches) {
  const pInner = pm[1] || '';
  const pPr = extractTagBlock(pInner, 'a:pPr');
  const pAlgn = readXmlAttr(pPr, 'algn');
  if (pAlgn && align === baseStyle.align) align = pAlgn === 'ctr' ? 'center' : pAlgn === 'r' ? 'right' : 'left';
  const hasBuNone = /<a:buNone\s*\/>/.test(pPr);
  const explicitBu = /<a:buChar\b[^>]*\bchar="([^"]*)"/.exec(pPr)?.[1] || (/<a:buAutoNum\b/.test(pPr) ? '•' : '');
  const wantBullet = !hasBuNone && (Boolean(explicitBu) || (isBody && paraMatches.length > 1 && Boolean(baseStyle.bulletChar)));
  const segs = [];
  for (const tm of pInner.matchAll(/<a:(r|fld)\b[^>]*>([\s\S]*?)<\/a:\1>|<a:br\b[^>]*(?:\/>|>[\s\S]*?<\/a:br>)/g)) {
   if (!tm[1]) {
    segs.push({br: true});
    continue;
   }
   const rInner = tm[2] || '';
   const rPr = extractTagBlock(rInner, 'a:rPr');
   const rAttrs = /^<a:rPr\b([^>]*)/.exec(rPr)?.[1] || '';
   const [szAttr, bAttr, iAttr] = [readXmlAttr(rAttrs, 'sz'), readXmlAttr(rAttrs, 'b'), readXmlAttr(rAttrs, 'i')];
   const isSym = /wingdings|webdings|symbol/i.test(
    (/<a:sym\b[^>]*\btypeface="([^"]+)"/.exec(rPr)?.[1] || '') + (/<a:latin\b[^>]*\btypeface="([^"]+)"/.exec(rPr)?.[1] || '')
   );
   const rClr = resolveFillColor(extractTagBlock(rPr, 'a:solidFill'), themeColors, clrMap);
   const cleanT = mapSymbolText([...rInner.matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)].map(t => decodeXmlEntities(t[1] || '')).join(''), isSym);
   if (!cleanT) continue;
   const len = cleanT.trim().length;
   const isB = bAttr ? bAttr === '1' || bAttr === 'true' : Boolean(baseStyle.bold);
   const isI = iAttr ? iAttr === '1' || iAttr === 'true' : Boolean(baseStyle.italic);
   const szPt = szAttr ? Number(szAttr) / 100 : baseStyle.fontSize;
   if (len > 0) {
    totalChars += len;
    if (isB) boldChars += len;
    if (isI) italicChars += len;
    if (szPt) sizes.push({sz: szPt, w: len});
    if (rClr) colors.push({clr: rClr, w: len});
   }
   segs.push({text: cleanT, bold: isB, italic: isI});
  }
  const plainJoined = segs
   .map(s => (s.br ? '\n' : s.text))
   .join('')
   .replace(/\u00a0/g, ' ')
   .trim();
  if (!plainJoined) continue;
  const prefix = wantBullet ? `${explicitBu || baseStyle.bulletChar || '•'} ` : '';
  plainLines.push(`${prefix}${plainJoined.replace(/\n+/g, ' ')}`);
  richLines.push({prefix, segs});
 }

 const allBold = totalChars > 0 && boldChars / totalChars >= 0.85;
 const allItalic = totalChars > 0 && italicChars / totalChars >= 0.85;
 const text = richLines
  .map(({prefix, segs}) => {
   const row = segs
    .map(s => {
     if (s.br) return '\n';
     const t = s.text.replace(/\u00a0/g, ' ');
     if (!t.trim()) return t;
     const trimmed = t.trim();
     const lead = t.slice(0, t.indexOf(trimmed));
     const trail = t.slice(t.indexOf(trimmed) + trimmed.length);
     if (!allBold && s.bold) return `${lead}**${trimmed}**${trail}`;
     if (!allItalic && s.italic) return `${lead}*${trimmed}*${trail}`;
     return t;
    })
    .join('');
   return `${prefix}${row.trim()}`;
  })
  .join('\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

 const bestSize = sizes.sort((a, b) => b.w - a.w)[0]?.sz || baseStyle.fontSize || 16;
 const bestColor = colors.sort((a, b) => b.w - a.w)[0]?.clr || baseStyle.color || '';
 return {
  text,
  plainLines,
  fontSize: Math.max(10, Math.min(96, Math.round(bestSize * 10) / 10)),
  fontWeight: allBold ? 'bold' : 'normal',
  fontStyle: allItalic ? 'italic' : 'normal',
  color: bestColor,
  align
 };
}
