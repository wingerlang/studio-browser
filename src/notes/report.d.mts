/** Omvandlar interna graph-/Entra-länk-taggar och live-widgets till läsbar löptext (t.ex. @André) i Notes. */
export declare function humanizeNotesText(raw: any, ctx?: {}): string;
export declare function buildNotesReport(doc: any): {
    kind: string;
    id: any;
    title: string;
    sectionCount: number;
    itemCount: number;
    summary: string;
    markdown: string;
};
export declare function notesToMarkdown(doc: any): string;
export declare function notesToHtml(doc: any): string;
