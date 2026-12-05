/**
 * Kopplar pekardragning på diagrammets datapunkter utan att ersätta SVG-trädet under pågående rörelse.
 * @param {{ shell: HTMLElement | null, getDoc?: () => any, getSheetId?: () => string | null, canEdit?: () => boolean, onCommitOp?: (op: any, summary: string) => void, onNotify?: (msg: string) => void, onSuppressClick?: () => void }} [opts]
 */
export declare function wireChartDirectDrag({ shell, getDoc, getSheetId, canEdit, onCommitOp, onNotify, onSuppressClick }?: {
    shell: HTMLElement | null;
    getDoc?: () => any;
    getSheetId?: () => string | null;
    canEdit?: () => boolean;
    onCommitOp?: (op: any, summary: string) => void;
    onNotify?: (msg: string) => void;
    onSuppressClick?: () => void;
}): void;
