import { applyWorkspaceDemoOp, exportDemoGoalProof, getWorkspaceDemoEvalOptions, projectDemoConceptHub } from './demoWorkspaceRuntime.mjs';
export { applyWorkspaceDemoOp, exportDemoGoalProof, getWorkspaceDemoEvalOptions, projectDemoConceptHub };
export type ArkDoc = import('../types/ark.d.mts').ArkDoc;
export type DemoBundleSpec = import('../types/suite.d.mts').DemoBundleSpec;
/** Bygger demo 7: Consid 10 Friskvårdsaktiviteter 2026. @returns {DemoBundleSpec} */
export declare function buildConsidFriskvardDemo(): DemoBundleSpec;
/** Bygger demo 8: Post-File Vardag: Koncept, Mejl & Beslut. @returns {DemoBundleSpec} */
export declare function buildPostFileVardagDemo(): DemoBundleSpec;
