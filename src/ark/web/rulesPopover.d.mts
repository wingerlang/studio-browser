export declare function renderColorAndRulesPopoverHtml({ sheet, activeCol, rangeRef, themeId, palette, draft }: {
    activeCol: any;
    draft?: {} | undefined;
    palette: any;
    rangeRef: any;
    sheet: any;
    themeId: any;
}): string;
export declare function wireColorAndRulesPopover({ popEl, sheet, draft, onDraftChange, onAddRule, onToggleRule, onDeleteRule, onApplyTone }: {
    draft: any;
    onAddRule: any;
    onApplyTone: any;
    onDeleteRule: any;
    onDraftChange: any;
    onToggleRule: any;
    popEl: any;
    sheet: any;
}): void;
