// Opt-in enhetsanalys och mjuka enhetsvarningar för Concept | Ark.
// Ren ESM utan DOM-beroenden; kastar aldrig formelfel vid enhetskrock och hoppar alltid över redacted-celler.

import {cellKey, expandRange, parseCellKey, parseNumericInput, parseRangeRef, tokenizeFormula} from './formula.mjs';
import {parseProbabilisticSpec} from './probSpec.mjs';

const UNIT_SPECS = [
 'kr=kr,sek €=€,eur $=$,usd £=£,gbp',
 'h=h,tim,timmar min=min s=s,sekund,sekunder d=d,dag,dagar',
 'mån=mån,man,månad,manad,månader,manader år=år,ar',
 'kWh=kwh MWh=mwh Wh=wh kW=kw W=w',
 'km=km m=m cm=cm m²=m²,m2,kvm',
 'kg=kg g=g ton=ton st=st,styck FTE=fte,heltid %=%,pct,procent'
];
/** @type {Record<string, string>} */
const CANONICAL_UNITS_MAP = {};
for (const line of UNIT_SPECS) {
 for (const group of line.split(' ')) {
  const [canon, aliases] = group.split('=');
  for (const alias of aliases.split(',')) CANONICAL_UNITS_MAP[alias] = canon;
 }
}
const CANONICAL_UNITS = Object.freeze(CANONICAL_UNITS_MAP);

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function normalizeMap(map) {
 /** @type {Record<string, number>} */
 const out = {};
 for (const [k, v] of Object.entries(map || {})) {
  const n = Math.trunc(Number(v) || 0);
  if (n !== 0) out[k] = n;
 }
 return out;
}

export function isEmptyUnit(unitMap) {
 return !unitMap || Object.keys(unitMap).length === 0;
}

export function unitsEqual(a, b) {
 const ka = Object.keys(a || {}).sort();
 const kb = Object.keys(b || {}).sort();
 if (ka.length !== kb.length) return false;
 return ka.every((k, idx) => k === kb[idx] && a[k] === b[k]);
}

/**
 * Formaterar en enhetskarta till läsbar etikett (t.ex. `kr/h`, `km/h`, `kWh/m²`, `kr`).
 * @param {Record<string, number> | null | undefined} unitMap
 * @returns {string}
 */
export function formatUnitLabel(unitMap) {
 if (!unitMap || typeof unitMap !== 'object') return '';
 const num = [];
 const den = [];
 for (const key of Object.keys(unitMap).sort()) {
  const exp = unitMap[key];
  if (!exp) continue;
  if (exp > 0) {
   if (key === 'm' && exp === 2) num.push('m²');
   else num.push(exp === 1 ? key : `${key}^${exp}`);
  } else {
   const abs = Math.abs(exp);
   if (key === 'm' && abs === 2) den.push('m²');
   else den.push(abs === 1 ? key : `${key}^${abs}`);
  }
 }
 if (!num.length && !den.length) return '';
 const numStr = num.length ? num.join('·') : '1';
 return den.length ? `${numStr}/${den.join('·')}` : numStr;
}

/**
 * Tolkar en enstaka enhetssträng (t.ex. `'kr/h'`, `'kWh'`, `'timmar'`, `'m2'`, `'SEK'`).
 * @param {unknown} str
 * @returns {Record<string, number> | null}
 */
export function parseUnitTag(str) {
 const raw = safeStr(str).trim();
 if (!raw || raw.length > 24) return null;
 const slashParts = raw.split('/');
 if (slashParts.length > 2) return null;

 /** @type {Record<string, number>} */
 const out = {};
 const parseSide = (sideStr, sign) => {
  const tokens = sideStr
   .split(/[·*\s]+/)
   .map(t => t.trim())
   .filter(Boolean);
  if (!tokens.length) return false;
  for (const tok of tokens) {
   const mapped = CANONICAL_UNITS[tok.toLowerCase()];
   if (!mapped) return false;
   out[mapped] = (out[mapped] || 0) + sign;
  }
  return true;
 };

 if (!parseSide(slashParts[0], 1)) return null;
 if (slashParts.length === 2 && !parseSide(slashParts[1], -1)) return null;
 return normalizeMap(out);
}

/**
 * Extraherar enhet ur cellens råvärde, kolumnmetadata eller kolumnrubrik (t.ex. `"Timmar (h)"`).
 * @param {unknown} raw
 * @param {Record<string, any>} [colMeta]
 * @param {string} [headerText]
 * @returns {Record<string, number>}
 */
export function extractUnitFromRaw(raw, colMeta = {}, headerText = '') {
 const rawStr = safeStr(raw).trim();
 if (rawStr && !rawStr.startsWith('=')) {
  const parsed = parseNumericInput(rawStr);
  if (parsed?.unit) {
   const u = parseUnitTag(parsed.unit);
   if (u && !isEmptyUnit(u)) return u;
  }
  const prob = parseProbabilisticSpec(rawStr);
  if (prob) {
   if (prob.unit === 'percent') return {'%': 1};
   if (prob.unit === 'currency') {
    const curTag = safeStr(colMeta?.currency || 'kr');
    return parseUnitTag(curTag) || {kr: 1};
   }
   const probTail = rawStr.match(/\s+([A-Za-zÅÄÖåäö²/]+)$/);
   if (probTail) {
    const u = parseUnitTag(probTail[1]);
    if (u && !isEmptyUnit(u)) return u;
   }
  }
 }

 if (colMeta?.unit) {
  const u = parseUnitTag(colMeta.unit);
  if (u && !isEmptyUnit(u)) return u;
 }
 if (colMeta?.type === 'currency') {
  return parseUnitTag(colMeta.currency || 'kr') || {kr: 1};
 }
 if (colMeta?.type === 'percent') {
  return {'%': 1};
 }

 const hdr = safeStr(headerText).trim();
 if (hdr) {
  const paren = hdr.match(/\(([^()]{1,20})\)\s*$/);
  if (paren) {
   const u = parseUnitTag(paren[1]);
   if (u && !isEmptyUnit(u)) return u;
  }
 }
 return {};
}

export function multiplyUnits(a, b) {
 /** @type {Record<string, number>} */
 const out = {...(a || {})};
 for (const [k, v] of Object.entries(b || {})) {
  out[k] = (out[k] || 0) + v;
 }
 // Procent * enhet (t.ex. 1000 kr * 25%) behåller målenheten
 if (out['%'] && Object.keys(out).length > 1) {
  delete out['%'];
 }
 return normalizeMap(out);
}

export function divideUnits(a, b) {
 /** @type {Record<string, number>} */
 const out = {...(a || {})};
 for (const [k, v] of Object.entries(b || {})) {
  out[k] = (out[k] || 0) - v;
 }
 return normalizeMap(out);
}

/**
 * Kontrollerar om två enheter kan adderas/subtraheras/jämföras.
 * Returnerar `{ ok, unit, code?, message? }`.
 */
export function checkAdditiveUnits(a, b) {
 const aEmpty = isEmptyUnit(a);
 const bEmpty = isEmptyUnit(b);
 if (aEmpty && bEmpty) return {ok: true, unit: {}};
 if (aEmpty) return {ok: true, unit: b};
 if (bEmpty) return {ok: true, unit: a};
 if (unitsEqual(a, b)) return {ok: true, unit: a};

 const aPct = Boolean(a['%'] && Object.keys(a).length === 1);
 const bPct = Boolean(b['%'] && Object.keys(b).length === 1);
 if (aPct || bPct) {
  const otherLbl = formatUnitLabel(aPct ? b : a);
  return {
   ok: false,
   code: 'percent-add',
   unit: aPct ? b : a,
   message: `Lägger ihop ${otherLbl} och % — menade du multiplikation med (1 + %)?`
  };
 }

 return {
  ok: false,
  code: 'unit-mismatch',
  unit: a,
  message: `Blandar oförenliga enheter: ${formatUnitLabel(a)} och ${formatUnitLabel(b)}`
 };
}

/**
 * Analyserar härledda enheter och mjuka enhetskrockar för ett helt kalkylblad.
 * Hoppar alltid över skyddade (`redacted`) celler.
 * @param {Record<string, any>} doc
 * @param {string} sheetId
 * @param {Record<string, any> | null} [_evalCells]
 */
export function analyzeSheetUnits(doc, sheetId, _evalCells = null) {
 const sheet = doc?.sheets?.[sheetId];
 const byCell = {};
 /** @type {Array<{ key: string, code: string, message: string }>} */
 const warnings = [];
 if (!sheet?.cells || typeof sheet.cells !== 'object') {
  return {byCell, warnings, summary: {unitCellCount: 0, warningCount: 0}};
 }

 const memo = new Map();
 const visiting = new Set();

 const headerForCol = colIdx => {
  const rawTop = safeStr(sheet.cells?.[cellKey(colIdx, 0)]?.raw).trim();
  const colTitle = safeStr(sheet.columns?.[String(colIdx)]?.title).trim();
  return [colTitle, rawTop].find(Boolean) || '';
 };

 const evalRangeUnits = (targetSid, addr) => {
  const targetSheet = doc.sheets?.[targetSid];
  const pr = parseRangeRef(addr, targetSheet?.name);
  if (!pr || !targetSheet) return [];
  const items = [];
  for (const pos of expandRange(pr.start, pr.end, 300)) {
   const c = targetSheet.cells?.[pos.key];
   if (!c || c.redacted || !safeStr(c.raw).trim()) continue;
   const u = targetSid === sheetId ? resolveCellUnit(pos.key) : extractUnitFromRaw(c.raw, targetSheet.columns?.[String(pos.col)] || {}, '');
   items.push(u);
  }
  return items;
 };

 const combineArgListUnits = (argUnits, fnUpper) => {
  if (!argUnits.length) return {unit: {}, warn: null};
  let acc = {};
  let warn = null;
  for (const item of argUnits) {
   const chk = checkAdditiveUnits(acc, item);
   if (!chk.ok && !warn) warn = {code: chk.code, message: chk.message};
   acc = chk.unit;
  }
  if (['COUNT', 'ANTAL', 'COUNTA', 'ANTALV', 'MATCH', 'PASSA'].includes(fnUpper)) {
   return {unit: {st: 1}, warn: null};
  }
  if (['CHANS', 'PROB', 'RISK'].includes(fnUpper)) {
   return {unit: {'%': 1}, warn: null};
  }
  return {unit: acc, warn};
 };

 const evalExprUnit = (tokens, curKey) => {
  let pos = 0;
  let cellWarn = null;
  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++] || null;
  const recordWarn = w => {
   if (w && !cellWarn) cellWarn = w;
  };

  function parseCmp() {
   let left = parseAddSub();
   while (peek()?.type === 'op' && ['<=', '>=', '<>', '!=', '==', '=', '<', '>'].includes(peek().value)) {
    consume();
    const right = parseAddSub();
    const chk = checkAdditiveUnits(left, right);
    if (!chk.ok) recordWarn({code: chk.code, message: chk.message});
    left = {};
   }
   return left;
  }

  function parseAddSub() {
   let left = parseMulDiv();
   while (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
    consume();
    const right = parseMulDiv();
    const chk = checkAdditiveUnits(left, right);
    if (!chk.ok) recordWarn({code: chk.code, message: chk.message});
    left = chk.unit;
   }
   return left;
  }

  function parseMulDiv() {
   let left = parseUnary();
   while (peek()?.type === 'op' && (peek().value === '*' || peek().value === '/')) {
    const op = consume().value;
    const right = parseUnary();
    left = op === '*' ? multiplyUnits(left, right) : divideUnits(left, right);
   }
   return left;
  }

  function parseUnary() {
   if (peek()?.type === 'op' && (peek().value === '+' || peek().value === '-')) {
    consume();
    return parseUnary();
   }
   return parsePrimary();
  }

  function parsePrimary() {
   const tok = consume();
   if (!tok) return {};
   if (tok.type === 'lparen') {
    const inner = parseCmp();
    if (peek()?.type === 'rparen') consume();
    return inner;
   }
   if (tok.type === 'number') {
    return tok.isPercent ? {'%': 1} : {};
   }
   if (tok.type === 'func') {
    const fnName = String(tok.value || '').toUpperCase();
    if (peek()?.type === 'lparen') consume();
    const argsUnits = [];
    if (peek() && peek().type !== 'rparen') {
     while (peek()) {
      // Kolla om argumentet är ett ensamt intervall (t.ex. B2:B6)
      const savePos = pos;
      if (peek()?.type === 'ref' && peek().value.includes(':')) {
       const refTok = consume();
       if (!peek() || peek().type === 'sep' || peek().type === 'rparen') {
        const bang = refTok.value.lastIndexOf('!');
        const targetSid = bang > 0 ? resolveSheetIdByName(refTok.value.slice(0, bang)) : sheetId;
        const addr = bang > 0 ? refTok.value.slice(bang + 1) : refTok.value;
        for (const u of evalRangeUnits(targetSid, addr)) argsUnits.push(u);
       } else {
        pos = savePos;
        argsUnits.push(parseCmp());
       }
      } else {
       argsUnits.push(parseCmp());
      }
      if (peek()?.type === 'sep') {
       consume();
       continue;
      }
      break;
     }
    }
    if (peek()?.type === 'rparen') consume();

    if (fnName === 'IF' || fnName === 'OM') {
     const branchUnits = argsUnits.slice(1).filter(u => !isEmptyUnit(u));
     if (branchUnits.length >= 2) {
      const chk = checkAdditiveUnits(branchUnits[0], branchUnits[1]);
      if (!chk.ok) recordWarn({code: chk.code, message: chk.message});
      return chk.unit;
     }
     return branchUnits[0] || {};
    }
    if (fnName === 'P10' || fnName === 'P50' || fnName === 'P90' || fnName === 'PERCENTIL' || fnName === 'PERCENTILE') {
     return argsUnits[0] || {};
    }
    if (['SUM', 'SUMMA', 'AVERAGE', 'MEDEL', 'MIN', 'MAX', 'MEDIAN', 'COUNT', 'ANTAL', 'COUNTA', 'ANTALV', 'CHANS', 'PROB', 'RISK'].includes(fnName)) {
     const combined = combineArgListUnits(argsUnits, fnName);
     if (combined.warn) recordWarn(combined.warn);
     return combined.unit;
    }
    return argsUnits[0] || {};
   }
   if (tok.type === 'ref') {
    const bang = tok.value.lastIndexOf('!');
    const targetSid = bang > 0 ? resolveSheetIdByName(tok.value.slice(0, bang)) : sheetId;
    const addr = bang > 0 ? tok.value.slice(bang + 1) : tok.value;
    const pr = parseRangeRef(addr);
    if (!pr || !targetSid) return {};
    if (pr.start.key === pr.end.key) {
     if (targetSid === sheetId && pr.start.key === curKey) return {};
     return targetSid === sheetId ? resolveCellUnit(pr.start.key) : {};
    }
    return evalRangeUnits(targetSid, addr)[0] || {};
   }
   return {};
  }

  const unit = parseCmp();
  return {unit, warning: cellWarn};
 };

 const resolveSheetIdByName = rawName => {
  const clean = safeStr(rawName).replace(/^'|'$/g, '').replace(/''/g, "'").trim().toLowerCase();
  for (const [id, sh] of Object.entries(doc.sheets || {})) {
   if (id.toLowerCase() === clean || safeStr(sh?.name).trim().toLowerCase() === clean) return id;
  }
  return sheetId;
 };

 const resolveCellUnit = rawKey => {
  const p = parseCellKey(rawKey);
  if (!p) return {};
  const canon = p.key;
  if (memo.has(canon)) return memo.get(canon).unit;
  const cell = sheet.cells?.[canon];
  if (!cell || cell.redacted) {
   const empty = {unit: {}, warning: null};
   memo.set(canon, empty);
   return empty.unit;
  }
  const raw = safeStr(cell.raw).trim();
  const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
  if (!raw || p.row < frozenRows) {
   const empty = {unit: {}, warning: null};
   memo.set(canon, empty);
   return empty.unit;
  }
  if (!raw.startsWith('=')) {
   const u = extractUnitFromRaw(raw, sheet.columns?.[String(p.col)] || {}, headerForCol(p.col));
   memo.set(canon, {unit: u, warning: null});
   return u;
  }
  if (visiting.has(canon)) return {};
  visiting.add(canon);
  try {
   const tokens = tokenizeFormula(raw.slice(1));
   const res = evalExprUnit(tokens, canon);
   memo.set(canon, res);
   return res.unit;
  } catch {
   memo.set(canon, {unit: {}, warning: null});
   return {};
  } finally {
   visiting.delete(canon);
  }
 };

 let unitCellCount = 0;
 const sortedKeys = Object.keys(sheet.cells).sort((a, b) => {
  const pa = parseCellKey(a);
  const pb = parseCellKey(b);
  if (!pa || !pb) return a.localeCompare(b);
  return pa.row - pb.row || pa.col - pb.col;
 });

 for (const rawKey of sortedKeys) {
  const p = parseCellKey(rawKey);
  if (!p) continue;
  const cell = sheet.cells[rawKey];
  if (!cell || cell.redacted || !safeStr(cell.raw).trim()) continue;
  resolveCellUnit(p.key);
  const res = memo.get(p.key) || {unit: {}, warning: null};
  const label = formatUnitLabel(res.unit);
  if (label) unitCellCount += 1;
  if (label || res.warning) {
   byCell[p.key] = {
    key: p.key,
    unit: res.unit,
    label,
    ...(res.warning ? {warning: res.warning} : {})
   };
  }
  if (res.warning) {
   warnings.push({
    key: p.key,
    code: res.warning.code,
    message: res.warning.message
   });
  }
 }

 return {
  byCell,
  warnings,
  summary: {
   unitCellCount,
   warningCount: warnings.length
  }
 };
}
