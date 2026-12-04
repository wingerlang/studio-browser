export declare function stem(word: any): any;
export declare function tokenize(text: any): string[];
/**
 * @param {{id: string, text: string}[]} notes
 * @param {{threshold?: number}} [options]
 * @returns {{label: string, keywords: string[], noteIds: string[]}[]}
 */
export declare function clusterNotes(notes: {
    id: string;
    text: string;
}[], { threshold }?: {
    threshold?: number;
}): {
    label: string;
    keywords: string[];
    noteIds: string[];
}[];
/**
 * Räkna fram positioner för grupperna: varje grupp blir ett kompakt rutnät, grupperna
 * läggs ut i rader inom en bredd. Returnerar flyttar och klusterrubriker.
 * @param {{id: string, w: number, h: number}[]} notes
 * @param {{label: string, keywords: string[], noteIds: string[]}[]} clusters
 * @param {{x: number, y: number, width: number}} area
 */
export declare function layoutClusters(notes: {
    id: string;
    w: number;
    h: number;
}[], clusters: {
    label: string;
    keywords: string[];
    noteIds: string[];
}[], area: {
    x: number;
    y: number;
    width: number;
}): {
    moves: any[];
    clusters: any[];
    height: number;
};
