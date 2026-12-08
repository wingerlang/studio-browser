export type ConceptChip = import('./conceptChipsTokens.mjs').ConceptChip;
/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */
export declare const CHIP_ICON_BY_KIND: {
    todo: "☑";
    decision: "⚖";
    checkin: "📍";
    goal: "🎯";
    view: "🔎";
    counter: "🔢";
    rating: "★";
    coin: "🪙";
    wheel: "🎡";
    rag: "🚦";
    stopwatch: "⏱";
    pomodoro: "🍅";
    approve: "✍";
    link: string;
    clock: string;
    stream: string;
    msg: string;
    timer: string;
    status: string;
    poll: string;
    countdown: string;
    pick: string;
    online: string;
    progress: string;
    qr: string;
    dice: string;
    slider: string;
    chart: string;
};
export declare function renderChipSpanHtml(chip: any, occ?: number): string;
/**
 * Renders raw Concept text (with [[ref:...]], [[link:...]], {{...}}, @konst.*, [[img:...]], @hh:mm och live-widgets) as safe rich HTML
 * with sleek non-editable Concept chips inside text/edit surfaces.
 */
export declare function renderRichConceptHtml(rawText: any, { resolveToken, graphResolved, catalog, allowUnmatchedMention, getWidgetState, getRoomTimer, getRoomContext, widgetScope, now, preserveContextTokens }?: {
    allowUnmatchedMention?: boolean | undefined;
    catalog?: null | undefined;
    getRoomContext?: null | undefined;
    getRoomTimer?: null | undefined;
    getWidgetState?: null | undefined;
    graphResolved?: null | undefined;
    now?: number | undefined;
    preserveContextTokens?: boolean | undefined;
    resolveToken?: null | undefined;
    widgetScope?: string | undefined;
}): string;
/** Skapar ett levande DOM-chip (`<span class="c-chip ...">`) för omedelbar infogning i contenteditable. */
export declare function createChipElement(item: any, displayText: any, rawToken: any, opts?: {}): HTMLSpanElement;
/**
 * Walks a rich contenteditable DOM subtree and serializes `.c-chip` pills back into canonical raw tokens.
 */
export declare function serializeRichEditable(rootEl: any): any;
export declare function convertTokenToPlainText(rawText: any, rawToken: any, plainText: any, occurrence?: number): string;
/** Konverterar alla [[ref:...]], [[link:...]], [[img:...]], [[timer/status/poll/countdown/pick/progress/qr:...]] och [@namn]-koder i en text till läsbar vanlig text. */
export declare function convertBracketTokensToReadable(rawText: any, { catalog, resolveToken, graphResolved, getWidgetState, getRoomTimer, getRoomContext, now }?: {
    catalog?: null | undefined;
    getRoomContext?: null | undefined;
    getRoomTimer?: null | undefined;
    getWidgetState?: null | undefined;
    graphResolved?: null | undefined;
    now?: number | undefined;
    resolveToken?: null | undefined;
}): string;
