// Sparade vyer (`SavedLens`) CRUD + exakt 1:1 konvertering mellan klickbara UI-chips och Concept-DSL (`T-1792`).
// Ren webbläsarkompatibel ESM utan Node-beroenden (< 500 rader).

import {parseConceptDsl, parseDslFilter} from './dslGrammar.mjs';
import {filterAccessibleItems} from './queryDsl.mjs';

export const DEFAULT_SAVED_LENSES = Object.freeze([
 {
  id: 'lens_today_musts',
  name: 'Idag & Måsten',
  description: 'Öppna krav och dagens händelser.',
  dsl: 'typ:krav status:öppen | sortera deadline stigande',
  view: 'checklista',
  pinned: true,
  visibilityPartition: 'office',
  builtin: true
 },
 {
  id: 'lens_active_concepts',
  name: 'Gällande Koncept',
  description: 'Alla gällande koncept på kontoret.',
  dsl: 'typ:koncept status:gällande @kontoret | sortera ändrad fallande',
  view: 'kort',
  pinned: true,
  visibilityPartition: 'office',
  builtin: true
 },
 {
  id: 'lens_open_decisions',
  name: 'Öppna Beslut',
  description: 'Beslut att stämma av på kontoret.',
  dsl: 'typ:beslut status:öppen @kontoret | gruppera koncept',
  view: 'tabell',
  pinned: false,
  visibilityPartition: 'office',
  builtin: true
 },
 {
  id: 'lens_unbound_drafts',
  name: 'Lösa utkast',
  description: 'Allt du kladdat på som ännu inte fästs på ett Koncept.',
  dsl: 'löst:ja @jag | sortera ändrad fallande',
  view: 'kort',
  pinned: false,
  visibilityPartition: 'office',
  builtin: true
 }
]);

function formatChipRaw(chip) {
 if (!chip || typeof chip !== 'object') return '';
 if (chip.raw && typeof chip.raw === 'string') return chip.raw.trim();
 const neg = chip.negated ? '-' : '';
 const val = String(chip.value ?? '').trim();
 const qVal = /\s/.test(val) ? `"${val}"` : val;
 if (chip.kind === 'tag') return `${neg}#${qVal}`;
 if (chip.kind === 'collection') return `${neg}samling:${qVal}`;
 if (chip.kind === 'scope') {
  if (val === 'private') return `${neg}@privat`;
  if (val === 'office') return `${neg}@kontoret`;
  if (val === 'shared') return `${neg}@delat`;
  return `${neg}omfång:${val}`;
 }
 if (chip.kind === 'mine') return `${neg}@jag`;
 if (chip.kind === 'participant') return `${neg}@${qVal.replace(/^@/, '')}`;
 if (chip.kind === 'owner') return `${neg}ägare:@${val.replace(/^@/, '')}`;
 if (chip.kind === 'shared_with') return `delat-med:@${val.replace(/^@/, '')}`;
 if (chip.kind === 'time') return `${neg}${val}`;
 if (chip.kind === 'type') return `${neg}typ:${val}`;
 if (chip.kind === 'source') return `${neg}källa:${val}`;
 if (chip.kind === 'status') return `${neg}status:${val}`;
 if (chip.kind === 'unbound') return `löst:${val}`;
 if (chip.kind === 'recurring') return `återkommande:${val}`;
 if (chip.kind === 'concept') return `${neg}koncept:${qVal}`;
 if (chip.kind === 'phrase') return `${neg}"${val}"`;
 return `${neg}${val}`;
}

/**
 * Konverterar en Concept-DSL-sträng 1:1 till klickbara chips, fritext och pipes.
 * @param {string} dsl
 */
export function dslToChips(dsl = '') {
 const ast = parseConceptDsl(dsl);
 const chips = (ast.filter?.chips || []).map(c => ({...c}));
 const freeTerms = [];
 for (const g of ast.filter?.groups || []) {
  for (const t of g.terms || []) freeTerms.push(t);
  for (const nt of g.notTerms || []) freeTerms.push(`-${nt}`);
 }
 const pipes = (ast.pipes || []).map(p => p.raw).filter(Boolean);
 return {
  chips,
  freeText: freeTerms.join(' ').trim(),
  pipes,
  normalizedDsl: chipsToDsl(chips, {freeText: freeTerms.join(' ').trim(), pipes})
 };
}

/**
 * Konverterar klickbara UI-chips (+ valfri fritext & `|`-pipes) 1:1 tillbaka till Concept-DSL.
 * @param {Array<Record<string, any>>} chips
 * @param {{ freeText?: string, pipes?: Array<string | { raw?: string }> }} [opts]
 */
export function chipsToDsl(chips = [], {freeText = '', pipes = []} = {}) {
 const parts = [];
 const seen = new Set();
 for (const ch of Array.isArray(chips) ? chips : []) {
  const token = formatChipRaw(ch);
  if (!token || seen.has(token)) continue;
  seen.add(token);
  parts.push(token);
 }
 const free = String(freeText || '').trim();
 if (free) parts.push(free);
 const filterPart = parts.join(' ').trim();
 const pipeParts = (Array.isArray(pipes) ? pipes : []).map(p => (typeof p === 'string' ? p.trim() : String(p?.raw || '').trim())).filter(Boolean);
 if (pipeParts.length === 0) return filterPart;
 return filterPart ? `${filterPart} | ${pipeParts.join(' | ')}` : `| ${pipeParts.join(' | ')}`;
}

/**
 * Skapar ett normaliserat `SavedLens`-objekt med 1:1 synkade `dsl` och `chips`.
 * @param {Record<string, any>} input
 * @param {{ actorId?: string, now?: number }} [opts]
 */
export function createSavedLens(input = {}, {actorId = 'system', now = Date.now()} = {}) {
 const dsl = typeof input.dsl === 'string' && input.dsl.trim() ? input.dsl.trim() : chipsToDsl(input.chips || [], {pipes: input.pipes || []});
 const parsed = dslToChips(dsl);
 const ast = parseConceptDsl(dsl);
 const goalStage = ast.pipes.find(p => p.kind === 'goal') || null;
 const viewStage = ast.pipes.find(p => p.kind === 'view') || null;
 const partition = input.visibilityPartition === 'private' ? 'private' : input.visibilityPartition === 'shared' ? 'shared' : 'office';
 const ts = Number(now) || Date.now();
 return {
  id: String(input.id || `lens_${ts.toString(36)}_${Math.random().toString(36).slice(2, 6)}`),
  name: String(input.name || 'Ny smart vy').trim() || 'Ny smart vy',
  description: String(input.description || '').trim(),
  dsl,
  chips: Array.isArray(input.chips) && !input.dsl ? parsed.chips : parsed.chips,
  view: String(input.view || viewStage?.view || 'kort'),
  goal: input.goal ?? (goalStage ? {target: goalStage.target, unit: goalStage.unit} : null),
  scopeNodeId: input.scopeNodeId ?? null,
  pinned: Boolean(input.pinned),
  ownerPrincipalId: String(input.ownerPrincipalId || actorId || 'system'),
  visibilityPartition: partition,
  builtin: Boolean(input.builtin),
  createdAt: Number(input.createdAt) || ts,
  updatedAt: Number(input.updatedAt) || ts
 };
}

/** Skapar en minnes-store för `SavedLens` med förvalda vyer. */
export function createSavedLensStore(initial = DEFAULT_SAVED_LENSES) {
 const lenses = new Map();
 for (const item of Array.isArray(initial) ? initial : []) {
  const norm = createSavedLens(item);
  lenses.set(norm.id, norm);
 }
 return {lenses};
}

/** Lägger till eller uppdaterar en `SavedLens` i store. */
export function upsertSavedLens(store, input, {actorId = 'system', now = Date.now()} = {}) {
 const prev = input?.id ? store.lenses.get(input.id) : null;
 const merged = prev ? {...prev, ...input, createdAt: prev.createdAt, updatedAt: now} : input;
 const lens = createSavedLens(merged, {actorId, now});
 store.lenses.set(lens.id, lens);
 return lens;
}

/** Uppdaterar fält på befintlig `SavedLens` (om den finns). */
export function updateSavedLens(store, id, patch = {}, {actorId = 'system', now = Date.now()} = {}) {
 const prev = store.lenses.get(String(id || ''));
 if (!prev) return null;
 const nextDsl = typeof patch.dsl === 'string' ? patch.dsl : Array.isArray(patch.chips) ? chipsToDsl(patch.chips) : prev.dsl;
 const next = createSavedLens({...prev, ...patch, id: prev.id, dsl: nextDsl, createdAt: prev.createdAt, updatedAt: now}, {actorId, now});
 store.lenses.set(next.id, next);
 return next;
}

/** Tar bort en `SavedLens` via id. */
export function deleteSavedLens(store, id) {
 return store.lenses.delete(String(id || ''));
}

/** Listar alla sparade vyer som `viewerPrincipalId` har behörighet att se (Zero-Leak). */
export function listSavedLenses(store, viewerPrincipalId = '', ctx = {}) {
 const all = [...(store?.lenses?.values?.() || [])];
 return filterAccessibleItems(all, {...ctx, viewerPrincipalId}).accessible;
}

/** Hämtar en enskild `SavedLens` med Zero-Leak-kontroll. */
export function getSavedLens(store, id, viewerPrincipalId = '', ctx = {}) {
 const item = store?.lenses?.get?.(String(id || ''));
 if (!item) return null;
 const visible = filterAccessibleItems([item], {...ctx, viewerPrincipalId}).accessible;
 return visible[0] || null;
}

export {parseDslFilter};
