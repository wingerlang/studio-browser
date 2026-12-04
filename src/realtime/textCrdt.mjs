// Ren ESM YATA Text CRDT (kompatibel i princip med Y.Text utan externa npm-beroenden).
// Garanterar stark slutlig konvergens (Strong Eventual Consistency): godtyckliga samtidiga
// redigeringar i exakt samma mening konvergerar till identisk sträng oavsett paketordning.

const idKey = id => (id ? `${id[0]}\u0000${id[1]}` : '');

function sameId(a, b) {
 if (a === b) return true;
 if (!a || !b) return false;
 return a[0] === b[0] && a[1] === b[1];
}

function compareId(a, b) {
 if (a[0] < b[0]) return -1;
 if (a[0] > b[0]) return 1;
 return a[1] - b[1];
}

/**
 * Skapar ett YATA Text CRDT-dokument för en enskild textström (t.ex. Notes-block eller Deck-fält).
 */
export function createCrdtText({clientId = 'c_' + Math.random().toString(36).slice(2, 8), initialText = ''} = {}) {
 const items = []; // [{id: [client, clock], originLeft, originRight, char, deleted}]
 const byKey = new Map(); // idKey -> item
 /** @type {Map<string, number>} */
 let indexByKey = new Map(); // idKey -> array index i items
 let indexDirty = false;
 const pending = []; // out-of-order ops väntande på origin
 const maxClockByClient = new Map(); // client -> highest integrated clock
 let localClock = 0;

 function markIndexDirty() {
  indexDirty = true;
 }

 function rebuildIndexIfDirty() {
  if (!indexDirty) return;
  indexByKey = new Map();
  for (let i = 0; i < items.length; i += 1) {
   indexByKey.set(idKey(items[i].id), i);
  }
  indexDirty = false;
 }

 function recordClock(id) {
  if (!id) return;
  const cur = maxClockByClient.get(id[0]) || 0;
  if (id[1] > cur) maxClockByClient.set(id[0], id[1]);
 }

 function indexOfId(id) {
  if (!id) return -1;
  rebuildIndexIfDirty();
  const idx = indexByKey.get(idKey(id));
  return idx !== undefined ? idx : -1;
 }

 function countVisibleBefore(limit) {
  const capped = Math.max(0, Math.min(items.length, limit));
  let count = 0;
  for (let i = 0; i < capped; i += 1) {
   if (!items[i].deleted) count += 1;
  }
  return count;
 }

 function visibleItems() {
  return items.filter(it => !it.deleted);
 }

 function integrateInsert(op) {
  const k = idKey(op.id);
  if (byKey.has(k)) return {ok: true, dup: true};
  if (op.originLeft && !byKey.has(idKey(op.originLeft))) return {ok: false, wait: true};
  if (op.originRight && !byKey.has(idKey(op.originRight))) return {ok: false, wait: true};

  const leftIdx = op.originLeft ? indexOfId(op.originLeft) : -1;
  const rightIdx = op.originRight ? indexOfId(op.originRight) : items.length;

  let dest = leftIdx + 1;
  let scanning = false;

  for (let pos = leftIdx + 1; pos < rightIdx; pos += 1) {
   const o = items[pos];
   const oLeft = o.originLeft ? indexOfId(o.originLeft) : -1;
   const oRight = o.originRight ? indexOfId(o.originRight) : items.length;

   if (oLeft < leftIdx) break;
   if (oLeft === leftIdx) {
    if (compareId(op.id, o.id) < 0) {
     if (oRight === rightIdx) break;
     scanning = true;
    } else {
     scanning = false;
     dest = pos + 1;
    }
   } else if (!scanning) {
    dest = pos + 1;
   }
  }

  const node = {
   id: [String(op.id[0]), Number(op.id[1])],
   originLeft: op.originLeft ? [String(op.originLeft[0]), Number(op.originLeft[1])] : null,
   originRight: op.originRight ? [String(op.originRight[0]), Number(op.originRight[1])] : null,
   char: String(op.char ?? ''),
   deleted: Boolean(op.deleted)
  };
  items.splice(dest, 0, node);
  byKey.set(k, node);
  if (dest === items.length - 1 && !indexDirty) indexByKey.set(k, dest);
  else markIndexDirty();
  recordClock(node.id);
  return {ok: true, dup: false, insertVisibleIndex: countVisibleBefore(dest)};
 }

 function integrateDelete(op) {
  const k = idKey(op.target);
  const node = byKey.get(k);
  if (!node) return {ok: false, wait: true};
  if (node.deleted) return {ok: true, dup: true};
  const visIdx = countVisibleBefore(indexOfId(node.id));
  node.deleted = true;
  return {ok: true, dup: false, deleteVisibleIndex: visIdx};
 }

 function drainPending(appliedOut) {
  let progress = true;
  while (progress && pending.length) {
   progress = false;
   for (let i = 0; i < pending.length; ) {
    const op = pending[i];
    const res = op.kind === 'del' ? integrateDelete(op) : integrateInsert(op);
    if (res.wait) {
     i += 1;
     continue;
    }
    pending.splice(i, 1);
    progress = true;
    if (!res.dup) appliedOut.push(op);
   }
  }
 }

 /** Deterministisk startpunkt utifrån gemensam JSON-grundtext (`__seed__`). */
 function seedFromText(text) {
  const str = String(text ?? '');
  if (!str || items.length > 0) return false;
  let prevId = null;
  const chars = Array.from(str);
  for (let i = 0; i < chars.length; i += 1) {
   const id = ['__seed__', i + 1];
   const node = {
    id,
    originLeft: prevId,
    originRight: null,
    char: chars[i],
    deleted: false
   };
   items.push(node);
   byKey.set(idKey(id), node);
   indexByKey.set(idKey(id), items.length - 1);
   recordClock(id);
   prevId = id;
  }
  return true;
 }

 if (initialText) seedFromText(initialText);

 /** Infogar sträng vid synligt teckenindex `index` och returnerar CRDT-ops. */
 function insertAt(index, text) {
  const chars = Array.from(String(text ?? ''));
  if (!chars.length) return [];
  const vis = visibleItems();
  const clamped = Math.max(0, Math.min(vis.length, index));
  let leftNode = clamped > 0 ? vis[clamped - 1] : null;
  const rightNode = clamped < vis.length ? vis[clamped] : null;

  const ops = [];
  for (const ch of chars) {
   localClock += 1;
   const op = {
    kind: 'ins',
    id: [clientId, localClock],
    originLeft: leftNode ? leftNode.id : null,
    originRight: rightNode ? rightNode.id : null,
    char: ch
   };
   integrateInsert(op);
   ops.push(op);
   leftNode = byKey.get(idKey(op.id));
  }
  return ops;
 }

 /** Raderar `length` synliga tecken med början vid `index` och returnerar tombstone-ops. */
 function deleteAt(index, length) {
  const len = Math.max(0, Number(length) || 0);
  if (!len) return [];
  const vis = visibleItems();
  const start = Math.max(0, Math.min(vis.length, index));
  const end = Math.min(vis.length, start + len);
  const ops = [];
  for (let i = start; i < end; i += 1) {
   const node = vis[i];
   if (!node || node.deleted) continue;
   node.deleted = true;
   ops.push({kind: 'del', target: [node.id[0], node.id[1]]});
  }
  return ops;
 }

 /** Räknar ut minimal prefix/suffix-diff mot ny sträng och applicerar som CRDT-ops. */
 function applyDiff(nextText) {
  const nextChars = Array.from(String(nextText ?? ''));
  const curChars = visibleItems().map(it => it.char);
  let prefix = 0;
  while (prefix < curChars.length && prefix < nextChars.length && curChars[prefix] === nextChars[prefix]) {
   prefix += 1;
  }
  let curTail = curChars.length;
  let nextTail = nextChars.length;
  while (curTail > prefix && nextTail > prefix && curChars[curTail - 1] === nextChars[nextTail - 1]) {
   curTail -= 1;
   nextTail -= 1;
  }
  const delCount = curTail - prefix;
  const insText = nextChars.slice(prefix, nextTail).join('');
  if (!delCount && !insText) return {changed: false, ops: [], text: toString()};
  const ops = [...deleteAt(prefix, delCount), ...insertAt(prefix, insText)];
  return {changed: true, ops, text: toString()};
 }

 /** Tar emot fjärr-CRDT-ops (idempotent, buffrar out-of-order) och returnerar uppdaterad text. */
 function applyUpdate(ops = []) {
  const before = toString();
  const applied = [];
  for (const op of Array.isArray(ops) ? ops : []) {
   if (!op || typeof op !== 'object') continue;
   if (op.kind === 'ins' && Array.isArray(op.id)) {
    const res = integrateInsert(op);
    if (res.wait) pending.push(op);
    else if (!res.dup) applied.push(op);
   } else if (op.kind === 'del' && Array.isArray(op.target)) {
    const res = integrateDelete(op);
    if (res.wait) pending.push(op);
    else if (!res.dup) applied.push(op);
   }
  }
  drainPending(applied);
  const text = toString();
  return {applied, changed: text !== before, text};
 }

 /**
  * Justerar en lokal markörposition (offset i synlig text) över inkommande fjärr-ops
  * genom att lösa upp ankartecken före/efter markören.
  */
 function captureCaretAnchor(visibleOffset) {
  const vis = visibleItems();
  const idx = Math.max(0, Math.min(vis.length, visibleOffset));
  return {
   leftId: idx > 0 ? vis[idx - 1].id : null,
   rightId: idx < vis.length ? vis[idx].id : null,
   fallbackOffset: idx
  };
 }

 function resolveCaretAnchor(anchor) {
  if (!anchor) return 0;
  if (anchor.leftId) {
   const idx = indexOfId(anchor.leftId);
   if (idx >= 0) {
    // Räkna synliga element t.o.m. leftId (om leftId raderats hittas synlig position strax före dess plats)
    return countVisibleBefore(idx + 1);
   }
  }
  if (anchor.rightId && anchor.leftId === null) return 0;
  return Math.max(0, Math.min(toString().length, anchor.fallbackOffset || 0));
 }

 function toString() {
  let out = '';
  for (const it of items) {
   if (!it.deleted) out += it.char;
  }
  return out;
 }

 function getStateVector() {
  const out = {};
  for (const [c, clk] of maxClockByClient.entries()) out[c] = clk;
  return out;
 }

 function getOpsSince(remoteVector = {}) {
  const ops = [];
  for (const it of items) {
   const seen = Number(remoteVector?.[it.id[0]] || 0);
   if (it.id[1] > seen) {
    ops.push({
     kind: 'ins',
     id: [it.id[0], it.id[1]],
     originLeft: it.originLeft ? [it.originLeft[0], it.originLeft[1]] : null,
     originRight: it.originRight ? [it.originRight[0], it.originRight[1]] : null,
     char: it.char
    });
   }
  }
  for (const it of items) {
   if (it.deleted) ops.push({kind: 'del', target: [it.id[0], it.id[1]]});
  }
  return ops;
 }

 /**
  * Tar bort tombstone-poster (raderade tecken) som inte längre refereras som
  * `originLeft` eller `originRight` av någon kvarvarande post i dokumentet.
  */
 function compactTombstones() {
  const referenced = new Set();
  for (const it of items) {
   if (it.originLeft) referenced.add(idKey(it.originLeft));
   if (it.originRight) referenced.add(idKey(it.originRight));
  }
  let removed = 0;
  let writeIdx = 0;
  for (let i = 0; i < items.length; i += 1) {
   const it = items[i];
   const k = idKey(it.id);
   if (it.deleted && !referenced.has(k)) {
    byKey.delete(k);
    removed += 1;
   } else {
    items[writeIdx] = it;
    writeIdx += 1;
   }
  }
  items.length = writeIdx;
  if (removed > 0) markIndexDirty();
  return {removed, remaining: items.length};
 }

 return {
  clientId,
  seedFromText,
  insertAt,
  deleteAt,
  applyDiff,
  applyUpdate,
  compactTombstones,
  captureCaretAnchor,
  resolveCaretAnchor,
  toString,
  getStateVector,
  getOpsSince,
  hasPending: () => pending.length > 0,
  sameId
 };
}
