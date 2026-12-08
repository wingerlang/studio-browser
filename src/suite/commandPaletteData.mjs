// Träffinsamling, filtrering och HTML-strängbyggare för kommandopaletten (0 DOM-mutationer).

import {escHtml} from '../core/sanitize.mjs';
import {listEntityProviders} from '../protocol/contract.mjs';
import {suiteName, toolFullName} from './brand.mjs';
import {foldSv, matchMasterCommands, parsePaletteInput} from './commands.mjs';
import {queryWorkspaceForPalette} from './paletteDslBridge.mjs';

const esc = escHtml;

export function buildQuickCreateTools({finderHelpers, onCreateTool, unlockedTools}) {
 if (!finderHelpers || !onCreateTool) return [];
 return [
  {
   selectable: true,
   tags: [],
   children: [],
   id: 'new:table',
   category: 'all',
   kind: 'create-card',
   cardKind: 'table',
   title: '📊 Nytt Tabell-kort',
   subtitle: 'Skapa tom tabell direkt här'
  },
  {
   selectable: true,
   tags: [],
   children: [],
   id: 'new:checklist',
   category: 'all',
   kind: 'create-card',
   cardKind: 'checklist',
   title: '☑ Ny Checklista',
   subtitle: 'Skapa interaktiv checklista direkt här'
  },
  ...(unlockedTools === null || unlockedTools?.has?.('mindmap')
   ? [
      {
       selectable: true,
       tags: [],
       children: [],
       id: 'new:mindmap',
       category: 'mindmap',
       kind: 'create-tool',
       tool: 'mindmap',
       title: '🧠 Bädda in ny Tankekarta',
       subtitle: `${toolFullName('mindmap')} direkt på ytan`
      }
     ]
   : []),
  ...(unlockedTools === null || unlockedTools?.has?.('live_pulse')
   ? [
      {
       selectable: true,
       tags: [],
       children: [],
       id: 'new:pulse-word',
       category: 'pulse',
       kind: 'create-tool',
       tool: 'pulse',
       pulseKind: 'wordcloud',
       title: '☁️ Bädda in Live Ordmoln',
       subtitle: `${toolFullName('pulse')} direkt på ytan`
      },
      {
       selectable: true,
       tags: [],
       children: [],
       id: 'new:pulse-poll',
       category: 'pulse',
       kind: 'create-tool',
       tool: 'pulse',
       pulseKind: 'choice',
       title: '📊 Bädda in Live Omröstning',
       subtitle: 'Flervalsfråga med realtidsstaplar'
      }
     ]
   : [])
 ];
}

export function collectRootFinderItems({finderHelpers, getSourceDocs, unlockedTools, getWorkspaceSource, secCtx, state, quickCreateTools}) {
 if (!finderHelpers) return [];
 const docs = typeof getSourceDocs === 'function' ? getSourceDocs() || [] : [];
 const roomItems = docs.flatMap(d => {
  const slices = finderHelpers.extractRoomSlices(d.tool, d.doc, d.roomId, d.title);
  if (!slices.length) return [];
  return [
   {
    selectable: true,
    tags: [],
    id: `roomwrap:${d.tool}:${d.roomId}`,
    category: d.tool,
    kind: 'shortcut',
    title: d.title || d.doc?.title || d.tool,
    text: `${slices.length} delar i ${d.tool}`,
    subtitle: `Öppen flik (${d.tool}) · ${slices.length} objekt`,
    sourceTool: d.tool,
    sourceRoomId: d.roomId,
    shortcut: {targetTool: d.tool, targetRoomId: d.roomId, label: d.title || d.tool},
    children: slices
   }
  ];
 });
 const entItems = listEntityProviders()
  .filter(p => !unlockedTools || unlockedTools.has?.(p.type))
  .map(p => ({
   selectable: true,
   tags: [],
   children: [],
   id: `ent:${p.type}`,
   category: 'data',
   kind: 'entity-provider',
   entityType: p.type,
   title: p.label || p.type,
   text: p.description || 'Värd-entitet',
   subtitle: 'Extern C3-entitet'
  }));
 const wsSrc = getWorkspaceSource();
 const wsItems = wsSrc
  ? /** @type {Array<Record<string, unknown>>} */ ((finderHelpers?.queryWorkspaceForPalette || queryWorkspaceForPalette)(wsSrc, '', secCtx).items || [])
  : [];
 const seenIds = new Set(roomItems.map(r => r.id));
 const uniqueWs = wsItems.filter(it => {
  if (!it?.id || seenIds.has(String(it.id))) return false;
  seenIds.add(String(it.id));
  return true;
 });
 return [...roomItems, ...uniqueWs, ...state.localFiles, ...state.builtinItems, ...state.providerItems, ...entItems, ...quickCreateTools];
}

export function getVisibleFinderItems({finderHelpers, state, secCtx, collectRoot}) {
 if (!finderHelpers) return [];
 const base = state.drillStack.length ? state.drillStack[state.drillStack.length - 1].items : collectRoot();
 const category = state.drillStack.length ? 'all' : state.category;
 if (typeof finderHelpers.filterFinderItems === 'function') {
  return finderHelpers.filterFinderItems(base, state.query, {...secCtx, category});
 }
 const q = foldSv(state.query);
 return base.filter(it => {
  if (category !== 'all' && it.category !== category) return false;
  if (!q) return true;
  const hay = foldSv(`${it.title || ''} ${it.text || ''} ${it.subtitle || ''}`);
  return hay.includes(q);
 });
}

export function findExactSubCommand(availableCommands, token) {
 if (!token) return null;
 return (
  availableCommands.find(c => {
   const trig = foldSv(c.trigger.replace(/^\/+/, ''));
   const id = foldSv(c.id);
   const aliases = (c.aliases || []).map(foldSv);
   return (trig === token || id === token || aliases.includes(token)) && typeof c.getSubItems === 'function';
  }) || null
 );
}

export function getActivePaletteMode(state, hasFinder) {
 if (state.cmdSubStack.length > 0) return 'subview';
 const parsed = parsePaletteInput(state.query);
 if (parsed.isSlash) return 'command';
 return hasFinder ? state.baseMode : 'command';
}

export function computeVisibleRows({state, availableCommands, hasFinder, getWorkspaceSource, secCtx, visibleFinderItems}) {
 if (state.cmdSubStack.length > 0) {
  const top = state.cmdSubStack[state.cmdSubStack.length - 1];
  return {
   loading: top.loading,
   rows: (top.items || []).map(sub => ({rowKind: 'subitem', id: sub.id, item: sub}))
  };
 }

 const parsed = parsePaletteInput(state.query);
 if (parsed.isSlash) {
  const matched = matchMasterCommands(availableCommands, state.query, {slashOnly: true, limit: 40});
  return {
   loading: false,
   rows: matched.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: parsed.args}))
  };
 }

 if (!hasFinder) {
  const list = state.query.trim() ? matchMasterCommands(availableCommands, state.query, {limit: 30}) : availableCommands;
  const cmdRows = list.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: ''}));
  const wsSrc = getWorkspaceSource();
  const wsRows = wsSrc ? queryWorkspaceForPalette(wsSrc, state.query, secCtx).items.map(it => ({rowKind: 'workspace', id: `ws:${it.id}`, item: it})) : [];
  return {
   loading: false,
   rows: [...cmdRows, ...wsRows],
   hasMixedGroups: cmdRows.length > 0 && wsRows.length > 0
  };
 }

 const q = state.query.trim();
 const finderRows = visibleFinderItems().map(it => ({rowKind: 'finder', id: it.id, item: it}));
 if (!q || state.drillStack.length > 0 || state.baseMode === 'insert') {
  return {loading: false, rows: finderRows};
 }

 const topCmds = matchMasterCommands(availableCommands, q, {limit: 4});
 const cmdRows = topCmds.map(cmd => ({rowKind: 'command', id: `cmd:${cmd.id}`, cmd, args: ''}));
 return {
  loading: false,
  rows: [...cmdRows, ...finderRows],
  hasMixedGroups: cmdRows.length > 0 && finderRows.length > 0
 };
}

export function renderPaletteShellHtml({baseMode, query, mode, category, categories, insertModes}) {
 return `<div class="mf-modal" role="dialog" aria-modal="true" aria-label="${esc(suiteName())} Kommandopalett" data-palette-mode="${esc(baseMode)}">
  <header class="mf-head">
   <span class="mf-badge" data-mf-badge>⌘K ${esc(suiteName())}</span>
   <input type="search" class="mf-search" data-mf-q placeholder="Skriv / för masterkommandon (/save, /open, /qr, /live…) eller sök…" aria-label="Sök kommandon och innehåll" value="${esc(query)}">
   <div class="mf-modes" role="group" aria-label="Infogningsläge (Tab växlar)">
    ${insertModes.map(m => `<button type="button" class="mf-mode-btn${mode === m.id ? ' on' : ''}" data-mf-mode="${m.id}" title="${esc(m.hint)}">${esc(m.label)}</button>`).join('')}
   </div>
   <button type="button" class="mf-close" data-mf-close aria-label="Stäng (Esc)">×</button>
  </header>
  <div class="mf-quick-cmds" data-mf-quick-cmds></div>
  <nav class="mf-cats" role="tablist" aria-label="Kategorier" data-mf-cats>
   <button type="button" class="mf-cat" data-mf-cat="__commands__" role="tab" aria-selected="false">/ Kommandon</button>
   ${categories.map(c => `<button type="button" class="mf-cat${category === c.id ? ' on' : ''}" data-mf-cat="${c.id}" role="tab" aria-selected="${category === c.id ? 'true' : 'false'}">${esc(c.label)}</button>`).join('')}
  </nav>
  <div class="mf-crumb" data-mf-crumb hidden></div>
  <div class="mf-dropzone" data-mf-drop>
   <span>📎 Släpp filer / bilder här, <button type="button" class="mf-pick-file" data-mf-pick>välj fil</button> eller tryck <kbd>Ctrl+V</kbd> för att klistra in skärmdump/text</span>
   <input type="file" multiple accept="image/*,.txt,.md,.csv,.tsv,.json" data-mf-file-inp hidden>
  </div>
  <div class="mf-list" data-mf-list tabindex="0" aria-label="Träffar"></div>
  <footer class="mf-foot">
   <span class="mf-hints" data-mf-hints></span>
   <div class="mf-foot-right">
    <span class="mf-sel-count" data-mf-count></span>
    <button type="button" class="mf-insert-btn" data-mf-insert>Infoga vald</button>
   </div>
  </footer>
 </div>`;
}

export function renderQuickCmdsHtml(pinnedCommands) {
 return (
  pinnedCommands
   .map(
    c => `<button type="button" class="mf-quick-cmd" data-mf-quick="${esc(c.id)}" title="${esc(c.desc)}">${esc(c.icon)} <span>${esc(c.trigger)}</span></button>`
   )
   .join('') + `<button type="button" class="mf-quick-cmd is-all" data-mf-quick="__all__" title="Visa alla /-kommandon">Alla /…</button>`
 );
}

export function renderRowHtml(row, idx, focused, checkedSet) {
 if (row.rowKind === 'command') {
  const cmd = row.cmd;
  const hasSub = typeof cmd.getSubItems === 'function';
  return `<div class="mf-item is-cmd${focused ? ' focused' : ''}" data-mf-idx="${idx}" data-mf-cmd="${esc(cmd.id)}" role="option" aria-selected="${focused}">
   <span class="mf-cmd-icon" aria-hidden="true">${esc(cmd.icon || '⌘')}</span>
   <div class="mf-item-body">
    <div class="mf-item-title"><code class="mf-cmd-trigger">${esc(cmd.trigger)}</code> ${esc(cmd.label)}${cmd.syntax && cmd.syntax !== cmd.trigger ? ` <span class="mf-cmd-syntax">${esc(cmd.syntax)}</span>` : ''}</div>
    ${cmd.desc ? `<div class="mf-item-sub">${esc(cmd.desc)}</div>` : ''}
   </div>
   <span class="mf-cmd-cat">${esc(cmd.category)}</span>
   ${hasSub ? '<span class="mf-drill-btn" aria-hidden="true">›</span>' : ''}
  </div>`;
 }

 if (row.rowKind === 'subitem') {
  const it = row.item;
  return `<div class="mf-item is-cmd${focused ? ' focused' : ''}" data-mf-idx="${idx}" data-mf-sub="${esc(it.id)}" role="option" aria-selected="${focused}">
   <span class="mf-cmd-icon" aria-hidden="true">${esc(it.icon || '•')}</span>
   <div class="mf-item-body">
    <div class="mf-item-title">${esc(it.title)}</div>
    ${it.subtitle ? `<div class="mf-item-sub">${esc(it.subtitle)}</div>` : ''}
   </div>
   ${it.badge ? `<span class="mf-cmd-cat${it.active ? ' on' : ''}">${esc(it.badge)}</span>` : ''}
  </div>`;
 }

 const it = row.item;
 const checked = checkedSet.has(it.id);
 const hasChildren = Array.isArray(it.children) && it.children.length > 0;
 return `<div class="mf-item${focused ? ' focused' : ''}${checked ? ' checked' : ''}" data-mf-idx="${idx}" data-mf-id="${esc(it.id)}" role="option" aria-selected="${focused}">
  <input type="checkbox" class="mf-chk" data-mf-chk="${esc(it.id)}" ${checked ? 'checked' : ''} tabindex="-1" aria-label="Markera ${esc(it.title)}">
  <div class="mf-item-body">
   <div class="mf-item-title">${esc(it.title || 'Objekt')}</div>
   ${it.subtitle ? `<div class="mf-item-sub">${esc(it.subtitle)}</div>` : ''}
  </div>
  ${hasChildren ? `<button type="button" class="mf-drill-btn" data-mf-drill="${idx}" title="Öppna (${it.children.length} delar) →">${it.children.length} ›</button>` : ''}
 </div>`;
}

export function renderListHtml({rows, loading, hasMixedGroups, mode, cursor, checkedSet}) {
 if (loading) return '<div class="mf-empty">Laddar…</div>';
 if (!rows.length) {
  return mode === 'command' || mode === 'subview'
   ? '<div class="mf-empty">Inga kommandon matchar sökningen.</div>'
   : '<div class="mf-empty">Inga träffar matchar sökningen.</div>';
 }
 const html = [];
 let groupInserted = false;
 rows.forEach((row, idx) => {
  if (hasMixedGroups && idx === 0 && row.rowKind === 'command') {
   html.push('<div class="mf-group-label">Snabbkommandon (/)</div>');
  } else if (hasMixedGroups && !groupInserted && (row.rowKind === 'finder' || row.rowKind === 'workspace')) {
   groupInserted = true;
   html.push('<div class="mf-group-label">Infoga &amp; innehåll</div>');
  }
  html.push(renderRowHtml(row, idx, idx === cursor, checkedSet));
 });
 return html.join('');
}

export function renderCrumbHtml({cmdSubStack, drillStack}) {
 if (cmdSubStack.length) {
  const top = cmdSubStack[cmdSubStack.length - 1];
  return `<button type="button" class="mf-back-btn" data-mf-back>← Tillbaka</button><span>${esc(top.title)}</span>`;
 }
 if (drillStack.length) {
  return `<button type="button" class="mf-back-btn" data-mf-back>← Tillbaka</button><span>${drillStack.map(d => esc(d.title)).join(' / ')}</span>`;
 }
 return '';
}

export function renderHintsHtml(mode) {
 if (mode === 'command' || mode === 'subview') {
  return '<kbd>↑↓</kbd> navigera · <kbd>Tab</kbd> komplettera · <kbd>Enter</kbd> kör · <kbd>Esc</kbd> tillbaka/stäng';
 }
 return '<kbd>/</kbd> kommandon · <kbd>↑↓</kbd> navigera · <kbd>→</kbd> gå in i · <kbd>Mellanslag</kbd> markera · <kbd>Tab</kbd> läge · <kbd>Enter</kbd> kör/infoga';
}
