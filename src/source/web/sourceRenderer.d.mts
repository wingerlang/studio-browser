export declare function renderKindVisualNode(doc: any, o: any, mode: any, { canMutate }?: {
    canMutate?: boolean | undefined;
}): any;
export declare function renderObjectCardNode(doc: any, o: any, mode: any, { selected, inspected, canMutate }: {
    canMutate: any;
    inspected: any;
    selected: any;
}): any;
export declare function renderKpiSummaryBarNode(doc: any, items: any): any;
export declare function renderCanvasContentNodes(doc: any, items: any, mode: any, host: any): any[];
export declare function renderSourceWorkspaceNodes(doc: any, host: any): {
    items: any[];
    main: any;
    bulkDock: any;
    modal: any;
};
