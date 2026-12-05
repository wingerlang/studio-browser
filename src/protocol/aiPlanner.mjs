// Concept AI Planner: bygger deterministiska eller modell-genererade op-planer
// ovanpå ToolManifest + Concept Graph + Ark Målsök/Scenarier med obligatorisk dryRun & riskbedömning.
// Ren ESM utan Node-beroenden.

import {solveGoalSeek} from '../ark/goalSeek.mjs';
import {buildProposalRecord, computeProposalSemanticDiff} from '../ark/assertions.mjs';
import {applyArkOp} from '../ark/model.mjs';
import {getToolManifest, resolveToolName, summarizeDocument} from './registry.mjs';

function fold(s) {
 return String(s || '')
  .trim()
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Bedömer risken för en föreslagen op-plan via ToolManifest (destruktiva ops eller publik exponering).
 */
export function assessPlanRisk(tool, ops = [], {accessPatch = null} = {}) {
 const canonical = resolveToolName(tool);
 const manifest = getToolManifest(canonical);
 const warnings = [];
 let destructiveCount = 0;
 let undeclaredCount = 0;
 const declaredOps = manifest?.ops || {};
 const enforceDeclared = Object.keys(declaredOps).length > 0;

 for (const op of Array.isArray(ops) ? ops : []) {
  if (!op || typeof op.type !== 'string') continue;
  const meta = declaredOps[op.type];
  if (enforceDeclared && !meta) {
   undeclaredCount += 1;
   warnings.push(`Odeklarerad operation blockerad: ${op.type}`);
  } else if (meta?.risk === 'destructive') {
   destructiveCount += 1;
   warnings.push(`Destruktiv operation: ${op.type}`);
  }
  if (op.visibility === 'public-approved' || op.patch?.visibility === 'public-approved') {
   warnings.push(`Publik exponering via ${op.type}`);
  }
 }

 const publicChange = accessPatch?.mode === 'public' || warnings.some(w => w.startsWith('Publik exponering'));

 return {
  destructiveCount,
  undeclaredCount,
  publicChange,
  warnings,
  requiresConfirmation: destructiveCount > 0 || undeclaredCount > 0 || publicChange
 };
}

function findMatchingRange(catalog, docPart, rangePart) {
 const ranges = Array.isArray(catalog?.ranges) ? catalog.ranges : [];
 const dFold = fold(docPart);
 const rFold = fold(rangePart);
 return (
  ranges.find(
   r =>
    (fold(r.docTitle) === dFold || fold(r.docId) === dFold || fold(r.docTitle).includes(dFold)) && (fold(r.rangeName) === rFold || fold(r.rangeId) === rFold)
  ) || null
 );
}

function buildGraphAwareDeckSlide(prompt, catalog = {}) {
 const raw = String(prompt || '').trim();
 const bullets = [];

 // 1. @offices.<Stad> eller @offices
 for (const m of raw.matchAll(/@offices(?:\.([A-Za-zÅÄÖåäö0-9_-]+))?/gi)) {
  const city = m[1];
  if (city) {
   bullets.push(`- Medarbetare ${city}: {{count(@offices.${city}.people)}} st`);
  } else {
   bullets.push(`- Antal kontor: {{count(@offices)}} st`);
  }
 }

 // 2. Ark@doc@range (+ eventuell "ledig/lediga"-filtrering)
 for (const m of raw.matchAll(/Ark@([^\s@!|{}()[\],;"]+)@([^\s@!|{}()[\],;"]+)/gi)) {
  const docPart = m[1];
  const rangePart = m[2];
  const hit = findMatchingRange(catalog, docPart, rangePart);
  const stableRef = hit?.insertText || `Ark@${docPart}@${rangePart}`;
  const wantsAvailable = /\bledig(?:a|t)?\b/i.test(raw);
  const expr = wantsAvailable ? `{{count(filter(${stableRef}, status="Ledig"))}}` : `{{count(${stableRef})}}`;
  const label = wantsAvailable ? `Lediga ${rangePart}` : `${docPart} · ${rangePart}`;
  bullets.push(`- ${label}: ${expr}`);
 }

 // 3. @konst.<key>
 for (const m of raw.matchAll(/@konst\.([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/gi)) {
  bullets.push(`- @konst.${m[1]}: {{@konst.${m[1]}}}`);
 }

 // 4. Todo på @person (t.ex. "todo på @Roger" / "uppgift till @Roger: ...")
 const todoMatches = [
  ...raw.matchAll(/(?:todo|uppgift|action|att\s+göra)\s+(?:på|till|åt|for|to)?\s*(@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)(?::\s*([^.;\n]+))?/gi)
 ];
 if (todoMatches.length) {
  for (const tm of todoMatches) {
   const mention = tm[1];
   const detail = tm[2]?.trim() || 'Följ upp punkt';
   bullets.push(`- TODO ${mention}: ${detail}`);
  }
 } else {
  // Generella @person-omnämnanden (ej @offices/@konst/Ark@)
  for (const pm of raw.matchAll(/(^|[^A-Za-z0-9ÅÄÖåäö_.])@([A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*)/g)) {
   const handle = pm[2];
   if (/^(?:offices|kontor|konst)\b/i.test(handle)) continue;
   bullets.push(`- Ansvarig: @${handle}`);
  }
 }

 const body = bullets.length ? bullets.join('\n') : `- ${raw.replace(/^(?:bygg|skapa|gör)\s+(?:en\s+)?slide\s*(?:med|om)?\s*/i, '').trim() || raw}`;
 const titleCandidate = raw
  .replace(/^(?:bygg|skapa|gör|lägga?\s+till)\s+(?:en\s+)?slide\s*(?:med|om)?\s*/i, '')
  .split(/[,.\n]/)[0]
  .replace(/\[\[ref:[^\]]+\]\]/g, '')
  .trim()
  .slice(0, 64);
 const title = titleCandidate ? titleCandidate.charAt(0).toUpperCase() + titleCandidate.slice(1) : 'Översikt';

 return {
  summary: `Lägg till slide "${title}" med ${bullets.length || 1} live-rader`,
  ops: [{type: 'slide.add', title, layout: 'bullets', body}]
 };
}

function compileHeuristicOps({tool, doc, prompt, focusId = null, catalog = {}}) {
 const text = String(prompt || '').trim();
 if (!text) return {ok: false, error: 'Skriv en instruktion.'};

 if (tool === 'deck') {
  const delMatch = text.match(/^(?:ta bort|radera|delete)\s+(?:sliden?|slide)\s*([^\s]*)/i);
  if (delMatch) {
   const targetSlide = (doc.slides || []).find(s => s.id === delMatch[1]) || doc.slides?.[doc.slides.length - 1];
   if (!targetSlide) return {ok: false, error: 'Ingen slide att ta bort.'};
   return {
    ok: true,
    summary: `Ta bort slide "${targetSlide.title || targetSlide.id}"`,
    ops: [{type: 'slide.delete', slideId: targetSlide.id}]
   };
  }
  const activeSlide = (doc.slides || []).find(s => s.id === (focusId || doc.activeSlideId)) || doc.slides?.[0] || null;
  const titleUpdateMatch = text.match(/^(?:uppdatera|ändra|byt)\s+(?:rubrik(?:en)?|titel(?:n)?)\s+(?:till|:)\s*(.+)$/i);
  if (titleUpdateMatch && activeSlide) {
   const nextTitle = titleUpdateMatch[1].trim().replace(/^["']|["']$/g, '');
   return {
    ok: true,
    summary: `Uppdatera rubrik på slide "${activeSlide.title || activeSlide.id}"`,
    ops: [{type: 'slide.update', slideId: activeSlide.id, patch: {title: nextTitle}}]
   };
  }
  const built = buildGraphAwareDeckSlide(text, catalog);
  return {ok: true, ...built};
 }

 if (tool === 'ark') {
  const gsMatch = text.match(/målsök\s+([A-Za-z]{1,3}\d+)\s+(?:till|=)\s+([^\s]+)\s+(?:genom|via|med)\s+([A-Za-z]{1,3}\d+)/i);
  if (gsMatch) {
   const solved = solveGoalSeek(doc, {
    sheetId: doc.activeSheetId,
    targetKey: gsMatch[1].toUpperCase(),
    targetValue: gsMatch[2],
    byKey: gsMatch[3].toUpperCase()
   });
   if (!solved.ok) return {ok: false, error: solved.error || 'Målsökning hittade ingen lösning.'};
   return {
    ok: true,
    summary: `Målsök ${solved.targetKey} = ${solved.targetValue} via ${solved.byKey} (${solved.originalInput} → ${solved.solvedInput})`,
    ops: [solved.op]
   };
  }
  const scSave = text.match(/^(?:spara|skapa)\s+scenario\s+["']?([^"'\n]+?)["']?(?:\s+(publik|intern))?$/i);
  if (scSave) {
   const vis = scSave[2]?.toLowerCase() === 'publik' ? 'public-approved' : 'org';
   return {
    ok: true,
    summary: `Spara scenario "${scSave[1].trim()}"`,
    ops: [{type: 'scenario:save', name: scSave[1].trim(), sheetId: doc.activeSheetId, visibility: vis}]
   };
  }
  const scApply = text.match(/^(?:växla|byt|aktivera)\s+(?:till\s+)?scenario\s+["']?([^"'\n]+)["']?$/i);
  if (scApply) {
   const targetName = scApply[1].trim();
   const hit = Object.values(doc.scenarios || {}).find(s => fold(s?.name) === fold(targetName) || s?.id === targetName);
   return {
    ok: true,
    summary: `Växla till scenario "${hit?.name || targetName}"`,
    ops: [{type: 'scenario:apply', id: hit?.id || targetName, name: targetName}]
   };
  }
  if (/^(?:ta bort|radera)\s+blad/i.test(text)) {
   return {
    ok: true,
    summary: `Ta bort aktivt blad ${doc.activeSheetId}`,
    ops: [{type: 'sheet:delete', sheetId: doc.activeSheetId}]
   };
  }
  const setMatch = text.match(/(?:sätt|ändra|skriv)\s+([A-Za-z]{1,3}\d+)\s+(?:till|=)\s+(.+)/i);
  if (setMatch) {
   return {
    ok: true,
    summary: `Sätt ${setMatch[1].toUpperCase()} = ${setMatch[2].trim()}`,
    ops: [{type: 'cell:set', sheetId: doc.activeSheetId, key: setMatch[1].toUpperCase(), raw: setMatch[2].trim()}]
   };
  }
  const wMatch = text.match(/skapa\s+(?:reglage|slider|kpi)\s+(?:för\s+)?([A-Za-z]{1,3}\d+)/i);
  if (wMatch) {
   const key = wMatch[1].toUpperCase();
   const rawCell = doc.sheets?.[doc.activeSheetId]?.cells?.[key]?.raw || '';
   const kind = rawCell.startsWith('=') ? 'kpi' : 'slider';
   return {
    ok: true,
    summary: `Skapa ${kind} för cell ${key}`,
    ops: [{type: 'widget:upsert', kind, title: key, sheetId: doc.activeSheetId, cellKey: key, visibility: 'org'}]
   };
  }
  const assertMatch = text.match(/^(?:kontrollera(?:\s+att)?|assert)\s+([^;]+?)(?:;\s*(.+))?$/i);
  if (assertMatch) {
   const cond = assertMatch[1].trim().replace(/^=/, '');
   const msg = (assertMatch[2] || `Kontroll bruten: ${cond}`).trim().replace(/^["']|["']$/g, '');
   const sheet = doc.sheets?.[doc.activeSheetId];
   let nextRow = 0;
   for (const ck of Object.keys(sheet?.cells || {})) {
    const m = ck.match(/^[A-Z]+(\d+)$/);
    if (m) nextRow = Math.max(nextRow, Number(m[1]));
   }
   const targetKey = `A${nextRow + 1}`;
   return {
    ok: true,
    summary: `Lägg till modellkontroll i ${targetKey}: =KONTROLL(${cond}; "${msg}")`,
    ops: [{type: 'cell:set', sheetId: doc.activeSheetId, key: targetKey, raw: `=KONTROLL(${cond}; "${msg}")`}]
   };
  }
  return {ok: false, error: 'Kunde inte tolka Ark-instruktionen. Prova "Målsök B5 till 60000 genom B2" eller "Spara scenario Optimistisk".'};
 }

 if (tool === 'notes') {
  const pageId = doc.activePageId || Object.keys(doc.pages || {})[0];
  if (!pageId) return {ok: false, error: 'Ingen anteckningssida hittades.'};
  if (/^(?:ta bort|radera)\s+sida/i.test(text)) {
   return {ok: true, summary: `Ta bort sida ${pageId}`, ops: [{type: 'page:delete', pageId}]};
  }
  const clean = text.replace(/^(?:lägg till|skapa|ny)\s+(?:en\s+)?(?:punkt|anteckning|block|todo|checklista)\s*:?\s*/i, '').trim() || text;
  if (/(?:checklista|todo)/i.test(text) && !/^@/.test(clean)) {
   return {
    ok: true,
    summary: `Lägg till checklista "${clean.slice(0, 48)}"`,
    ops: [{type: 'block:add', pageId, kind: 'checklist', items: [{id: `chk_${Date.now().toString(36)}`, text: clean, done: false}]}]
   };
  }
  return {
   ok: true,
   summary: `Lägg till textblock "${clean.slice(0, 48)}"`,
   ops: [{type: 'block:add', pageId, kind: 'paragraph', text: clean}]
  };
 }

 if (tool === 'whiteboard') {
  const delNote = text.match(/^(?:ta bort|radera)\s+lapp\s+([A-Za-z0-9_-]+)/i);
  if (delNote) {
   return {ok: true, summary: `Ta bort lapp ${delNote[1]}`, ops: [{type: 'note.delete', id: delNote[1]}]};
  }
  const clean = text.replace(/^(?:lägg till|skapa)\s+(?:en\s+)?lapp\s*(?:med)?\s*:?\s*/i, '').trim() || text;
  const noteId = `ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  return {
   ok: true,
   summary: `Skapa lapp "${clean.slice(0, 48)}"`,
   ops: [{type: 'note.create', id: noteId, x: 180, y: 160, text: clean}]
  };
 }

 if (tool === 'mindmap') {
  const clean = text.replace(/^(?:lägg till|skapa)\s+(?:en\s+)?(?:gren|nod)\s*:?\s*/i, '').trim() || text;
  return {
   ok: true,
   summary: `Lägg till gren "${clean.slice(0, 48)}"`,
   ops: [{type: 'node.add', id: `n_${Date.now().toString(36)}`, parentId: doc.rootId || 'root', text: clean}]
  };
 }

 if (tool === 'pulse') {
  const clean = text.replace(/^(?:lägg till|skapa|ställ|fråga)\s+(?:en\s+)?(?:fråga|puls)?\s*:?\s*/i, '').trim() || text;
  if (/^(?:ny\s+fråga|skapa\s+fråga|fråga:|omröstning)/i.test(text)) {
   return {
    ok: true,
    summary: `Lägg till fråga "${clean.slice(0, 48)}"`,
    ops: [{type: 'question.add', id: `q_${Date.now().toString(36)}`, kind: /omröstning/i.test(text) ? 'choice' : 'wordcloud', prompt: clean}]
   };
  }
  return {
   ok: true,
   summary: `Skicka svar "${clean.slice(0, 48)}"`,
   ops: [{type: 'response.submit', questionId: doc.activeQuestionId || 'q_1', value: clean}]
  };
 }

 return {ok: false, error: `AI-planering stöds inte för verktyget "${tool}" ännu.`};
}

/**
 * Planerar och torrkör en AI-prompt ovanpå ToolManifest + Concept Graph.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, catalog?: Record<string, unknown>, actor?: Record<string, unknown> | null, customPlanner?: ((ctx: Record<string, unknown>) => Promise<Record<string, any>> | Record<string, any>) | null }} [opts]
 */
export async function planConceptPrompt({tool = '', doc = {}, prompt = '', focusId = null, catalog = {}, actor = null, customPlanner = null} = {}) {
 const canonical = resolveToolName(tool);
 const manifest = getToolManifest(canonical);
 if (!manifest) return {ok: false, error: `Okänt Concept-verktyg: ${tool}`};
 const contextSummary = summarizeDocument(canonical, doc, {focusId});
 const schema = manifest.toJsonSchema();

 let planned = null;
 if (typeof customPlanner === 'function') {
  planned = await customPlanner({
   tool: canonical,
   doc,
   prompt,
   focusId,
   contextSummary,
   schema,
   catalog,
   actor
  });
 } else {
  planned = compileHeuristicOps({tool: canonical, doc, prompt, focusId, catalog});
 }

 if (!planned || !planned.ok) {
  return {ok: false, error: planned?.error || 'Kunde inte skapa en åtgärdsplan.'};
 }

 const ops = Array.isArray(planned.ops) ? planned.ops : [];
 const dryRun = manifest.dryRunBatch(doc, ops, actor || {id: 'ai', name: 'AI', role: 'admin'});
 const risk = assessPlanRisk(canonical, ops, {accessPatch: planned.accessPatch || null});

 return {
  ok: dryRun.ok,
  ...(dryRun.ok ? {} : {error: dryRun.error}),
  tool: canonical,
  summary: planned.summary || `Plan (${ops.length} ändringar)`,
  ...(planned.explanation ? {explanation: planned.explanation} : {}),
  ...(planned.model ? {model: planned.model} : {}),
  ops,
  nextState: dryRun.ok ? dryRun.state : null,
  dryRun: {
   ok: dryRun.ok,
   count: ops.length,
   ...(dryRun.error ? {error: dryRun.error} : {})
  },
  risk,
  requiresConfirmation: risk.requiresConfirmation,
  contextSummary: contextSummary.markdown
 };
}

/**
 * Paketerar en framtagen Ark-plan som en isolerad förslagsgren (`proposal:create`)
 * tillsammans med dess semantiska resultat- och kontrolldiff.
 * @param {Record<string, any>} doc
 * @param {{ ops?: any[], summary?: string }} plan
 * @param {{ id?: string, title?: string, source?: string, author?: Record<string, any> | null }} [opts]
 */
export function wrapArkPlanAsProposal(doc, plan = {}, opts = {}) {
 const ops = Array.isArray(plan?.ops) ? plan.ops : [];
 const rec = buildProposalRecord(doc, ops, {
  id: opts.id,
  title: opts.title || plan?.summary || 'AI-förslag',
  summary: plan?.summary || '',
  source: opts.source || 'ai',
  author: opts.author || {id: 'ai', name: 'Concept AI'}
 });
 const diff = computeProposalSemanticDiff(doc, rec, applyArkOp);
 return {
  proposal: rec,
  semanticDiff: diff,
  op: {
   type: 'proposal:create',
   id: rec.id,
   title: rec.title,
   summary: diff.headline || rec.summary,
   source: rec.source,
   author: rec.author,
   ops: rec.ops
  }
 };
}
