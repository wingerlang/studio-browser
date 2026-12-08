// Master/Layout-arv, z-ordning, gruppkoordinater och elementextraktion för .pptx-slides (< 500 rader).

import {
 DEFAULT_CLR_MAP,
 decodeXmlEntities,
 extractRichTextFromTxBody,
 extractShapeBoxStyle,
 extractTagBlock,
 iterSpTreeChildren,
 parseColorMap,
 parseRelationships,
 parseTextLevelStyle,
 parseThemeColors,
 parseXfrmEmu,
 readXmlAttr,
 resolveFillColor,
 resolveOoxmlTarget
} from './pptxOoxml.mjs';

function parseBgFromContainer(containerXml, rels, baseDir, themeColors, clrMap) {
 const cSld = extractTagBlock(containerXml, 'p:cSld') || containerXml;
 const bgXml = extractTagBlock(cSld, 'p:bg');
 if (!bgXml) return {bgColor: '', bgMediaPath: ''};
 const blipM = /<a:blip\b[^>]*\br:embed="([^"]+)"/.exec(bgXml);
 let bgMediaPath = '';
 if (blipM?.[1]) {
  const rel = rels.get(blipM[1]);
  if (rel && rel.targetMode !== 'External') bgMediaPath = resolveOoxmlTarget(baseDir, rel.target) || '';
 }
 const bgColor = resolveFillColor(extractTagBlock(bgXml, 'a:solidFill') || extractTagBlock(bgXml, 'p:bgRef') || bgXml, themeColors, clrMap);
 return {bgColor, bgMediaPath};
}

function overlapFractionOnStage(x, y, wPct, hPct) {
 const x0 = Math.max(0, x);
 const y0 = Math.max(0, y);
 const x1 = Math.min(100, x + wPct);
 const y1 = Math.min(100, y + hPct);
 const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
 return area / Math.max(0.01, wPct * hPct);
}

/** Bygger index över teman, slideMasters och slideLayouts (bakgrunder, platshållare och fasta layout-bilder). */
export function buildMasterLayoutIndex(entries, decoder) {
 const masters = new Map();
 const layouts = new Map();
 for (const [path, bytes] of entries.entries()) {
  if (!/^ppt\/slideMasters\/slideMaster\d+\.xml$/i.test(path)) continue;
  const xml = decoder.decode(bytes);
  const relsName = path.replace('ppt/slideMasters/', 'ppt/slideMasters/_rels/') + '.rels';
  const rels = entries.has(relsName) ? parseRelationships(decoder.decode(entries.get(relsName))) : new Map();
  let themePath = '';
  for (const r of rels.values()) {
   if (r.type.includes('theme') || /theme\d+\.xml$/i.test(r.target)) {
    themePath = resolveOoxmlTarget('ppt/slideMasters', r.target) || '';
    break;
   }
  }
  const themeColors = themePath && entries.has(themePath) ? parseThemeColors(decoder.decode(entries.get(themePath))) : {};
  const clrMap = parseColorMap(xml);
  const bg = parseBgFromContainer(xml, rels, 'ppt/slideMasters', themeColors, clrMap);
  const placeholders = [];
  for (const item of iterSpTreeChildren(extractTagBlock(xml, 'p:spTree'))) {
   if (item.tag !== 'p:sp') continue;
   const phM = /<p:ph\b([^>]*)/.exec(item.xml);
   if (!phM) continue;
   const spPr = extractTagBlock(item.xml, 'p:spPr');
   const lst = extractTagBlock(extractTagBlock(item.xml, 'p:txBody'), 'a:lstStyle');
   placeholders.push({
    type: readXmlAttr(phM[1], 'type'),
    idx: readXmlAttr(phM[1], 'idx'),
    xfrm: parseXfrmEmu(spPr),
    style: parseTextLevelStyle(extractTagBlock(lst, 'a:lvl1pPr'), themeColors, clrMap)
   });
  }
  masters.set(path, {
   path,
   themeColors,
   clrMap,
   bg,
   titleStyle: parseTextLevelStyle(extractTagBlock(extractTagBlock(xml, 'p:titleStyle'), 'a:lvl1pPr'), themeColors, clrMap),
   bodyStyle: parseTextLevelStyle(extractTagBlock(extractTagBlock(xml, 'p:bodyStyle'), 'a:lvl1pPr'), themeColors, clrMap),
   otherStyle: parseTextLevelStyle(extractTagBlock(extractTagBlock(xml, 'p:otherStyle'), 'a:lvl1pPr'), themeColors, clrMap),
   placeholders
  });
 }

 for (const [path, bytes] of entries.entries()) {
  if (!/^ppt\/slideLayouts\/slideLayout\d+\.xml$/i.test(path)) continue;
  const xml = decoder.decode(bytes);
  const relsName = path.replace('ppt/slideLayouts/', 'ppt/slideLayouts/_rels/') + '.rels';
  const rels = entries.has(relsName) ? parseRelationships(decoder.decode(entries.get(relsName))) : new Map();
  let masterPath = '';
  for (const r of rels.values()) {
   if (r.type.includes('slideMaster') || /slideMaster\d+\.xml$/i.test(r.target)) {
    masterPath = resolveOoxmlTarget('ppt/slideLayouts', r.target) || '';
    break;
   }
  }
  const master = masters.get(masterPath) || {themeColors: {}, clrMap: {...DEFAULT_CLR_MAP}, bg: {bgColor: '', bgMediaPath: ''}, placeholders: []};
  const clrMap = parseColorMap(xml, master.clrMap);
  const ownBg = parseBgFromContainer(xml, rels, 'ppt/slideLayouts', master.themeColors, clrMap);
  const bg = {
   bgColor: ownBg.bgColor || master.bg.bgColor || '',
   bgMediaPath: ownBg.bgMediaPath || (!ownBg.bgColor ? master.bg.bgMediaPath || '' : '')
  };
  const placeholders = [];
  const pics = [];
  for (const item of iterSpTreeChildren(extractTagBlock(xml, 'p:spTree'))) {
   if (item.tag === 'p:sp') {
    const phM = /<p:ph\b([^>]*)/.exec(item.xml);
    if (!phM) continue;
    const spPr = extractTagBlock(item.xml, 'p:spPr');
    const lst = extractTagBlock(extractTagBlock(item.xml, 'p:txBody'), 'a:lstStyle');
    placeholders.push({
     type: readXmlAttr(phM[1], 'type'),
     idx: readXmlAttr(phM[1], 'idx'),
     xfrm: parseXfrmEmu(spPr),
     style: parseTextLevelStyle(extractTagBlock(lst, 'a:lvl1pPr'), master.themeColors, clrMap)
    });
   } else if (item.tag === 'p:pic') {
    const rid = /<a:blip\b[^>]*\br:embed="([^"]+)"/.exec(item.xml)?.[1] || '';
    const rel = rid ? rels.get(rid) : null;
    const mediaPath = rel && rel.targetMode !== 'External' ? resolveOoxmlTarget('ppt/slideLayouts', rel.target) : null;
    const xfrm = parseXfrmEmu(extractTagBlock(item.xml, 'p:spPr'));
    if (mediaPath && xfrm.hasXfrm) pics.push({mediaPath, xfrm});
   }
  }
  layouts.set(path, {path, master, themeColors: master.themeColors, clrMap, bg, placeholders, pics});
 }
 return {masters, layouts};
}

function resolvePhStyle(layoutCtx, phType, phIdx) {
 const match = (list = []) =>
  (phIdx ? list.find(p => p.idx === phIdx) : null) ||
  (phType ? list.find(p => p.type === phType || (phType === 'ctrTitle' && p.type === 'title')) : null) ||
  null;
 const layPh = match(layoutCtx?.placeholders);
 const masPh = match(layoutCtx?.master?.placeholders);
 const isTitle = phType === 'title' || phType === 'ctrTitle' || phType === 'subTitle';
 const mDef = isTitle ? layoutCtx?.master?.titleStyle : phIdx || phType === 'body' ? layoutCtx?.master?.bodyStyle : layoutCtx?.master?.otherStyle;
 return {
  xfrm: layPh?.xfrm?.hasXfrm ? layPh.xfrm : masPh?.xfrm?.hasXfrm ? masPh.xfrm : null,
  style: {
   align: layPh?.style?.align || masPh?.style?.align || mDef?.align || 'left',
   fontSize: layPh?.style?.fontSize || masPh?.style?.fontSize || mDef?.fontSize || (isTitle ? 32 : 16),
   bold: layPh?.style?.bold ?? masPh?.style?.bold ?? mDef?.bold ?? isTitle,
   italic: layPh?.style?.italic ?? masPh?.style?.italic ?? mDef?.italic ?? false,
   color: layPh?.style?.color || masPh?.style?.color || mDef?.color || '',
   bulletChar: layPh?.style?.bulletChar || masPh?.style?.bulletChar || mDef?.bulletChar || ''
  }
 };
}

/** Extraherar synliga slide-element i exakt z-ordning med procentsatta koordinater. */
export function extractOrderedSlideElements(slideXml, slideRels, layoutCtx, slideSize) {
 const [sldW, sldH] = [slideSize.w, slideSize.h];
 const elements = [];
 const spTree = extractTagBlock(extractTagBlock(slideXml, 'p:cSld') || slideXml, 'p:spTree');
 const toPctBox = (ox, oy, cx, cy, rot = 0) => ({
  x: Math.round((ox / sldW) * 1000) / 10,
  y: Math.round((oy / sldH) * 1000) / 10,
  wPct: Math.round((cx / sldW) * 1000) / 10,
  hPct: Math.round((cy / sldH) * 1000) / 10,
  wPx: Math.max(12, Math.round((cx / sldW) * 960)),
  hPx: Math.max(12, Math.round((cy / sldH) * Math.round((960 * sldH) / sldW))),
  rotation: rot
 });
 const mapChildBox = (xfrm, t) =>
  !t || !xfrm?.hasXfrm
   ? xfrm
   : {
      hasXfrm: true,
      offX: t.pX + ((xfrm.offX - t.cX) / Math.max(1, t.cW)) * t.pW,
      offY: t.pY + ((xfrm.offY - t.cY) / Math.max(1, t.cH)) * t.pH,
      extW: (xfrm.extW / Math.max(1, t.cW)) * t.pW,
      extH: (xfrm.extH / Math.max(1, t.cH)) * t.pH,
      rotation: xfrm.rotation
     };

 const visit = (treeXml, grpT = null) => {
  for (const node of iterSpTreeChildren(treeXml)) {
   if (node.tag === 'p:grpSp') {
    const gPr = extractTagBlock(node.xml, 'p:grpSpPr');
    const gX = parseXfrmEmu(gPr);
    const chOff = /<a:chOff\b([^>]*)/.exec(gPr);
    const chExt = /<a:chExt\b([^>]*)/.exec(gPr);
    let nextT = grpT;
    if (gX.hasXfrm && chOff && chExt) {
     nextT = {
      pX: grpT ? grpT.pX + ((gX.offX - grpT.cX) / grpT.cW) * grpT.pW : gX.offX,
      pY: grpT ? grpT.pY + ((gX.offY - grpT.cY) / grpT.cH) * grpT.pH : gX.offY,
      pW: grpT ? (gX.extW / grpT.cW) * grpT.pW : gX.extW,
      pH: grpT ? (gX.extH / grpT.cH) * grpT.pH : gX.extH,
      cX: Number(readXmlAttr(chOff[1], 'x')) || 0,
      cY: Number(readXmlAttr(chOff[1], 'y')) || 0,
      cW: Math.max(1, Number(readXmlAttr(chExt[1], 'cx')) || gX.extW),
      cH: Math.max(1, Number(readXmlAttr(chExt[1], 'cy')) || gX.extH)
     };
    }
    const innerStart = node.xml.indexOf('>') + 1;
    const innerEnd = node.xml.lastIndexOf('</p:grpSp>');
    if (innerStart > 0 && innerEnd > innerStart) visit(`<p:spTree>${node.xml.slice(innerStart, innerEnd)}</p:spTree>`, nextT);
   } else if (node.tag === 'p:pic') {
    const xfrm = mapChildBox(parseXfrmEmu(extractTagBlock(node.xml, 'p:spPr')), grpT);
    const box = xfrm.hasXfrm ? toPctBox(xfrm.offX, xfrm.offY, xfrm.extW, xfrm.extH, xfrm.rotation) : null;
    if (box && overlapFractionOnStage(box.x, box.y, box.wPct, box.hPct) < 0.2) continue;
    const seenPicRids = new Set();
    for (const blipM of node.xml.matchAll(/<a:blip\b[^>]*\br:embed="([^"]+)"/g)) {
     const rid = blipM[1] || '';
     if (!rid || seenPicRids.has(rid)) continue;
     seenPicRids.add(rid);
     const rel = slideRels.get(rid);
     if (!rel || rel.targetMode === 'External') continue;
     const mediaPath = resolveOoxmlTarget('ppt/slides', rel.target);
     if (mediaPath) elements.push({kind: 'image', mediaPath, box});
    }
   } else if (node.tag === 'p:sp') {
    const phM = /<p:ph\b([^>]*)/.exec(node.xml);
    const [phType, phIdx] = [phM ? readXmlAttr(phM[1], 'type') : '', phM ? readXmlAttr(phM[1], 'idx') : ''];
    if (phType === 'sldNum' || phType === 'dt') continue;
    const inh = resolvePhStyle(layoutCtx, phType, phIdx);
    const ownX = mapChildBox(parseXfrmEmu(extractTagBlock(node.xml, 'p:spPr')), grpT);
    const effX = ownX.hasXfrm ? ownX : inh.xfrm;
    const boxStyle = extractShapeBoxStyle(node.xml, layoutCtx || {});
    const txBody = extractTagBlock(node.xml, 'p:txBody');
    const rich = txBody
     ? extractRichTextFromTxBody(txBody, {
        themeColors: layoutCtx?.themeColors,
        clrMap: layoutCtx?.clrMap,
        defaultStyle: inh.style,
        isBody: Boolean(phIdx || phType === 'body')
       })
     : {text: '', plainLines: [], fontSize: 16, fontWeight: 'normal', fontStyle: 'normal', color: '', align: 'left'};
    if (!rich.text && !boxStyle.bg && !boxStyle.borderColor) continue;
    const geomBox = effX?.hasXfrm ? toPctBox(effX.offX, effX.offY, effX.extW, effX.extH, effX.rotation) : null;
    if (geomBox && overlapFractionOnStage(geomBox.x, geomBox.y, geomBox.wPct, geomBox.hPct) < 0.2) continue;
    elements.push({kind: 'shape', phType, phIdx, box: geomBox, boxStyle, rich});
   } else if (node.tag === 'a:tbl' || (node.tag === 'p:graphicFrame' && /<a:tbl\b/.test(node.xml))) {
    const rawX = mapChildBox(parseXfrmEmu(extractTagBlock(node.xml, 'p:xfrm')), grpT);
    const geomBox = rawX.hasXfrm ? toPctBox(rawX.offX, rawX.offY, rawX.extW, rawX.extH, rawX.rotation) : null;
    const lines = [];
    for (const trM of node.xml.matchAll(/<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g)) {
     const cells = [];
     for (const tcM of (trM[1] || '').matchAll(/<a:tc\b[^>]*>([\s\S]*?)<\/a:tc>/g)) {
      const r = extractRichTextFromTxBody(tcM[1] || '', layoutCtx || {});
      if (r.plainLines.length) cells.push(r.plainLines.join(' '));
     }
     if (cells.length) lines.push(cells.join(' · '));
    }
    if (lines.length) {
     elements.push({
      kind: 'table',
      phType: 'body',
      phIdx: '',
      box: geomBox,
      boxStyle: {bg: '', borderColor: '', borderWidth: 0, radius: 0, padding: 8},
      rich: {text: lines.join('\n'), plainLines: lines, fontSize: 14, fontWeight: 'normal', fontStyle: 'normal', color: '', align: 'left'}
     });
    }
   }
  }
 };

 if (spTree) visit(spTree);
 return elements;
}

/** Läser talaranteckningar för en slide via dess `.rels`. */
export function extractSlideNotes(slideRels, entries, decoder) {
 for (const rel of slideRels.values()) {
  if (rel.targetMode === 'External') continue;
  if (rel.type.includes('notesSlide') || /notesSlide\d+\.xml$/i.test(rel.target)) {
   const notePath = resolveOoxmlTarget('ppt/slides', rel.target);
   const noteBytes = notePath ? entries.get(notePath) : null;
   if (!noteBytes) continue;
   const noteXml = decoder.decode(noteBytes);
   const noteLines = [];
   for (const spMatch of noteXml.matchAll(/<p:sp\b[^>]*>([\s\S]*?)<\/p:sp>/g)) {
    const spXml = spMatch[1] || '';
    const phType = readXmlAttr(/<p:ph\b([^>]*)/.exec(spXml)?.[1] || '', 'type');
    if (phType === 'sldImg' || phType === 'sldNum') continue;
    for (const pMatch of spXml.matchAll(/<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g)) {
     const t = [...(pMatch[1] || '').matchAll(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g)]
      .map(m => decodeXmlEntities(m[1] || ''))
      .join('')
      .trim();
     if (t) noteLines.push(t);
    }
   }
   return noteLines.join('\n').trim().slice(0, 2000);
  }
 }
 return '';
}
