/**
 * Bedömer risken för en föreslagen op-plan via ToolManifest (destruktiva ops eller publik exponering).
 */
export declare function assessPlanRisk(tool: any, ops?: any[], { accessPatch }?: {
    accessPatch?: null | undefined;
}): {
    destructiveCount: number;
    undeclaredCount: number;
    publicChange: boolean;
    warnings: string[];
    requiresConfirmation: boolean;
};
/**
 * Planerar och torrkör en AI-prompt ovanpå ToolManifest + Concept Graph.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, catalog?: Record<string, unknown>, actor?: Record<string, unknown> | null, customPlanner?: ((ctx: Record<string, unknown>) => Promise<Record<string, any>> | Record<string, any>) | null }} [opts]
 */
export declare function planConceptPrompt({ tool, doc, prompt, focusId, catalog, actor, customPlanner }?: {
    tool?: string;
    doc?: Record<string, any>;
    prompt?: string;
    focusId?: string | null;
    catalog?: Record<string, unknown>;
    actor?: Record<string, unknown> | null;
    customPlanner?: ((ctx: Record<string, unknown>) => Promise<Record<string, any>> | Record<string, any>) | null;
}): Promise<{
    ok: boolean;
    error: any;
} | {
    ok: any;
    error?: any;
    tool: any;
    summary: any;
    explanation?: any;
    model?: any;
    ops: any[];
    nextState: any;
    dryRun: {
        ok: any;
        count: number;
        error?: any;
    };
    risk: {
        destructiveCount: number;
        undeclaredCount: number;
        publicChange: boolean;
        warnings: string[];
        requiresConfirmation: boolean;
    };
    requiresConfirmation: boolean;
    contextSummary: any;
}>;
/**
 * Paketerar en framtagen Ark-plan som en isolerad förslagsgren (`proposal:create`)
 * tillsammans med dess semantiska resultat- och kontrolldiff.
 * @param {Record<string, any>} doc
 * @param {{ ops?: any[], summary?: string }} plan
 * @param {{ id?: string, title?: string, source?: string, author?: Record<string, any> | null }} [opts]
 */
export declare function wrapArkPlanAsProposal(doc: Record<string, any>, plan?: {
    ops?: any[];
    summary?: string;
}, opts?: {
    id?: string;
    title?: string;
    source?: string;
    author?: Record<string, any> | null;
}): {
    proposal: {
        id: string;
        title: string;
        summary: string;
        source: string;
        author: {
            id: string;
            name: string;
        } | null;
        createdAt: number;
        status: string;
        visibility: string;
        ops: Record<string, any>[];
    };
    semanticDiff: {
        ok: boolean;
        proposedDoc: Record<string, any>;
        changedInputs: {
            sheetId: any;
            sheetName: string;
            key: string;
            label: any;
            beforeRaw: string;
            afterRaw: string;
        }[];
        impactedOutputs: {
            sheetId: any;
            sheetName: string;
            key: string;
            label: any;
            baseDisplay: string;
            proposedDisplay: string;
            delta: number;
            pct: number | null;
            direction: string;
            isKpi: boolean;
        }[];
        assertions: {
            total: number;
            beforeFailed: number;
            afterFailed: number;
            newlyBroken: any[];
            newlyFixed: any[];
        };
        headline: string;
    };
    op: {
        type: string;
        id: string;
        title: string;
        summary: string;
        source: string;
        author: {
            id: string;
            name: string;
        } | null;
        ops: Record<string, any>[];
    };
};
