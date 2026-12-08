/**
 * Deklarativ regelkatalog som driver både Klartext-svenska-tolken (Lager 0) och Live-guiden.
 * @type {ReadonlyArray<{
 *  id: string,
 *  category: 'Omfång & Person' | 'Typ av innehåll' | 'Status' | 'Tid' | 'Summering & Vy',
 *  label: string,
 *  phrases: ReadonlyArray<string>,
 *  dslToken: string,
 *  kind: 'scope' | 'mine' | 'type' | 'status' | 'unbound' | 'time' | 'pipe',
 *  convoPhrase?: boolean,
 *  pipe?: boolean
 * }>}
 */
export declare const PLAIN_SWEDISH_RULES: ReadonlyArray<{
    id: string;
    category: 'Omfång & Person' | 'Typ av innehåll' | 'Status' | 'Tid' | 'Summering & Vy';
    label: string;
    phrases: ReadonlyArray<string>;
    dslToken: string;
    kind: 'scope' | 'mine' | 'type' | 'status' | 'unbound' | 'time' | 'pipe';
    convoPhrase?: boolean;
    pipe?: boolean;
}>;
export declare const PLAIN_SWEDISH_EXAMPLES: readonly {
    query: string;
    title: string;
    summary: string;
}[];
/**
 * Översätter vanlig svensk klartext (Lager 0) till klickbara brickor + giltig Concept-DSL.
 * Explicit DSL (`typ:`, `|`, `->`, `när `) går orört igenom utan omskrivning.
 * @param {string} [input]
 * @param {{ now?: number | string, knownPeople?: Array<{ handle: string, name?: string }> }} [opts]
 */
export declare function translatePlainSwedishQuery(input?: string, opts?: {
    now?: number | string;
    knownPeople?: Array<{
        handle: string;
        name?: string;
    }>;
}): {
    raw: string;
    dsl: string;
    usedPlainSwedish: boolean;
    chips: any;
    freeTerms: any[];
    pipes: string[];
    explanation: string;
    ast: {
        layer: number;
        raw: string;
        normalized: string;
        filter: {
            raw: string;
            groups: {
                mineOnly: null;
                unbound: null;
                recurring: null;
                unread: null;
                hasAttachment: null;
            }[];
            chips: any[];
        };
        pipes: never[];
        rule: {
            kind: string;
            raw: string;
            whenRaw: string;
            thenRaw: string;
            when: import("../types/core.mjs").FacilitateCondition & {
                filter?: ReturnType<typeof import("./dslGrammar.mjs").parseDslFilter>;
                widget?: string;
            };
            actions: string[];
        };
    } | {
        layer: number;
        raw: string;
        normalized: string;
        filter: {
            raw: string;
            groups: {
                mineOnly: null;
                unbound: null;
                recurring: null;
                unread: null;
                hasAttachment: null;
            }[];
            chips: any[];
        };
        pipes: ({
            kind: string;
            target: number;
            unit: string;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            kind: string;
            mode: string;
            field: null;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
        } | {
            unit?: undefined;
            kind: string;
            mode: string;
            field: string;
            raw: string;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
        } | {
            unit?: undefined;
            kind: string;
            op: any;
            field: string;
            raw: string;
            dimension?: undefined;
            by?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            kind: string;
            dimension: string;
            raw: string;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            dimension?: undefined;
            kind: string;
            by: string;
            raw: string;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            kind: string;
            field: any;
            direction: string;
            raw: string;
            limit?: undefined;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            kind: string;
            limit: number;
            raw: string;
            view?: undefined;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            kind: string;
            view: any;
            raw: string;
            target?: undefined;
            mode?: undefined;
        } | {
            unit?: undefined;
            op?: undefined;
            dimension?: undefined;
            by?: undefined;
            field?: undefined;
            direction?: undefined;
            limit?: undefined;
            view?: undefined;
            kind: string;
            raw: string;
            target?: undefined;
            mode?: undefined;
        })[];
        rule: null;
    };
};
/**
 * Tar bort ett enskilt tolkat chip (filter eller pipe) från en söksträng och returnerar ny ren DSL-sträng.
 * @param {string} currentQuery
 * @param {string} targetRawOrId
 * @param {{ now?: number | string, knownPeople?: Array<{ handle: string, name?: string }> }} [opts]
 */
export declare function removePlainQueryChip(currentQuery?: string, targetRawOrId?: string, opts?: {
    now?: number | string;
    knownPeople?: Array<{
        handle: string;
        name?: string;
    }>;
}): string;
