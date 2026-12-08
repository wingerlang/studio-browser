export declare function renderGroupEstimatePopoverHtml({ doc, sheet, cellKey: key, spec, dist, actorId, defaultNumeric, canEdit }: {
    actorId?: string | undefined;
    canEdit?: boolean | undefined;
    cellKey: any;
    defaultNumeric?: null | undefined;
    dist: any;
    doc: any;
    sheet: any;
    spec: any;
}): string;
export declare function wireGroupEstimatePopover({ popEl, unit, onClose, onStart, onSubmitValue, onToggleReveal, onRemove, onOpenMc }: {
    onClose: any;
    onOpenMc: any;
    onRemove: any;
    onStart: any;
    onSubmitValue: any;
    onToggleReveal: any;
    popEl: any;
    unit?: string | undefined;
}): void;
