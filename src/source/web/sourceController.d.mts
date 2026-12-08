import { COMMAND_COLLECT_EVENT } from '../../suite/commands.mjs';
export declare function loadLocalStars(): Set<any>;
export declare function saveLocalStars(set: any): void;
export declare function loadLocalDocs(): any;
export declare function saveLocalDocs(map: any): void;
export declare function saveLocalDoc(doc: any): void;
export declare function localCatalogEntries(): {
    id: any;
    title: any;
    objectCount: number;
    views: any;
    starred: boolean;
    updatedAt: any;
    access: {
        mode: string;
    };
    local: boolean;
}[];
export declare function mergeSourceCatalogWithLocal(host: any, serverList?: any[]): any[];
export declare function loadSourceCatalog(host: any): Promise<void>;
export declare function toggleSourceStar(host: any, sourceId: any): Promise<void>;
export declare function createLocalSourceDoc(host: any, { title, template }?: {
    template?: string | undefined;
    title?: string | undefined;
}): void;
export declare function createNewSource(host: any, { title, template }?: {
    template?: string | undefined;
    title?: string | undefined;
}): Promise<void>;
export declare function connectSourceRealtime(host: any): any;
export declare function handleSourceCommandCollect(host: any, e: any): void;
export declare function wireSourceHubEvents(host: any): void;
export { COMMAND_COLLECT_EVENT };
