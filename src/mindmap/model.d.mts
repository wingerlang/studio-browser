export declare const MINDMAP_COLORS: string[];
export declare const MINDMAP_LAYOUTS: string[];
export declare const MINDMAP_DETAIL_MODES: string[];
export declare function getMindmapPermissions(state: any): {
    editMode: string;
    allowVotes: boolean;
};
export declare function canEditMindmap(state: any, actor: any): boolean;
/** Skapa en ny tankekarta med en rotnod. */
export declare function createMindmapState({ id, title, rootLabel, layoutMode, createdAt }?: {
    createdAt?: number | undefined;
    id?: string | undefined;
    layoutMode?: string | undefined;
    rootLabel?: string | undefined;
    title?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    closedAt: null;
    theme: string;
    layoutMode: string;
    detailMode: string;
    permissions: {
        editMode: string;
        allowVotes: boolean;
    };
    timer: null;
    watermark: null;
    liveWidgets: {};
    rootId: string;
    people: {};
    nodes: {
        root: {
            id: string;
            parentId: null;
            text: string;
            description: string;
            hiddenNotes: string;
            tags: never[];
            color: string;
            collapsed: boolean;
            votes: never[];
            order: number;
            dx: number;
            dy: number;
            authorId: string;
            authorName: string;
            createdAt: number;
        };
    };
};
export declare const MINDMAP_OPS: {
    'node.add'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
        };
    };
    'node.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
            meta?: boolean | undefined;
        };
    };
    'node.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
        };
    };
    'node.move'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
        };
    };
    'node.toggleCollapse'(state: any, op: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
        };
    };
    'node.vote'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: any[];
        };
    };
    'mindmap.resetLayout'(state: any, _op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            nodes: string[];
        };
    };
    'mindmap.settings'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'widget.update'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            widgets: boolean;
        };
    };
    'projection.bind'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
    'projection.unbind'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            all?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            all: boolean;
        };
    };
};
export declare function applyMindmapOp(state: any, op: any, actor?: {
    id: string;
    name: string;
    role: string;
}, at?: number): any;
export declare function projectMindmapState(state: any): any;
export declare function patchForMindmap(state: any, touched: any): {
    seq: any;
    full: any;
} | {
    seq: any;
};
export declare function applyMindmapPatch(state: any, patch: any): any;
/** Beräkna layout (radial, bilateral eller tree) med x/y för varje synlig nod + kanter. */
export declare function layoutMindmap(state: any, modeOverride?: null): {
    positions: {};
    edges: any[];
    width: number;
    height: number;
};
/** Omvandla valda grenar eller toppröstade noder till Live Board-lappar. */
export declare function toLiveBoardItems(state: any, rootNodeId?: null, limit?: number): {
    kind: string;
    text: any;
    color: string;
}[];
