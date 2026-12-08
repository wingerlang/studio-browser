// Selektion, batch-undo, rumslig layout, bulk-bar, stack-peek och sökning för Concept | Board (0 .innerHTML).

import {canEdit, newId} from '../model.mjs';
import {escHtml} from '../../core/sanitize.mjs';
import {PERSON_CHIP_VIEWS, PERSON_CHIP_VIEW_LABELS, rewritePersonViewsInText, textHasPersonChips} from '../../suite/conceptChips.mjs';
import {regenerateLiveWidgetIdsInText} from '../../suite/liveWidgets.mjs';
import {computePackLayout, computeSpreadLayout, computeTidyLayout, nextTidyCycleMode} from '../../suite/spatialLayout.mjs';
import {getThemePalette, matchesSearchFilter, renderBulkBarHtml, resolveColorTone, toolFullName} from '../../suite/tokens.mjs';
import {computeSpreadPositions} from './spatialIntel.mjs';

const esc = escHtml;

export function showBoardStackPeek(el, stack, clientX, clientY) {
 const pill = el.$('.stack-peek-pill');
 if (!pill || stack.length < 2) return;
 el.stackPeek = stack.map(n => n.id);
 const itemsHtml = stack
  .slice(0, 6)
  .map(n => {
   const label = (n.title || n.text || (n.kind === 'ticket' ? 'Ticket' : 'Lapp')).split('\n')[0].slice(0, 22);
   return `<button type="button" class="stack-peek-item" data-sp-pick="${esc(n.id)}" title="Välj och lyft fram"><span class="stack-peek-dot" style="--c:${esc(n.color || 'var(--accent)')}"></span><span>${esc(label)}</span></button>`;
  })
  .join('');
 el._setNodeHtml(pill, `${itemsHtml}<button type="button" class="btn sm primary" data-sp-spread title="Sprid ut överlappande lappar">Sprid ut</button>`);
 pill.style.left = `${Math.min(globalThis.innerWidth - 360, Math.max(12, clientX + 10))}px`;
 pill.style.top = `${Math.min(globalThis.innerHeight - 100, Math.max(58, clientY - 10))}px`;
 pill.hidden = false;
}

export function hideBoardStackPeek(el) {
 const pill = el.$('.stack-peek-pill');
 if (pill) pill.hidden = true;
 el.stackPeek = null;
}

export function buildBoardNoteCloneOp(el, note, dx = 28, dy = 28) {
 const id = newId('n');
 const tabId = note.tabId || el.activeTabId || 'tab_main';
 /** @type {Record<string, unknown>} */
 const op = {
  type: 'note.create',
  id,
  kind: note.kind || 'note',
  shape: note.shape || 'rect',
  title: regenerateLiveWidgetIdsInText(note.title ?? ''),
  text: regenerateLiveWidgetIdsInText(note.text ?? ''),
  color: note.color,
  pinned: false,
  tabId,
  x: Math.round((note.x ?? 0) + dx),
  y: Math.round((note.y ?? 0) + dy),
  w: note.w,
  h: note.h,
  cardStyle: note.cardStyle || 'solid',
  ...(note.font ? {font: note.font} : {}),
  ...(Array.isArray(note.tags) && note.tags.length ? {tags: [...note.tags]} : {}),
  ...(note.collapsed ? {collapsed: true} : {}),
  ...(note.anonymous ? {anonymous: true} : {}),
  ...(note.liveRef ? {liveRef: {...note.liveRef}} : {})
 };
 if (note.kind === 'table') {
  op.headers = Array.isArray(note.headers) && note.headers.length ? [...note.headers] : ['Kolumn 1', 'Kolumn 2'];
  op.rows = Array.isArray(note.rows) && note.rows.length ? note.rows.map(r => [...r]) : [['', '']];
 } else if (note.kind === 'checklist') {
  const srcItems = Array.isArray(note.items) ? note.items : Array.isArray(note.checklist) ? note.checklist : [];
  op.items = srcItems.map(it => ({...it, id: newId('chk')}));
 } else if (note.kind === 'image' && note.imageUrl) {
  op.imageUrl = note.imageUrl;
 } else if (note.kind === 'shortcut' && note.shortcut) {
  op.shortcut = {...note.shortcut};
 } else if (note.kind === 'person') {
  op.personName = note.personName || '';
  op.personRole = note.personRole || '';
  op.personEmail = note.personEmail || '';
 }
 return op;
}

export async function commitBoardBatchOps(el, ops, label) {
 if (!ops.length) return false;
 if (typeof el.rt?.batch === 'function') {
  const res = await el.rt.batch(ops, {label});
  return res?.ok !== false;
 }
 const undoEntries = [];
 let ok = true;
 for (const op of ops) {
  const undoEntry = el.buildUndoEntry(op);
  const r = await el.op(op, {skipHistory: true});
  if (r?.ok === false) ok = false;
  else if (undoEntry) undoEntries.push(undoEntry);
 }
 if (undoEntries.length) {
  el.history.push({
   label: label || 'Batch',
   undo: async () => {
    let allOk = true;
    for (let i = undoEntries.length - 1; i >= 0; i--) {
     if ((await undoEntries[i].undo()) === false) allOk = false;
    }
    return allOk;
   },
   redo: async () => {
    let allOk = true;
    for (let i = 0; i < undoEntries.length; i++) {
     if ((await undoEntries[i].redo()) === false) allOk = false;
    }
    return allOk;
   }
  });
  el.renderTopbar?.();
 }
 return ok;
}

export async function duplicateSelectedBoardNotes(el) {
 if (!el.canAddNotes()) return false;
 const tabId = el.activeTabId || 'tab_main';
 const rawIds = el.selectedIds?.size ? [...el.selectedIds] : el.selected ? [el.selected] : [];
 const notes = rawIds.map(id => el.doc?.notes?.[id]).filter(n => n && (n.tabId || 'tab_main') === tabId && !el.getScreenPin(n) && canEdit(el.doc, n, el.me).ok);
 if (!notes.length) return false;
 const ops = notes.map(n => buildBoardNoteCloneOp(el, n, 28, 28));
 const newIds = ops.map(o => o.id);
 const ok = await commitBoardBatchOps(el, ops, 'Duplicera kort');
 const created = newIds.filter(id => el.doc?.notes?.[String(id)]);
 if (ok && created.length) {
  el.selectedIds = new Set(created);
  el.selected = created[created.length - 1];
  el.rt?.presence({focusNote: el.selected});
  el.render();
  return true;
 }
 return false;
}

export async function bulkDeleteSelectedBoardNotes(el) {
 const ids = [...el.selectedIds].filter(id => {
  const n = el.doc?.notes[id];
  return n && canEdit(el.doc, n, el.me).ok;
 });
 if (!ids.length) return;
 el.select(null);
 await commitBoardBatchOps(
  el,
  ids.map(id => ({type: 'note.delete', id})),
  'Ta bort markerade kort'
 );
}

export async function runBoardSpatialLayout(el, action, targetNotes = null) {
 if (!el.doc) return false;
 const tabId = el.activeTabId || 'tab_main';
 const rawList = Array.isArray(targetNotes) ? targetNotes : [...el.selectedIds].map(id => el.doc?.notes?.[id]);
 const notes = rawList.filter(n => n && (n.tabId || 'tab_main') === tabId && !el.getScreenPin(n) && canEdit(el.doc, n, el.me).ok);
 if (notes.length < 2) return false;
 const items = notes.map((n, idx) => ({id: n.id, x: n.x, y: n.y, w: n.w || 200, h: el.noteEls.get(n.id)?.offsetHeight || n.h || 150, index: idx}));
 let moves = [];
 let label = 'Ordna kort';
 if (action === 'tidy') {
  const selSig = `${tabId}:${notes
   .map(n => n.id)
   .sort()
   .join(',')}`;
  if (el._lastTidySelSig !== selSig) {
   el._lastTidyMode = null;
   el._lastTidySelSig = selSig;
  }
  const tidyRes = computeTidyLayout(items, {mode: el._lastTidyMode ? nextTidyCycleMode(el._lastTidyMode) : 'auto', gap: 24});
  el._lastTidyMode = tidyRes.mode;
  moves = tidyRes.moves;
  label = 'Strukturera kort';
 } else if (action === 'pack') {
  el._lastTidyMode = null;
  moves = computePackLayout(items, {gap: 14});
  label = 'Fös ihop kort';
 } else if (action === 'spread') {
  el._lastTidyMode = null;
  moves = computeSpreadLayout(items, {gap: 28});
  label = 'Separera kort';
 } else {
  return false;
 }
 const origById = new Map(notes.map(n => [n.id, n]));
 const ops = [];
 for (const m of moves) {
  const orig = origById.get(m.id);
  if (!orig) continue;
  const nx = Math.round(m.x);
  const ny = Math.round(m.y);
  if (nx !== orig.x || ny !== orig.y) ops.push({type: 'note.update', id: m.id, patch: {x: nx, y: ny}});
 }
 if (!ops.length) return false;
 clearTimeout(el._layoutAnimTimer);
 const animEls = [];
 for (const op of ops) {
  const node = el.noteEls.get(op.id);
  if (node && !node.classList.contains('dragging')) {
   node.classList.add('suite-layout-animating');
   animEls.push(node);
  }
 }
 const ok = await commitBoardBatchOps(el, ops, label);
 if (animEls.length) {
  el._layoutAnimTimer = setTimeout(() => {
   el._layoutAnimTimer = null;
   for (const node of animEls) node.classList.remove('suite-layout-animating');
  }, 185);
 }
 el.render();
 return ok;
}

export function renderBoardBulkBar(el) {
 const wrap = el.$('.bulk-bar-wrap');
 if (!wrap) return;
 const tabId = el.activeTabId || 'tab_main';
 const ids = [...el.selectedIds].filter(id => {
  const n = el.doc?.notes[id];
  return n && (n.tabId || 'tab_main') === tabId;
 });
 if (ids.length < 2) {
  wrap.hidden = true;
  if (wrap._sig !== '') {
   wrap._sig = '';
   el._setNodeHtml(wrap, '');
  }
  return;
 }
 const paletteItems = getThemePalette(el.getThemePreference()).map((p, idx) => ({hex: p.hex, value: `tone:${idx}`, label: p.label}));
 const catalog = el._graphCatalog;
 const hasPersonChips = ids.some(id => {
  const n = el.doc?.notes[id];
  if (!n || !canEdit(el.doc, n, el.me).ok) return false;
  return (
   textHasPersonChips(n.text, {catalog}) ||
   textHasPersonChips(n.title, {catalog}) ||
   (Array.isArray(n.items) && n.items.some(it => textHasPersonChips(it?.text, {catalog})))
  );
 });
 const sig = `${ids.join(',')}|${paletteItems.map(p => p.hex).join(',')}|${hasPersonChips ? 'p1' : 'p0'}`;
 if (wrap._sig === sig) {
  wrap.hidden = false;
  return;
 }
 wrap._sig = sig;
 const canSend = typeof el.sendBoardItems === 'function';
 const personSelectHtml = hasPersonChips
  ? `<select class="suite-bulk-btn" data-bulk-person-view aria-label="Byt visningsläge på personer" title="Byt visningsläge för alla personer i markerade kort"><option value="">Personer: @Handle ▾</option>${PERSON_CHIP_VIEWS.map(v => `<option value="${v}">${esc(PERSON_CHIP_VIEW_LABELS[v])}</option>`).join('')}</select>`
  : '';
 const actions = [
  {id: 'tidy', label: 'Strukturera', title: 'Ordna markerade kort i rad, kolumn eller rutnät (klicka igen för att växla)'},
  {id: 'pack', label: 'Fös ihop', title: 'Fös ihop markerade kort utan överlapp'},
  {id: 'spread', label: 'Separera', title: 'Separera överlappande eller trånga kort utan överlapp'},
  ...(canSend
   ? [
      {id: 'to-notes', label: '-> Notes', title: `Skicka markerade till ${toolFullName('notes')}`},
      {id: 'to-deck', label: '-> Deck', title: `Skicka markerade till ${toolFullName('deck')}`}
     ]
   : []),
  {id: 'delete', label: 'Ta bort', danger: true, title: 'Ta bort markerade kort'}
 ];
 wrap.hidden = false;
 el._setNodeHtml(
  wrap,
  `<div class="suite-bulk-bar">${renderBulkBarHtml({count: ids.length, unitLabel: 'kort markerade', palette: paletteItems, actions})}${personSelectHtml}</div>`
 );
}

export function bindBoardStackPeekAndBulk(el) {
 el.$('.stack-peek-pill')?.addEventListener('click', async e => {
  e.stopPropagation();
  const pickId = e.target.closest('[data-sp-pick]')?.dataset.spPick;
  if (pickId) {
   el.bringNoteToFront(pickId);
   el.select(pickId);
   hideBoardStackPeek(el);
   return;
  }
  if (e.target.closest('[data-sp-spread]') && el.stackPeek?.length) {
   const stackNotes = el.stackPeek.map(id => el.doc?.notes[id]).filter(Boolean);
   hideBoardStackPeek(el);
   if (stackNotes.length >= 2) {
    await runBoardSpatialLayout(el, 'spread', stackNotes);
   } else {
    const ops = computeSpreadPositions(stackNotes)
     .filter(p => el.doc?.notes[p.id] && canEdit(el.doc, el.doc.notes[p.id], el.me).ok)
     .map(p => ({type: 'note.update', id: p.id, patch: {x: p.x, y: p.y}}));
    if (ops.length) await commitBoardBatchOps(el, ops, 'Separera stapel');
   }
  }
 });

 el.$('.bulk-bar-wrap')?.addEventListener('change', async e => {
  const sel = e.target.closest('[data-bulk-person-view]');
  if (!sel) return;
  e.stopPropagation();
  const viewMode = sel.value;
  sel.value = '';
  if (!viewMode) return;
  const catalog = el._graphCatalog;
  const tabId = el.activeTabId || 'tab_main';
  const ops = [];
  for (const id of el.selectedIds) {
   const n = el.doc?.notes[id];
   if (!n || (n.tabId || 'tab_main') !== tabId || !canEdit(el.doc, n, el.me).ok) continue;
   const patch = {};
   if (typeof n.text === 'string' && n.text) {
    const nextText = rewritePersonViewsInText(n.text, viewMode, {catalog});
    if (nextText !== n.text) patch.text = nextText;
   }
   if (typeof n.title === 'string' && n.title) {
    const nextTitle = rewritePersonViewsInText(n.title, viewMode, {catalog});
    if (nextTitle !== n.title) patch.title = nextTitle;
   }
   if (Array.isArray(n.items)) {
    let changedItems = false;
    const nextItems = n.items.map(it => {
     if (typeof it?.text !== 'string' || !it.text) return it;
     const nextItText = rewritePersonViewsInText(it.text, viewMode, {catalog});
     if (nextItText !== it.text) {
      changedItems = true;
      return {...it, text: nextItText};
     }
     return it;
    });
    if (changedItems) patch.items = nextItems;
   }
   if (Object.keys(patch).length > 0) ops.push({type: 'note.update', id, patch});
  }
  if (ops.length) await commitBoardBatchOps(el, ops, 'Byt visningsläge på personer');
 });

 el.$('.bulk-bar-wrap')?.addEventListener('click', async e => {
  e.stopPropagation();
  const color = e.target.closest('[data-bulk-color]')?.dataset.bulkColor;
  if (color) {
   const tone = resolveColorTone(color);
   const nextColor = tone !== null ? `tone:${tone}` : color;
   const textPalette = el.activeTextColors();
   const ops = [];
   for (const id of el.selectedIds) {
    const n = el.doc?.notes[id];
    if (n && canEdit(el.doc, n, el.me).ok) {
     const c = n.kind === 'heading' || n.kind === 'text' ? (tone !== null ? textPalette[tone % textPalette.length] : color) : nextColor;
     ops.push({type: 'note.update', id, patch: {color: c}});
    }
   }
   if (ops.length) await commitBoardBatchOps(el, ops, 'Färga markerade kort');
   return;
  }
  const act = e.target.closest('[data-bulk-act]')?.dataset.bulkAct;
  if (!act) return;
  if (act === 'clear') return el.select(null);
  if (act === 'delete') return bulkDeleteSelectedBoardNotes(el);
  if (act === 'tidy' || act === 'pack' || act === 'spread') {
   await runBoardSpatialLayout(el, act);
   return;
  }
  if (act === 'to-notes' || act === 'to-deck') {
   const items = [...el.selectedIds].flatMap(id => el.noteToTransferItems(el.doc?.notes[id]));
   await el.sendBoardItems(act === 'to-notes' ? 'notes' : 'deck', 'copy', items);
  }
 });
}

export function getBoardMatchedNotes(el) {
 if (!el.doc || !el._searchCtrl?.isActive()) return [];
 const f = el._searchCtrl.getState();
 const tabId = el.activeTabId || 'tab_main';
 return Object.values(el.doc.notes ?? {})
  .filter(n => (n.tabId || 'tab_main') === tabId)
  .filter(n => {
   const tableStr = `${(n.headers || []).join(' ')} ${(n.rows || []).flat().join(' ')}`;
   const chkStr = (n.items || n.checklist || []).map(it => it.text).join(' ');
   const searchText = n.masked ? '' : `${n.title || ''} ${n.text || ''} ${tableStr} ${chkStr}`;
   return matchesSearchFilter(
    {
     searchText,
     type: n.kind === 'text' ? 'note' : n.kind || 'note',
     authorId: n.authorId || n.authorName,
     authorName: n.authorName,
     contributors: n.coAuthors || []
    },
    f
   );
  });
}

export function applyBoardSearchState(el) {
 if (!el.boardEl || !el._searchCtrl) return;
 const active = el._searchCtrl.isActive();
 const f = el._searchCtrl.getState();
 const tabId = el.activeTabId || 'tab_main';
 const allTabNotes = Object.values(el.doc?.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId);
 el.boardEl.dataset.searchActive = active ? 'on' : 'off';
 el.boardEl.dataset.searchMode = f.mode || 'dim';
 const matched = active ? getBoardMatchedNotes(el) : [];
 const matchSet = new Set(matched.map(n => n.id));
 el._searchCtrl.setStats(matched.length, allTabNotes.length, el._searchCursor);
 const currentId = matched[Math.min(el._searchCursor, Math.max(0, matched.length - 1))]?.id || null;
 for (const [id, node] of el.noteEls) {
  if (!active) {
   delete node.dataset.searchMatch;
   delete node.dataset.searchCurrent;
  } else {
   node.dataset.searchMatch = matchSet.has(id) ? 'true' : 'false';
   node.dataset.searchCurrent = id === currentId ? 'true' : 'false';
  }
 }
}

export function focusBoardSearchMatch(el, idx) {
 const matched = getBoardMatchedNotes(el);
 if (!matched.length) return;
 const safeIdx = ((idx % matched.length) + matched.length) % matched.length;
 el._searchCursor = safeIdx;
 const note = matched[safeIdx];
 applyBoardSearchState(el);
 if (note) {
  el.select(note.id);
  el.centerOn({x: note.x + (note.w || 200) / 2, y: note.y + (note.h || 140) / 2, z: Math.max(el.view.z, 0.85)}, true);
 }
}
