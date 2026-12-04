/**
 * Normalisera två hörnpunkter till en rektangel med vänster/topp/bredd/höjd.
 */
export declare function normalizeRect(x1: any, y1: any, x2: any, y2: any): {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
};
/**
 * Avgör om två axelparallella rektanglar överlappar.
 */
export declare function rectsIntersect(a: any, b: any): boolean;
/**
 * Returnerar id för alla objekt vars box korsar markeringsrutan.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 */
export declare function findIdsInRect(items: Array<{
    id: string;
    x: number;
    y: number;
    w?: number;
    h?: number;
}>, rect: any): string[];
/**
 * Växlar eller ersätter markering i ett Set utan att mutera indatan.
 */
export declare function toggleSelection(set: any, id: any, { additive }?: {
    additive?: boolean | undefined;
}): Set<any>;
/**
 * Renderar HTML för den delade bulk-toolbaren när 2+ objekt är markerade.
 */
export declare function renderBulkBarHtml({ count, unitLabel, palette, actions }: {
    actions?: never[] | undefined;
    count: any;
    palette?: never[] | undefined;
    unitLabel?: string | undefined;
}): string;
