export declare function renderColorAndRulesPopoverHtml({ sheet, activeCol, activeRow, rangeRef, themeId, palette, draft, templates, quickRuleText, quickRuleError }: {
    activeCol: any;
    activeRow?: number | undefined;
    draft?: {} | undefined;
    palette: any;
    quickRuleError?: string | undefined;
    quickRuleText?: string | undefined;
    rangeRef: any;
    sheet: any;
    templates?: never[] | undefined;
    themeId: any;
}): string;
export declare function wireColorAndRulesPopover({ popEl, sheet, draft, onDraftChange, onAddRule, onToggleRule, onDeleteRule, onApplyTone, onQuickRuleChange, onQuickRuleSubmit, onApplyTemplate, onSaveTemplate, onDeleteTemplate }: {
    draft: any;
    onAddRule: any;
    onApplyTemplate: any;
    onApplyTone: any;
    onDeleteRule: any;
    onDeleteTemplate: any;
    onDraftChange: any;
    onQuickRuleChange: any;
    onQuickRuleSubmit: any;
    onSaveTemplate: any;
    onToggleRule: any;
    popEl: any;
    sheet: any;
}): void;
