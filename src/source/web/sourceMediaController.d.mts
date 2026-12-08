export declare const VIEW_MODE_LABELS: {
    cards: string;
    gallery: string;
    table: string;
    tree: string;
};
export declare const KIND_LABELS: {
    photo: string;
    card: string;
    event: string;
    kpi: string;
    person: string;
    note: string;
    file: string;
    'org-node': string;
    mail: string;
    decision: string;
};
export declare const KIND_ICONS: {
    photo: string;
    card: string;
    event: string;
    kpi: string;
    person: string;
    note: string;
    file: string;
    'org-node': string;
    mail: string;
    decision: string;
};
export declare const QUICK_FILTER_KINDS: string[];
export declare const INLINE_FALLBACK_MAX_BYTES = 350000;
export declare const IMAGE_EXT_RE: RegExp;
export declare const TEXT_EXT_RE: RegExp;
export declare function readFileAsDataUrl(file: any): Promise<any>;
export declare function readCsrfHeaders(): {
    'X-Requested-With': string;
};
/** @param {HTMLElement & { roomId?: string }} host @param {Record<string, string>} [extra] */
export declare function buildSourceAuthHeaders(host: HTMLElement & {
    roomId?: string;
}, extra?: Record<string, string>): Record<string, string>;
export declare function formatKpiLine(o: any): string;
export declare function buildObjectDetailLines(o: any): any[];
export declare function formatObjectMarkdown(o: any): string;
export declare function slugifyFilename(name: any): string;
export declare function toSourceAttachmentSummary(o: any): {
    blobId: string;
    sha256: string;
    url: string;
    thumbUrl: string;
    mime: string;
    filename: string;
    size: number | null;
    width: number | null;
    height: number | null;
    createdAt: number;
} | null;
export declare function isAttachmentSourceObject(o: any): boolean;
export declare function isSignalSourceObject(o: any): boolean;
export declare function extractFieldsFromForm(kind: any, fd: any): {};
export declare function uploadSingleMediaFile(host: any, file: any): Promise<{
    blobId: any;
    url: any;
    thumbUrl: any;
    mime: any;
    filename: any;
    width: any;
    height: any;
} | null>;
export declare function attachFileToObject(host: any, objectId: any, file: any): Promise<boolean>;
export declare function uploadFilesToSource(host: any, fileList: any): Promise<void>;
export declare function syncBrowserDirectory(host: any): Promise<void>;
export declare function sendSourceItemsToTarget(host: any, targetTool?: null, items?: any[]): void;
