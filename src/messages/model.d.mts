import { makeMessageRecord, MESSAGE_CHANNELS, MESSAGE_DIRECTIONS, MESSAGE_PARTITIONS, messageRecordToSourceObject, projectMessagesState, sourceObjectToMessageRecord } from './record.mjs';
export { makeMessageRecord, MESSAGE_CHANNELS, MESSAGE_DIRECTIONS, MESSAGE_PARTITIONS, messageRecordToSourceObject, projectMessagesState, sourceObjectToMessageRecord };
/** Skapar ett tomt `Concept | Messages`-dokumentstillstånd. */
export declare function createMessagesState({ id, title, template, starred, createdAt }?: {
    createdAt?: number | undefined;
    id?: string | undefined;
    starred?: boolean | undefined;
    template?: string | undefined;
    title?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    starred: boolean;
    createdAt: number;
    seq: number;
    theme: string;
    surface: string;
    template: string;
    objects: {};
    readStateByActor: {};
    broadcastDrafts: {};
    views: {
        id: any;
        name: string;
        layout: any;
        sort: any;
        limit: number;
        filter: {
            status: any;
            visibility: any;
            category: string;
            kind: any;
            tags: string[];
            search: string;
            starred: boolean;
        };
    }[];
    rules: never[];
    activeViewId: string;
};
/** Kör en reducer-operation på `MessagesDocState`. */
export declare function applyMessagesOp(state: any, op: any, actor: any, at?: number): any;
/** Bygger atomisk invers-operation för `Ctrl+Z` (t.ex. `msg:bindConcept`, `msg:markRead`, `msg:archive`). */
export declare function buildMessagesInverseOp(prevState: any, op: any, actor: any): {
    ops?: undefined;
    title?: undefined;
    conceptId?: undefined;
    type: string;
    id: any;
    read: boolean;
    archived?: undefined;
    ids?: undefined;
} | {
    ops?: undefined;
    title?: undefined;
    conceptId?: undefined;
    type: string;
    ids: any;
    read: boolean;
    archived?: undefined;
    id?: undefined;
} | {
    title?: undefined;
    conceptId?: undefined;
    read?: undefined;
    type: string;
    ops: any;
    archived?: undefined;
    id?: undefined;
    ids?: undefined;
} | {
    ops?: undefined;
    title?: undefined;
    conceptId?: undefined;
    read?: undefined;
    type: string;
    id: any;
    archived: boolean;
    ids?: undefined;
} | {
    ops?: undefined;
    title?: undefined;
    conceptId?: undefined;
    read?: undefined;
    type: string;
    ids: any;
    archived: boolean;
    id?: undefined;
} | {
    ops?: undefined;
    title?: undefined;
    read?: undefined;
    archived?: undefined;
    type: string;
    id: any;
    conceptId: any;
    ids?: undefined;
} | {
    ops?: undefined;
    title?: undefined;
    read?: undefined;
    archived?: undefined;
    id?: undefined;
    type: string;
    ids: any;
    conceptId: any;
} | {
    ops?: undefined;
    conceptId?: undefined;
    read?: undefined;
    archived?: undefined;
    id?: undefined;
    ids?: undefined;
    type: string;
    title: any;
} | null;
/** Applicerar en WebSocket-patch på klientsidans `MessagesDocState`. */
export declare function applyMessagesPatch(state: any, patch: any): any;
