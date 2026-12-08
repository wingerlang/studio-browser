import { evaluateGoal } from './goals.mjs';
export declare const PROOF_EXPORT_MODES: readonly string[];
/**
 * Kontrollerar om aktören får exportera valt bevisrapportläge.
 * `anonymized_aggregate` är alltid tillåtet för behöriga läsare; `internal_named` kräver behörig roll/ägarskap och aldrig Audience View.
 * @param {'internal_named' | 'anonymized_aggregate'} mode
 * @param {Record<string, unknown> | null} [actor]
 * @param {{ directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null, goal?: Record<string, unknown> | null, audienceView?: boolean, allowedRoles?: string[], allowedPrincipalIds?: string[] }} [opts]
 */
export declare function canExportProofMode(mode: 'internal_named' | 'anonymized_aggregate', actor?: Record<string, unknown> | null, opts?: {
    directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null;
    goal?: Record<string, unknown> | null;
    audienceView?: boolean;
    allowedRoles?: string[];
    allowedPrincipalIds?: string[];
}): boolean;
/** Renderar en färdig Bevisrapport-struktur som Markdown. */
export declare function goalProofToMarkdown(structure: any): string;
/** Renderar en färdig Bevisrapport-struktur som formelsäker RFC 4180 CSV (`sanitizeCsvCell`). */
export declare function goalProofToCsv(structure: any): string;
/** Renderar en färdig Bevisrapport-struktur som fristående HTML med `escHtml`. */
export declare function goalProofToHtml(structure: any): string;
/**
 * Exporterar 1-klicks Bevisrapport i läget `internal_named` eller `anonymized_aggregate`.
 * @param {ReturnType<typeof evaluateGoal> | string | Record<string, unknown>} goalOrEval
 * @param {Array<Record<string, unknown>> | Record<string, unknown>} [workspaceOrCtx]
 * @param {{ mode?: 'internal_named' | 'anonymized_aggregate', actor?: Record<string, unknown> | null, viewerPrincipalId?: string, directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null, labelRegistry?: import('../types/core.d.mts').LabelRegistryLike | null, audienceView?: boolean, allowedRoles?: string[], allowedPrincipalIds?: string[], extraPiiTerms?: string[], now?: number | string }} [opts]
 */
export declare function exportGoalProof(goalOrEval: ReturnType<typeof evaluateGoal> | string | Record<string, unknown>, workspaceOrCtx?: Array<Record<string, unknown>> | Record<string, unknown>, opts?: {
    mode?: 'internal_named' | 'anonymized_aggregate';
    actor?: Record<string, unknown> | null;
    viewerPrincipalId?: string;
    directory?: import('../types/core.d.mts').PrincipalDirectoryLike | null;
    labelRegistry?: import('../types/core.d.mts').LabelRegistryLike | null;
    audienceView?: boolean;
    allowedRoles?: string[];
    allowedPrincipalIds?: string[];
    extraPiiTerms?: string[];
    now?: number | string;
}): {
    ok: boolean;
    blocked: boolean;
    error: string;
    reason: string;
    mode: string;
    structure: null;
    markdown: string;
    csv: string;
    html: string;
} | {
    reason?: undefined;
    ok: boolean;
    blocked: boolean;
    error: null;
    mode: string;
    structure: {
        schemaVersion: number;
        mode: string;
        generatedAt: string;
        goalId: any;
        goalTitle: string;
        dsl: string;
        summary: {
            current: number;
            target: number;
            remaining: number;
            unit: string;
            pct: number;
            met: boolean;
            status: string;
            statusLabel: string;
            eventCount: number;
            uniqueParticipants: number;
            totalParticipants: number;
            summaryText: string;
        };
        milestones: {
            id: string | undefined;
            label: string;
            target: number | undefined;
            current: number;
            pct: number;
            met: boolean;
            remaining: number;
        }[];
        events: ({
            index: number;
            title: string;
            dateIso: string;
            itemType: string;
            sourceKind: string;
            status: string;
            uniqueParticipants: number;
            totalParticipants: number;
            attendanceBreakdown: any;
        } | {
            index: number;
            title: string;
            dateIso: string;
            itemType: string;
            sourceKind: string;
            status: string;
            uniqueParticipants: number;
            totalParticipants: number;
            attendanceBreakdown: any;
            id: string;
            conceptId: any;
            webLink: any;
            participants: any;
        })[];
        participants?: {
            principalId: any;
            name: any;
            email: any;
            eventCount: any;
            totalAttendances: any;
            sources: any[];
        }[] | undefined;
    };
    markdown: string;
    csv: string;
    html: string;
};
