export declare function renderStudioToolIconNode(doc: any, kind: any, { themeMode, size }?: {
    size?: number | undefined;
    themeMode?: string | undefined;
}): any;
export declare function filterLauncherExistingDocs(docs?: any[], { search, filterTool }?: {
    filterTool?: string | undefined;
    search?: string | undefined;
}): any[];
export declare function renderExistingDocsListNodes(doc: any, studio: any, { themeMode }?: {
    themeMode?: string | undefined;
}): any[];
export declare function renderStudioLauncherModalNode(doc: any, studio: any, { themeMode, toolTemplates, toolMeta, buildModalShell }: {
    buildModalShell: any;
    themeMode?: string | undefined;
    toolMeta?: {} | undefined;
    toolTemplates?: {} | undefined;
}): any;
