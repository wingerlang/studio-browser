// Konfliktfria skydd för samtidig blockredigering i Concept | Notes (T-1869).
// Ren webbläsarkompatibel ESM utan `node:*`-beroenden.

const safeStr = v => (v === null || v === undefined ? '' : String(v));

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
export function resolveConcurrentEmptyBlockEdit(page, op, actor, now = Date.now()) {
 if (!page || !Array.isArray(page.blocks) || op?.expectedPrevText !== '') return {forked: false};
 const incomingText = op?.text !== undefined ? safeStr(op.text) : '';
 if (incomingText === '') return {forked: false};
 const actorId = safeStr(actor?.id);
 const idx = page.blocks.findIndex(b => b?.id === op?.blockId);
 if (idx < 0) return {forked: false};
 const block = page.blocks[idx];
 if (!block || safeStr(block.text) === '') return {forked: false};
 if (!block.updatedById || !actorId || block.updatedById === actorId) return {forked: false};

 const newBlockId =
  typeof op?.forkBlockId === 'string' && op.forkBlockId.trim() ? op.forkBlockId.trim() : `b_fork_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
 const forkIndex = idx + 1;
 const forkBlock = {
  id: newBlockId,
  kind: block.kind === 'heading' ? 'heading' : 'paragraph',
  ...(block.level ? {level: block.level} : {}),
  text: incomingText,
  updatedById: actorId,
  updatedByName: safeStr(actor?.name) || 'Deltagare'
 };
 page.blocks.splice(forkIndex, 0, forkBlock);
 page.updatedAt = now;
 return {forked: true, newBlockId, fromBlockId: block.id, forkIndex};
}

/**
 * Kontrollerar om en annan aktiv kollega just nu redigerar angivet block.
 * @param {Map<string, any> | Array<Record<string, any>> | null} remotePeers
 * @param {string} pageId
 * @param {string} blockId
 * @param {string | null} [myId]
 * @param {number} [now]
 */
export function findPeerEditingBlock(remotePeers, pageId, blockId, myId = null, now = Date.now()) {
 if (!remotePeers || !blockId) return null;
 const list = remotePeers instanceof Map ? [...remotePeers.values()] : Array.isArray(remotePeers) ? remotePeers : [...(remotePeers || [])];
 for (const peer of list) {
  if (!peer) continue;
  const pid = safeStr(peer.id || peer.cid);
  if (myId && pid === myId) continue;
  const editingBlk = peer.focusBlockId || peer.editingBlockId || '';
  const editingPage = peer.focusPageId || peer.pageId || '';
  if (editingBlk !== blockId) continue;
  if (pageId && editingPage && editingPage !== pageId) continue;
  if (typeof peer.editingAt === 'number' && now - peer.editingAt > 20_000) continue;
  return {
   id: pid,
   name: safeStr(peer.name) || 'Kollega',
   color: safeStr(peer.color) || '#38bdf8'
  };
 }
 return null;
}
