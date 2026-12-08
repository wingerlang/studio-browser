// Realtidsklient för webbläsare och Node (global WebSocket). Håller ett bekräftat
// dokument från servern plus egna väntande operationer som spelas upp optimistiskt.
//
//   const rt = connectRealtime({url, room, hello, reducer})
//   rt.on('doc', doc => render(doc))
//   await rt.op({type: 'note.create', ...})

/**
 * @param {{
 *  url: string, room: string, hello?: Record<string, unknown>,
 *  reducer: {apply: (doc: any, op: any, me: any) => {ok: boolean, state?: any, error?: string}, patch: (doc: any, p: any) => any},
 *  WebSocketImpl?: typeof WebSocket, cursorMs?: number
 * }} options
 */
let customConnector = null;

/**
 * Plug in a host-provided realtime connector (e.g. HTTP+CAS adapter) for all tools.
 * @param {((options: any) => any) | null} connector
 */
export function setRealtimeConnector(connector) {
 customConnector = typeof connector === 'function' ? connector : null;
}

/** Anslut alltid direkt via inbyggd WebSocket-klient (förbi `customConnector`), användbart för hybrid-adaptrar. */
export function connectWebSocketRealtime({url, room, hello = {}, reducer, WebSocketImpl = globalThis.WebSocket, cursorMs = 16}) {
 const handlers = new Map();
 let ws = null;
 let status = 'connecting';
 let confirmed = null;
 let local = null;
 let me = null;
 let peers = new Map();
 let attempts = 0;
 let closedByUser = false;
 let opCounter = 0;
 let lastCursor = 0;
 let cursorTimer = null;
 let reconnectTimer = null;
 let pendingCursor = null;
 let rtt = 0;
 let ready = false;
 /** @type {{id: string, op: any, resolve: Function, sent: boolean}[]} */
 let pending = [];
 const outbox = [];
 const prefix = Math.random().toString(36).slice(2, 8);

 function on(event, fn) {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event).add(fn);
  return () => handlers.get(event).delete(fn);
 }
 function emit(event, ...args) {
  for (const fn of handlers.get(event) ?? []) fn(...args);
 }
 function setStatus(next, detail) {
  status = next;
  emit('status', next, detail);
 }

 function rebuild() {
  if (!confirmed) return;
  let doc = confirmed;
  for (const p of pending) {
   if (p.op?.type === 'op.batch' && Array.isArray(p.op.ops) && !p.op.dryRun) {
    let staged = doc;
    let ok = true;
    for (const sub of p.op.ops) {
     const r = reducer.apply(staged, sub, me);
     if (!r.ok) {
      ok = false;
      break;
     }
     staged = r.state;
    }
    if (ok) doc = staged;
    continue;
   }
   if (p.op?.type === 'op.batch' || p.op?.type === 'batch.undo' || p.op?.type === 'batch.redo') continue;
   const r = reducer.apply(doc, p.op, me);
   if (r.ok) doc = r.state;
  }
  local = doc;
  emit('doc', local);
 }

 function rawSend(message) {
  if (ready && ws.readyState === 1) ws.send(JSON.stringify(message));
  else if (message.t !== 'cur' && message.t !== 'op' && message.t !== 'ping') outbox.push(message); // väntande op:ar skickas om vid welcome
 }

 function open() {
  setStatus(attempts ? 'reconnecting' : 'connecting');
  ws = new WebSocketImpl(url);
  ws.onopen = () => {
   ws.send(JSON.stringify({t: 'hello', room, ...hello}));
  };
  ws.onmessage = event => {
   let msg;
   try {
    msg = JSON.parse(event.data);
   } catch {
    return;
   }
   onMessage(msg);
  };
  ws.onclose = event => {
   ready = false;
   if (closedByUser) return setStatus('closed');
   if (event.code === 4001) return setStatus('rejected');
   attempts++;
   setStatus('reconnecting');
   const delay = Math.min(10_000, 300 * 2 ** Math.min(attempts, 6)) * (0.7 + Math.random() * 0.6);
   clearTimeout(reconnectTimer);
   reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!closedByUser) open();
   }, delay);
  };
  ws.onerror = () => {};
 }

 function onMessage(msg) {
  switch (msg.t) {
   case 'welcome': {
    attempts = 0;
    ready = true;
    me = msg.you;
    confirmed = msg.doc;
    peers = new Map(msg.peers.map(p => [p.cid, p]));
    setStatus('open');
    emit('welcome', msg);
    emit('peers', peers);
    // Skicka om allt som inte bekräftats (servern dubblettfiltrerar på id).
    for (const p of pending) ws.send(JSON.stringify({t: 'op', id: p.id, op: p.op}));
    while (outbox.length) ws.send(JSON.stringify(outbox.shift()));
    rebuild();
    break;
   }
   case 'patch': {
    confirmed = reducer.patch(confirmed, msg.p);
    if (msg.ack) {
     settle(msg.ack, {
      ok: true,
      seq: msg.seq,
      ...(msg.batchId ? {batchId: msg.batchId} : {}),
      ...(msg.batchCount ? {count: msg.batchCount} : {})
     });
    } else rebuild();
    if (msg.op === 'op.batch' && msg.batchId) {
     emit('batch', {
      batchId: msg.batchId,
      label: msg.batchLabel || '',
      count: msg.batchCount || 0,
      by: msg.by,
      via: msg.batchVia || 'ui',
      seq: msg.seq
     });
    }
    emit('patch', msg);
    break;
   }
   case 'ack': {
    settle(msg.id, msg);
    if (!msg.ok) emit('rejected', msg.error);
    break;
   }
   case 'peers': {
    for (const p of msg.join ?? []) peers.set(p.cid, p);
    for (const cid of msg.leave ?? []) peers.delete(cid);
    for (const u of msg.update ?? []) if (peers.has(u.cid)) peers.set(u.cid, {...peers.get(u.cid), ...u});
    emit('peers', peers, msg);
    break;
   }
   case 'cur':
    emit('cursors', msg.c);
    break;
   case 'sig':
    emit('signal', msg.kind, msg.data, msg.from);
    break;
   case 'ref-update':
    emit('ref-update', msg);
    break;
   case 'session':
    emit('session', msg);
    break;
   case 'crdt':
    emit('crdt', msg);
    break;
   case 'pong':
    rtt = Date.now() - msg.echo;
    emit('rtt', rtt);
    break;
   case 'err':
    emit('error', msg.message, msg.fatal);
    break;
  }
 }

 function settle(id, result) {
  const index = pending.findIndex(p => p.id === id);
  if (index < 0) return;
  const [p] = pending.splice(index, 1);
  rebuild();
  p.resolve(result);
 }

 /** Skicka en operation. Appliceras lokalt direkt om reducern tillåter den. */
 function op(operation) {
  return new Promise(resolve => {
   if (local && me) {
    if (operation?.type === 'op.batch' && Array.isArray(operation.ops)) {
     if (!operation.dryRun) {
      let staged = local;
      for (let i = 0; i < operation.ops.length; i += 1) {
       const check = reducer.apply(staged, operation.ops[i], me);
       if (!check.ok) {
        emit('rejected', check.error);
        return resolve({ok: false, error: check.error, failedIndex: i, failedOp: operation.ops[i]?.type, local: true});
       }
       staged = check.state;
      }
     }
    } else if (operation?.type !== 'batch.undo' && operation?.type !== 'batch.redo') {
     const check = reducer.apply(local, operation, me);
     if (!check.ok) {
      emit('rejected', check.error);
      return resolve({ok: false, error: check.error, local: true});
     }
    }
   }
   const id = `${prefix}${++opCounter}`;
   pending.push({id, op: operation, resolve, sent: false});
   rebuild();
   rawSend({t: 'op', id, op: operation});
  });
 }

 const batch = (ops, opts = {}) => op({type: 'op.batch', ops, label: opts.label, dryRun: Boolean(opts.dryRun), batchId: opts.batchId, via: opts.via});
 const undoBatch = (batchId = null) => op({type: 'batch.undo', ...(batchId ? {batchId} : {})});
 const redoBatch = (batchId = null) => op({type: 'batch.redo', ...(batchId ? {batchId} : {})});

 /** Muspekare – strypt till cursorMs, sista positionen vinner. */
 function cursor(x, y) {
  pendingCursor = x === null ? {x: null, y: null} : {x, y};
  const wait = cursorMs - (Date.now() - lastCursor);
  if (wait <= 0) flushCursor();
  else if (!cursorTimer) cursorTimer = setTimeout(flushCursor, wait);
 }
 function flushCursor() {
  cursorTimer = null;
  if (!pendingCursor) return;
  lastCursor = Date.now();
  rawSend({t: 'cur', ...pendingCursor});
  pendingCursor = null;
 }

 const pingTimer = setInterval(() => rawSend({t: 'ping', at: Date.now()}), 15_000);
 open();

 return {
  on,
  op,
  batch,
  undoBatch,
  redoBatch,
  cursor,
  signal: (kind, data, {self = false} = {}) => rawSend({t: 'sig', kind, data, self}),
  presence: p => rawSend({t: 'pres', p}),
  crdt: (key, payload = {}) => rawSend({t: 'crdt', key, ...payload}),
  get doc() {
   return local;
  },
  get me() {
   return me;
  },
  get peers() {
   return peers;
  },
  get status() {
   return status;
  },
  get rtt() {
   return rtt;
  },
  get pendingCount() {
   return pending.length;
  },
  close() {
   closedByUser = true;
   clearInterval(pingTimer);
   clearTimeout(reconnectTimer);
   reconnectTimer = null;
   clearTimeout(cursorTimer);
   cursorTimer = null;
   pendingCursor = null;
   const remaining = pending.splice(0, pending.length);
   for (const p of remaining) {
    try {
     p.resolve?.({ok: false, error: 'Anslutningen stängdes.'});
    } catch {
     // Ignorera settle-fel vid nedstängning
    }
   }
   ws?.close();
  }
 };
}

export function connectRealtime({url, room, hello = {}, reducer, WebSocketImpl = globalThis.WebSocket, cursorMs = 16}) {
 if (customConnector) return customConnector({url, room, hello, reducer, WebSocketImpl, cursorMs});
 return connectWebSocketRealtime({url, room, hello, reducer, WebSocketImpl, cursorMs});
}
