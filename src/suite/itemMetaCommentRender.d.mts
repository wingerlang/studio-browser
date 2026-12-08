/**
 * Formats a comment timestamp into concise local Swedish time (`HH:MM` today, else `d mmm HH:MM`) plus full ISO-like tooltip.
 * @param {number | string | null | undefined} at
 * @param {number} [now]
 * @returns {{ short: string, full: string }}
 */
export declare function formatCommentTimestamp(at: number | string | null | undefined, now?: number): {
    short: string;
    full: string;
};
/**
 * Creates a pure-DOM `<svg>` dice face (with zero `.innerHTML =`). Returns null in non-SVG mock DOMs.
 * @param {Document} doc
 * @param {number | null | undefined} value
 * @param {number} [sides]
 * @returns {SVGSVGElement | null}
 */
export declare function createDiceFaceSvgEl(doc: Document, value: number | null | undefined, sides?: number): SVGSVGElement | null;
export type RichCommentRenderOpts = {
    catalog?: import('./conceptChipsTokens.mjs').ChipCatalog | null;
    getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
    getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
    widgetScope?: string;
    onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null;
    localDiceMap?: Map<string, Record<string, unknown>> | null;
    onDiceRolled?: (() => void) | null;
};
/**
 * @typedef {{
 *  catalog?: import('./conceptChipsTokens.mjs').ChipCatalog | null,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  widgetScope?: string,
 *  onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null,
 *  localDiceMap?: Map<string, Record<string, unknown>> | null,
 *  onDiceRolled?: (() => void) | null
 * }} RichCommentRenderOpts
 */
/**
 * Renders comment text into safe DOM nodes with rich Concept chips (`@mentions`, `{{dice}}`, `{{2d6}}`, etc.).
 * @param {Document} doc
 * @param {Element} container
 * @param {string} rawText
 * @param {RichCommentRenderOpts} [opts]
 */
export declare function appendRichCommentNodes(doc: Document, container: Element, rawText: string, opts?: RichCommentRenderOpts): void;
export declare function appendMetaIcon(doc: any, parent: any, iconName: any, fallbackText: any, size?: number): void;
export declare function formatMetaTargetTitle(targetId: any): string;
export declare function isFloatingPickerOrCard(node: any): boolean;
/**
 * Builds the comments list + composer section for `openItemMetaPopover` without `.innerHTML =`.
 * @param {Document} doc
 * @param {{
 *  comments?: Array<import('../types/core.d.mts').ItemMetaComment>,
 *  targetId?: string,
 *  actorId?: string,
 *  actorRole?: string,
 *  readOnly?: boolean,
 *  draftText?: string,
 *  localDiceMap?: Map<string, Record<string, unknown>>,
 *  opts?: {
 *   getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null,
 *   getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *   getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *   getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *   onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null
 *  },
 *  runOp: (op: Record<string, unknown>) => Promise<void>,
 *  onRerender: () => void
 * }} ctx
 */
export declare function buildMetaCommentsSection(doc: Document, ctx: {
    comments?: Array<import('../types/core.d.mts').ItemMetaComment>;
    targetId?: string;
    actorId?: string;
    actorRole?: string;
    readOnly?: boolean;
    draftText?: string;
    localDiceMap?: Map<string, Record<string, unknown>>;
    opts?: {
        getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null;
        getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
        getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null;
        getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null;
        onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null;
    };
    runOp: (op: Record<string, unknown>) => Promise<void>;
    onRerender: () => void;
}): HTMLDivElement;
