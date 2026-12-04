export declare function buildMindmapReport(state: any): {
    kind: string;
    id: string;
    title: string;
    itemCount: number;
    summary: string;
    markdown: string;
};
export declare function mindmapToMermaid(state: any): string;
export declare function mindmapToMarkdown(report: any): string;
export declare function mindmapToHtml(report: any): string;
