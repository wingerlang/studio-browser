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
export declare function reportToAdaptiveCard(report: any, { boardUrl }?: {}): {
    type: string;
    attachments: {
        contentType: string;
        content: {
            $schema: string;
            type: string;
            version: string;
            body: ({
                type: string;
                size: string;
                weight: string;
                text: any;
                wrap: boolean;
                isSubtle?: undefined;
                spacing?: undefined;
                facts?: undefined;
            } | {
                size?: undefined;
                weight?: undefined;
                type: string;
                isSubtle: boolean;
                spacing: string;
                text: string;
                wrap: boolean;
                facts?: undefined;
            } | {
                size?: undefined;
                weight?: undefined;
                isSubtle?: undefined;
                spacing?: undefined;
                text?: undefined;
                wrap?: undefined;
                type: string;
                facts: {
                    title: string;
                    value: string;
                }[];
            })[];
        };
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
