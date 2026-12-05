export type ProbUnit = 'number' | 'percent' | 'currency';
/** @typedef {'number' | 'percent' | 'currency'} ProbUnit */
/**
 * Tolka ett enskilt tal med stöd för svenska decimaler, tusentalmellanslag, procent, valuta och k/m/b/tkr/mkr.
 * @param {unknown} raw
 * @returns {{ value: number, unit: ProbUnit } | null}
 */
export declare function parseProbNumber(raw: unknown): {
    value: number;
    unit: ProbUnit;
} | null;
/**
 * Formatera ett kompakt talvärde för små fördelningsbrickor i celler (t.ex. 125k, 1,4M, 42 %).
 * @param {number} num
 * @param {ProbUnit} [unit]
 * @returns {string}
 */
export declare function formatCompactProbNumber(num: number, unit?: ProbUnit): string;
/**
 * Tolka ett probabilistiskt cellvärde (t.ex. "100k..150k", "Normal(120k, 15k)", "60% chans 100k", "80k..120k..180k").
 * @param {unknown} raw
 * @returns {any | null}
 */
export declare function parseProbabilisticSpec(raw: unknown): any | null;
/**
 * Dra ett deterministiskt stickprov från en parsad probabilistisk specifikation.
 * @param {any} spec
 * @param {{ next: () => number }} rng
 * @returns {number}
 */
export declare function sampleProbabilisticSpec(spec: any, rng: {
    next: () => number;
}): number;
/**
 * Skapa en anonymiserad/jitterad version av ett probabilistiskt celluttryck (bevarar syntax/typ).
 * @param {string} raw
 * @param {{ float: (a: number, b: number, d?: number) => number }} prng
 * @returns {string}
 */
export declare function jitterProbabilisticSpec(raw: string, prng: {
    float: (a: number, b: number, d?: number) => number;
}): string;
/**
 * Kort läsbar sammanfattning på svenska av en probabilistisk cell.
 * @param {any} spec
 * @returns {string}
 */
export declare function describeProbSpec(spec: any): string;
/** @type {ReadonlyArray<{id: string, name: string, sig: string, desc: string, insert: string, example: string, aliases: string[]}>} */
export declare const PROB_QUICK_TEMPLATES: ReadonlyArray<{
    id: string;
    name: string;
    sig: string;
    desc: string;
    insert: string;
    example: string;
    aliases: string[];
}>;
/**
 * Matcha `?` eller `~` i cell-/formelfältet för snabbförslag av osäkerhetsuttryck.
 * @param {string} rawInput
 * @returns {Array<{id: string, name: string, sig: string, desc: string, insert: string}>}
 */
export declare function matchProbAutocomplete(rawInput: string): Array<{
    id: string;
    name: string;
    sig: string;
    desc: string;
    insert: string;
}>;
