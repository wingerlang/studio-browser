export declare function el(doc: any, tag: any, attrs?: {}, children?: any[]): any;
export declare function labeledInput(doc: any, labelText: any, attrs: any): any;
export declare function labeledSelect(doc: any, labelText: any, attrs: any, options: any): any;
export declare function kindOptions(selectedKind?: string): {
    value: string;
    selected: boolean;
    label: string;
}[];
export declare function renderKindFieldsNode(doc: any, kind: any, obj?: null, { canMutate }?: {
    canMutate?: boolean | undefined;
}): any;
export declare function renderInspectorNode(doc: any, host: any, categories?: any[], allObjects?: any[]): any;
export declare function renderBulkDockNode(doc: any, host: any, allObjects: any): any;
export declare function renderSourceModalNode(doc: any, host: any, categories?: any[]): any;
export declare function renderSourceHubNode(doc: any, host: any): any;
