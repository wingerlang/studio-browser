export declare function createPaletteActions({ state, cmdCtx, resolvedHost, targetTool, apiBase, hasFinder, finderHelpers, availableCommands, qInput, computeVisibleRows, onInsert, onCreateTool, close, render }: {
    apiBase: any;
    availableCommands: any;
    close: any;
    cmdCtx: any;
    computeVisibleRows: any;
    finderHelpers: any;
    hasFinder: any;
    onCreateTool: any;
    onInsert: any;
    qInput: any;
    render: any;
    resolvedHost: any;
    state: any;
    targetTool: any;
}): {
    setInputValue: (nextVal: any) => void;
    loadCommandSubView: (cmd: any, argQuery?: string, { push }?: {
        push?: boolean | undefined;
    }) => Promise<void>;
    handleEscape: () => void;
    runCommandRow: (cmd: any, args?: string) => Promise<void>;
    commitSelection: () => Promise<void>;
    handleFiles: (fileList: any) => Promise<void>;
    handleQueryChanged: (val: any) => void;
};
