export { extractArkKpis, extractArkRangeTable, getSheetUsedBounds } from './modelExtract.mjs';
export { ARK_COLUMN_TYPES, ARK_DEFAULT_STATUS_OPTIONS, ARK_TEMPLATES, applyArkPatch, canEditArk, createArkState, getArkPermissions, resolveDatabarAxis } from './modelState.mjs';
export declare function applyArkOp(doc: any, op: any, actor?: {
    id: string;
    name: string;
    role: string;
}, options?: {}): any;
