export type ItemMeta = import('../types/core.d.mts').ItemMeta;
export type ItemMetaComment = import('../types/core.d.mts').ItemMetaComment;
export type PrincipalIdentity = import('../types/core.d.mts').PrincipalIdentity;
/** @typedef {import('../types/core.d.mts').ItemMeta} ItemMeta */
/** @typedef {import('../types/core.d.mts').ItemMetaComment} ItemMetaComment */
/** @typedef {import('../types/core.d.mts').PrincipalIdentity} PrincipalIdentity */
export declare const ITEM_META_OP_TYPES: readonly string[];
export declare const DEFAULT_ITEM_META_EMOJIS: readonly string[];
export declare const DEFAULT_ITEM_META_ICONS: readonly string[];
/** Avgör om en operationstyp tillhör den universella itemMeta-sviten. */
export declare function isItemMetaOpType(type: any): boolean;
/**
 * Normaliserar valfri rå metadata till ett rent, deterministiskt `ItemMeta`-objekt utan tomma fält.
 * @param {unknown} raw
 * @returns {ItemMeta}
 */
export declare function normalizeItemMeta(raw: unknown): ItemMeta;
/** Returnerar `true` om `meta` saknar all metadata (inga reaktioner, likes, röster, ikon, kommentarer eller taggar). */
export declare function isItemMetaEmpty(meta: any): boolean;
/** Returnerar normaliserad `ItemMeta` om innehåll finns, annars `undefined` för 100 % bakåtkompatibel lagring. */
export declare function pruneItemMeta(meta: any): import("../types/core.d.mts").ItemMeta | undefined;
/**
 * Tillämpar en deterministisk `meta:*`-operation utan att mutera indata.
 * @param {ItemMeta | null | undefined} meta
 * @param {{ type: string, actorId?: string, actorName?: string, emoji?: string, value?: number | null, vote?: number | null, points?: number | null, delta?: number, icon?: string | null, text?: string, commentId?: string, id?: string, parentId?: string | null, visibility?: string, key?: string, cellKey?: string, targetId?: string, blockId?: string, row?: number | string }} op
 * @param {Partial<PrincipalIdentity> | null | undefined} [actor]
 * @param {number} [at]
 * @returns {ItemMeta}
 */
export declare function applyItemMetaOp(meta: ItemMeta | null | undefined, op: {
    type: string;
    actorId?: string;
    actorName?: string;
    emoji?: string;
    value?: number | null;
    vote?: number | null;
    points?: number | null;
    delta?: number;
    icon?: string | null;
    text?: string;
    commentId?: string;
    id?: string;
    parentId?: string | null;
    visibility?: string;
    key?: string;
    cellKey?: string;
    targetId?: string;
    blockId?: string;
    row?: number | string;
}, actor?: Partial<PrincipalIdentity> | null | undefined, at?: number): ItemMeta;
/**
 * Gemensam modellhjälpare för Board-lapp, Notes-block, Mindmap-nod och Deck-slide/block.
 * @template {Record<string, unknown> & { meta?: ItemMeta }} TEntity
 * @param {TEntity} entity
 * @param {{ type: string } & Record<string, unknown>} op
 * @param {Partial<PrincipalIdentity> | null | undefined} [actor]
 * @param {number} [at]
 * @returns {{ entity: TEntity, changed: boolean }}
 */
export declare function applyMetaOpToEntity<TEntity extends Record<string, unknown> & {
    meta?: ItemMeta;
}>(entity: TEntity, op: {
    type: string;
} & Record<string, unknown>, actor?: Partial<PrincipalIdentity> | null | undefined, at?: number): {
    entity: TEntity;
    changed: boolean;
};
/**
 * Slår ihop flera `ItemMeta`-poster (t.ex. vid `cell:merge` i Ark eller `note.merge` i Board).
 * @param {Array<ItemMeta | null | undefined>} list
 * @returns {ItemMeta | undefined}
 */
export declare function mergeItemMetaList(list: Array<ItemMeta | null | undefined>): ItemMeta | undefined;
/** Summerar alla röster i `meta.votes`. @param {ItemMeta | null | undefined} meta */
export declare function countVotes(meta: ItemMeta | null | undefined): number;
/** Räknar antal gillanden i `meta.likes`. @param {ItemMeta | null | undefined} meta */
export declare function countLikes(meta: ItemMeta | null | undefined): number;
/** Räknar antal kommentarer i `meta.comments`. @param {ItemMeta | null | undefined} meta */
export declare function countComments(meta: ItemMeta | null | undefined): number;
/** Räknar antal reaktioner totalt eller för en viss emoji. @param {ItemMeta | null | undefined} meta @param {string | null} [emoji] */
export declare function countReactions(meta: ItemMeta | null | undefined, emoji?: string | null): number;
/**
 * Zero-Leak: strippar all `ItemMeta` för `redacted`/`invisible` objekt (returnerar alltid `undefined`, 0 bytes läcka).
 * @param {unknown} _meta
 * @returns {undefined}
 */
export declare function stripItemMetaForRedacted(_meta: unknown): undefined;
/**
 * Projicerar `ItemMeta` för en mottagare med stöd för tyst runda, kommentarsynlighet, dold röstning och anonymisering.
 * @param {ItemMeta | null | undefined} meta
 * @param {string} viewerId
 * @param {{ itemAuthorId?: string | null, hidden?: boolean, anonymous?: boolean, showVotes?: boolean }} [opts]
 * @returns {ItemMeta | undefined}
 */
export declare function projectItemMeta(meta: ItemMeta | null | undefined, viewerId: string, { itemAuthorId, hidden, anonymous, showVotes }?: {
    itemAuthorId?: string | null;
    hidden?: boolean;
    anonymous?: boolean;
    showVotes?: boolean;
}): ItemMeta | undefined;
/**
 * Delad manifest-deklaration för universella `meta:*`-operationer tvärs över Concept-verktyg.
 * @param {Record<string, string>} [targetParams]
 * @returns {Record<string, { description: string, risk: 'write' | 'destructive', params: Record<string, string> }>}
 */
export declare function itemMetaManifestOps(targetParams?: Record<string, string>): Record<string, {
    description: string;
    risk: 'write' | 'destructive';
    params: Record<string, string>;
}>;
