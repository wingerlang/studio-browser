// Master-register för svitens varumärke, programnamn och taglines.
// Byt namn på hela sviten eller enskilda verktyg här på ett enda ställe –
// alla webbkomponenter, rapporter och värdappar (t.ex. C3) läser direkt härifrån.

const TOOL_ALIASES = Object.freeze({
 live_board: 'whiteboard',
 board: 'whiteboard',
 live_pulse: 'pulse',
 mind: 'mindmap',
 src: 'source',
 msg: 'messages',
 mail: 'messages',
 inbox: 'messages',
 space: 'studio'
});

export const DEFAULT_SUITE_BRAND = Object.freeze({
 suite: 'Concept',
 separator: ' | ',
 workspace: 'Concept | Space',
 workspaceShort: 'CONCEPT',
 finder: 'Magic Finder',
 tools: Object.freeze({
  whiteboard: Object.freeze({
   name: 'Board',
   tagline: 'Realtidswhiteboard med flikar, lappar, sektioner, tyst runda, magneter och 100p.'
  }),
  pulse: Object.freeze({
   name: 'Pulse',
   tagline: 'Ordmoln, omröstning, skala, levande stämningsvåg och Topp-2-duell i realtid.'
  }),
  mindmap: Object.freeze({
   name: 'Mind',
   tagline: 'Samarbets-tankekarta med grenar, hopfällning och export till lappar.'
  }),
  deck: Object.freeze({
   name: 'Deck',
   tagline: 'Interaktiva presentationer i realtid med följ-ledare, Q&A, reaktioner och inbäddade verktyg.'
  }),
  notes: Object.freeze({
   name: 'Notes',
   tagline: 'Snabbkort som Google Keep + anteckningsbok som OneNote med checklistor, tabeller & live datakällor.'
  }),
  ark: Object.freeze({
   name: 'Ark',
   tagline: 'Realtidskalkyl med formler, kolumntyper och sömlösa live-länkar.'
  }),
  source: Object.freeze({
   name: 'Source',
   tagline: 'Kurateringsbart källflöde med inkorg, regler, vyer och gemensam Blob Store.'
  }),
  messages: Object.freeze({
   name: 'Messages',
   tagline: 'Enhetlig kommunikationsbas för mejl, meddelanden, @notiser och förhandsvisade utskick.'
  }),
  studio: Object.freeze({
   name: 'Space',
   tagline: 'Master-arbetsyta med flikar, dynamisk split-screen, dra-för-att-dela och samlad rapport.'
  })
 })
});

/**
 * @returns {{
 *  suite: string,
 *  separator: string,
 *  workspace: string,
 *  workspaceShort: string,
 *  finder: string,
 *  tools: Record<string, { name?: string, tagline?: string }>
 * }}
 */
function cloneDefaultBrand() {
 return {
  suite: DEFAULT_SUITE_BRAND.suite,
  separator: DEFAULT_SUITE_BRAND.separator,
  workspace: DEFAULT_SUITE_BRAND.workspace,
  workspaceShort: DEFAULT_SUITE_BRAND.workspaceShort,
  finder: DEFAULT_SUITE_BRAND.finder,
  tools: Object.fromEntries(Object.entries(DEFAULT_SUITE_BRAND.tools).map(([k, v]) => [k, {...v}]))
 };
}

export const SUITE_BRAND = cloneDefaultBrand();

export function normalizeBrandToolKey(toolId) {
 const key = String(toolId ?? '')
  .trim()
  .toLowerCase();
 return TOOL_ALIASES[key] ?? key;
}

export function getSuiteBrand() {
 return SUITE_BRAND;
}

export function suiteName() {
 return SUITE_BRAND.suite;
}

export function toolShortName(toolId) {
 const key = normalizeBrandToolKey(toolId);
 return SUITE_BRAND.tools[key]?.name ?? String(toolId ?? '');
}

export function toolFullName(toolId) {
 const key = normalizeBrandToolKey(toolId);
 if (key === 'studio' && SUITE_BRAND.workspace) {
  return SUITE_BRAND.workspace;
 }
 const short = toolShortName(key);
 return short ? `${SUITE_BRAND.suite}${SUITE_BRAND.separator}${short}` : SUITE_BRAND.suite;
}

export function toolTagline(toolId) {
 const key = normalizeBrandToolKey(toolId);
 return SUITE_BRAND.tools[key]?.tagline ?? '';
}

/**
 * Tillåt värdappar eller framtida konfiguration att byta namn på sviten eller enskilda verktyg vid körning.
 */
export function configureSuiteBrand(overrides = {}) {
 if (typeof overrides.suite === 'string' && overrides.suite.trim()) {
  SUITE_BRAND.suite = overrides.suite.trim();
 }
 if (typeof overrides.separator === 'string') {
  SUITE_BRAND.separator = overrides.separator;
 }
 if (typeof overrides.workspaceShort === 'string' && overrides.workspaceShort.trim()) {
  SUITE_BRAND.workspaceShort = overrides.workspaceShort.trim();
 }
 if (typeof overrides.finder === 'string' && overrides.finder.trim()) {
  SUITE_BRAND.finder = overrides.finder.trim();
 }
 if (overrides.tools && typeof overrides.tools === 'object') {
  for (const [rawKey, entry] of Object.entries(overrides.tools)) {
   const key = normalizeBrandToolKey(rawKey);
   if (!entry || typeof entry !== 'object') continue;
   SUITE_BRAND.tools[key] = {
    ...(SUITE_BRAND.tools[key] ?? {}),
    ...(typeof entry.name === 'string' && entry.name.trim() ? {name: entry.name.trim()} : {}),
    ...(typeof entry.tagline === 'string' ? {tagline: entry.tagline} : {})
   };
  }
 }
 if (typeof overrides.workspace === 'string' && overrides.workspace.trim()) {
  SUITE_BRAND.workspace = overrides.workspace.trim();
 } else {
  const spaceName = SUITE_BRAND.tools.studio?.name || 'Space';
  SUITE_BRAND.workspace = `${SUITE_BRAND.suite}${SUITE_BRAND.separator}${spaceName}`;
 }
 return SUITE_BRAND;
}

/**
 * Registrerar ett värdspecifikt verktyg eller tillägg i svitens varumärkesregister.
 * @param {string} rawKey
 * @param {{ name?: string, tagline?: string }} [entry]
 */
export function registerSuiteBrandTool(rawKey, entry = {}) {
 const key = normalizeBrandToolKey(rawKey);
 if (!key || !entry || typeof entry !== 'object') return null;
 SUITE_BRAND.tools[key] = {
  ...(SUITE_BRAND.tools[key] ?? {}),
  ...(typeof entry.name === 'string' && entry.name.trim() ? {name: entry.name.trim()} : {}),
  ...(typeof entry.tagline === 'string' ? {tagline: entry.tagline} : {})
 };
 return SUITE_BRAND.tools[key];
}

export function resetSuiteBrand() {
 const fresh = cloneDefaultBrand();
 SUITE_BRAND.suite = fresh.suite;
 SUITE_BRAND.separator = fresh.separator;
 SUITE_BRAND.workspace = fresh.workspace;
 SUITE_BRAND.workspaceShort = fresh.workspaceShort;
 SUITE_BRAND.finder = fresh.finder;
 SUITE_BRAND.tools = fresh.tools;
 return SUITE_BRAND;
}
