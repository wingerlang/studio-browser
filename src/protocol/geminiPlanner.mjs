// Gemini AI-planerare för Concept Platform (ren ESM utan Node-beroenden).
// Bygger strukturerade op-planer mot ToolManifest (särskilt Concept | Deck med fria block & layout)
// och reparerar automatiskt en gång om dryRunBatch avvisar en operation.

import {planConceptPrompt} from './aiPlanner.mjs';
import {getToolManifest} from './registry.mjs';

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const GEMINI_MODEL_PRESETS = [
 {id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Snabb)'},
 {id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Djupare design)'},
 {id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash'}
];

export const DECK_AI_PRESETS = [
 {
  id: 'concept-data-model',
  label: '✦ Concepts datamodell (4 kort)',
  description: 'Bygger en pedagogisk slide med 4 visuella kort som förklarar Node, RefNode, Zero-Leak och Single Execution Plane.',
  prompt:
   'Designa en pedagogisk, luftig och visuell slide om hur Concepts datamodell fungerar. Använd layout "title", tydlig rubrik + underrubrik, accent "#38bdf8", tom body, och 4 välplacerade fria kort (freeBlocks i 2x2-rutnät, bg "#0f172a"/"#142138", tydliga färger och korta exempel): (1) 01 · Konceptet är objektet (Node med Deck, Ark, Board & Notes som linser), (2) 02 · Länka, kopiera inte (RefNode, @konst.*, @stream.* och fryst snapshot), (3) 03 · Zero-Leak ner till atom (invisible/redacted, DENY vinner alltid, formel-taint & Audience View), (4) 04 · En motor: UI = CLI = AI (samma op.batch med 1-klicks Ctrl+Z). Skriv även korta, naturliga talaranteckningar.'
 },
 {
  id: 'polish-active',
  label: '✨ Polera & layouta aktiv slide',
  description: 'Skärper rubrik, rensar lång text och lyfter fram nyckelbudskap som tydliga visuella block.',
  prompt:
   'Polera och förbättra layouten på den aktiva sliden: skärp rubrik och underrubrik, korta ner texten så den blir lättläst på stor duk, balansera layout eller fria kort utan överlapp, och lägg till koncisa talaranteckningar.'
 },
 {
  id: 'split-compare',
  label: '⇄ 2-kolumners jämförelse',
  description: 'Strukturerar innehållet som en tydlig Före/Efter- eller Tvåspårs-slide.',
  prompt:
   'Gör om sliden till en tydlig 2-kolumners jämförelse (layout "split" med starka leftTitle/leftBody och rightTitle/rightBody samt uppdaterade talaranteckningar) utifrån slidens nuvarande ämne.'
 },
 {
  id: 'speaker-notes',
  label: '📝 Skriv talaranteckningar',
  description: 'Lägger till ett skarpt 60-sekunders talarmanus på den aktiva sliden utan att ändra designen.',
  prompt:
   'Behåll slidens visuella innehåll orört och skriv ett skarpt, engagerande talarmanus på svenska i notes-fältet (ca 45-60 sekunder, inkl. öppningsfras och övergång).'
 }
];

const MODEL_ID_RE = /^[A-Za-z0-9._-]{2,80}$/;

export function isValidGeminiModel(model) {
 return typeof model === 'string' && MODEL_ID_RE.test(model.trim());
}

/** Tolkar strikt JSON-svar från Gemini (tål eventuella markdown-kodblock). */
export function parseGeminiPlanJson(rawText) {
 const raw = String(rawText ?? '').trim();
 if (!raw) throw new Error('Gemini returnerade ett tomt svar.');
 const cleaned = raw
  .replace(/^```(?:json)?\s*/i, '')
  .replace(/\s*```$/i, '')
  .trim();
 let parsed = null;
 try {
  parsed = JSON.parse(cleaned);
 } catch {
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first >= 0 && last > first) {
   try {
    parsed = JSON.parse(cleaned.slice(first, last + 1));
   } catch {
    throw new Error('Kunde inte tolka Geminis svar som giltig JSON.');
   }
  } else {
   throw new Error('Kunde inte tolka Geminis svar som JSON.');
  }
 }
 if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
  throw new Error('Geminis JSON-svar saknar rot-objekt.');
 }
 const ops = Array.isArray(parsed.ops) ? parsed.ops : null;
 if (!ops || ops.length === 0) {
  throw new Error('Gemini föreslog inga giltiga operationer (ops).');
 }
 for (const op of ops) {
  if (!op || typeof op.type !== 'string' || !op.type) {
   throw new Error('En operation från Gemini saknar fältet "type".');
  }
 }
 return {
  summary: String(parsed.summary || `AI-plan (${ops.length} ändringar)`).trim(),
  explanation: typeof parsed.explanation === 'string' ? parsed.explanation.trim() : '',
  ops
 };
}

function summarizeCatalogSnippet(catalog = {}) {
 const lines = [];
 if (Array.isArray(catalog.constants) && catalog.constants.length) {
  lines.push(
   'Tillgängliga @konst.*: ' +
    catalog.constants
     .slice(0, 12)
     .map(c => `@konst.${c.key}`)
     .join(', ')
  );
 }
 if (Array.isArray(catalog.streams) && catalog.streams.length) {
  lines.push(
   'Tillgängliga @stream.*: ' +
    catalog.streams
     .slice(0, 10)
     .map(s => `@stream.${s.slug}`)
     .join(', ')
  );
 }
 return lines.join('\n');
}

/**
 * Bygger systeminstruktion och användarprompt för Gemini + Concept ToolManifest.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, contextSummary?: { markdown?: string } | null, schema?: { tool?: string, ops?: Record<string, any> } | null, catalog?: Record<string, unknown>, repairError?: string, previousRaw?: string }} [opts]
 */
export function buildConceptAiMessages({
 tool = '',
 doc = {},
 prompt = '',
 focusId = null,
 contextSummary = null,
 schema = null,
 catalog = {},
 repairError = '',
 previousRaw = ''
} = {}) {
 const resolvedSchema = schema || getToolManifest(tool)?.toJsonSchema() || {tool, ops: {}};
 const opsGuide = Object.entries(resolvedSchema.ops || {})
  .map(([name, spec]) => `- ${name} (${spec.risk}): ${spec.description} | params: ${JSON.stringify(spec.params)}`)
  .join('\n');

 const deckDesignRules =
  tool === 'deck'
   ? `
REGELVERK FÖR CONCEPT | DECK (16:9 scen 960x540):
- Befintlig aktiv slide har id "${focusId || doc?.activeSlideId || doc?.slides?.[0]?.id || ''}". När användaren vill förbättra/ändra nuvarande slide: använd slide.update / slide.addFreeBlock / slide.updateFreeBlock / slide.deleteFreeBlock på just det slideId:t (skapa inte en dubblett om inte användaren ber om en ny slide).
- Tillåtna layouts på slide: "title", "bullets", "split", "quote", "kpi-digest", "spotlight", "toc", "upcoming", "qa-live", "embed", "source-view".
- Om du bygger en visuell diagram-/kort-slide med fria block (freeBlocks):
  * Sätt layout: "title" och body: "" (tom sträng) på sliden så punktlistor aldrig krockar bakom korten, och lägg rubrik + kort underrubrik i slide.title / slide.subtitle.
  * Ta bort gamla freeBlocks som du ersätter med slide.deleteFreeBlock om några redan finns på sliden, eller uppdatera dem.
  * För nya kort med slide.addFreeBlock: { slideId, block: { kind: "text" | "heading" | "subheading" | "bullet" | "quote" | "badge", text, x, y, w, h, color, bg, align } }.
  * Koordinater: x är 0..92 (% av bredd), y är 0..90 (% av höjd), w är 110..900 (px på 960px scen), h är 60..760 (px på 540px scen).
  * Rekommenderat 2x2-kortrutnät under titel:
    - Kort 1 (uppe vänster): x: 4, y: 27, w: 428, h: 165
    - Kort 2 (uppe höger): x: 51, y: 27, w: 428, h: 165
    - Kort 3 (nere vänster): x: 4, y: 61, w: 428, h: 165
    - Kort 4 (nere höger): x: 51, y: 61, w: 428, h: 165
  * Färger ska vara giltiga hex-koder (#RRGGBB). Använd hög kontrast, t.ex. bg "#0f172a" eller "#142138", color "#f8fafc", accent "#38bdf8" / "#34d399" / "#f59e0b" / "#a855f7".
  * Max 24 freeBlocks per slide och håll texten kort och skannbar på projektor.`
   : '';

 const systemInstruction = `Du är Concept AI — en senior svensk presentationsdesigner och produktarkitekt för Concept Platform.
Du returnerar ENDAST strikt giltig JSON med exakt denna struktur (ingen markdown, inga förklaringar utanför JSON):
{
  "summary": "Kort svensk sammanfattning av ändringen (max 80 tecken)",
  "explanation": "1-2 meningar om varför layout/innehåll valdes",
  "ops": [ { "type": "...", ... } ]
}

TILLÅTNA OPERATIONER FÖR "${tool}":
${opsGuide}
${deckDesignRules}

VIKTIGT:
- Svara på samma språk som användarens instruktion (normalt svenska).
- Använd bara operationer och fältnamn som finns i listan ovan.
- Referera aldrig till hemliga nycklar och använd bara befintliga slideId/blockId från kontexten.`;

 const catalogSnippet = summarizeCatalogSnippet(catalog);
 const summaryMd = contextSummary?.markdown || JSON.stringify(doc, null, 2).slice(0, 4000);
 const repairSection = repairError
  ? `\n\nFÖREGÅENDE FÖRSLAG MISSLYCKADES VID TORRKÖRNING (dryRun):\nFel: ${repairError}\nFöregående JSON: ${String(previousRaw || '').slice(0, 2000)}\nRätta operationerna så att alla fält och ID:n validerar rent.`
  : '';

 const userPrompt = `DOKUMENTKONTEXT:
${summaryMd}
${catalogSnippet ? `\n${catalogSnippet}\n` : ''}
ANVÄNDARENS INSTRUKTION:
${String(prompt || '').trim()}${repairSection}`;

 return {systemInstruction, userPrompt};
}

function mapGeminiHttpError(status, bodyObj = null) {
 const errObj = bodyObj && typeof bodyObj.error === 'object' ? bodyObj.error : {};
 const rawStatus = typeof errObj.status === 'string' ? errObj.status : '';
 if (status === 401 || status === 403) {
  return new Error('Gemini API-nyckeln avvisades (kontrollera att nyckeln är giltig och har åtkomst).');
 }
 if (status === 404) {
  return new Error('Vald Gemini-modell hittades inte eller är inte tillgänglig för nyckeln.');
 }
 if (status === 429) {
  return new Error('Gemini API-kvoten eller anropsgränsen är nådd. Vänta en stund eller kontrollera saldo.');
 }
 if (status === 400) {
  return new Error(`Gemini avvisade anropet${rawStatus ? ` (${rawStatus})` : ''}. Prova en annan modell eller kortare prompt.`);
 }
 if (status >= 500) {
  return new Error(`Gemini-tjänsten är tillfälligt otillgänglig (HTTP ${status}). Försök igen om en stund.`);
 }
 return new Error(`Gemini-anropet misslyckades (HTTP ${status}).`);
}

/**
 * Anropar Google Gemini generateContent direkt via HTTP med nyckel i header (aldrig i URL).
 * @param {{ apiKey?: string, model?: string, systemInstruction?: string, userPrompt?: string, fetcher?: typeof globalThis.fetch, signal?: AbortSignal, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export async function callGeminiGenerateContent({
 apiKey = '',
 model = DEFAULT_GEMINI_MODEL,
 systemInstruction = '',
 userPrompt = '',
 fetcher = globalThis.fetch,
 signal = undefined,
 temperature = 0.35,
 maxOutputTokens = 4096,
 baseUrl = 'https://generativelanguage.googleapis.com/v1beta'
} = {}) {
 const key = String(apiKey || '').trim();
 if (!key) throw new Error('Gemini API-nyckel saknas.');
 const chosenModel = String(model || DEFAULT_GEMINI_MODEL).trim();
 if (!isValidGeminiModel(chosenModel)) throw new Error('Ogiltigt Gemini-modellnamn.');
 if (typeof fetcher !== 'function') throw new Error('Fetch saknas i körmiljön.');

 const cleanBase = String(baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
 const url = `${cleanBase}/models/${encodeURIComponent(chosenModel)}:generateContent`;

 let response;
 try {
  response = await fetcher(url, {
   method: 'POST',
   headers: {
    'content-type': 'application/json',
    'x-goog-api-key': key
   },
   body: JSON.stringify({
    systemInstruction: {parts: [{text: String(systemInstruction || '')}]},
    contents: [{role: 'user', parts: [{text: String(userPrompt || '')}]}],
    generationConfig: {
     temperature,
     maxOutputTokens,
     responseMimeType: 'application/json'
    }
   }),
   signal
  });
 } catch (err) {
  if (err?.name === 'AbortError' || err?.name === 'TimeoutError') {
   throw new Error('Gemini svarade inte i tid.');
  }
  throw new Error('Kunde inte ansluta till Gemini API.');
 }

 if (!response.ok) {
  const errBody = await response.json().catch(() => null);
  throw mapGeminiHttpError(response.status, errBody);
 }

 const data = await response.json().catch(() => null);
 const parts = data?.candidates?.[0]?.content?.parts;
 const text = Array.isArray(parts) ? parts.map(p => (typeof p?.text === 'string' ? p.text : '')).join('') : '';
 if (!text.trim()) throw new Error('Gemini gav ett tomt modellsvar.');
 const usage = data?.usageMetadata || {};
 return {
  text,
  model: chosenModel,
  inputTokens: Number(usage.promptTokenCount) || 0,
  outputTokens: Number(usage.candidatesTokenCount) || 0
 };
}

/**
 * Skapar en customPlanner för planConceptPrompt som kör Gemini + automatisk dry-run-reparation.
 * @param {{ apiKey?: string, model?: string, transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null, fetcher?: typeof globalThis.fetch, maxRepairAttempts?: number, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export function createGeminiConceptPlanner({
 apiKey = '',
 model = DEFAULT_GEMINI_MODEL,
 transport = null,
 fetcher = globalThis.fetch,
 maxRepairAttempts = 1,
 temperature = 0.35,
 maxOutputTokens = 4096,
 baseUrl = undefined
} = {}) {
 /** @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, contextSummary?: { markdown?: string } | null, schema?: { tool?: string, ops?: Record<string, any> } | null, catalog?: Record<string, unknown>, actor?: Record<string, unknown> | null }} ctx */
 return async function geminiCustomPlanner({tool, doc, prompt, focusId, contextSummary, schema, catalog, actor}) {
  const manifest = getToolManifest(tool);
  if (!manifest) return {ok: false, error: `Okänt verktyg: ${tool}`};

  const chosenModel = String(model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  let repairError = '';
  let previousRaw = '';

  for (let attempt = 0; attempt <= maxRepairAttempts; attempt += 1) {
   const messages = buildConceptAiMessages({
    tool,
    doc,
    prompt,
    focusId,
    contextSummary,
    schema,
    catalog,
    repairError,
    previousRaw
   });

   const reply =
    typeof transport === 'function'
     ? await transport({
        ...messages,
        model: chosenModel,
        temperature,
        maxOutputTokens
       })
     : await callGeminiGenerateContent({
        apiKey,
        model: chosenModel,
        ...messages,
        fetcher,
        temperature,
        maxOutputTokens,
        baseUrl
       });

   const rawText = typeof reply === 'string' ? reply : String(/** @type {Record<string, any>} */ (reply)?.text ?? '');
   previousRaw = rawText;

   let parsed;
   try {
    parsed = parseGeminiPlanJson(rawText);
   } catch (parseErr) {
    repairError = parseErr?.message || 'Ogiltig JSON';
    if (attempt >= maxRepairAttempts) return {ok: false, error: repairError};
    continue;
   }

   const dry = manifest.dryRunBatch(doc, parsed.ops, actor || {id: 'ai', name: 'AI', role: 'admin'});
   if (dry.ok) {
    return {
     ok: true,
     summary: parsed.summary,
     explanation: parsed.explanation,
     model: (reply && typeof reply === 'object' && /** @type {Record<string, any>} */ (reply).model) || chosenModel,
     ops: parsed.ops
    };
   }

   repairError = `Op #${(dry.failedIndex ?? 0) + 1} (${dry.failedOp || '?'}): ${dry.error}`;
   if (attempt >= maxRepairAttempts) {
    return {ok: false, error: `Kunde inte validera Geminis plan: ${repairError}`};
   }
  }

  return {ok: false, error: 'Kunde inte skapa en giltig Gemini-plan.'};
 };
}

/**
 * Hög-nivåhjälpare som kör Gemini + dryRunBatch + riskbedömning för valfritt Concept-dokument.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, catalog?: Record<string, unknown>, actor?: Record<string, unknown> | null, apiKey?: string, model?: string, transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null, fetcher?: typeof globalThis.fetch, maxRepairAttempts?: number, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export async function planConceptWithGemini({
 tool = '',
 doc = {},
 prompt = '',
 focusId = null,
 catalog = {},
 actor = null,
 apiKey = '',
 model = DEFAULT_GEMINI_MODEL,
 transport = null,
 fetcher = globalThis.fetch,
 maxRepairAttempts = 1,
 temperature = 0.35,
 maxOutputTokens = 4096,
 baseUrl = undefined
} = {}) {
 return planConceptPrompt({
  tool,
  doc,
  prompt,
  focusId,
  catalog,
  actor,
  customPlanner: createGeminiConceptPlanner({
   apiKey,
   model,
   transport,
   fetcher,
   maxRepairAttempts,
   temperature,
   maxOutputTokens,
   baseUrl
  })
 });
}
