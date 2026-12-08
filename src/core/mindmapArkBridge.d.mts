import { MINDMAP_ARK_COLUMNS, buildDirectChildrenSumFormula, extractMindmapNodeValue, resolveMindmapNodeVisibility } from './mindmapArkBridgeHelpers.mjs';
export { MINDMAP_ARK_COLUMNS, buildDirectChildrenSumFormula, extractMindmapNodeValue, resolveMindmapNodeVisibility };
export type MindmapProjectionBinding = import('../types/core.d.mts').LiveProjectionBinding;
export type MindmapPrincipalContext = import('../types/core.d.mts').PrincipalContext;
/** Skapar en additiv 1:1-bindning mellan ett Mindmap-rum och ett Ark-blad. */
export declare function createMindmapArkBinding({ id, mindmapId, arkId, sheetId, direction, now }: {
    arkId: any;
    direction?: string | undefined;
    id?: string | undefined;
    mindmapId: any;
    now?: number | undefined;
    sheetId?: string | undefined;
}): MindmapProjectionBinding;
/** Returnerar `true` om operationen är ett eko från samma projektion eller redan sedd `sourceOpId`. */
export declare function isMindmapProjectionEcho(op: any, bindingId: any, seenOpIds?: null): boolean;
/** Projicerar Mindmap-träd 1:1 till indenterade Ark-rader med automatisk `=SUMMA` över direkta barn och Zero-Leak ReBAC. */
export declare function projectMindmapToArk(mindmapDoc: any, arkDoc: any, binding: any, opts?: {}): {
    ok: boolean;
    skipped: boolean;
    reason: any;
    arkDoc: any;
    binding: any;
    sheetId: any;
    changedKeys: never[];
    movedEntities: never[];
    impulse: {
        sourceKeys: never[];
        targetKeys: never[];
        edges: never[];
    };
} | {
    ok: boolean;
    skipped: boolean;
    arkDoc: any;
    binding: any;
    sheetId: any;
    sheetPatch: {
        columns: any;
        cells: {};
        rowMeta: {};
        cellMeta: {};
        cellSecurity: {};
        rowCount: number;
        colCount: number;
        frozenRows: number;
    };
    sourceOpId: string;
    changedKeys: any[];
    movedEntities: any[];
    impulse: {
        sourceKeys: string[];
        targetKeys: any[];
        edges: {
            from: any;
            to: any;
            depth: any;
            changed: boolean;
        }[];
    };
};
/** Projicerar ändringar i Ark (ny rad, namnbyte, flytt/reparent, siffervärde, itemMeta) tillbaka till Mindmap. */
export declare function projectArkToMindmap(arkDoc: any, mindmapDoc: any, binding: any, opts?: {}): {
    ok: boolean;
    skipped: boolean;
    reason: string;
    mindmapDoc: any;
    binding: any;
    ops: never[];
    sourceOpId?: undefined;
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    mindmapDoc: any;
    binding: any;
    sourceOpId: string;
    ops: any[];
};
/** Kör ett symmetriskt tvåvägssynksteg mellan Mindmap och Ark med anti-loop och uppdaterat =SUMMA-träd. */
export declare function applyMindmapAndArkSync({ direction, mindmapDoc, arkDoc, binding, op, actor, principalCtx, seenOpIds, sheetId, applySourceOp, now }: {
    actor?: Readonly<{
        id: "system:projection";
        name: "Live-projektion";
        role: "admin";
    }> | undefined;
    applySourceOp?: undefined;
    arkDoc: any;
    binding: any;
    direction?: string | undefined;
    mindmapDoc: any;
    now?: number | undefined;
    op?: null | undefined;
    principalCtx?: null | undefined;
    seenOpIds?: null | undefined;
    sheetId?: null | undefined;
}): {
    sourceOpId?: undefined;
    ok: boolean;
    skipped: boolean;
    reason: any;
    direction: string;
    mindmapDoc: any;
    arkDoc: any;
    binding: any;
    ops: never[];
    changedKeys: never[];
} | {
    ok: boolean;
    skipped: boolean;
    reason: any;
    arkDoc: any;
    binding: any;
    sheetId: any;
    changedKeys: never[];
    movedEntities: never[];
    impulse: {
        sourceKeys: never[];
        targetKeys: never[];
        edges: never[];
    };
    sourceOpId?: undefined;
    direction: string;
    mindmapDoc: any;
    ops: never[];
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    arkDoc: any;
    binding: any;
    sheetId: any;
    sheetPatch: {
        columns: any;
        cells: {};
        rowMeta: {};
        cellMeta: {};
        cellSecurity: {};
        rowCount: number;
        colCount: number;
        frozenRows: number;
    };
    sourceOpId: string;
    changedKeys: any[];
    movedEntities: any[];
    impulse: {
        sourceKeys: string[];
        targetKeys: any[];
        edges: {
            from: any;
            to: any;
            depth: any;
            changed: boolean;
        }[];
    };
    direction: string;
    mindmapDoc: any;
    ops: never[];
} | {
    ok: boolean;
    skipped: boolean;
    reason: string;
    mindmapDoc: any;
    binding: any;
    ops: never[];
    sourceOpId?: undefined;
    direction: string;
    arkDoc: any;
    changedKeys: never[];
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    mindmapDoc: any;
    binding: any;
    sourceOpId: string;
    ops: any[];
    direction: string;
    arkDoc: any;
    changedKeys: never[];
} | {
    reason?: undefined;
    ok: boolean;
    skipped: boolean;
    direction: string;
    mindmapDoc: any;
    arkDoc: any;
    binding: any;
    sourceOpId: string | undefined;
    ops: any[] | never[];
    changedKeys: any[];
};
