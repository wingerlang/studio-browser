export { applyClockWorkflowUpdate, applyTimerUpdate, computeCountdownDisplay, computePomodoroDisplay, computeStopwatchDisplay, computeTimerStateDisplay, createCountdownToken, createTimerToken, createWidgetId, extractSingleTimerToken, formatCountdownMs, msUntilNextOccurrence, parseCountdownSpec, parseCountdownToken, parsePomodoroToken, parseStopwatchToken, parseTimerEditSpec, parseTimerSpec, parseTimerToken, splitMustacheParams } from './liveWidgetClock.mjs';
export { DEFAULT_POLL_OPTIONS, RAG_STATES, STATUS_STATES, applyInteractiveWidgetUpdate, computeCoinDisplay, computeCounterDisplay, computeDiceDisplay, computePollDisplay, computeRagDisplay, computeRatingDisplay, computeWheelDisplay, nextStatusState, parseCoinToken, parseCounterToken, parseDiceToken, parsePickToken, parsePollToken, parseRagToken, parseRatingToken, parseStatusToken, parseWheelToken, pickRandomParticipant, renderDiceFaceSvg, rollDiceValues } from './liveWidgetInteractive.mjs';
export { LIVE_WIDGET_CATALOG, SLASH_WIDGET_CATEGORIES, WORKFLOW_CHIP_ICONS, WORKFLOW_SLASH_MODES, buildSlashWidgetCatalog, buildWorkflowHoverCardParts, buildWorkflowSlashSuggestions, classifyWorkflowWidgetChip, isRegisteredWidgetInner, parseLiveWidgetToken, renderWorkflowWidgetPlainText, scanBalancedMustacheSpans, scanConceptTokens } from './liveWidgetRegistry.mjs';
export { DECISION_STATUSES, applyWorkspaceWidgetUpdate, computeApproveDisplay, computeCheckinDisplay, computeDecisionDisplay, computeGoalDisplay, computeOnlineDisplay, computeProgressDisplay, computeTodoDisplay, computeViewDisplay, createQrToken, extractSingleQrToken, parseApproveToken, parseCheckinToken, parseDecisionToken, parseGoalToken, parseQrToken, parseTodoToken, parseViewToken, renderQrWidgetSvg, sanitizeQrTarget } from './liveWidgetWorkspace.mjs';
/** Byter ut widget-ID:n på klonade/inklistrade `[[timer/status/poll/countdown/pick:...]]`-tokens. */
export declare function regenerateLiveWidgetIdsInText(rawText: any): string;
/** Avgör om en aktör får rösta i live-widgets utifrån dokumentets låsstatus och roll. */
export declare function canVoteInLiveWidgets(doc: any, actor: any, { allowVotes }?: {
    allowVotes?: boolean | undefined;
}): boolean;
/** Bygger en kanonisk `widget.update`-operation utifrån en widget-handling och rumskontext. */
export declare function buildWidgetUpdateOp(act?: {}, roomCtx?: {}): any;
/** Ren, additiv tillståndsreducerare för samtliga 22 live-widgets. */
export declare function applyLiveWidgetUpdate(prevMap: any, op: any, actor: any, at?: number, { canEdit, allowGuestPoll, participants }?: {
    allowGuestPoll?: boolean | undefined;
    canEdit?: boolean | undefined;
    participants?: never[] | undefined;
}): {
    ok: boolean;
    widget: any;
} | {
    ok: boolean;
    error: string;
} | {
    ok: boolean;
    state: any;
    widget: any;
};
/** Läser ett widget-tillstånd från ett kontextobjekt (`widgets`, `liveWidgets` eller `doc.liveWidgets`). */
export declare function readWidgetFromCtx(ctx: any, id: any, nowMs?: number): any;
/** Konverterar live-widgettokens i text till läsbar svensk klartext för rapporter (använder deterministisk skanner). */
export declare function renderLiveWidgetsToPlainText(rawText: any, ctx?: {}): string;
