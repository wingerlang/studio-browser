export declare const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export declare const GEMINI_MODEL_PRESETS: {
    id: string;
    label: string;
}[];
export declare const DECK_AI_PRESETS: {
    id: string;
    label: string;
    description: string;
    prompt: string;
}[];
export declare function isValidGeminiModel(model: any): boolean;
/** Tolkar strikt JSON-svar från Gemini (tål eventuella markdown-kodblock). */
export declare function parseGeminiPlanJson(rawText: any): {
    summary: string;
    explanation: any;
    ops: any;
};
/**
 * Bygger systeminstruktion och användarprompt för Gemini + Concept ToolManifest.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, contextSummary?: { markdown?: string } | null, schema?: { tool?: string, ops?: Record<string, any> } | null, catalog?: Record<string, unknown>, repairError?: string, previousRaw?: string }} [opts]
 */
export declare function buildConceptAiMessages({ tool, doc, prompt, focusId, contextSummary, schema, catalog, repairError, previousRaw }?: {
    tool?: string;
    doc?: Record<string, any>;
    prompt?: string;
    focusId?: string | null;
    contextSummary?: {
        markdown?: string;
    } | null;
    schema?: {
        tool?: string;
        ops?: Record<string, any>;
    } | null;
    catalog?: Record<string, unknown>;
    repairError?: string;
    previousRaw?: string;
}): {
    systemInstruction: string;
    userPrompt: string;
};
/**
 * Anropar Google Gemini generateContent direkt via HTTP med nyckel i header (aldrig i URL).
 * @param {{ apiKey?: string, model?: string, systemInstruction?: string, userPrompt?: string, fetcher?: typeof globalThis.fetch, signal?: AbortSignal, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export declare function callGeminiGenerateContent({ apiKey, model, systemInstruction, userPrompt, fetcher, signal, temperature, maxOutputTokens, baseUrl }?: {
    apiKey?: string;
    model?: string;
    systemInstruction?: string;
    userPrompt?: string;
    fetcher?: typeof globalThis.fetch;
    signal?: AbortSignal;
    temperature?: number;
    maxOutputTokens?: number;
    baseUrl?: string;
}): Promise<{
    text: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
}>;
/**
 * Skapar en customPlanner för planConceptPrompt som kör Gemini + automatisk dry-run-reparation.
 * @param {{ apiKey?: string, model?: string, transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null, fetcher?: typeof globalThis.fetch, maxRepairAttempts?: number, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export declare function createGeminiConceptPlanner({ apiKey, model, transport, fetcher, maxRepairAttempts, temperature, maxOutputTokens, baseUrl }?: {
    apiKey?: string;
    model?: string;
    transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null;
    fetcher?: typeof globalThis.fetch;
    maxRepairAttempts?: number;
    temperature?: number;
    maxOutputTokens?: number;
    baseUrl?: string;
}): ({ tool, doc, prompt, focusId, contextSummary, schema, catalog, actor }: {
    tool?: string;
    doc?: Record<string, any>;
    prompt?: string;
    focusId?: string | null;
    contextSummary?: {
        markdown?: string;
    } | null;
    schema?: {
        tool?: string;
        ops?: Record<string, any>;
    } | null;
    catalog?: Record<string, unknown>;
    actor?: Record<string, unknown> | null;
}) => Promise<{
    ops?: undefined;
    summary?: undefined;
    ok: boolean;
    error: string;
    explanation?: undefined;
    model?: undefined;
} | {
    error?: undefined;
    ok: boolean;
    summary: string;
    explanation: any;
    model: any;
    ops: any;
}>;
/**
 * Hög-nivåhjälpare som kör Gemini + dryRunBatch + riskbedömning för valfritt Concept-dokument.
 * @param {{ tool?: string, doc?: Record<string, any>, prompt?: string, focusId?: string | null, catalog?: Record<string, unknown>, actor?: Record<string, unknown> | null, apiKey?: string, model?: string, transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null, fetcher?: typeof globalThis.fetch, maxRepairAttempts?: number, temperature?: number, maxOutputTokens?: number, baseUrl?: string }} [opts]
 */
export declare function planConceptWithGemini({ tool, doc, prompt, focusId, catalog, actor, apiKey, model, transport, fetcher, maxRepairAttempts, temperature, maxOutputTokens, baseUrl }?: {
    tool?: string;
    doc?: Record<string, any>;
    prompt?: string;
    focusId?: string | null;
    catalog?: Record<string, unknown>;
    actor?: Record<string, unknown> | null;
    apiKey?: string;
    model?: string;
    transport?: ((opts: Record<string, unknown>) => Promise<unknown>) | null;
    fetcher?: typeof globalThis.fetch;
    maxRepairAttempts?: number;
    temperature?: number;
    maxOutputTokens?: number;
    baseUrl?: string;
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
