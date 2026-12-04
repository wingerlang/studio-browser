export declare const NOTES_TEMPLATES: string[];
export declare const NOTES_VIEW_MODES: string[];
export declare const NOTES_BLOCK_KINDS: string[];
export declare function createNotesState({ id, title, theme, watermark, viewMode, template }?: {
    id?: string | undefined;
    template?: string | undefined;
    theme?: string | undefined;
    title?: string | undefined;
    viewMode?: string | undefined;
    watermark?: null | undefined;
}): {
    schemaVersion: number;
    kind: string;
    seq: number;
    createdAt: number;
    id: string;
    title: string;
    theme: string;
    watermark: {
        preset: string;
        text: string;
        imageUrl: string;
    };
    timer: null;
    liveWidgets: {};
    permissions: {
        editMode: string;
    };
    viewMode: string;
    sections: {
        sec_inbox: {
            id: string;
            title: string;
            color: string;
            order: number;
            createdAt: number;
        };
    };
    pages: {};
    activeSectionId: string;
    activePageId: null;
};
export declare function getNotesPermissions(doc: any): {
    editMode: any;
};
export declare function canAddNotes(doc: any, me: any): boolean;
export declare function canEditNotes(doc: any, me: any, page?: null): boolean;
export declare function applyNotesOp(doc: any, op: any, actor?: {
    id: string;
    name: string;
    role: string;
}, at?: number): any;
export declare function applyNotesPatch(doc: any, patch: any): any;
export declare function getChecklistProgress(page: any): {
    total: number;
    done: number;
};
