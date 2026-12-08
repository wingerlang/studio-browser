// Kommandokörning, undervy-laddning, filuppladdning och urvalsbekräftelse för kommandopaletten.

import {searchEntityProviders} from '../protocol/contract.mjs';
import {findExactSubCommand} from './commandPaletteData.mjs';
import {filterSubItems, parsePaletteInput} from './commands.mjs';

export function createPaletteActions({
 state,
 cmdCtx,
 resolvedHost,
 targetTool,
 apiBase,
 hasFinder,
 finderHelpers,
 availableCommands,
 qInput,
 computeVisibleRows,
 onInsert,
 onCreateTool,
 close,
 render
}) {
 const setInputValue = nextVal => {
  state.query = nextVal;
  if (qInput) {
   qInput.value = nextVal;
   qInput.focus();
   const len = nextVal.length;
   try {
    qInput.setSelectionRange?.(len, len);
   } catch {
    // search input i vissa miljöer saknar setSelectionRange
   }
  }
 };

 const loadCommandSubView = async (cmd, argQuery = '', {push = false} = {}) => {
  const gen = ++state.subLoadGen;
  if (push) {
   state.cmdSubStack = [{cmd, title: `${cmd.trigger} · ${cmd.label}`, items: [], loading: true}];
  } else if (state.cmdSubStack.length && state.cmdSubStack[state.cmdSubStack.length - 1].cmd.id === cmd.id) {
   state.cmdSubStack[state.cmdSubStack.length - 1].loading = true;
  } else {
   state.cmdSubStack = [{cmd, title: `${cmd.trigger} · ${cmd.label}`, items: [], loading: true}];
  }
  state.cursor = 0;
  render();
  try {
   const rawItems = await Promise.resolve(cmd.getSubItems(cmdCtx, argQuery));
   if (state.closed || gen !== state.subLoadGen) return;
   const filtered = filterSubItems(Array.isArray(rawItems) ? rawItems : [], argQuery);
   if (state.cmdSubStack.length) {
    state.cmdSubStack[state.cmdSubStack.length - 1] = {
     cmd,
     title: `${cmd.trigger} · ${cmd.label}`,
     items: filtered,
     loading: false
    };
   }
   render();
  } catch {
   if (state.closed || gen !== state.subLoadGen) return;
   if (state.cmdSubStack.length) {
    state.cmdSubStack[state.cmdSubStack.length - 1].items = [];
    state.cmdSubStack[state.cmdSubStack.length - 1].loading = false;
   }
   render();
  }
 };

 const handleEscape = () => {
  if (state.closed) return;
  if (state.cmdSubStack.length) {
   state.cmdSubStack.pop();
   setInputValue('/');
   state.cursor = 0;
   render();
   return;
  }
  if (state.drillStack.length) {
   state.drillStack.pop();
   state.cursor = 0;
   render();
   return;
  }
  close();
 };

 const runCommandRow = async (cmd, args = '') => {
  if (!cmd) return;
  if (typeof cmd.run === 'function') {
   const res = await cmd.run(cmdCtx, args);
   if (res?.switchMode === 'insert' && hasFinder) {
    state.baseMode = 'insert';
    state.cmdSubStack = [];
    setInputValue(res.nextQuery ?? '');
    state.cursor = 0;
    render();
    return;
   }
   if (res && typeof res.nextQuery === 'string') {
    state.cmdSubStack = [];
    setInputValue(res.nextQuery);
    state.cursor = 0;
    render();
    return;
   }
   if (res?.openSubView && typeof cmd.getSubItems === 'function') {
    setInputValue(`${cmd.trigger} `);
    await loadCommandSubView(cmd, args, {push: true});
    return;
   }
   close();
   return;
  }
  if (typeof cmd.getSubItems === 'function') {
   setInputValue(`${cmd.trigger} `);
   await loadCommandSubView(cmd, args, {push: true});
  }
 };

 const runSubItem = async subItem => {
  if (!subItem || typeof subItem.run !== 'function') return;
  if (!subItem.keepOpen) close();
  await subItem.run();
 };

 const insertPickedItems = async picked => {
  const special = picked.filter(it => it.kind === 'create-card' || it.kind === 'create-tool' || it.kind === 'entity-provider');
  if (special.length && onCreateTool) {
   for (const sp of special) await onCreateTool(sp);
  }
  const normal = picked.filter(it => it.kind !== 'create-card' && it.kind !== 'create-tool' && it.kind !== 'entity-provider');
  if (normal.length && finderHelpers) {
   const prepared = finderHelpers.prepareFinderInsertItems(normal, state.mode);
   await onInsert(prepared, state.mode);
  }
 };

 const commitSelection = async () => {
  const {rows} = computeVisibleRows();
  if (state.checked.size > 0 && hasFinder) {
   const picked = [...state.checked.values()];
   close();
   await insertPickedItems(picked);
   return;
  }

  const row = rows[state.cursor];
  if (!row) return;

  if (row.rowKind === 'command') {
   await runCommandRow(row.cmd, row.args || '');
   return;
  }
  if (row.rowKind === 'subitem') {
   await runSubItem(row.item);
   return;
  }
  if (row.rowKind === 'workspace') {
   const item = row.item;
   close();
   if (item?.liveViewDsl && resolvedHost?.dispatchEvent) {
    resolvedHost.dispatchEvent(
     new CustomEvent('concept-open-view', {bubbles: true, composed: true, detail: {dsl: item.liveViewDsl, title: item.title, view: item.shortcut || item}})
    );
   } else if (item?.sourceRoomId && typeof cmdCtx.openDoc === 'function') {
    await cmdCtx.openDoc({roomId: item.sourceRoomId, id: item.sourceRoomId, tool: item.sourceTool || targetTool});
   } else if (item?.sourceRoomId && resolvedHost?.dispatchEvent) {
    resolvedHost.dispatchEvent(
     new CustomEvent('concept-open-room', {
      bubbles: true,
      composed: true,
      detail: {roomUuid: item.sourceRoomId, roomId: item.sourceRoomId, tool: item.sourceTool || targetTool}
     })
    );
   }
   return;
  }

  close();
  await insertPickedItems([row.item]);
 };

 const handleFiles = async fileList => {
  if (!finderHelpers) return;
  const arr = [...(fileList || [])];
  if (!arr.length) return;
  const extracted = (await Promise.all(arr.map(finderHelpers.readLocalFile))).flat();
  if (extracted.length) {
   state.localFiles.unshift(...extracted);
   for (const ex of extracted) state.checked.set(ex.id, ex);
   state.category = extracted.every(ex => ex.category === 'images') ? 'images' : 'files';
   render();
  }
 };

 const handleQueryChanged = val => {
  state.query = val;
  state.cursor = 0;
  const parsed = parsePaletteInput(val);
  if (parsed.isSlash && parsed.hasSpaceAfterToken) {
   const exactCmd = findExactSubCommand(availableCommands, parsed.commandToken);
   if (exactCmd) {
    void loadCommandSubView(exactCmd, parsed.args);
    return;
   }
  }
  state.cmdSubStack = [];
  state.subLoadGen += 1;
  render();

  if (finderHelpers && !parsed.isSlash) {
   Promise.allSettled(finderHelpers.listFinderProviders().map(p => Promise.resolve(p.search(state.query, {targetTool, apiBase})))).then(results => {
    if (state.closed) return;
    const extra = results.flatMap(r => (r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []));
    if (extra.length) {
     state.providerItems = extra;
     render();
    }
   });
   searchEntityProviders?.(state.query, {actorRole: 'member'}).catch?.(() => {});
  }
 };

 return {
  setInputValue,
  loadCommandSubView,
  handleEscape,
  runCommandRow,
  commitSelection,
  handleFiles,
  handleQueryChanged
 };
}
