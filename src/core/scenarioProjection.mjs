// Gemensam scenario-projektion & write-safe scenario-sammanslagning för Zero-Leak (`T-1934` / `T-1937`).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden (0 `any`).

import {parseCellKey} from '../ark/formulaRanges.mjs';

function canonCellRef(rawKey) {
 const s = String(rawKey ?? '').trim();
 return parseCellKey(s)?.key || s.toUpperCase();
}

/**
 * Löser upp vilket blad och vilken cellnyckel en toppnivå-override avser:
 * 1) explicit `Sheet!Cell`-prefix, 2) `scenario.sheetId`, 3) enda bladet som fallback.
 * @template T
 * @param {string} rawKey
 * @param {Record<string, unknown> | null | undefined} scenario
 * @param {Record<string, T>} sheetMap
 * @returns {{ entry: T, cellRef: string } | null}
 */
export function resolveScenarioOverrideTarget(rawKey, scenario, sheetMap) {
 const keyStr = String(rawKey ?? '');
 const bang = keyStr.indexOf('!');
 if (bang > 0) {
  const rawPrefix = keyStr.slice(0, bang).trim();
  const cleanPrefix = rawPrefix.replace(/^['"]|['"]$/g, '');
  const entry = sheetMap[rawPrefix] || sheetMap[cleanPrefix];
  if (entry) return {entry, cellRef: keyStr.slice(bang + 1)};
 }
 const scSheetId = typeof scenario?.sheetId === 'string' || typeof scenario?.sheetId === 'number' ? String(scenario.sheetId) : '';
 if (scSheetId && sheetMap[scSheetId]) {
  return {entry: sheetMap[scSheetId], cellRef: keyStr};
 }
 const distinct = [...new Set(Object.values(sheetMap || {}))];
 if (distinct.length === 1) {
  return {entry: distinct[0], cellRef: keyStr};
 }
 return null;
}

/** Strippar dolda/redacted cellkoordinater ur toppnivå-scenarios vid läsprojektion. */
export function scrubTopLevelScenarios(scenarios, sheetChecks) {
 if (!scenarios || typeof scenarios !== 'object') return scenarios;
 const scrubScenario = sc => {
  if (!sc || typeof sc !== 'object') return sc;
  const copy = structuredClone(sc);
  if (copy.sheetValues && typeof copy.sheetValues === 'object' && !Array.isArray(copy.sheetValues)) {
   const nextSheetValues = {};
   for (const [sid, vals] of Object.entries(copy.sheetValues)) {
    const check = sheetChecks[sid];
    if (!check || !vals || typeof vals !== 'object') {
     nextSheetValues[sid] = vals;
     continue;
    }
    const filtered = {};
    for (const [k, v] of Object.entries(vals)) if (check.isAllowedKey(k)) filtered[k] = v;
    nextSheetValues[sid] = filtered;
   }
   copy.sheetValues = nextSheetValues;
  }
  if (copy.overrides && typeof copy.overrides === 'object' && !Array.isArray(copy.overrides)) {
   const nextOverrides = {};
   for (const [k, v] of Object.entries(copy.overrides)) {
    const target = resolveScenarioOverrideTarget(k, copy, sheetChecks);
    if (!target || target.entry.isAllowedKey(target.cellRef)) nextOverrides[k] = v;
   }
   copy.overrides = nextOverrides;
  }
  return copy;
 };
 if (Array.isArray(scenarios)) return scenarios.map(scrubScenario);
 const out = {};
 for (const [id, sc] of Object.entries(scenarios)) out[id] = scrubScenario(sc);
 return out;
}

function findMatchingScenarioKey(scenarios, fallbackKey, id) {
 const isArray = Array.isArray(scenarios);
 if ((typeof id === 'string' && id !== '') || typeof id === 'number') {
  const entries = isArray ? scenarios.map((sc, i) => [i, sc]) : Object.entries(scenarios);
  for (const [k, sc] of entries) {
   if (sc && typeof sc === 'object' && sc.id === id) return k;
  }
  return null;
 }
 const candidate = scenarios?.[fallbackKey];
 if (candidate && typeof candidate === 'object' && candidate.id === undefined) return fallbackKey;
 return null;
}

function findCaseMatchingKey(obj, targetKey) {
 if (!obj || typeof obj !== 'object') return null;
 if (Object.prototype.hasOwnProperty.call(obj, targetKey)) return targetKey;
 const canonTarget = canonCellRef(targetKey);
 for (const k of Object.keys(obj)) {
  if (canonCellRef(k) === canonTarget) return k;
 }
 return null;
}

function scenarioHasHiddenCoords(scenario, restrictedBySheet) {
 if (!scenario || typeof scenario !== 'object') return false;
 if (scenario.sheetValues && typeof scenario.sheetValues === 'object' && !Array.isArray(scenario.sheetValues)) {
  for (const [sid, vals] of Object.entries(scenario.sheetValues)) {
   const isHidden = restrictedBySheet[sid];
   if (!isHidden || !vals || typeof vals !== 'object') continue;
   for (const k of Object.keys(vals)) {
    if (isHidden(k)) return true;
   }
  }
 }
 if (scenario.overrides && typeof scenario.overrides === 'object' && !Array.isArray(scenario.overrides)) {
  for (const ok of Object.keys(scenario.overrides)) {
   const target = resolveScenarioOverrideTarget(ok, scenario, restrictedBySheet);
   if (target && target.entry(target.cellRef)) return true;
  }
 }
 return false;
}

/** Write-safe sammanslagning av toppnivå-scenarios vid sparning (`0 bytes` läcka / tamper-skydd). */
export function mergeTopLevelScenariosSafe(curScenarios, incScenarios, restrictedBySheet, counters) {
 const curIsArray = Array.isArray(curScenarios);
 const incIsArray = Array.isArray(incScenarios);
 const out = incIsArray ? [] : {};
 const incEntries = incIsArray ? incScenarios.map((sc, i) => [i, sc]) : Object.entries(incScenarios || {});

 for (const [incKey, rawIncSc] of incEntries) {
  if (!rawIncSc || typeof rawIncSc !== 'object') {
   if (incIsArray) out.push(rawIncSc);
   else out[incKey] = rawIncSc;
   continue;
  }
  const incSc = structuredClone(rawIncSc);
  const curMatchKey = findMatchingScenarioKey(curScenarios, incKey, incSc.id);
  const curSc = curMatchKey !== null && curScenarios[curMatchKey] && typeof curScenarios[curMatchKey] === 'object' ? curScenarios[curMatchKey] : {};

  if (incSc.sheetValues && typeof incSc.sheetValues === 'object' && !Array.isArray(incSc.sheetValues)) {
   const curSheetValues = curSc.sheetValues && typeof curSc.sheetValues === 'object' ? curSc.sheetValues : {};
   for (const [sid, incVals] of Object.entries(incSc.sheetValues)) {
    const isHidden = restrictedBySheet[sid];
    if (!isHidden || !incVals || typeof incVals !== 'object') continue;
    const curVals = curSheetValues[sid] && typeof curSheetValues[sid] === 'object' ? curSheetValues[sid] : {};
    for (const k of Object.keys(incVals)) {
     if (!findCaseMatchingKey(curVals, k) && isHidden(k)) {
      delete incVals[k];
      counters.rejected += 1;
     }
    }
   }
  }

  if (incSc.overrides && typeof incSc.overrides === 'object' && !Array.isArray(incSc.overrides)) {
   const curOvr = curSc.overrides && typeof curSc.overrides === 'object' ? curSc.overrides : {};
   const contextSc = {...curSc, ...incSc};
   for (const ok of Object.keys(incSc.overrides)) {
    if (findCaseMatchingKey(curOvr, ok)) continue;
    const target = resolveScenarioOverrideTarget(ok, contextSc, restrictedBySheet);
    if (target && target.entry(target.cellRef)) {
     delete incSc.overrides[ok];
     counters.rejected += 1;
    }
   }
  }

  if (incIsArray) out.push(incSc);
  else out[incKey] = incSc;
 }

 const curEntries = curIsArray ? curScenarios.map((sc, i) => [i, sc]) : Object.entries(curScenarios || {});
 for (const [curKey, cSc] of curEntries) {
  if (!cSc || typeof cSc !== 'object') continue;
  const targetKey = findMatchingScenarioKey(out, curKey, cSc.id);
  if (targetKey === null) {
   if (scenarioHasHiddenCoords(cSc, restrictedBySheet)) {
    counters.preserved += 1;
    const clone = structuredClone(cSc);
    if (Array.isArray(out)) out.push(clone);
    else if (!Object.prototype.hasOwnProperty.call(out, curKey)) out[curKey] = clone;
    else {
     const fallbackId = String(cSc.id || curKey || `preserved_${Object.keys(out).length}`);
     out[fallbackId] = clone;
    }
   }
   continue;
  }

  const target = out[targetKey];
  if (!target || typeof target !== 'object') continue;

  if (cSc.sheetValues && typeof cSc.sheetValues === 'object' && !Array.isArray(cSc.sheetValues)) {
   const mergedSheetValues = target.sheetValues && typeof target.sheetValues === 'object' ? {...target.sheetValues} : {};
   let touchedSheetValues = false;
   for (const [sid, curVals] of Object.entries(cSc.sheetValues)) {
    const isHidden = restrictedBySheet[sid];
    if (!isHidden || !curVals || typeof curVals !== 'object') continue;
    const mergedVals = mergedSheetValues[sid] && typeof mergedSheetValues[sid] === 'object' ? {...mergedSheetValues[sid]} : {};
    let restoredAny = false;
    for (const [k, v] of Object.entries(curVals)) {
     if (!isHidden(k)) continue;
     const existingKey = findCaseMatchingKey(mergedVals, k);
     if (!existingKey) {
      mergedVals[k] = structuredClone(v);
      restoredAny = true;
      counters.preserved += 1;
     } else if (JSON.stringify(mergedVals[existingKey] ?? null) !== JSON.stringify(v ?? null)) {
      delete mergedVals[existingKey];
      mergedVals[k] = structuredClone(v);
      restoredAny = true;
      counters.rejected += 1;
     }
    }
    if (restoredAny || Object.prototype.hasOwnProperty.call(mergedSheetValues, sid)) {
     mergedSheetValues[sid] = mergedVals;
     touchedSheetValues = true;
    }
   }
   if (touchedSheetValues) target.sheetValues = mergedSheetValues;
  }

  if (cSc.overrides && typeof cSc.overrides === 'object' && !Array.isArray(cSc.overrides)) {
   const mergedOvr = target.overrides && typeof target.overrides === 'object' ? {...target.overrides} : {};
   let restoredAny = false;
   for (const [ok, ov] of Object.entries(cSc.overrides)) {
    const ovTarget = resolveScenarioOverrideTarget(ok, cSc, restrictedBySheet);
    if (!ovTarget || !ovTarget.entry(ovTarget.cellRef)) continue;
    const existingKey = findCaseMatchingKey(mergedOvr, ok);
    if (!existingKey) {
     mergedOvr[ok] = structuredClone(ov);
     restoredAny = true;
     counters.preserved += 1;
    } else if (JSON.stringify(mergedOvr[existingKey] ?? null) !== JSON.stringify(ov ?? null)) {
     delete mergedOvr[existingKey];
     mergedOvr[ok] = structuredClone(ov);
     restoredAny = true;
     counters.rejected += 1;
    }
   }
   if (restoredAny || Object.prototype.hasOwnProperty.call(target, 'overrides')) {
    target.overrides = mergedOvr;
   }
  }
 }
 return out;
}

/** Samlar dolda cellkoordinater per blad och skyddar `editLog`/`proposals`/`ruleTemplates`/`scenarios` vid rumssparande. */
export function mergeTopLevelArkSecurityState(cur, next, principalId, opts, prepareSheetFn, counters) {
 const restrictedBySheet = {};
 let hasRestricted = false;
 for (const [sid, curSheet] of Object.entries(cur.sheets || {})) {
  if (!curSheet || typeof curSheet !== 'object') continue;
  const prep = prepareSheetFn({sheets: {[sid]: curSheet}}, sid, principalId, curSheet.cellSecurity || {}, opts);
  const sheetHasRules =
   prep.hiddenColumns.size > 0 ||
   prep.hiddenRows.size > 0 ||
   Object.values(prep.effectiveCellSecurity || {}).some(r => r?.rules?.some(x => x.effect === 'DENY')) ||
   Boolean(
    opts?.audienceView &&
     (Object.keys(curSheet.cellSecurity || {}).length > 0 ||
      Object.keys(curSheet.columnSecurity || {}).length > 0 ||
      Object.keys(curSheet.rowSecurity || {}).length > 0)
   );
  if (sheetHasRules) hasRestricted = true;
  const isHidden = rawKey => {
   const parsed = parseCellKey(rawKey);
   const canon = parsed?.key || String(rawKey).toUpperCase();
   const hiddenBySec = prep.effectiveCellSecurity[canon] && prep.effectiveCellSecurity[canon].rules?.some(r => r.effect === 'DENY');
   return Boolean(hiddenBySec || (parsed && (prep.hiddenColumns.has(parsed.col) || prep.hiddenRows.has(parsed.row))));
  };
  restrictedBySheet[sid] = isHidden;
  if (curSheet.id && curSheet.id !== sid) restrictedBySheet[curSheet.id] = isHidden;
 }
 if (hasRestricted) {
  for (const topField of ['editLog', 'proposals', 'ruleTemplates']) {
   if (Object.prototype.hasOwnProperty.call(cur, topField)) {
    if (JSON.stringify(next[topField] ?? null) !== JSON.stringify(cur[topField] ?? null)) counters.preserved += 1;
    next[topField] = structuredClone(cur[topField]);
   } else if (Object.prototype.hasOwnProperty.call(next, topField)) {
    delete next[topField];
    counters.rejected += 1;
   }
  }
 }
 if (cur.scenarios && typeof cur.scenarios === 'object') {
  const incSc = next.scenarios && typeof next.scenarios === 'object' ? next.scenarios : cur.scenarios;
  next.scenarios = mergeTopLevelScenariosSafe(cur.scenarios, incSc, restrictedBySheet, counters);
 } else if (hasRestricted && next.scenarios && typeof next.scenarios === 'object') {
  next.scenarios = mergeTopLevelScenariosSafe({}, next.scenarios, restrictedBySheet, counters);
 }
}
