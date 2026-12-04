/**
 * Analyserar objektens spridning och föreslår lämpligt städläge: 'row', 'column' eller 'grid'.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @returns {'row'|'column'|'grid'}
 */
export declare function detectLayoutIntent(items: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
}>): 'row' | 'column' | 'grid';
/**
 * Stegar mellan städlägen i ordningen row -> column -> grid -> row.
 * @param {'row'|'column'|'grid'|string} currentMode
 * @returns {'row'|'column'|'grid'}
 */
export declare function nextTidyCycleMode(currentMode: 'row' | 'column' | 'grid' | string): 'row' | 'column' | 'grid';
/**
 * Städar objekt till en prydlig rad, kolumn eller rutnät utan överlapp.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{mode?: 'auto'|'row'|'column'|'grid', gap?: number, gapX?: number, gapY?: number, bounds?: {minX?: number, minY?: number, maxX?: number, maxY?: number}|null, align?: 'start'|'center', preserveOrder?: boolean}} [opts]
 * @returns {{mode: 'row'|'column'|'grid', moves: Array<{id: string, x: number, y: number}>}}
 */
export declare function computeTidyLayout(items: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
}>, opts?: {
    mode?: 'auto' | 'row' | 'column' | 'grid';
    gap?: number;
    gapX?: number;
    gapY?: number;
    bounds?: {
        minX?: number;
        minY?: number;
        maxX?: number;
        maxY?: number;
    } | null;
    align?: 'start' | 'center';
    preserveOrder?: boolean;
}): {
    mode: 'row' | 'column' | 'grid';
    moves: Array<{
        id: string;
        x: number;
        y: number;
    }>;
};
/**
 * "Fös ihop": drar samman objekt kring deras tyngdpunkt med tajt enhetligt mellanrum och noll överlapp.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{gap?: number, gapX?: number, gapY?: number, bounds?: object|null, anchor?: 'centroid'|'top-left'}} [opts]
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export declare function computePackLayout(items: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
}>, opts?: {
    gap?: number;
    gapX?: number;
    gapY?: number;
    bounds?: object | null;
    anchor?: 'centroid' | 'top-left';
}): Array<{
    id: string;
    x: number;
    y: number;
}>;
/**
 * "Separera": löser alla överlapp och ökar luftutrymmet mellan objekten i läsordning.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 * @param {{gap?: number, gapX?: number, gapY?: number, bounds?: object|null, expandFactor?: number, maxCols?: number}} [opts]
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export declare function computeSpreadLayout(items: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
}>, opts?: {
    gap?: number;
    gapX?: number;
    gapY?: number;
    bounds?: object | null;
    expandFactor?: number;
    maxCols?: number;
}): Array<{
    id: string;
    x: number;
    y: number;
}>;
/**
 * Beräknar säkra scengränser i pixlar för Deck-fribilder (4%..96% X, 8%..92% Y).
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {{minX: number, minY: number, maxX: number, maxY: number}}
 */
export declare function deckStageBounds(stageRect: {
    width?: number;
    height?: number;
    w?: number;
    h?: number;
}): {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
};
/**
 * Konverterar Deck-block i procentkoordinater (x/y i %) med uppmätta px-dimensioner till px-objekt.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number, width?: number, height?: number, label?: string, index?: number}>} freeBlocks
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {Array<{id: string, x: number, y: number, w: number, h: number}>}
 */
export declare function percentToPxItems(freeBlocks: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
    width?: number;
    height?: number;
    label?: string;
    index?: number;
}>, stageRect: {
    width?: number;
    height?: number;
    w?: number;
    h?: number;
}): Array<{
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
}>;
/**
 * Konverterar tillbaka px-flyttar till klampade Deck-procentkoordinater (x: 0..92, y: 0..90).
 * @param {Array<{id: string, w?: number, h?: number}>} itemsPx
 * @param {Array<{id: string, x: number, y: number}>} movesPx
 * @param {{width?: number, height?: number, w?: number, h?: number}} stageRect
 * @returns {Array<{id: string, x: number, y: number}>}
 */
export declare function normalizeDeckPercentMoves(itemsPx: Array<{
    id: string;
    w?: number;
    h?: number;
}>, movesPx: Array<{
    id: string;
    x: number;
    y: number;
}>, stageRect: {
    width?: number;
    height?: number;
    w?: number;
    h?: number;
}): Array<{
    id: string;
    x: number;
    y: number;
}>;
