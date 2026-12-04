// Gemensamma modellprimitiver för Concept-verktygen: ID-hantering, textklampning,
// kanonisk liveRef-normalisering och additivt grundskal för dokumenttillstånd.

export const DEFAULT_TOOL_SCHEMA_VERSION = 1;

/** Klampar och normaliserar blanksteg i korta etiketter/rubriker. */
export function clampText(value, max = 140) {
 return String(value ?? '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, max);
}

/** Validerar säkra entitets-ID:n (1..64 alfanumeriska tecken, _ eller -). */
export function isId(id) {
 return typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id);
}

/** Genererar ett unikt kort-ID med prefix. */
export function nextId(prefix = 'id') {
 return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/** Returnerar standardiserat reducer-fel. */
export function fail(error) {
 return {ok: false, error: String(error || 'Okänt fel.')};
}

/** Normaliserar en `liveRef`-pekare likformigt över alla verktyg (null om ogiltig). */
export function normalizeLiveRef(raw) {
 if (!raw || typeof raw !== 'object') return null;
 const sourceRoomId = clampText(raw.sourceRoomId, 96);
 const entityId = clampText(raw.entityId || raw.sourceEntityId || '', 96);
 const sourcePageId = clampText(raw.sourcePageId || '', 96);
 if (!sourceRoomId || (!entityId && !sourcePageId)) return null;
 const field = clampText(raw.field || 'entity', 32) || 'entity';
 const sourceTool = clampText(raw.sourceTool || '', 32);
 const sourceTitle = clampText(raw.sourceTitle || '', 120);
 /** @type {Record<string, any>} */
 const out = {
  sourceRoomId,
  sourceTool: sourceTool || 'notes',
  ...(entityId ? {entityId} : {}),
  ...(raw.sourceEntityId ? {sourceEntityId: clampText(raw.sourceEntityId, 96)} : {}),
  ...(sourcePageId ? {sourcePageId} : {}),
  ...(raw.sourceBlockId ? {sourceBlockId: clampText(raw.sourceBlockId, 96)} : {}),
  field
 };
 if (sourceTitle) out.sourceTitle = sourceTitle;
 if (raw.itemId) out.itemId = clampText(raw.itemId, 96);
 if (raw.rowIndex !== undefined && raw.rowIndex !== null && Number.isFinite(Number(raw.rowIndex))) {
  out.rowIndex = Math.max(0, Math.round(Number(raw.rowIndex)));
 }
 if (raw.colIndex !== undefined && raw.colIndex !== null && Number.isFinite(Number(raw.colIndex))) {
  out.colIndex = Math.max(0, Math.round(Number(raw.colIndex)));
 }
 if (raw.itemIndex !== undefined && raw.itemIndex !== null && Number.isFinite(Number(raw.itemIndex))) {
  out.itemIndex = Math.max(0, Math.round(Number(raw.itemIndex)));
 }
 return out;
}

/**
 * Returnerar additivt grundskal (`schemaVersion`, `kind`, `seq`, `createdAt`, `theme`, `timer`, `watermark`, `permissions`, `liveWidgets`).
 * @param {string} kind
 * @param {Record<string, any>} [overrides]
 */
export function createBaseDocMeta(kind, overrides = {}) {
 const createdAt = Number.isFinite(Number(overrides.createdAt)) ? Number(overrides.createdAt) : Date.now();
 return {
  schemaVersion: DEFAULT_TOOL_SCHEMA_VERSION,
  kind: String(kind || 'whiteboard'),
  seq: Number.isFinite(Number(overrides.seq)) ? Number(overrides.seq) : 0,
  createdAt,
  theme: typeof overrides.theme === 'string' && overrides.theme.trim() ? overrides.theme.trim() : 'space',
  timer: overrides.timer ?? null,
  watermark: overrides.watermark ?? {preset: 'none', text: '', imageUrl: ''},
  permissions: overrides.permissions ?? {editMode: 'collab'},
  liveWidgets: overrides.liveWidgets && typeof overrides.liveWidgets === 'object' ? overrides.liveWidgets : {}
 };
}
