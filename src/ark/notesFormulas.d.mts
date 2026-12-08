/**
 * Kontrollerar om en Notes-entitet (sida, block eller checklistepost) får läsas av aktören (Zero-Leak).
 * @param {Record<string, unknown> | null | undefined} entity
 * @param {Record<string, unknown> | null} [actor]
 * @param {{ directory?: unknown, labelRegistry?: unknown, action?: string }} [opts]
 * @returns {boolean}
 */
export declare function isNotesEntityVisible(entity: Record<string, unknown> | null | undefined, actor?: Record<string, unknown> | null, opts?: {
    directory?: unknown;
    labelRegistry?: unknown;
    action?: string;
}): boolean;
/**
 * Tolkar en Notes-referens (`Notes@Doc`, `Notes@Doc!Sida`, `Notes@Doc@Sida`, `[[ref:notes:id|...]]`, `ref:notes:id`).
 * @param {unknown} raw
 */
export declare function parseNotesRefSpec(raw: unknown): {
    docId: string;
    docName: string;
    pageName: string;
    raw: string;
} | null;
/**
 * Söker upp ett Notes-dokument bland tillgängliga dokumentposter.
 * @param {ReturnType<typeof parseNotesRefSpec>} spec
 * @param {Array<Record<string, unknown>>} docsList
 */
export declare function resolveNotesDocInList(spec: ReturnType<typeof parseNotesRefSpec>, docsList?: Array<Record<string, unknown>>): {
    id: string;
    state: Record<string, unknown>;
    access: {} | null;
} | null;
export type NotesDocLike = Record<string, unknown> & {
    id?: string;
    title?: string;
    order?: number;
    archived?: boolean;
    sectionId?: string;
    blocks?: Array<Record<string, unknown>>;
    pages?: Record<string, Record<string, unknown>>;
    sections?: Record<string, Record<string, unknown>>;
    state?: Record<string, unknown>;
    access?: Record<string, unknown> | null;
    visibility?: string;
};
/**
 * @typedef {Record<string, unknown> & {
 *  id?: string, title?: string, order?: number, archived?: boolean, sectionId?: string,
 *  blocks?: Array<Record<string, unknown>>, pages?: Record<string, Record<string, unknown>>,
 *  sections?: Record<string, Record<string, unknown>>, state?: Record<string, unknown>,
 *  access?: Record<string, unknown> | null, visibility?: string
 * }} NotesDocLike
 */
/**
 * Extraherar synliga checklisteposter (`[x]`/`[ ]`) från ett Notes-dokument med strikt Zero-Leak.
 * @param {NotesDocLike} recOrDoc
 * @param {{
 *  actor?: Record<string, unknown> | null,
 *  pageFilter?: string,
 *  headingFilter?: string,
 *  directory?: unknown,
 *  labelRegistry?: unknown
 * }} [opts]
 */
export declare function extractVisibleNotesChecklists(recOrDoc: NotesDocLike, opts?: {
    actor?: Record<string, unknown> | null;
    pageFilter?: string;
    headingFilter?: string;
    directory?: unknown;
    labelRegistry?: unknown;
}): {
    ok: boolean;
    blocked: boolean;
    error: string;
    items: never[];
    doneCount: number;
    todoCount: number;
    totalCount: number;
} | {
    ok: boolean;
    blocked: boolean;
    error: null;
    items: {
        id: string;
        text: any;
        done: boolean;
    }[];
    doneCount: number;
    todoCount: number;
    totalCount: number;
};
/**
 * Utvärderar `=KLARA(Notes@...; [rubrik])` / `=DONE(...)` eller `=ATT_GÖRA(...)` / `=TODO(...)`.
 * @param {string} fnName
 * @param {unknown} targetArg
 * @param {unknown} [headingArg]
 * @param {{ resolveExternalRef?: (r: string) => unknown, notesDocs?: Array<Record<string, unknown>>, docsList?: Array<Record<string, unknown>>, actor?: Record<string, unknown> | null, directory?: unknown, labelRegistry?: unknown }} [ctx]
 */
export declare function evaluateNotesChecklistFormula(fnName: string, targetArg: unknown, headingArg?: unknown, ctx?: {
    resolveExternalRef?: (r: string) => unknown;
    notesDocs?: Array<Record<string, unknown>>;
    docsList?: Array<Record<string, unknown>>;
    actor?: Record<string, unknown> | null;
    directory?: unknown;
    labelRegistry?: unknown;
}): number;
