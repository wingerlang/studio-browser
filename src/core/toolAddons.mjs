// Enhetlig, typsäker plugin-/addon-kärna för Concept-svitens verktyg (T-1861).
// Ren webbläsarkompatibel ESM (< 500 rader, 0 innerHTML, 0 any, 0 node:*).

/** @typedef {import('../types/suite.d.mts').ConceptToolAddonContext} ConceptToolAddonContext */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonDefinition} ConceptToolAddonDefinition */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonItem} ConceptToolAddonItem */
/** @typedef {import('../types/suite.d.mts').ConceptToolAddonSurface} ConceptToolAddonSurface */

/** @type {ReadonlyArray<ConceptToolAddonSurface>} */
export const ADDON_SURFACES = Object.freeze(['toolbar', 'contextMenu', 'commandPalette', 'embeddedBar']);

const str = v => (v === null || v === undefined ? '' : String(v)).trim();
const fold = v => str(v).toLowerCase();

function normalizeToolKey(rawTool) {
 const t = fold(rawTool);
 if (t === 'board') return 'whiteboard';
 if (t === 'mind') return 'mindmap';
 if (t === 'space') return 'studio';
 return t;
}

function normalizeAddonDefinition(def) {
 if (!def || typeof def !== 'object' || !str(def.id) || !str(def.tool) || !str(def.title) || typeof def.getItems !== 'function') {
  throw new Error('Concept tool addon kräver giltigt id, tool, title och getItems().');
 }
 const surfaces = Array.isArray(def.surfaces) ? def.surfaces.filter(s => ADDON_SURFACES.includes(s)) : ['toolbar'];
 /** @type {ConceptToolAddonDefinition} */
 const normalized = {
  id: str(def.id),
  tool: normalizeToolKey(def.tool),
  title: str(def.title),
  icon: str(def.icon) || '⚙',
  description: str(def.description),
  surfaces: surfaces.length ? surfaces : ['toolbar'],
  requiredCapabilities: Array.isArray(def.requiredCapabilities) ? def.requiredCapabilities.map(str).filter(Boolean) : [],
  audienceSafe: def.audienceSafe !== false,
  order: Number.isFinite(Number(def.order)) ? Number(def.order) : 100,
  getItems: def.getItems
 };
 return normalized;
}

/** Skapar ett isolerat register för Concept-verktygs-addons. */
export function createToolAddonRegistry() {
 /** @type {Map<string, ConceptToolAddonDefinition>} */
 const registry = new Map();

 /** @param {ConceptToolAddonDefinition} def */
 function register(def) {
  const norm = normalizeAddonDefinition(def);
  registry.set(norm.id, norm);
  return () => {
   if (registry.get(norm.id) === norm) registry.delete(norm.id);
  };
 }

 /** @param {string} id */
 function unregister(id) {
  return registry.delete(str(id));
 }

 /** @param {string} id */
 function get(id) {
  return registry.get(str(id)) || null;
 }

 /**
  * Listar registrerade addons filtrerade på verktyg, surface, kapabiliteter och Audience View (Zero-Leak).
  * @param {{ tool?: string, surface?: ConceptToolAddonSurface, audienceView?: boolean, capabilities?: ReadonlyArray<string> }} [filter]
  * @returns {ConceptToolAddonDefinition[]}
  */
 function list(filter = {}) {
  const targetTool = filter.tool ? normalizeToolKey(filter.tool) : '';
  const targetSurface = filter.surface || null;
  const audienceView = Boolean(filter.audienceView);
  const capSet = Array.isArray(filter.capabilities) ? new Set(filter.capabilities.map(str)) : null;

  return [...registry.values()]
   .filter(def => {
    if (targetTool && def.tool !== targetTool && def.tool !== '*') return false;
    if (targetSurface && !def.surfaces.includes(targetSurface)) return false;
    if (audienceView && def.audienceSafe === false) return false;
    if (capSet && def.requiredCapabilities?.length && !def.requiredCapabilities.every(c => capSet.has(c))) return false;
    return true;
   })
   .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.title.localeCompare(b.title, 'sv'));
 }

 /**
  * Löser körbara addon-objekt för en given kontext och surface, med Zero-Leak Audience View-skydd.
  * @param {ConceptToolAddonContext} ctx
  * @param {{ surface?: ConceptToolAddonSurface, addonIds?: ReadonlyArray<string> | null }} [opts]
  */
 function resolveItems(ctx, opts = {}) {
  const surface = opts.surface || (ctx?.embedded ? 'embeddedBar' : 'toolbar');
  const audienceView = Boolean(ctx?.audienceView);
  const allowSet = Array.isArray(opts.addonIds) ? new Set(opts.addonIds.map(str).filter(Boolean)) : null;
  const matchedAddons = list({
   tool: ctx?.tool,
   surface,
   audienceView,
   capabilities: ctx?.capabilities
  });
  const selectedAddons = allowSet ? matchedAddons.filter(a => allowSet.has(a.id)) : matchedAddons;

  /** @type {Array<ConceptToolAddonItem & { addonId: string, addonTitle: string }>} */
  const items = [];
  for (const addon of selectedAddons) {
   let rawItems = [];
   try {
    rawItems = Array.isArray(addon.getItems(ctx)) ? [...addon.getItems(ctx)] : [];
   } catch {
    rawItems = [];
   }
   for (const raw of rawItems) {
    if (!raw || typeof raw.run !== 'function' || !str(raw.id) || !str(raw.label)) continue;
    if (audienceView && raw.audienceSafe === false) continue;
    if (raw.surface && raw.surface !== surface) continue;
    items.push({
     ...raw,
     id: str(raw.id),
     label: str(raw.label),
     addonId: addon.id,
     addonTitle: addon.title
    });
   }
  }
  return {addons: matchedAddons, selectedAddons, items};
 }

 function clear() {
  registry.clear();
 }

 return {register, unregister, get, list, resolveItems, clear};
}

const defaultRegistry = createToolAddonRegistry();

export function getDefaultToolAddonRegistry() {
 return defaultRegistry;
}

/** @param {ConceptToolAddonDefinition} def */
export function registerToolAddon(def) {
 return defaultRegistry.register(def);
}

/** @param {string} id */
export function unregisterToolAddon(id) {
 return defaultRegistry.unregister(id);
}

/** @param {string} id */
export function getToolAddon(id) {
 return defaultRegistry.get(id);
}

/** @param {Parameters<ReturnType<typeof createToolAddonRegistry>['list']>[0]} [filter] */
export function listToolAddons(filter = {}) {
 return defaultRegistry.list(filter);
}

/**
 * @param {ConceptToolAddonContext} ctx
 * @param {{ surface?: ConceptToolAddonSurface, addonIds?: ReadonlyArray<string> | null }} [opts]
 */
export function resolveToolAddons(ctx, opts = {}) {
 return defaultRegistry.resolveItems(ctx, opts);
}

/**
 * @param {ConceptToolAddonContext} ctx
 * @param {{ surface?: ConceptToolAddonSurface, addonIds?: ReadonlyArray<string> | null }} [opts]
 */
export function collectToolAddonItems(ctx, opts = {}) {
 return defaultRegistry.resolveItems(ctx, opts).items;
}

export function clearToolAddons() {
 defaultRegistry.clear();
}
