/**
 * Hittar par av lappar som handlar om nästan samma sak.
 * @param {Array<{id: string, kind?: string, title?: string, text?: string, masked?: boolean, pinned?: boolean}>} notes
 * @param {{threshold?: number}} [options]
 * @returns {Array<{a: string, b: string, score: number}>}
 */
export declare function findTwinPairs(notes: Array<{
    id: string;
    kind?: string;
    title?: string;
    text?: string;
    masked?: boolean;
    pinned?: boolean;
}>, { threshold }?: {
    threshold?: number;
}): Array<{
    a: string;
    b: string;
    score: number;
}>;
