// Semantisk anonymisering och 1:1-pseudonymisering för Concept | Ark. ZERO eval / ZERO nätverksanrop.
import {
 SV_CITIES,
 SV_CUSTOMERS,
 SV_FIRST_NAMES,
 SV_LAST_NAMES,
 SV_PROJECTS,
 SV_ROLES,
 buildSyntheticEmail,
 createPrng,
 deriveCellSeed
} from '../suite/datasets.mjs';
import {cellKey, colLabelToIndex, evaluateWorkbook, parseNumericInput} from './formula.mjs';
import {classifySheetColumns} from './patterns.mjs';
import {jitterProbabilisticSpec, parseProbabilisticSpec} from './probSpec.mjs';

const PNR_RX = /(?<!\d)(?:19|20)?\d{6}[-+]\d{4}(?!\d)|(?<!\d)(?:19|20)\d{10}(?!\d)/g;
const EMAIL_RX = /[A-Za-z0-9ÅÄÖåäö._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RX = /(?:\+46[\s-]?\d{1,3}|07\d)[\s-]?\d{2,3}[\s-]?\d{2,4}(?:[\s-]?\d{2})?/g;

/** Maskera känsliga svenska ID/telefon-värden till deterministiska, ogiltiga dummy-mönster. */
export function maskSensitiveValue(raw, kind = 'auto') {
 const s = String(raw ?? '');
 if (!s) return s;
 if (kind === 'ssn_like') return '19900101-XXXX';
 if (kind === 'phone') return '070-000 XX XX';
 return s.replace(PNR_RX, '19900101-XXXX').replace(PHONE_RX, '070-000 XX XX');
}

function escapeRx(str) {
 return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Skapa en arbetsboksomfattande 1:1-pseudonymiserare för konsekvent mappning mellan blad och rader. */
export function createPseudonymMapper(seed = 'anon_v1') {
 const prng = createPrng(`mapper::${seed}`);
 const usedOut = new Set();
 const maps = {person: new Map(), company: new Map(), city: new Map(), role: new Map(), project: new Map(), email: new Map()};
 const personMeta = new Map();

 const nextFromPool = (pool, avoid) => {
  const avoidLow = String(avoid || '')
   .trim()
   .toLowerCase();
  for (let i = 0; i < pool.length * 2; i++) {
   const cand = prng.pick(pool);
   const low = cand.toLowerCase();
   if (low !== avoidLow && !usedOut.has(low)) {
    usedOut.add(low);
    return cand;
   }
  }
  const fallback = `${prng.pick(pool)} ${prng.int(10, 99)}`;
  usedOut.add(fallback.toLowerCase());
  return fallback;
 };

 const mapPerson = orig => {
  const clean = String(orig ?? '').trim();
  if (!clean) return clean;
  const k = clean.toLowerCase();
  if (maps.person.has(k)) return maps.person.get(k);
  const parts = clean.split(/\s+/);
  let first = '';
  let last = '';
  let fake = '';
  for (let i = 0; i < 40; i++) {
   first = prng.pick(SV_FIRST_NAMES);
   last = prng.pick(SV_LAST_NAMES);
   const cand = parts.length === 1 ? first : `${first} ${last}`;
   if (cand.toLowerCase() !== k && !usedOut.has(cand.toLowerCase())) {
    fake = cand;
    break;
   }
  }
  if (!fake) {
   first = prng.pick(SV_FIRST_NAMES);
   last = prng.pick(SV_LAST_NAMES);
   fake = parts.length === 1 ? `${first} ${prng.int(2, 99)}` : `${first} ${last} ${prng.int(2, 99)}`;
  }
  usedOut.add(fake.toLowerCase());
  maps.person.set(k, fake);
  personMeta.set(k, {first, last, full: fake, mail: buildSyntheticEmail(first, last)});
  return fake;
 };

 const mapEmail = (orig, linkedPerson = null) => {
  const clean = String(orig ?? '').trim();
  if (!clean) return clean;
  const k = clean.toLowerCase();
  if (maps.email.has(k)) return maps.email.get(k);
  const linked = linkedPerson ? personMeta.get(String(linkedPerson).trim().toLowerCase()) : null;
  let mail = linked ? linked.mail : buildSyntheticEmail(prng.pick(SV_FIRST_NAMES), prng.pick(SV_LAST_NAMES));
  if (mail.toLowerCase() === k || usedOut.has(mail.toLowerCase())) {
   const parts = mail.split('@');
   mail = `${parts[0]}.${prng.int(10, 99)}@sample.se`;
  }
  usedOut.add(mail.toLowerCase());
  maps.email.set(k, mail);
  return mail;
 };

 const mapEntity = (kind, orig, linkedPerson = null) => {
  if (kind === 'person' || kind === 'person_name') return mapPerson(orig);
  if (kind === 'email') return mapEmail(orig, linkedPerson);
  const clean = String(orig ?? '').trim();
  if (!clean) return clean;
  const k = clean.toLowerCase();
  const bucket = maps[kind] || maps.company;
  if (bucket.has(k)) return bucket.get(k);
  const pool = kind === 'city' ? SV_CITIES : kind === 'role' ? SV_ROLES : kind === 'project' ? SV_PROJECTS : SV_CUSTOMERS;
  const fake = nextFromPool(pool, clean);
  bucket.set(k, fake);
  return fake;
 };

 const scrubText = text => {
  let out = maskSensitiveValue(String(text ?? ''));
  out = out.replace(EMAIL_RX, m => mapEmail(m));
  const pairs = [];
  for (const b of [maps.person, maps.company, maps.email]) {
   for (const [k, v] of b.entries()) {
    if (k.length >= 3) pairs.push([k, v]);
   }
  }
  pairs.sort((a, b) => b[0].length - a[0].length);
  for (const [needle, repl] of pairs) {
   const rx = new RegExp(escapeRx(needle), 'gi');
   out = out.replace(rx, repl);
  }
  return out;
 };

 return {
  mapPerson,
  mapEmail,
  mapEntity,
  scrubText,
  getPersonMeta: name =>
   personMeta.get(
    String(name || '')
     .trim()
     .toLowerCase()
   ) || null
 };
}

/** Statistisk närliggande jitter av numeriska värden och datum utan att bryta rimliga intervall. */
export function jitterValue(rawVal, semanticType, colProfile, prng) {
 if (semanticType === 'date') {
  const m = String(rawVal || '')
   .trim()
   .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return rawVal;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return rawVal;
  const shiftDays = prng.int(-14, 14) || 3;
  return new Date(dt.getTime() + shiftDays * 86400000).toISOString().slice(0, 10);
 }
 const parsed = parseNumericInput(rawVal);
 if (!parsed) return String(rawVal ?? '');
 const n = parsed.numeric;
 if (semanticType === 'age') {
  const delta = prng.int(-3, 3) || (n >= 40 ? -2 : 2);
  return String(Math.max(18, Math.min(75, Math.round(n + delta))));
 }
 if (semanticType === 'percent') {
  const isUnit = n <= 1.5 && n >= 0;
  if (isUnit) {
   const next = Math.max(0, Math.min(1, Math.round((n + prng.float(-0.04, 0.04, 3)) * 100) / 100));
   return next.toFixed(2);
  }
  return String(Math.max(0, Math.min(100, Math.round(n + (prng.int(-4, 4) || 2)))));
 }
 if (semanticType === 'currency') {
  const step = colProfile?.stats?.stepRounding || 100;
  const factor = 1 + (prng.float(-0.08, 0.08, 4) || 0.03);
  return String(Math.max(0, Math.round((n * factor) / step) * step));
 }
 const factor = 1 + (prng.float(-0.08, 0.08, 4) || 0.04);
 const val = colProfile?.stats?.isInteger ? Math.round(n * factor) : Math.round(n * factor * 100) / 100;
 return String(val);
}

function registerSheetEntities(sheet, profiles, mapper) {
 const personCols = Object.values(profiles).filter(p => p.semanticType === 'person_name');
 for (const [k, cell] of Object.entries(sheet?.cells || {})) {
  if (!cell || cell.redacted || cell.raw === null || cell.raw === undefined) continue;
  const rawStr = String(cell.raw);
  if (rawStr.startsWith('=')) continue;
  const m = k.match(/^([A-Z]+)(\d+)$/);
  if (!m) continue;
  const col = colLabelToIndex(m[1]);
  const row = Number(m[2]) - 1;
  const prof = profiles[String(col)];
  if (!prof || (prof.hasHeader && row < prof.dataRowStart)) continue;
  if (prof.semanticType === 'person_name') mapper.mapPerson(rawStr);
  else if (prof.semanticType === 'company') mapper.mapEntity('company', rawStr);
  else if (prof.semanticType === 'city') mapper.mapEntity('city', rawStr);
  else if (prof.semanticType === 'role') mapper.mapEntity('role', rawStr);
 }
 // Koppla e-postkolumner till radens personkolumn för konsekventa adresser
 if (personCols.length) {
  const pCol = personCols[0].col;
  for (const prof of Object.values(profiles)) {
   if (prof.semanticType !== 'email') continue;
   for (const [k, cell] of Object.entries(sheet?.cells || {})) {
    const m = k.match(/^([A-Z]+)(\d+)$/);
    if (!m || colLabelToIndex(m[1]) !== prof.col || cell?.redacted) continue;
    const row = Number(m[2]) - 1;
    if (prof.hasHeader && row < prof.dataRowStart) continue;
    const personRaw = sheet.cells?.[cellKey(pCol, row)]?.raw || '';
    mapper.mapEmail(cell.raw, personRaw);
   }
  }
 }
}

/** Förhandsgranska anonymisering av ett blad med statistik, fältprofiler och atomisk batch. */
export function previewSheetAnonymization(doc, sheetId = null, {seed = 'anon_v1', preserveFormulas = true, mapper = null} = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return {sheetId: sid || '', columnProfiles: {}, sampleChanges: [], totalChanges: 0, formulaCount: 0, changes: []};

 const evalCells = evaluateWorkbook(doc).sheets?.[sid]?.cells || {};
 const profiles = classifySheetColumns(sheet, evalCells);
 const activeMapper = mapper || createPseudonymMapper(seed);
 registerSheetEntities(sheet, profiles, activeMapper);
 const personCol = Object.values(profiles).find(p => p.semanticType === 'person_name')?.col ?? -1;

 const changes = [];
 const sampleChanges = [];
 let formulaCount = 0;

 for (const [k, cell] of Object.entries(sheet.cells || {})) {
  if (!cell || cell.redacted || cell.raw === null || cell.raw === undefined || cell.raw === '') continue;
  const rawStr = String(cell.raw);
  if (preserveFormulas && rawStr.startsWith('=')) {
   formulaCount++;
   continue;
  }
  const m = k.match(/^([A-Z]+)(\d+)$/);
  if (!m) continue;
  const col = colLabelToIndex(m[1]);
  const row = Number(m[2]) - 1;
  const prof = profiles[String(col)] || {title: m[1], semanticType: 'text', hasHeader: false, dataRowStart: 0};
  if (prof.hasHeader && row < prof.dataRowStart && !parseProbabilisticSpec(rawStr)) {
   const cleanHdr = activeMapper.scrubText(rawStr);
   if (cleanHdr !== rawStr) changes.push({key: k, raw: cleanHdr});
   continue;
  }

  let nextRaw = rawStr;
  const sem = prof.semanticType;
  if (sem === 'ssn_like' || sem === 'phone') {
   nextRaw = maskSensitiveValue(rawStr, sem);
  } else if (sem === 'email') {
   const rowPerson = personCol >= 0 ? sheet.cells?.[cellKey(personCol, row)]?.raw : null;
   nextRaw = activeMapper.mapEmail(rawStr, rowPerson);
  } else if (sem === 'person_name' || sem === 'company' || sem === 'city' || sem === 'role') {
   nextRaw = activeMapper.mapEntity(sem, rawStr);
  } else if (parseProbabilisticSpec(rawStr)) {
   const cellPrng = createPrng(deriveCellSeed(seed, sid, k, 'prob_jitter'));
   nextRaw = jitterProbabilisticSpec(rawStr, cellPrng);
  } else if (sem === 'age' || sem === 'currency' || sem === 'percent' || sem === 'number' || sem === 'date') {
   const cellPrng = createPrng(deriveCellSeed(seed, sid, k, 'jitter'));
   nextRaw = jitterValue(rawStr, sem, prof, cellPrng);
  } else {
   nextRaw = activeMapper.scrubText(rawStr);
  }

  if (nextRaw !== rawStr) {
   changes.push({key: k, raw: nextRaw});
   if (sampleChanges.length < 18) {
    sampleChanges.push({key: k, colTitle: prof.title, semanticType: sem, before: rawStr, after: nextRaw});
   }
  }
 }

 return {sheetId: sid, columnProfiles: profiles, sampleChanges, totalChanges: changes.length, formulaCount, changes};
}

/** Generera säkra, ångerbara operationer (i bladet eller som ny kopia) för /anonymisera. */
export function anonymizeSheet(doc, sheetId = null, {seed = 'anon_v1', mode = 'in-place', copyName = null} = {}) {
 const sid = sheetId || doc?.activeSheetId || doc?.sheetOrder?.[0];
 const sheet = doc?.sheets?.[sid];
 if (!sheet) return {ok: false, error: 'Bladet hittades inte.', ops: []};
 const preview = previewSheetAnonymization(doc, sid, {seed, preserveFormulas: true});

 if (mode === 'copy') {
  const newSheetId = `sheet_anon_${Date.now().toString(36)}`;
  const changeMap = new Map(preview.changes.map(ch => [ch.key, ch.raw]));
  const allChanges = Object.entries(sheet.cells || {}).map(([k, cell]) => ({
   key: k,
   raw: cell?.redacted ? cell.raw : changeMap.has(k) ? changeMap.get(k) : (cell?.raw ?? ''),
   ...(cell?.bold ? {bold: true} : {}),
   ...(cell?.kpi ? {kpi: true, kpiLabel: cell.kpiLabel || ''} : {})
  }));
  /** @type {Array<Record<string, unknown>>} */
  const ops = [{type: 'sheet:add', id: newSheetId, name: copyName || `${sheet.name} (Anonym)`}];
  for (const [colKey, colMeta] of Object.entries(sheet.columns || {})) {
   ops.push({type: 'col:update', sheetId: newSheetId, col: Number(colKey), patch: colMeta});
  }
  if (allChanges.length) ops.push({type: 'cell:batch', sheetId: newSheetId, changes: allChanges});
  return {ok: true, newSheetId, ops, preview};
 }

 return {
  ok: true,
  ops: preview.changes.length ? [{type: 'cell:batch', sheetId: sid, changes: preview.changes}] : [],
  preview
 };
}

/**
 * Icke-destruktiv arbetsboksanonymisering helt i minnet (bevarar `redacted`, formler & strippar frö/salt).
 */
export function anonymizeWorkbookInMemory(doc, {seed = 'demo_live', preserveFormulas = true} = {}) {
 if (!doc || typeof doc !== 'object') return doc;
 const clone = structuredClone(doc);
 delete clone.randomSeed;
 delete clone.randomSeeds;
 if (clone.anonymizePolicy) {
  clone.anonymizePolicy = {liveDemo: Boolean(clone.anonymizePolicy.liveDemo)};
 }

 const mapper = createPseudonymMapper(seed);
 const order = Array.isArray(clone.sheetOrder) && clone.sheetOrder.length ? clone.sheetOrder : Object.keys(clone.sheets || {});
 const wbEval = evaluateWorkbook(clone);

 // Första pass: samla entiteter över alla blad så mappningen blir 100 % identisk tvärs blad
 for (const sid of order) {
  const sheet = clone.sheets?.[sid];
  if (!sheet) continue;
  const profiles = classifySheetColumns(sheet, wbEval.sheets?.[sid]?.cells || {});
  registerSheetEntities(sheet, profiles, mapper);
 }

 // Andra pass: transformera celler, rubriker & skrubba metadata
 for (const sid of order) {
  const sheet = clone.sheets?.[sid];
  if (!sheet) continue;
  delete sheet.evalNonce;
  delete sheet.cellHistory;
  const preview = previewSheetAnonymization(clone, sid, {seed, preserveFormulas, mapper});
  for (const ch of preview.changes) {
   const existing = sheet.cells?.[ch.key];
   if (!existing || existing.redacted) continue;
   existing.raw = ch.raw;
   if (existing.value !== undefined && typeof existing.raw === 'string' && !existing.raw.startsWith('=')) {
    const p = parseNumericInput(existing.raw);
    existing.value = p ? p.numeric : existing.raw;
    existing.display = existing.raw;
   }
   if (existing.note) existing.note = mapper.scrubText(existing.note);
   if (existing.updatedBy) existing.updatedBy = mapper.mapPerson(existing.updatedBy);
  }
  for (const cell of Object.values(sheet.cells || {})) {
   if (!cell || cell.redacted) continue;
   if (cell.updatedBy) cell.updatedBy = mapper.mapPerson(cell.updatedBy);
   if (cell.note) cell.note = mapper.scrubText(cell.note);
   if (cell.kpiLabel) cell.kpiLabel = mapper.scrubText(cell.kpiLabel);
  }
  for (const colMeta of Object.values(sheet.columns || {})) {
   if (colMeta?.title) colMeta.title = mapper.scrubText(colMeta.title);
  }
  if (Array.isArray(sheet.formatRules)) {
   for (const rule of sheet.formatRules) {
    if (rule?.value && !parseNumericInput(rule.value)) rule.value = mapper.scrubText(rule.value);
   }
  }
  sheet.name = mapper.scrubText(sheet.name || '');
 }

 // Omvärdera formelcellers cachade display/value på de anonymiserade värdena
 const reEval = evaluateWorkbook(clone);
 for (const sid of order) {
  const sheet = clone.sheets?.[sid];
  const evCells = reEval.sheets?.[sid]?.cells || {};
  for (const [k, cell] of Object.entries(sheet?.cells || {})) {
   if (!cell || cell.redacted) continue;
   if (cell.display !== undefined && evCells[k]) {
    cell.value = evCells[k].value;
    cell.display = evCells[k].display;
   }
  }
 }

 if (clone.people && typeof clone.people === 'object') {
  const nextPeople = {};
  for (const [pid, person] of Object.entries(clone.people)) {
   nextPeople[pid] = {
    ...person,
    name: person?.name ? mapper.mapPerson(person.name) : '',
    ...(person?.email ? {email: mapper.mapEmail(person.email, person.name)} : {})
   };
  }
  clone.people = nextPeople;
 }
 if (clone.title) clone.title = mapper.scrubText(clone.title);
 if (clone.ruleTemplates && typeof clone.ruleTemplates === 'object') {
  for (const tpl of Object.values(clone.ruleTemplates)) {
   if (tpl?.name) tpl.name = mapper.scrubText(tpl.name);
   if (tpl?.description) tpl.description = mapper.scrubText(tpl.description);
  }
 }
 delete clone.editLog;
 delete clone.proposals;
 clone.demoAnonymized = true;
 return clone;
}
