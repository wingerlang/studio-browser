/**
 * När två deltagare skriver samtidigt i samma ursprungligen tomma block (`expectedPrevText === ''`)
 * bevaras den först inkomna texten orörd och den andra användarens text får ett eget block direkt under.
 *
 * @param {Record<string, any>} page
 * @param {Record<string, any>} op
 * @param {Record<string, any>} actor
 * @param {number} [now]
 * @returns {{ forked: boolean, newBlockId?: string, fromBlockId?: string, forkIndex?: number }}
 */
export declare function resolveConcurrentEmptyBlockEdit(page: Record<string, any>, op: Record<string, any>, actor: Record<string, any>, now?: number): {
    forked: boolean;
    newBlockId?: string;
    fromBlockId?: string;
    forkIndex?: number;
};
/**
 * Kontrollerar om en annan aktiv kollega just nu redigerar angivet block.
 * @param {Map<string, any> | Array<Record<string, any>> | null} remotePeers
 * @param {string} pageId
 * @param {string} blockId
 * @param {string | null} [myId]
 * @param {number} [now]
 */
export declare function findPeerEditingBlock(remotePeers: Map<string, any> | Array<Record<string, any>> | null, pageId: string, blockId: string, myId?: string | null, now?: number): {
    id: string;
    name: string;
    color: string;
} | null;
