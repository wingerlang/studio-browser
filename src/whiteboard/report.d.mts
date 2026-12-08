export declare const DEFAULT_REPORT_INCLUDE: Readonly<{
    highlights: true;
    topPicks: true;
    actions: true;
    openActions: true;
    clusters: true;
    sections: true;
    comments: true;
    participants: true;
    embeds: true;
    timeline: true;
}>;
/** @param {import('./model.mjs').BoardState} state */
export declare function buildReport(state: import('./model.mjs').BoardState, { now, activity, childReports, include, sectionIds, anonymize }?: {
    activity?: never[] | undefined;
    anonymize?: boolean | undefined;
    childReports?: never[] | undefined;
    include?: {} | undefined;
    now?: number | undefined;
    sectionIds?: null | undefined;
}): any;
export declare function reportToMarkdown(report: any): string;
export declare function reportToHtml(report: any): string;
export declare function reportToCsv(report: any): string;
/** Adaptive Card för Teams (inkommande webhook / Workflows). */
export declare function reportToAdaptiveCard(report: any, { boardUrl }?: {
    boardUrl?: string | undefined;
}): {
    type: string;
    attachments: {
        contentType: string;
        content: Record<string, unknown>;
    }[];
};
export declare const REPORT_FORMATS: {
    md: {
        type: string;
        ext: string;
        render: typeof reportToMarkdown;
    };
    html: {
        type: string;
        ext: string;
        render: typeof reportToHtml;
    };
    csv: {
        type: string;
        ext: string;
        render: typeof reportToCsv;
    };
    json: {
        type: string;
        ext: string;
        render: (r: any) => string;
    };
};
