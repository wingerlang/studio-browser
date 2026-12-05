// Recept, capability-validering och svensk regelparser (`när X → gör Y`) för Facilitate-motorn (T-1767).
// Ren webbläsarkompatibel ESM (< 500 rader).

/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateCondition} FacilitateCondition */
/** @typedef {import('../types/core.d.mts').FacilitatePhase} FacilitatePhase */
/** @typedef {import('../types/core.d.mts').FacilitateRule} FacilitateRule */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/suite.d.mts').FacilitateCapability} FacilitateCapability */

export const FACILITATE_CAPABILITIES = Object.freeze([
 'lockEditing',
 'revealHidden',
 'toggleAnonymousVotes',
 'advanceStagePhase',
 'setCell',
 'pingMention',
 'rollDice',
 'toast'
]);

export const DEFAULT_DEDUPE_WINDOW_MS = 5000;
export const DEFAULT_MAX_DEPTH = 4;

/** @type {ReadonlyArray<{ id: string, label: string, description: string, phases: FacilitatePhase[], rules: FacilitateRule[] }>} */
export const FACILITATE_RECIPES = Object.freeze([
 {
  id: 'edit-lock-reveal',
  label: 'Edit i 5 min → lås & avslöja',
  description: 'Öppen redigering i 5 min, därefter låses allt och dolda svar samt resultat visas.',
  phases: [
   {
    id: 'edit',
    label: 'Öppen redigering',
    durationMs: 300_000,
    lockEditing: false,
    revealHidden: false,
    showVotes: false,
    showAuthors: true,
    showHidden: false,
    anonymousVotes: false,
    interactionMode: 'collaborate',
    mobileView: 'collaborate'
   },
   {
    id: 'reveal',
    label: 'Låst & resultat',
    durationMs: 0,
    lockEditing: true,
    revealHidden: true,
    showVotes: true,
    showAuthors: true,
    showHidden: true,
    anonymousVotes: false,
    interactionMode: 'present',
    mobileView: 'locked-results'
   }
  ],
  rules: [
   {
    id: 'r_edit_lock_reveal',
    label: 'Timer = 0 → lås & avslöja',
    enabled: true,
    when: {kind: 'timer_zero', op: '=', value: 0},
    then: [
     {kind: 'advanceStagePhase', targetId: 'reveal', value: 'reveal'},
     {kind: 'lockEditing', value: true},
     {kind: 'revealHidden', value: true},
     {kind: 'toast', message: 'Tiden är ute — redigering låst och resultat visas.'}
    ],
    edgeTriggered: true,
    dedupeWindowMs: DEFAULT_DEDUPE_WINDOW_MS,
    maxDepth: DEFAULT_MAX_DEPTH
   }
  ]
 },
 {
  id: 'silent-vote-reveal',
  label: 'Tyst röstning 3 min → avslöja röster',
  description: 'Anonym och dold röstning i 3 min innan rösterna avslöjas och låses.',
  phases: [
   {
    id: 'silent-vote',
    label: 'Tyst röstning',
    durationMs: 180_000,
    lockEditing: false,
    revealHidden: false,
    showVotes: false,
    showAuthors: false,
    showHidden: false,
    anonymousVotes: true,
    interactionMode: 'collaborate',
    mobileView: 'silent-vote'
   },
   {
    id: 'results',
    label: 'Avslöjade röster',
    durationMs: 0,
    lockEditing: true,
    revealHidden: true,
    showVotes: true,
    showAuthors: true,
    showHidden: true,
    anonymousVotes: false,
    interactionMode: 'present',
    mobileView: 'vote-results'
   }
  ],
  rules: [
   {
    id: 'r_silent_vote_reveal',
    label: 'Tyst röstning klar → avslöja röster',
    enabled: true,
    when: {kind: 'timer_zero', op: '=', value: 0},
    then: [
     {kind: 'advanceStagePhase', targetId: 'results', value: 'results'},
     {kind: 'lockEditing', value: true},
     {kind: 'revealHidden', value: true},
     {kind: 'toggleAnonymousVotes', value: false},
     {kind: 'toast', message: 'Tyst röstning avslutad — röster avslöjade.'}
    ],
    edgeTriggered: true,
    dedupeWindowMs: DEFAULT_DEDUPE_WINDOW_MS,
    maxDepth: DEFAULT_MAX_DEPTH
   }
  ]
 },
 {
  id: 'custom-timer',
  label: 'Anpassad timer',
  description: 'Valfri nedräkningstimer med automatisk låsning när tiden når noll.',
  phases: [
   {
    id: 'active',
    label: 'Tidsatt pass',
    durationMs: 300_000,
    lockEditing: false,
    revealHidden: false,
    showVotes: false,
    showAuthors: true,
    showHidden: false,
    anonymousVotes: false,
    interactionMode: 'collaborate'
   },
   {
    id: 'done',
    label: 'Pass avslutat',
    durationMs: 0,
    lockEditing: true,
    revealHidden: true,
    showVotes: true,
    showAuthors: true,
    showHidden: true,
    anonymousVotes: false,
    interactionMode: 'present'
   }
  ],
  rules: [
   {
    id: 'r_custom_timer_done',
    label: 'Timer = 0 → lås & avslöja',
    enabled: true,
    when: {kind: 'timer_zero', op: '=', value: 0},
    then: [
     {kind: 'advanceStagePhase', targetId: 'done', value: 'done'},
     {kind: 'lockEditing', value: true},
     {kind: 'revealHidden', value: true}
    ],
    edgeTriggered: true,
    dedupeWindowMs: DEFAULT_DEDUPE_WINDOW_MS,
    maxDepth: DEFAULT_MAX_DEPTH
   }
  ]
 }
]);

/** Returnerar alla inbyggda svenska faciliteringsrecept. */
export function getFacilitateRecipes() {
 return FACILITATE_RECIPES;
}

/** Hämtar ett inbyggt faciliteringsrecept via id. */
export function getFacilitateRecipe(recipeId) {
 const key = String(recipeId || '').trim();
 return FACILITATE_RECIPES.find(r => r.id === key) || null;
}

/**
 * Normaliserar verktygets deklarerade capabilities från lista, Set, manifest eller map.
 * @param {FacilitateCapability[] | Set<string> | Record<string, boolean> | { facilitateCapabilities?: readonly string[] } | null | undefined} capsInput
 * @returns {Set<string> | null}
 */
export function normalizeCapabilities(capsInput) {
 if (!capsInput) return null;
 if (capsInput instanceof Set) return new Set([...capsInput].map(v => String(v || '').trim()).filter(Boolean));
 if (Array.isArray(capsInput)) return new Set(capsInput.map(v => String(v || '').trim()).filter(Boolean));
 if (typeof capsInput === 'object') {
  if ('facilitateCapabilities' in capsInput && Array.isArray(capsInput.facilitateCapabilities)) {
   return new Set(capsInput.facilitateCapabilities.map(v => String(v || '').trim()).filter(Boolean));
  }
  const set = new Set();
  for (const [k, v] of Object.entries(capsInput)) {
   if (v) set.add(String(k).trim());
  }
  return set;
 }
 return null;
}

/** Kontrollerar om en specifik faciliteringsförmåga stöds. */
export function hasFacilitateCapability(capsInput, capability) {
 const set = normalizeCapabilities(capsInput);
 if (!set) return true;
 return set.has(String(capability || '').trim());
}

/**
 * Validerar en enskild FacilitateAction mot verktygets manifest-capabilities.
 * @param {FacilitateAction} action
 * @param {Parameters<typeof normalizeCapabilities>[0]} [capsInput]
 */
export function validateFacilitateAction(action, capsInput = null) {
 const kind = String(action?.kind || '').trim();
 if (!kind) return {allowed: false, reason: 'invalid-action', capability: ''};
 if (!hasFacilitateCapability(capsInput, kind)) {
  return {allowed: false, reason: 'unsupported-capability', capability: kind};
 }
 return {allowed: true, capability: kind};
}

/**
 * Tolkar en svensk villkorssträng (t.ex. `Timer = 0`, `Marginal < 15%`, `Svarsfrekvens >= 80%`).
 * @param {string} rawText
 * @returns {FacilitateCondition}
 */
export function parseFacilitateConditionText(rawText) {
 const clean = String(rawText ?? '')
  .trim()
  .replace(/^(?:när|nar|when)\s+/i, '')
  .trim();
 if (!clean) return {kind: 'manual'};
 if (/^(?:timer|tid|klocka)\s*(?:=|==|<=)?\s*0\s*s?$/i.test(clean) || /^timer_zero$/i.test(clean)) {
  return {kind: 'timer_zero', op: '=', value: 0};
 }
 const cmpMatch = clean.match(/^([A-Za-zÅÄÖåäö0-9_.:-]+)\s*(==|!=|<=|>=|=|<|>)\s*(.+)$/);
 if (cmpMatch) {
  const metric = cmpMatch[1].trim();
  const op = /** @type {FacilitateCondition['op']} */ (cmpMatch[2]);
  const rhsRaw = cmpMatch[3].trim();
  const isPercent = rhsRaw.endsWith('%');
  const numCandidate = Number(rhsRaw.replace(/%$/, '').replace(',', '.').trim());
  const value = Number.isFinite(numCandidate) ? numCandidate : rhsRaw;
  const low = metric.toLowerCase();
  if (low === 'timer' && Number(value) === 0 && (op === '=' || op === '==' || op === '<=')) {
   return {kind: 'timer_zero', op, value: 0};
  }
  const kind = low === 'svarsfrekvens' || low === 'responserate' || low === 'response_rate' ? 'response_rate' : 'threshold';
  const cellKey = /^[A-Z]{1,3}[1-9]\d{0,3}$/.test(metric) ? metric : undefined;
  return {kind, metric, ...(cellKey ? {cellKey} : {}), op, value, ...(isPercent ? {isPercent: true} : {})};
 }
 return {kind: 'formula', expr: clean};
}

/** @param {string} part @returns {FacilitateAction | null} */
function parseSingleActionText(part) {
 const s = String(part ?? '').trim();
 if (!s) return null;
 const low = s.toLowerCase();
 if (/\{\{\s*(?:dice|tärning|d\d+|\d*d\d+)\s*\}\}/i.test(s) || /^slå\s+tärning/i.test(low) || low === 'rolldice') {
  return {kind: 'rollDice', targetId: 'dice'};
 }
 if (/^(?:lås upp|låsa upp|unlock)\b/i.test(low)) return {kind: 'lockEditing', value: false};
 if (/^(?:lås|låst|lock|lockediting)\b/i.test(low)) return {kind: 'lockEditing', value: true};
 if (/^(?:dölj röster|dölj)\b/i.test(low)) return {kind: 'revealHidden', value: false};
 if (/^(?:avslöja|visa\s+resultat|visa\s+röster|visa\s+dolda|reveal)\b/i.test(low)) return {kind: 'revealHidden', value: true};
 if (/^(?:anonym|anonymt|anonymous)\b/i.test(low)) return {kind: 'toggleAnonymousVotes', value: true};
 if (/^(?:nästa\s+fas|advance)/i.test(low)) return {kind: 'advanceStagePhase'};
 const phaseMatch = s.match(/^fas\s+([A-Za-z0-9_-]+)$/i);
 if (phaseMatch) return {kind: 'advanceStagePhase', targetId: phaseMatch[1], value: phaseMatch[1]};
 const pingMatch = s.match(/^(?:ping|pinga|notifiera)\s+(@?[A-Za-zÅÄÖåäö0-9_.-]+)(?:\s+(.+))?$/i);
 if (pingMatch) return {kind: 'pingMention', targetId: pingMatch[1], message: pingMatch[2]?.trim() || ''};
 const setMatch = s.match(/^(?:sätt|set)\s+([A-Za-zÅÄÖåäö0-9_.:-]+)\s+(?:till|=)\s+(.+)$/i);
 if (setMatch) {
  const target = setMatch[1].trim();
  return {kind: 'setCell', targetId: target, cellKey: /^[A-Z]{1,3}\d+$/.test(target) ? target : undefined, value: setMatch[2].trim()};
 }
 const toastMatch = s.match(/^toast\s+(.+)$/i);
 if (toastMatch) return {kind: 'toast', message: toastMatch[1].trim()};
 return {kind: 'setCell', targetId: 'Status', value: s};
}

/**
 * Tolkar svensk åtgärdslista (t.ex. `lås & avslöja`, `slå {{dice}}`, `Blockerad`).
 * @param {string} rawText
 * @returns {FacilitateAction[]}
 */
export function parseFacilitateActionsText(rawText) {
 return String(rawText ?? '')
  .split(/\s*(?:&|\+|,|\boch\b)\s*/i)
  .map(p => parseSingleActionText(p))
  .filter(Boolean);
}

/**
 * Tolkar en hel `när X → gör Y`-regel från text till ett `FacilitateRule`-objekt.
 * @param {string} text
 * @param {{ id?: string, label?: string, dedupeWindowMs?: number, maxDepth?: number }} [opts]
 * @returns {FacilitateRule | null}
 */
export function parseFacilitateRuleText(text, opts = {}) {
 const raw = String(text ?? '').trim();
 const arrowMatch = raw.match(/^(?:när|nar|when)?\s*(.+?)\s*(?:→|->|=>)\s*(?:gör\s+)?(.+)$/i);
 if (!arrowMatch) return null;
 const when = parseFacilitateConditionText(arrowMatch[1]);
 const then = parseFacilitateActionsText(arrowMatch[2]);
 if (then.length === 0) return null;
 return {
  id: String(opts.id || `rule_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`),
  label: String(opts.label || raw),
  enabled: true,
  when,
  then,
  edgeTriggered: true,
  dedupeWindowMs: Number(opts.dedupeWindowMs ?? DEFAULT_DEDUPE_WINDOW_MS) || DEFAULT_DEDUPE_WINDOW_MS,
  maxDepth: Number(opts.maxDepth ?? DEFAULT_MAX_DEPTH) || DEFAULT_MAX_DEPTH,
  lastMatched: false,
  lastTriggeredAt: null
 };
}

/** Formaterar en FacilitateRule till läsbar svensk `när → gör`-sträng. */
export function formatFacilitateRuleText(rule) {
 if (!rule) return '';
 if (rule.label && /(?:→|->)/.test(rule.label)) return rule.label;
 const whenStr =
  typeof rule.when === 'string'
   ? rule.when
   : rule.when?.kind === 'timer_zero'
     ? 'Timer = 0'
     : rule.when?.metric
       ? `${rule.when.metric} ${rule.when.op || '='} ${rule.when.value}${rule.when.isPercent ? '%' : ''}`
       : rule.when?.expr || rule.when?.kind || 'Manuell';
 const actNames = (Array.isArray(rule.then) ? rule.then : []).map(a => {
  if (a.kind === 'lockEditing') return a.value === false ? 'Lås upp' : 'Lås redigering';
  if (a.kind === 'revealHidden') return a.value === false ? 'Dölj' : 'Avslöja';
  if (a.kind === 'toggleAnonymousVotes') return a.value === false ? 'Visa namn' : 'Anonym';
  if (a.kind === 'advanceStagePhase') return a.targetId ? `Fas ${a.targetId}` : 'Nästa fas';
  if (a.kind === 'rollDice') return 'Slå {{dice}}';
  if (a.kind === 'pingMention') return `Ping ${a.targetId || '@alla'}`;
  if (a.kind === 'setCell') return `${a.targetId || a.cellKey || 'Status'} = ${a.value ?? ''}`;
  return a.message || a.kind;
 });
 return `när ${whenStr} → ${actNames.join(' & ')}`;
}

/** Beräknar kvarvarande millisekunder för aktiv timer, eller `null` om ingen timer finns. */
export function getRemainingTimerMs(state, now = Date.now()) {
 const timer = state?.timer;
 if (!timer || typeof timer !== 'object') return null;
 if (timer.running && Number.isFinite(Number(timer.endsAt))) return Math.max(0, Number(timer.endsAt) - Number(now));
 if (timer.pausedRemainingMs !== null && timer.pausedRemainingMs !== undefined && Number.isFinite(Number(timer.pausedRemainingMs))) {
  return Math.max(0, Number(timer.pausedRemainingMs));
 }
 if (Number.isFinite(Number(timer.endsAt))) return Math.max(0, Number(timer.endsAt) - Number(now));
 if (Number.isFinite(Number(timer.durationMs))) return Math.max(0, Number(timer.durationMs));
 return null;
}

function readMetricFromContext(cond, context, state) {
 const keys = [cond.metric, cond.cellKey, cond.expr].filter(Boolean).map(k => String(k).trim());
 for (const src of [context?.metrics, context?.cells, context?.values, context]) {
  if (!src || typeof src !== 'object') continue;
  for (const key of keys) {
   if (Object.prototype.hasOwnProperty.call(src, key)) return src[key];
   const low = key.toLowerCase();
   for (const [sk, sv] of Object.entries(src)) {
    if (sk.toLowerCase() === low) return sv;
   }
  }
 }
 if (cond.kind === 'response_rate') return context?.responseRate;
 if (cond.kind === 'phase_enter') return state?.activePhaseId;
 return undefined;
}

function compareValues(lhsRaw, op = '=', rhsRaw, isPercent = false) {
 if (lhsRaw === undefined || lhsRaw === null) return false;
 const rhsStr = String(rhsRaw ?? '').trim();
 const rhsIsPct = Boolean(isPercent || rhsStr.endsWith('%'));
 const rhsNum = Number(rhsStr.replace(/%$/, '').replace(',', '.'));
 const lhsVal = typeof lhsRaw === 'object' && lhsRaw !== null && 'value' in lhsRaw ? lhsRaw.value : lhsRaw;
 const lhsStr = String(lhsVal ?? '').trim();
 let lhsNum = Number(lhsStr.replace(/%$/, '').replace(',', '.'));
 if (Number.isFinite(lhsNum) && Number.isFinite(rhsNum)) {
  if (rhsIsPct && !lhsStr.endsWith('%') && lhsNum > 0 && lhsNum < 1 && Math.abs(rhsNum) > 1) lhsNum *= 100;
  if (op === '=' || op === '==') return lhsNum === rhsNum;
  if (op === '!=') return lhsNum !== rhsNum;
  if (op === '<') return lhsNum < rhsNum;
  if (op === '<=') return lhsNum <= rhsNum;
  if (op === '>') return lhsNum > rhsNum;
  if (op === '>=') return lhsNum >= rhsNum;
 }
 if (op === '=' || op === '==') return lhsStr.toLowerCase() === rhsStr.toLowerCase();
 return op === '!=' ? lhsStr.toLowerCase() !== rhsStr.toLowerCase() : false;
}

/**
 * Utvärderar ett villkor mot kontext och faciliteringstillstånd.
 * @param {FacilitateCondition | string} condition
 * @param {Record<string, unknown>} [context]
 * @param {FacilitateState | null} [state]
 * @param {number} [now]
 */
export function evaluateFacilitateCondition(condition, context = {}, state = null, now = Date.now()) {
 const cond = typeof condition === 'string' ? parseFacilitateConditionText(condition) : condition;
 if (!cond || typeof cond !== 'object') return false;
 if (cond.kind === 'timer_zero') {
  if (!state?.timer) return false;
  if (!(Number(state.timer.durationMs) > 0 || state.timer.endsAt != null || state.timer.pausedRemainingMs === 0)) return false;
  const rem = getRemainingTimerMs(state, now);
  return rem !== null && rem <= 0;
 }
 if (cond.kind === 'phase_enter')
  return Boolean(String(cond.value ?? cond.metric ?? '').trim() && state?.activePhaseId === String(cond.value ?? cond.metric ?? '').trim());
 if (cond.kind === 'manual') return Boolean(context?.manualTriggers?.[String(cond.metric || '')]);
 if (cond.kind === 'formula' && typeof context?.evaluateFormula === 'function') return Boolean(context.evaluateFormula(cond.expr, state, context));
 return compareValues(readMetricFromContext(cond, context, state), cond.op || '=', cond.value, Boolean(cond.isPercent));
}
