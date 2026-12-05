export declare function startWhatIfSlider(host: any, targetKey?: null): void;
export declare function updateWhatIfValue(host: any, val: any): void;
export declare function refreshWhatIfGrid(host: any): void;
export declare function commitWhatIf(host: any): void;
export declare function cancelWhatIf(host: any): void;
export declare function normalizeGoalTargetValue(rawInput: any, colType: any): string;
export declare function formatGoalNum(val: any): string;
export declare function startGoalSeek(host: any, key?: null, { initialTarget }?: {
    initialTarget?: string | undefined;
}): void;
export declare function recomputeGoalSeekPreview(host: any, { skipDomSync }?: {
    skipDomSync?: boolean | undefined;
}): void;
export declare function syncGoalSeekHighlights(host: any): void;
export declare function goalSeekPreviewText(host: any): any;
export declare function refreshGoalSeekBanner(host: any): void;
export declare function commitGoalSeek(host: any): void;
export declare function cancelGoalSeek(host: any): void;
export declare function saveScenario(host: any, nameRaw: any, { setBase, visibility }?: {
    setBase?: boolean | undefined;
    visibility?: string | undefined;
}): void;
export declare function applyScenario(host: any, id: any): void;
export declare function addWidgetFromActiveCell(host: any, explicitKind?: null): void;
export declare function startSandboxBranch(host: any): void;
export declare function commitSandboxAsProposal(host: any, title?: string): void;
export declare function cancelSandboxBranch(host: any): void;
export declare function toggleProposalPreview(host: any, id: any): void;
export declare function acceptProposalBranch(host: any, id: any): void;
export declare function discardProposalBranch(host: any, id: any): void;
export declare function renderWidgetsStripHtml(host: any): string;
export declare function renderWidgetModeHtml(host: any, themeId: any): string;
