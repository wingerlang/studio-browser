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
