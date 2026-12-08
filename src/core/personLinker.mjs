// Smart personlänkning & disambiguering för Ark-tabeller och Notes-dokument.
// Ren, sidoeffektfri ES-modul med noll `any`. Skannar klartext och föreslår kanoniska [[ref:entra:...]]-tokens.

import {scanConceptTokens} from '../suite/liveWidgets.mjs';

const PERSON_HEADER_RE =
 /^(?:person|namn|ägare|agare|ansvarig|användare|anvandare|tilldelad|innehavare|kontakt|kollega|mottagare|medarbetare|owner|assignee|user|users|deltagare|hanteras av)$/i;
const PERSON_HEADER_PART_RE = /\b(?:person|ägare|agare|ansvarig|användare|anvandare|innehavare|tilldelad|kollega|medarbetare|owner|assignee)\b/i;

function foldText(raw) {
 return String(raw ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();
}

function safeLower(raw) {
 return String(raw ?? '')
  .toLowerCase()
  .trim();
}

function escapeRegExp(str) {
 return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isBoundaryChar(ch) {
 if (!ch) return true;
 return !/[\p{L}\p{N}_@-]/u.test(ch);
}

function levenshtein(a, b, maxDist = 1) {
 if (a === b) return 0;
 const la = a.length;
 const lb = b.length;
 if (la === 0) return lb;
 if (lb === 0) return la;
 if (Math.abs(la - lb) > maxDist) return maxDist + 1;
 let prev = Array.from({length: lb + 1}, (_, j) => j);
 for (let i = 1; i <= la; i++) {
  const curr = [i];
  let rowMin = i;
  for (let j = 1; j <= lb; j++) {
   const cost = a[i - 1] === b[j - 1] ? 0 : 1;
   const val = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
   curr[j] = val;
   if (val < rowMin) rowMin = val;
  }
  if (rowMin > maxDist) return maxDist + 1;
  prev = curr;
 }
 return prev[lb];
}

function colIndexToLetter(colIdx) {
 let idx = Number(colIdx);
 let col = '';
 while (idx >= 0) {
  col = String.fromCharCode(65 + (idx % 26)) + col;
  idx = Math.floor(idx / 26) - 1;
 }
 return col;
}

function parseCellKey(key) {
 const m = /^([A-Z]+)(\d+)$/i.exec(String(key || '').trim());
 if (!m) return null;
 let col = 0;
 const letters = m[1].toUpperCase();
 for (let i = 0; i < letters.length; i++) {
  col = col * 26 + (letters.charCodeAt(i) - 64);
 }
 return {col: col - 1, row: Number(m[2]) - 1, key: `${letters}${m[2]}`};
}

/** Normaliserar Entra-/personlista till sökbart katalogformat. */
export function normalizePersonDirectory(catalogOrPeople) {
 const rawList = Array.isArray(catalogOrPeople)
  ? catalogOrPeople
  : Array.isArray(catalogOrPeople?.entra)
    ? catalogOrPeople.entra
    : Array.isArray(catalogOrPeople?.people)
      ? catalogOrPeople.people
      : [];
 const seen = new Set();
 /** @type {Array<{id: string, handle: string, displayName: string, mail: string, office: string, jobTitle: string, department: string, firstName: string, lastName: string, exactFull: string, foldedFull: string, exactFirst: string, foldedFirst: string, foldedMail: string, foldedOffice: string, foldedRole: string}>} */
 const out = [];
 for (const item of rawList) {
  if (!item || typeof item !== 'object') continue;
  const id = String(item.id || '').trim();
  const displayName = String(item.displayName || item.name || item.title || '').trim();
  if (!id || !displayName) continue;
  if (seen.has(id)) continue;
  seen.add(id);
  const parts = displayName.split(/\s+/).filter(Boolean);
  const firstName = parts[0] || displayName;
  const lastName = parts.length > 1 ? parts.slice(1).join(' ') : '';
  const mail = String(item.mail || item.email || '').trim();
  const office = String(item.office || item.officeLocation || '').trim();
  const jobTitle = String(item.jobTitle || item.role || '').trim();
  const department = String(item.department || '').trim();
  const detailParts = String(item.detail || '')
   .split('·')
   .map(s => s.trim())
   .filter(Boolean);
  const inferredRole =
   jobTitle || detailParts.find(p => p.toLowerCase() !== displayName.toLowerCase() && (!office || p.toLowerCase() !== office.toLowerCase())) || '';
  const handle = String(item.handle || foldText(firstName).replace(/[^a-z0-9_.-]/g, '') || id).replace(/^@+/, '');
  out.push({
   id,
   handle,
   displayName,
   mail,
   office,
   jobTitle: inferredRole,
   department,
   firstName,
   lastName,
   exactFull: safeLower(displayName),
   foldedFull: foldText(displayName),
   exactFirst: safeLower(firstName),
   foldedFirst: foldText(firstName),
   foldedMail: safeLower(mail),
   foldedOffice: foldText(office),
   foldedRole: foldText(inferredRole || department)
  });
 }
 return out;
}

/** Formaterar en kanonisk person-referens för lagring i Ark eller Notes. */
export function formatCanonicalPersonToken(person, viewMode = 'full') {
 const id = String(person?.id || '').trim();
 const handle = String(person?.handle || foldText(person?.firstName || person?.displayName || id).replace(/[^a-z0-9_.-]/g, '')).replace(/^@+/, '');
 const mode = ['handle', 'first', 'full', 'role', 'avatar'].includes(String(viewMode)) ? String(viewMode) : 'full';
 if (!id) return handle ? `@${handle}` : '';
 return mode === 'handle' ? `[[ref:entra:${id}|@${handle}]]` : `[[ref:entra:${id}|@${handle}|view=${mode}]]`;
}

function buildExcludedRanges(text, directory) {
 const ranges = [];
 for (const tok of scanConceptTokens(text)) {
  const isAtMention = tok.raw.startsWith('@');
  if (!isAtMention || /^@(?:konst|const|stream|offices|kontor|timer|online|hh:mm|tid|klocka|datum|vecka)/i.test(tok.raw)) {
   ranges.push([tok.start, tok.end]);
   continue;
  }
  const handle = foldText(tok.raw.slice(1).split('.')[0]);
  if (directory.some(p => foldText(p.handle) === handle || p.foldedFirst === handle)) {
   ranges.push([tok.start, tok.end]);
  }
 }
 // Undanta även råa e-postdomändelar efter @ när e-post inte är hel träff
 return ranges;
}

function overlapsRange(start, end, ranges) {
 return ranges.some(([rs, re]) => start < re && end > rs);
}

function scoreContextMatch(person, contextText) {
 const ctx = foldText(contextText);
 if (!ctx) return {score: 0, hint: ''};
 let score = 0;
 const hints = [];
 if (person.foldedOffice && ctx.includes(person.foldedOffice)) {
  score += 3;
  hints.push(`kontor: ${person.office}`);
 }
 if (person.foldedRole) {
  const roleWords = person.foldedRole.split(/[\s,/·-]+/).filter(w => w.length >= 2);
  const matchedWord = roleWords.find(w => ctx.includes(w));
  if (matchedWord) {
   score += 2;
   hints.push(`roll: ${person.jobTitle}`);
  }
 }
 if (person.foldedMail && ctx.includes(person.foldedMail)) {
  score += 4;
  hints.push(`e-post`);
 }
 if (person.lastName && ctx.includes(foldText(person.lastName))) {
  score += 3;
  hints.push(`efternamn: ${person.lastName}`);
 }
 return {score, hint: hints.join(' · ')};
}

function normalizeIgnoreSet(ignoredKeys) {
 const out = new Set();
 for (const k of Array.isArray(ignoredKeys) ? ignoredKeys : []) {
  const norm = foldText(k);
  if (norm) out.add(norm);
 }
 return out;
}

function buildMatchesWithHints(people, contextText) {
 return people
  .map(person => {
   const ctx = scoreContextMatch(person, contextText);
   return {person, score: ctx.score, hint: ctx.hint};
  })
  .sort((a, b) => b.score - a.score || a.person.displayName.localeCompare(b.person.displayName, 'sv'));
}

function findPlainTextOccurrences(text, phrase, excludedRanges) {
 const trimmed = String(phrase || '').trim();
 if (trimmed.length < 2) return [];
 const re = new RegExp(escapeRegExp(trimmed), 'giu');
 const hits = [];
 let m;
 while ((m = re.exec(text)) !== null) {
  const start = m.index;
  const end = start + m[0].length;
  if (!isBoundaryChar(text[start - 1]) || !isBoundaryChar(text[end])) continue;
  // Undvik delsträng inuti e-postadress när frasen inte själv är en e-postadress
  if (!trimmed.includes('@') && (text[start - 1] === '@' || text[end] === '@')) continue;
  if (overlapsRange(start, end, excludedRanges)) continue;
  hits.push({start, end, rawText: m[0]});
 }
 return hits;
}

function resolveCandidateStatusForHits(rawText, exactPeople, foldedOnlyPeople, contextText, ignoreSet, sourceId) {
 const rawNorm = foldText(rawText);
 const scopedNorm = sourceId ? foldText(`${sourceId}::${rawText}`) : '';
 const isIgnored = ignoreSet.has(rawNorm) || (scopedNorm && ignoreSet.has(scopedNorm));

 if (exactPeople.length === 1 && foldedOnlyPeople.length <= 1) {
  const only = exactPeople[0];
  const matches = buildMatchesWithHints([only], contextText);
  return {
   status: isIgnored ? 'ignored' : 'exact',
   reason: 'Säker träff',
   matches,
   recommendedPersonId: only.id
  };
 }
 const combined = [...exactPeople, ...foldedOnlyPeople.filter(fp => !exactPeople.some(ep => ep.id === fp.id))];
 const matches = buildMatchesWithHints(combined, contextText);
 const top = matches[0];
 const second = matches[1];
 const hasClearLeader = top && (!second || top.score > second.score);
 return {
  status: isIgnored ? 'ignored' : exactPeople.length > 1 || combined.length > 1 ? 'ambiguous' : 'fuzzy',
  reason: combined.length > 1 ? `Osäker · ${combined.length} kollegor matchar "${rawText}"` : `Liknande stavning (${combined[0]?.displayName || ''})`,
  matches,
  recommendedPersonId: hasClearLeader ? top.person.id : null
 };
}

function lookLikePersonNameEntry(raw) {
 const trimmed = String(raw || '').trim();
 if (trimmed.length < 2 || trimmed.length > 48) return false;
 if (trimmed.startsWith('=') || trimmed.includes('[[') || trimmed.includes('{{')) return false;
 if (/^\d+(?:[.,]\d+)?%?$/.test(trimmed)) return false;
 if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
 if (!/[\p{L}]{2,}/u.test(trimmed)) return false;
 return true;
}

/**
 * Skannar en textsträng efter olänkade personnamn eller e-postadresser mot Entra-katalogen.
 * @param {string} text
 * @param {unknown} catalogOrDirectory
 * @param {{contextText?: string, ignoredKeys?: string[], sourceId?: string, sourceLabel?: string, sourceMeta?: Record<string, unknown>, isPersonColumn?: boolean}} [opts]
 */
export function scanTextForPersonCandidates(text, catalogOrDirectory, opts = {}) {
 const raw = String(text ?? '');
 const trimmed = raw.trim();
 if (!trimmed || trimmed.startsWith('=')) return [];

 const directory = normalizePersonDirectory(catalogOrDirectory);
 if (directory.length === 0) return [];

 const {contextText = '', ignoredKeys = [], sourceId = '', sourceLabel = '', sourceMeta = null, isPersonColumn = false} = opts;
 const ignoreSet = normalizeIgnoreSet(ignoredKeys);
 const excluded = buildExcludedRanges(raw, directory);
 const candidates = [];
 let seq = 0;

 const addSpanHit = (hit, statusPayload) => {
  if (overlapsRange(hit.start, hit.end, excluded)) return;
  excluded.push([hit.start, hit.end]);
  candidates.push({
   id: `cand_${sourceId || 'txt'}_${++seq}`,
   sourceId,
   sourceLabel,
   sourceMeta,
   rawText: hit.rawText,
   start: hit.start,
   end: hit.end,
   contextText,
   ...statusPayload
  });
 };

 // 1. E-postadress exact match
 for (const person of directory) {
  if (!person.foldedMail) continue;
  for (const hit of findPlainTextOccurrences(raw, person.mail, excluded)) {
   addSpanHit(hit, resolveCandidateStatusForHits(hit.rawText, [person], [], contextText, ignoreSet, sourceId));
  }
 }

 // 2. Fullständigt namn (längst först)
 const byFullExact = new Map();
 const byFullFolded = new Map();
 for (const p of directory) {
  if (!byFullExact.has(p.exactFull)) byFullExact.set(p.exactFull, []);
  byFullExact.get(p.exactFull).push(p);
  if (!byFullFolded.has(p.foldedFull)) byFullFolded.set(p.foldedFull, []);
  byFullFolded.get(p.foldedFull).push(p);
 }
 const seenNames = new Set();
 const uniqueDisplayNames = [...directory].sort((a, b) => b.displayName.length - a.displayName.length);
 for (const p of uniqueDisplayNames) {
  const fKey = p.foldedFull;
  if (seenNames.has(fKey)) continue;
  seenNames.add(fKey);
  const foldedMatches = byFullFolded.get(fKey) || [p];
  // Matcha mot exakt visningsnamn och vikningsvariant (t.ex. Anton Åkerlund / Anton Akerlund)
  const variants = [...new Set([p.displayName, p.displayName.normalize('NFD').replace(/[\u0300-\u036f]/g, '')])];
  for (const variant of variants) {
   for (const hit of findPlainTextOccurrences(raw, variant, excluded)) {
    const lowerHit = safeLower(hit.rawText);
    const exactMatches = byFullExact.get(lowerHit) || [];
    const payload = resolveCandidateStatusForHits(hit.rawText, exactMatches, foldedMatches, contextText, ignoreSet, sourceId);
    addSpanHit(hit, payload);
   }
  }
 }

 // 3. Förnamnsmatchning (t.ex. "Anna" -> osäker om flera Anna finns, säker om unik!)
 const byFirstExact = new Map();
 const byFirstFolded = new Map();
 for (const p of directory) {
  if (p.firstName.length < 2) continue;
  if (!byFirstExact.has(p.exactFirst)) byFirstExact.set(p.exactFirst, []);
  byFirstExact.get(p.exactFirst).push(p);
  if (!byFirstFolded.has(p.foldedFirst)) byFirstFolded.set(p.foldedFirst, []);
  byFirstFolded.get(p.foldedFirst).push(p);
 }
 const seenFirsts = new Set();
 for (const p of [...directory].sort((a, b) => b.firstName.length - a.firstName.length)) {
  if (p.firstName.length < 2 || seenFirsts.has(p.foldedFirst)) continue;
  seenFirsts.add(p.foldedFirst);
  const foldedMatches = byFirstFolded.get(p.foldedFirst) || [p];
  const variants = [...new Set([p.firstName, p.firstName.normalize('NFD').replace(/[\u0300-\u036f]/g, '')])];
  for (const variant of variants) {
   for (const hit of findPlainTextOccurrences(raw, variant, excluded)) {
    const exactMatches = byFirstExact.get(safeLower(hit.rawText)) || [];
    const payload = resolveCandidateStatusForHits(hit.rawText, exactMatches, foldedMatches, contextText, ignoreSet, sourceId);
    if (payload.status === 'exact') {
     payload.reason = 'Unikt förnamn';
    }
    addSpanHit(hit, payload);
   }
  }
 }

 // 4. Mindre stavfel på fullt namn eller personkolumnsvärde (t.ex. "Johaness Winger-Lang" eller "Andre")
 const tokenRe = /[\p{L}ÅÄÖåäö-]+(?:\s+[\p{L}ÅÄÖåäö-]+)?/gu;
 let tm;
 while ((tm = tokenRe.exec(raw)) !== null) {
  const start = tm.index;
  const end = start + tm[0].length;
  if (overlapsRange(start, end, excluded)) continue;
  const foldedTok = foldText(tm[0]);
  if (foldedTok.length < 4) continue;
  const closePeople = directory.filter(p => {
   const fullMax = foldedTok.length >= 10 && p.foldedFull.length >= 10 ? 2 : 1;
   if (levenshtein(foldedTok, p.foldedFull, fullMax) <= fullMax) return true;
   if (!tm[0].includes(' ') && p.foldedFirst.length >= 4 && levenshtein(foldedTok, p.foldedFirst, 1) <= 1) return true;
   return false;
  });
  if (closePeople.length > 0) {
   const isIgn = ignoreSet.has(foldedTok) || (sourceId && ignoreSet.has(foldText(`${sourceId}::${tm[0]}`)));
   addSpanHit(
    {start, end, rawText: tm[0]},
    {
     status: isIgn ? 'ignored' : 'fuzzy',
     reason: closePeople.length === 1 ? `Liknande stavning (${closePeople[0].displayName})` : `Liknande stavning (${closePeople.length} förslag)`,
     matches: buildMatchesWithHints(closePeople, contextText),
     recommendedPersonId: closePeople.length === 1 ? closePeople[0].id : null
    }
   );
  }
 }

 // 5. Okända poster i en utpekad personkolumn (t.ex. "Receptionen" eller extern konsult)
 if (isPersonColumn && candidates.length === 0 && excluded.length === 0 && lookLikePersonNameEntry(trimmed)) {
  const start = raw.indexOf(trimmed);
  const normRaw = foldText(trimmed);
  const isIgn = ignoreSet.has(normRaw) || (sourceId && ignoreSet.has(foldText(`${sourceId}::${trimmed}`)));
  candidates.push({
   id: `cand_${sourceId || 'col'}_unmatched`,
   sourceId,
   sourceLabel,
   sourceMeta,
   rawText: trimmed,
   start,
   end: start + trimmed.length,
   contextText,
   status: isIgn ? 'ignored' : 'unmatched',
   reason: 'Hittades inte i personkatalogen',
   matches: [],
   recommendedPersonId: null
  });
 }

 return candidates.sort((a, b) => a.start - b.start);
}

/** Bygger sammanfattningsstatistik över kandidater. */
export function summarizePersonCandidates(candidates) {
 const summary = {total: 0, exact: 0, ambiguous: 0, fuzzy: 0, unmatched: 0, ignored: 0};
 for (const c of candidates) {
  summary.total++;
  if (c.status in summary) summary[c.status]++;
 }
 return summary;
}

function isPersonColumnHeader(headerText) {
 const clean = String(headerText || '').trim();
 return PERSON_HEADER_RE.test(clean) || PERSON_HEADER_PART_RE.test(clean);
}

/** Skannar ett Ark-blad efter olänkade personnamn och ger radkontext för smart disambiguering. */
export function scanArkSheetForPersonLinks(sheet, catalogOrDirectory, {ignoredKeys = [], cellKeys = null} = {}) {
 if (!sheet?.cells) return {candidates: [], summary: summarizePersonCandidates([])};
 const directory = normalizePersonDirectory(catalogOrDirectory);
 if (directory.length === 0) return {candidates: [], summary: summarizePersonCandidates([])};

 const filterSet = cellKeys ? new Set([...cellKeys].map(k => String(k).toUpperCase())) : null;
 const personCols = new Set();
 const maxCols = Math.max(12, Number(sheet.colCount) || 12);
 for (let c = 0; c < maxCols; c++) {
  const colMeta = sheet.columns?.[String(c)];
  if (colMeta?.type === 'person') {
   personCols.add(c);
   continue;
  }
  const hdrKey = `${colIndexToLetter(c)}1`;
  const hdrRaw = String(sheet.cells?.[hdrKey]?.raw || colMeta?.title || '').trim();
  if (isPersonColumnHeader(hdrRaw)) personCols.add(c);
 }

 // Gruppera rader så övriga celler på samma rad blir kontext (kontor, roll, e-post)
 const rowCells = new Map();
 for (const [k, cell] of Object.entries(sheet.cells)) {
  const parsed = parseCellKey(k);
  if (!parsed) continue;
  const rawVal = String(cell?.raw ?? '').trim();
  if (!rawVal) continue;
  if (!rowCells.has(parsed.row)) rowCells.set(parsed.row, []);
  rowCells.get(parsed.row).push({key: parsed.key, col: parsed.col, row: parsed.row, raw: rawVal});
 }

 const candidates = [];
 const sortedRows = [...rowCells.keys()].sort((a, b) => a - b);
 for (const rowIdx of sortedRows) {
  const cells = rowCells.get(rowIdx).sort((a, b) => a.col - b.col);
  for (const cell of cells) {
   if (filterSet && !filterSet.has(cell.key.toUpperCase())) continue;
   if (rowIdx === 0 && (isPersonColumnHeader(cell.raw) || cell.raw.length <= 24)) continue;
   const contextText = cells
    .filter(other => other.key !== cell.key && !other.raw.startsWith('='))
    .map(other => other.raw)
    .join(' · ');
   const isPersonCol = personCols.has(cell.col);
   const hits = scanTextForPersonCandidates(cell.raw, directory, {
    contextText,
    ignoredKeys,
    sourceId: `ark:${cell.key}`,
    sourceLabel: cell.key,
    sourceMeta: {cellKey: cell.key, row: rowIdx, col: cell.col},
    isPersonColumn: isPersonCol
   });
   candidates.push(...hits);
  }
 }

 return {candidates, summary: summarizePersonCandidates(candidates)};
}

/** Skannar ett Notes-dokument (stycken, rubriker, checklistor, punkter & tabeller) efter olänkade personnamn. */
export function scanNotesDocForPersonLinks(doc, catalogOrDirectory, {pageId = null, ignoredKeys = []} = {}) {
 const directory = normalizePersonDirectory(catalogOrDirectory);
 if (!doc?.pages || directory.length === 0) return {candidates: [], summary: summarizePersonCandidates([])};
 const pages = pageId ? [doc.pages[pageId]].filter(Boolean) : Object.values(doc.pages).filter(p => p && !p.archived);
 const candidates = [];

 for (const page of pages) {
  const pageTitle = String(page.title || 'Anteckning').trim();
  for (const blk of page.blocks || []) {
   if (blk.liveRef) continue;
   if (blk.kind === 'paragraph' || blk.kind === 'heading') {
    const hits = scanTextForPersonCandidates(blk.text || '', directory, {
     contextText: pageTitle,
     ignoredKeys,
     sourceId: `notes:${page.id}:${blk.id}`,
     sourceLabel: `${pageTitle} · ${blk.kind === 'heading' ? 'Rubrik' : 'Text'}`,
     sourceMeta: {pageId: page.id, blockId: blk.id, kind: blk.kind}
    });
    candidates.push(...hits);
   } else if (blk.kind === 'checklist' || blk.kind === 'bullets') {
    for (const [idx, item] of (blk.items || []).entries()) {
     const hits = scanTextForPersonCandidates(item.text || '', directory, {
      contextText: `${pageTitle} ${item.owner || ''}`,
      ignoredKeys,
      sourceId: `notes:${page.id}:${blk.id}:${item.id}`,
      sourceLabel: `${pageTitle} · Punkt ${idx + 1}`,
      sourceMeta: {pageId: page.id, blockId: blk.id, kind: blk.kind, itemId: item.id, field: 'text'}
     });
     candidates.push(...hits);
     if (blk.kind === 'checklist' && item.owner) {
      const ownerHits = scanTextForPersonCandidates(item.owner, directory, {
       contextText: `${pageTitle} ${item.text || ''}`,
       ignoredKeys,
       sourceId: `notes:${page.id}:${blk.id}:${item.id}:owner`,
       sourceLabel: `${pageTitle} · Ägare ${idx + 1}`,
       sourceMeta: {pageId: page.id, blockId: blk.id, kind: blk.kind, itemId: item.id, field: 'owner'},
       isPersonColumn: true
      });
      candidates.push(...ownerHits);
     }
    }
   } else if (blk.kind === 'table') {
    const headers = blk.headers || [];
    for (const [rIdx, row] of (blk.rows || []).entries()) {
     for (let cIdx = 0; cIdx < headers.length; cIdx++) {
      const cellVal = String(row?.[cIdx] ?? '');
      if (!cellVal.trim()) continue;
      const contextText = row
       .filter((_, idx) => idx !== cIdx)
       .map(v => String(v ?? '').trim())
       .filter(Boolean)
       .join(' · ');
      const hits = scanTextForPersonCandidates(cellVal, directory, {
       contextText: contextText || pageTitle,
       ignoredKeys,
       sourceId: `notes:${page.id}:${blk.id}:r${rIdx}:c${cIdx}`,
       sourceLabel: `${pageTitle} · Rad ${rIdx + 1} (${headers[cIdx] || `Kol ${cIdx + 1}`})`,
       sourceMeta: {pageId: page.id, blockId: blk.id, kind: 'table', rowIndex: rIdx, colIndex: cIdx},
       isPersonColumn: isPersonColumnHeader(headers[cIdx])
      });
      candidates.push(...hits);
     }
    }
   }
  }
 }

 return {candidates, summary: summarizePersonCandidates(candidates)};
}

/** Applicerar valda personbyten på en sträng från höger till vänster så index förblir giltiga. */
export function applyPersonResolutionsToText(text, resolutions, {viewMode = 'full'} = {}) {
 const raw = String(text ?? '');
 const sorted = [...(Array.isArray(resolutions) ? resolutions : [])]
  .filter(r => r && r.person && Number.isInteger(r.start) && Number.isInteger(r.end) && r.end > r.start)
  .sort((a, b) => b.start - a.start);
 let out = raw;
 for (const res of sorted) {
  const token = formatCanonicalPersonToken(res.person, viewMode);
  if (!token) continue;
  out = `${out.slice(0, res.start)}${token}${out.slice(res.end)}`;
 }
 return out;
}

/** Skapar en `cell:batch`-ändringslista utifrån valda beslut i Ark. */
export function buildArkPersonLinkChanges(sheet, candidates, decisions, {viewMode = 'full'} = {}) {
 if (!sheet?.cells) return [];
 const byCell = new Map();
 for (const cand of candidates) {
  const dec = decisions?.get ? decisions.get(cand.id) : decisions?.[cand.id];
  if (!dec || dec.action !== 'link' || !dec.person) continue;
  const key = cand.sourceMeta?.cellKey;
  if (!key) continue;
  if (!byCell.has(key)) byCell.set(key, []);
  byCell.get(key).push({start: cand.start, end: cand.end, person: dec.person});
 }
 const changes = [];
 for (const [key, resList] of byCell.entries()) {
  const prevRaw = String(sheet.cells[key]?.raw ?? '');
  const nextRaw = applyPersonResolutionsToText(prevRaw, resList, {viewMode});
  if (nextRaw !== prevRaw) {
   changes.push({key, raw: nextRaw});
  }
 }
 return changes;
}

/** Skapar `block:update`-operationer utifrån valda beslut i Notes. */
export function buildNotesPersonLinkOps(doc, candidates, decisions, {viewMode = 'full'} = {}) {
 if (!doc?.pages) return [];
 const byBlock = new Map();
 for (const cand of candidates) {
  const dec = decisions?.get ? decisions.get(cand.id) : decisions?.[cand.id];
  if (!dec || dec.action !== 'link' || !dec.person) continue;
  const {pageId, blockId} = cand.sourceMeta || {};
  if (!pageId || !blockId) continue;
  const mapKey = `${pageId}::${blockId}`;
  if (!byBlock.has(mapKey)) byBlock.set(mapKey, {pageId, blockId, cands: []});
  byBlock.get(mapKey).cands.push({cand, person: dec.person});
 }

 const ops = [];
 for (const entry of byBlock.values()) {
  const page = doc.pages[entry.pageId];
  const blk = page?.blocks?.find(b => b.id === entry.blockId);
  if (!blk) continue;
  if (blk.kind === 'paragraph' || blk.kind === 'heading') {
   const nextText = applyPersonResolutionsToText(
    blk.text || '',
    entry.cands.map(x => ({start: x.cand.start, end: x.cand.end, person: x.person})),
    {viewMode}
   );
   if (nextText !== blk.text) ops.push({type: 'block:update', pageId: entry.pageId, blockId: entry.blockId, text: nextText});
  } else if (blk.kind === 'checklist' || blk.kind === 'bullets') {
   const byItemField = new Map();
   for (const x of entry.cands) {
    const k = `${x.cand.sourceMeta.itemId}::${x.cand.sourceMeta.field || 'text'}`;
    if (!byItemField.has(k)) byItemField.set(k, []);
    byItemField.get(k).push({start: x.cand.start, end: x.cand.end, person: x.person});
   }
   const nextItems = (blk.items || []).map(it => {
    const textRes = byItemField.get(`${it.id}::text`);
    const ownerRes = byItemField.get(`${it.id}::owner`);
    return {
     ...it,
     ...(textRes ? {text: applyPersonResolutionsToText(it.text || '', textRes, {viewMode})} : {}),
     ...(ownerRes ? {owner: applyPersonResolutionsToText(it.owner || '', ownerRes, {viewMode})} : {})
    };
   });
   ops.push({type: 'block:update', pageId: entry.pageId, blockId: entry.blockId, items: nextItems});
  } else if (blk.kind === 'table') {
   const byCell = new Map();
   for (const x of entry.cands) {
    const k = `${x.cand.sourceMeta.rowIndex}::${x.cand.sourceMeta.colIndex}`;
    if (!byCell.has(k)) byCell.set(k, []);
    byCell.get(k).push({start: x.cand.start, end: x.cand.end, person: x.person});
   }
   const nextRows = (blk.rows || []).map((row, ri) =>
    row.map((cell, ci) => {
     const resList = byCell.get(`${ri}::${ci}`);
     return resList ? applyPersonResolutionsToText(String(cell ?? ''), resList, {viewMode}) : cell;
    })
   );
   ops.push({type: 'block:update', pageId: entry.pageId, blockId: entry.blockId, rows: nextRows});
  }
 }
 return ops;
}
