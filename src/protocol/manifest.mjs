// Gemensamt ToolManifest-ramverk för Concept Platform v2 (Single Execution Plane).
// Varje verktyg deklarerar sina operationer, risknivå, torrkörning (dryRunBatch) och kompakt summarize().

const RISK_LEVELS = {read: 0, write: 1, destructive: 2};

export function normalizeReducerResult(prevDoc, rawResult) {
 if (rawResult && typeof rawResult === 'object' && 'ok' in rawResult) {
  if (!rawResult.ok) return {ok: false, error: rawResult.error || 'Operationen avvisades.'};
  return {ok: true, state: rawResult.state ?? prevDoc};
 }
 if (!rawResult || rawResult === prevDoc) {
  return {ok: false, error: 'Ingen ändring eller ogiltig operation.'};
 }
 return {ok: true, state: rawResult};
}

export function truncateSummaryText(text, maxTokens = 1500) {
 const limit = Math.max(120, Math.round(Number(maxTokens) || 1500) * 4);
 const str = String(text ?? '');
 if (str.length <= limit) return str;
 return `${str.slice(0, Math.max(0, limit - 24)).trimEnd()}\n… [trunkerat]`;
}

/**
 * Definierar ett självbeskrivande manifest för ett Concept-verktyg.
 * Samma validering driver UI, CLI (`concept`), MCP (`concept mcp`) och AI (`Ctrl+J`).
 */
export function defineToolManifest({tool, version = 1, label = tool, summary = '', facilitateCapabilities = [], ops = {}, apply, summarize}) {
 const normalizedCapabilities = Object.freeze(
  Array.isArray(facilitateCapabilities) ? [...new Set(facilitateCapabilities.map(c => String(c || '').trim()).filter(Boolean))] : []
 );
 const normalizedOps = {};
 for (const [opType, spec] of Object.entries(ops || {})) {
  const risk = RISK_LEVELS[spec?.risk] !== undefined ? spec.risk : 'write';
  normalizedOps[opType] = {
   description: String(spec?.description || ''),
   risk,
   params: spec?.params && typeof spec.params === 'object' ? {...spec.params} : {}
  };
 }

 const enforceDeclared = Object.keys(normalizedOps).length > 0;
 const maxRisk = (opsList = []) => {
  let peak = 'read';
  for (const op of opsList) {
   const spec = normalizedOps[op?.type];
   const r = spec?.risk || (enforceDeclared ? 'destructive' : 'write');
   if (RISK_LEVELS[r] > RISK_LEVELS[peak]) peak = r;
  }
  return peak;
 };

 const validate = (doc, op, actor = {id: 'dry', name: 'DryRun', role: 'admin'}) => {
  if (!op || typeof op !== 'object' || typeof op.type !== 'string' || !op.type) {
   return {ok: false, error: 'Operationen saknar giltig type.'};
  }
  if (enforceDeclared && !Object.prototype.hasOwnProperty.call(normalizedOps, op.type)) {
   return {ok: false, error: `Odeklarerad operation "${op.type}" för "${tool}".`};
  }
  if (typeof apply !== 'function') return {ok: false, error: `Verktyget "${tool}" saknar reducer.`};
  const snapshot = doc ? structuredClone(doc) : doc;
  try {
   const raw = apply(snapshot, op, actor);
   return normalizeReducerResult(snapshot, raw);
  } catch (err) {
   return {ok: false, error: String(err?.message || 'Valideringsfel.')};
  }
 };

 const dryRunBatch = (doc, opsList = [], actor = {id: 'dry', name: 'DryRun', role: 'admin'}) => {
  if (!Array.isArray(opsList) || opsList.length === 0) {
   return {ok: false, error: 'Batch måste innehålla minst 1 operation.', failedIndex: 0};
  }
  if (opsList.length > 200) {
   return {ok: false, error: 'Max 200 operationer per batch.', failedIndex: 0};
  }
  let current = doc ? structuredClone(doc) : doc;
  for (let i = 0; i < opsList.length; i += 1) {
   const single = opsList[i];
   const res = validate(current, single, actor);
   if (!res.ok) {
    return {
     ok: false,
     error: res.error || `Operation #${i + 1} (${single?.type || '?'}) misslyckades.`,
     failedIndex: i,
     failedOp: single?.type || null
    };
   }
   current = res.state;
  }
  return {
   ok: true,
   count: opsList.length,
   maxRisk: maxRisk(opsList),
   state: current
  };
 };

 const summarizeDoc = (doc, opts = {}) => {
  const maxTokens = Number(opts?.maxTokens) || 1500;
  const focusId = opts?.focusId || null;
  if (!doc || typeof doc !== 'object') {
   return {tool, id: '', title: '', seq: 0, maxTokens, data: null, markdown: `# ${label}\n*(Inget dokument)*`};
  }
  const built =
   typeof summarize === 'function'
    ? summarize(doc, {maxTokens, focusId, actor: opts?.actor ?? null, audienceView: Boolean(opts?.audienceView)})
    : {title: doc.title};
  const markdown = truncateSummaryText(built?.markdown || JSON.stringify(built?.data ?? built, null, 2), maxTokens);
  return {
   tool,
   id: doc.id || '',
   title: doc.title || label,
   seq: Number(doc.seq) || 0,
   maxTokens,
   data: built?.data ?? built,
   markdown
  };
 };

 return {
  tool,
  version,
  label,
  summary,
  facilitateCapabilities: normalizedCapabilities,
  ops: normalizedOps,
  maxRisk,
  validate,
  dryRunBatch,
  summarize: summarizeDoc,
  toJsonSchema() {
   return {
    tool,
    version,
    label,
    summary,
    facilitateCapabilities: normalizedCapabilities,
    ops: normalizedOps
   };
  }
 };
}
