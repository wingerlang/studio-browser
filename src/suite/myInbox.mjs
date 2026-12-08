// Apple-stilren global slide-over drawer för "Mitt — Taggningar & Todos"
// med 2-vägs live-avbockning direkt mot originaldokumenten och källhopp.

import {escHtml, syncOverlayThemeMode} from './tokens.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const TOOL_LABELS = {
 whiteboard: 'Board',
 mindmap: 'Mind',
 pulse: 'Pulse',
 deck: 'Deck',
 notes: 'Notes',
 ark: 'Ark',
 source: 'Source',
 messages: 'Messages',
 studio: 'Space'
};

function formatBlockerBadge(b) {
 if (!b || typeof b !== 'object') return 'Väntar';
 if (b.kind === 'date') return `Datum: ${String(b.until || '').slice(0, 10)}`;
 if (b.kind === 'principal') return `Väntar på: ${b.principalId}${b.note ? ` (${b.note})` : ''}`;
 if (b.kind === 'event') return `Efter möte: ${b.nodeId}${b.condition ? ` (${b.condition})` : ''}`;
 if (b.kind === 'action') return `Kräver: ${b.actionId}`;
 return 'Väntar';
}

/**
 * Delar upp Concept Core Actions deterministiskt i 3 tydliga flöden (`Att göra nu`, `Precis upplåst`, `Väntar`)
 * samt `done`, med svenska blocker-etiketter.
 */
export function partitionInboxActions(actions = [], {unlockedActionIds = [], now = Date.now()} = {}) {
 const nowMs = typeof now === 'string' ? Date.parse(now) : Number(now) || Date.now();
 const unlockedSet = new Set(Array.isArray(unlockedActionIds) ? unlockedActionIds : []);
 const actionable = [];
 const unlocked = [];
 const waiting = [];
 const done = [];

 for (const raw of Array.isArray(actions) ? actions : []) {
  if (!raw || typeof raw !== 'object') continue;
  if (raw.status === 'done') {
   done.push(raw);
   continue;
  }

  const activeBlockers = (Array.isArray(raw.blockedBy) ? raw.blockedBy : []).filter(b => {
   if (!b || b.resolved) return false;
   if (b.kind === 'date') {
    const untilMs = Date.parse(String(b.until || ''));
    return !Number.isFinite(untilMs) || nowMs < untilMs;
   }
   return true;
  });

  const isWaiting = raw.status === 'blocked' || raw.isActionable === false || activeBlockers.length > 0;
  if (isWaiting) {
   waiting.push({
    ...raw,
    blockerBadges: activeBlockers.length > 0 ? activeBlockers.map(formatBlockerBadge) : ['Väntar']
   });
   continue;
  }

  actionable.push(raw);
  if (unlockedSet.has(raw.id)) {
   unlocked.push(raw);
  }
 }

 return {actionable, unlocked, waiting, done};
}

/**
 * Skapar en fristående controller för slide-over-inkorgen `Mitt`.
 * @param {{
 *  getServer?: () => string,
 *  getHeaders?: () => Record<string, string>,
 *  getHostEl?: () => HTMLElement | null,
 *  getCoreActions?: (() => Promise<{ actions?: Array<Record<string, unknown>>, unlockedActionIds?: string[] } | null>) | null,
 *  onOpenDoc?: ((docId: string | { id: string, tool?: string, adminKey?: string }, tool?: string) => unknown | Promise<unknown>) | null,
 *  toolUrl?: ((id: string, targetTool?: string) => string) | null,
 *  onCountsChanged?: ((counts: { openTodoCount: number, unreadCount: number }) => void) | null,
 *  onToast?: ((msg: string) => void) | null
 * }} [opts]
 */
export function createMyInboxController({
 getServer = () => '',
 getHeaders = () => ({}),
 getHostEl = () => globalThis.document?.body,
 getCoreActions = null,
 onOpenDoc = null,
 toolUrl = null,
 onCountsChanged = null,
 onToast = null
} = {}) {
 let drawerEl = null;
 let isOpen = false;
 let activeTab = 'todos'; // 'todos' | 'mentions'
 let loading = false;
 let errorMsg = '';
 let state = {todos: [], mentions: [], openTodoCount: 0, unreadCount: 0};
 let coreLanes = {actionable: [], unlocked: [], waiting: [], done: []};

 const base = () => String(getServer?.() || globalThis.location?.origin || '').replace(/\/+$/, '');
 const reqHeaders = () => ({
  'content-type': 'application/json',
  ...(getHeaders?.() || {})
 });

 async function refresh() {
  loading = true;
  errorMsg = '';
  render();
  try {
   const res = await fetch(`${base()}/api/me/refs`, {headers: reqHeaders()});
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Kunde inte hämta Mitt.');
   state = {
    todos: Array.isArray(data.todos) ? data.todos : [],
    mentions: Array.isArray(data.mentions) ? data.mentions : [],
    openTodoCount: Number(data.openTodoCount ?? 0),
    unreadCount: Number(data.unreadCount ?? 0)
   };
   if (typeof getCoreActions === 'function') {
    const coreData = await getCoreActions();
    if (coreData && Array.isArray(coreData.actions)) {
     coreLanes = partitionInboxActions(coreData.actions, {unlockedActionIds: coreData.unlockedActionIds});
    }
   }
   onCountsChanged?.({openTodoCount: state.openTodoCount, unreadCount: state.unreadCount});
  } catch (err) {
   errorMsg = err?.message || 'Kunde inte hämta Mitt.';
  } finally {
   loading = false;
   render();
  }
 }

 async function toggleTodo(todo, nextDone) {
  try {
   const res = await fetch(`${base()}/api/me/todos/toggle`, {
    method: 'POST',
    headers: reqHeaders(),
    body: JSON.stringify({todoId: todo.id, docId: todo.docId, done: nextDone})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Kunde inte uppdatera uppgiften.');
   onToast?.(data.done ? 'Uppgift klar ✓' : 'Uppgift återöppnad');
   await refresh();
  } catch (err) {
   onToast?.(err?.message || 'Kunde inte uppdatera uppgiften.');
  }
 }

 async function markRead(mentionId) {
  try {
   const res = await fetch(`${base()}/api/me/mentions/read`, {
    method: 'POST',
    headers: reqHeaders(),
    body: JSON.stringify({mentionId})
   });
   if (!res.ok) return;
   await refresh();
  } catch {
   // tyst
  }
 }

 function jumpToDoc(docId, tool) {
  if (typeof onOpenDoc === 'function') {
   onOpenDoc(docId, tool);
   close();
   return;
  }
  const href = typeof toolUrl === 'function' ? toolUrl(docId, tool) : '';
  if (href && globalThis.location) {
   globalThis.location.assign(href);
  }
 }

 function ensureEl() {
  if (drawerEl?.isConnected) return drawerEl;
  const host = getHostEl?.() || globalThis.document?.body;
  if (!host) return null;
  drawerEl = globalThis.document.createElement('aside');
  drawerEl.className = 'suite-mitt-drawer';
  syncOverlayThemeMode(drawerEl, host);
  drawerEl.setAttribute('role', 'dialog');
  drawerEl.setAttribute('aria-label', 'Mitt — Taggningar & Todos');
  host.appendChild(drawerEl);
  return drawerEl;
 }

 function close() {
  if (!isOpen) return;
  isOpen = false;
  if (drawerEl) removeSuiteOverlay(drawerEl);
  drawerEl?.remove();
  drawerEl = null;
 }

 async function open() {
  isOpen = true;
  const el = ensureEl();
  if (el) pushSuiteOverlay({el, kind: 'my-inbox', close});
  render();
  await refresh();
 }

 async function toggle() {
  if (isOpen) close();
  else await open();
 }

 function render() {
  if (!isOpen) return;
  const el = ensureEl();
  if (!el) return;

  const list = activeTab === 'todos' ? state.todos : state.mentions;
  el.innerHTML = `
   <header class="suite-mitt-head">
    <div>
     <div class="suite-mitt-title">Mitt</div>
     <div class="suite-mitt-sub">Taggningar &amp; uppgifter över hela sviten</div>
    </div>
    <div class="suite-mitt-actions">
     <button type="button" class="suite-doc-btn" data-mitt-refresh title="Uppdatera">↻</button>
     <button type="button" class="suite-doc-btn" data-mitt-close aria-label="Stäng">✕</button>
    </div>
   </header>
   <div class="suite-mitt-tabs" role="tablist">
    <button type="button" role="tab" aria-selected="${activeTab === 'todos'}" class="${activeTab === 'todos' ? 'is-on' : ''}" data-mitt-tab="todos">
     Att göra <span class="suite-mitt-count">${state.openTodoCount}</span>
    </button>
    <button type="button" role="tab" aria-selected="${activeTab === 'mentions'}" class="${activeTab === 'mentions' ? 'is-on' : ''}" data-mitt-tab="mentions">
     Taggningar <span class="suite-mitt-count">${state.unreadCount}</span>
    </button>
   </div>
   <div class="suite-mitt-body">
    ${
     loading && !list.length
      ? '<div class="suite-mitt-empty">Läser inkorg…</div>'
      : errorMsg
        ? `<div class="suite-mitt-empty">${escHtml(errorMsg)}</div>`
        : !list.length
          ? `<div class="suite-mitt-empty">${activeTab === 'todos' ? 'Allt klart! Inga väntande uppgifter.' : 'Inga nya @taggningar just nu.'}</div>`
          : activeTab === 'todos'
            ? list
               .map(
                t => `
          <div class="suite-mitt-item ${t.done ? 'is-done' : ''}" data-todo-id="${escHtml(t.id)}">
           <input type="checkbox" class="suite-mitt-check" data-toggle-todo="${escHtml(t.id)}" ${t.done ? 'checked' : ''} aria-label="Markera klar">
           <div class="suite-mitt-item-main">
            <div class="suite-mitt-item-text">${escHtml(t.summary || t.text)}</div>
            <div class="suite-mitt-item-meta">
             <span class="suite-mitt-badge">${escHtml(TOOL_LABELS[t.tool] || t.tool)}</span>
             <button type="button" class="suite-mitt-link" data-jump-doc="${escHtml(t.docId)}" data-jump-tool="${escHtml(t.tool)}">${escHtml(t.docTitle)} · ${escHtml(t.anchor)}</button>
            </div>
           </div>
          </div>`
               )
               .join('')
            : list
               .map(
                m => `
          <div class="suite-mitt-item ${m.read ? 'is-done' : ''}" data-mention-id="${escHtml(m.id)}">
           <div class="suite-mitt-dot ${m.read ? 'is-read' : ''}"></div>
           <div class="suite-mitt-item-main">
            <div class="suite-mitt-item-text">${escHtml(m.snippet)}</div>
            <div class="suite-mitt-item-meta">
             <span class="suite-mitt-badge">${escHtml(TOOL_LABELS[m.tool] || m.tool)}</span>
             <button type="button" class="suite-mitt-link" data-jump-doc="${escHtml(m.docId)}" data-jump-tool="${escHtml(m.tool)}">${escHtml(m.docTitle)} · ${escHtml(m.anchor)}</button>
             ${!m.read ? `<button type="button" class="suite-mitt-mark" data-mark-read="${escHtml(m.id)}">Läst</button>` : ''}
            </div>
           </div>
          </div>`
               )
               .join('')
    }
   </div>
  `;

  el.querySelector('[data-mitt-close]')?.addEventListener('click', close);
  el.querySelector('[data-mitt-refresh]')?.addEventListener('click', refresh);
  el.querySelectorAll('[data-mitt-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    activeTab = btn.dataset.mittTab;
    render();
   });
  });
  el.querySelectorAll('[data-toggle-todo]').forEach(chk => {
   chk.addEventListener('change', () => {
    const t = state.todos.find(x => x.id === chk.dataset.toggleTodo);
    if (t) void toggleTodo(t, chk.checked);
   });
  });
  el.querySelectorAll('[data-mark-read]').forEach(btn => {
   btn.addEventListener('click', () => void markRead(btn.dataset.markRead));
  });
  el.querySelectorAll('[data-jump-doc]').forEach(btn => {
   btn.addEventListener('click', () => jumpToDoc(btn.dataset.jumpDoc, btn.dataset.jumpTool));
  });
 }

 const onKeyDown = e => {
  if (e.key === 'Escape' && isOpen) {
   if (drawerEl?.isConnected === false) {
    close();
    return;
   }
   handleTopSuiteOverlayEscape(e, drawerEl, close);
  }
 };
 globalThis.addEventListener?.('keydown', onKeyDown, true);

 function destroy() {
  close();
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
 }

 return {
  open,
  close,
  toggle,
  refresh,
  isOpen: () => isOpen,
  getCoreLanes: () => coreLanes,
  destroy
 };
}
