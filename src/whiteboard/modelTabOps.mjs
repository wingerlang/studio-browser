// Flikhantering och uppsamling av utspridda kort för live-whiteboarden.

import {arrangeSection, gatherBoardItems} from './modelLayout.mjs';
import {clampText, fail, isId} from './modelState.mjs';

export const TAB_OPS = {
 'tab.create'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  if (tabs.length >= 12) return fail('Max 12 flikar per board.');
  const id = isId(op.id) && !tabs.some(t => t.id === op.id) ? op.id : `tab_${state.seq + 1}`;
  const title = clampText(op.title ?? `Grupp ${tabs.length}`, 32) || `Grupp ${tabs.length}`;
  const hidden = Boolean(op.hidden);
  const members = Array.isArray(op.members)
   ? op.members
      .map(m => clampText(m, 60))
      .filter(Boolean)
      .slice(0, 40)
   : [];
  tabs.push({id, title, ...(hidden ? {hidden: true} : {}), ...(members.length ? {members} : {})});
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.visibility'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra flikens synlighet.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const idx = tabs.findIndex(t => t.id === op.id);
  if (idx < 0) return fail('Fliken finns inte.');
  if (op.id === 'tab_main') return fail('Huvudvy kan inte döljas.');
  const nextTab = {...tabs[idx], hidden: Boolean(op.hidden)};
  if (Array.isArray(op.members)) {
   nextTab.members = op.members
    .map(m => clampText(m, 60))
    .filter(Boolean)
    .slice(0, 40);
  }
  tabs[idx] = nextTab;
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.merge'(state, op, actor, at = Date.now()) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan merga flikar.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const targetId = isId(op.targetTabId) && tabs.some(t => t.id === op.targetTabId) ? op.targetTabId : tabs[0].id;
  const sourceIds =
   Array.isArray(op.sourceTabIds) && op.sourceTabIds.length
    ? op.sourceTabIds.filter(id => id !== targetId && tabs.some(t => t.id === id))
    : tabs.filter(t => t.id !== targetId).map(t => t.id);
  if (!sourceIds.length) return {ok: true, state, touched: {}};

  const sections = {...state.sections};
  const notes = {...state.notes};
  const embeds = {...(state.embeds ?? {})};
  const checkins = {...(state.checkins ?? {})};
  const targetProp = targetId === 'tab_main' ? undefined : targetId;
  const mergedAt = Number(at) || Date.now();

  const targetBoxes = [
   ...Object.values(sections),
   ...Object.values(embeds),
   ...Object.values(checkins),
   ...Object.values(notes).filter(n => !n.sectionId)
  ].filter(i => (i.tabId || 'tab_main') === targetId);

  let nextX = targetBoxes.length ? Math.max(...targetBoxes.map(b => b.x + (b.w ?? 200))) + 48 : 40;
  const baseY = targetBoxes.length ? Math.min(...targetBoxes.map(b => b.y)) : 40;

  for (const sid of sourceIds) {
   const tabMeta = tabs.find(t => t.id === sid);
   const mergedFromTab = tabMeta?.title || 'Gruppflik';
   const srcSections = Object.values(sections).filter(s => (s.tabId || 'tab_main') === sid);
   const srcNotes = Object.values(notes).filter(n => (n.tabId || 'tab_main') === sid);
   const srcEmbeds = Object.values(embeds).filter(e => (e.tabId || 'tab_main') === sid);
   const srcCheckins = Object.values(checkins).filter(c => (c.tabId || 'tab_main') === sid);
   const looseNotes = srcNotes.filter(n => !n.sectionId || !sections[n.sectionId]);

   const srcBoxes = [...srcSections, ...srcEmbeds, ...srcCheckins, ...looseNotes];
   const srcMinX = srcBoxes.length ? Math.min(...srcBoxes.map(b => b.x)) : 0;
   const srcMinY = srcBoxes.length ? Math.min(...srcBoxes.map(b => b.y)) : 0;
   const dx = nextX - srcMinX;
   const dy = baseY - srcMinY;

   for (const s of srcSections) {
    const moved = {...s, x: Math.round(s.x + dx), y: Math.round(s.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    sections[s.id] = moved;
   }
   for (const e of srcEmbeds) {
    const moved = {...e, x: Math.round(e.x + dx), y: Math.round(e.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    embeds[e.id] = moved;
   }
   for (const c of srcCheckins) {
    const moved = {...c, x: Math.round(c.x + dx), y: Math.round(c.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    checkins[c.id] = moved;
   }
   for (const n of srcNotes) {
    const moved = {...n, x: Math.round(n.x + dx), y: Math.round(n.y + dy), mergedFromTab, mergedAt};
    if (targetProp) moved.tabId = targetProp;
    else delete moved.tabId;
    notes[n.id] = moved;
   }

   // Wrap loose notes from a merged tab into a neat section named after the tab
   if (looseNotes.length) {
    const wrapId = `sec_merge_${sid}`;
    const wrapX = nextX;
    const wrapY = srcSections.length ? baseY + Math.max(...srcSections.map(s => s.h)) + 36 : baseY;
    sections[wrapId] = {
     id: wrapId,
     title: tabMeta?.title || 'Sammanslagen flik',
     hint: 'Sammanfogad från gruppflik',
     x: wrapX,
     y: wrapY,
     w: 440,
     h: 340,
     color: '#a5d8ff',
     pickLimit: null,
     locked: false,
     layout: 'grid',
     autoGrow: true,
     mergedFromTab,
     mergedAt,
     ...(targetProp ? {tabId: targetProp} : {})
    };
    for (const ln of looseNotes) {
     notes[ln.id] = {...notes[ln.id], sectionId: wrapId};
    }
   }

   const mergedBoxes = [...srcSections.map(s => sections[s.id]), ...srcEmbeds.map(e => embeds[e.id]), ...srcCheckins.map(c => checkins[c.id])];
   if (looseNotes.length) mergedBoxes.push(sections[`sec_merge_${sid}`]);
   if (mergedBoxes.length) {
    nextX = Math.max(...mergedBoxes.map(b => b.x + (b.w ?? 200))) + 48;
   }
  }

  let nextState = {
   ...state,
   sections,
   notes,
   embeds,
   checkins,
   settings: {
    ...state.settings,
    tabs: op.deleteSources === false ? tabs : tabs.filter(t => !sourceIds.includes(t.id))
   }
  };

  for (const sid of sourceIds) {
   if (nextState.sections[`sec_merge_${sid}`]) {
    nextState = arrangeSection(nextState, `sec_merge_${sid}`).state;
   }
  }

  return {ok: true, state: nextState, touched: {all: true}};
 },

 'tab.rename'(state, op, actor) {
  if (state.closedAt && actor.role !== 'admin') return fail('Boardet är stängt.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  const idx = tabs.findIndex(t => t.id === op.id);
  if (idx < 0) return fail('Fliken finns inte.');
  const title = clampText(op.title, 32);
  if (!title) return fail('Ange ett namn på fliken.');
  tabs[idx] = {...tabs[idx], title};
  return {ok: true, state: {...state, settings: {...state.settings, tabs}}, touched: {all: true}};
 },

 'tab.clear'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan rensa en flik.');
  const tabId = isId(op.id) ? op.id : 'tab_main';
  const matchTab = item => (item?.tabId || 'tab_main') === tabId;
  const sections = Object.fromEntries(Object.entries(state.sections).filter(([, s]) => !matchTab(s)));
  const notes = Object.fromEntries(Object.entries(state.notes).filter(([, n]) => !matchTab(n)));
  const embeds = Object.fromEntries(Object.entries(state.embeds ?? {}).filter(([, e]) => !matchTab(e)));
  const checkins = Object.fromEntries(Object.entries(state.checkins ?? {}).filter(([, c]) => !matchTab(c)));
  const connectors = Object.fromEntries(Object.entries(state.connectors ?? {}).filter(([, c]) => notes[c.fromId] && notes[c.toId]));
  return {ok: true, state: {...state, sections, notes, embeds, checkins, connectors}, touched: {all: true}};
 },

 'tab.delete'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ta bort en flik.');
  const tabs = Array.isArray(state.settings?.tabs) && state.settings.tabs.length ? [...state.settings.tabs] : [{id: 'tab_main', title: 'Huvudvy'}];
  if (tabs.length <= 1) return fail('Minst en flik måste finnas kvar.');
  if (!tabs.some(t => t.id === op.id)) return fail('Fliken finns inte.');
  const nextTabs = tabs.filter(t => t.id !== op.id);
  const matchTab = item => (item?.tabId || 'tab_main') === op.id;
  const sections = Object.fromEntries(Object.entries(state.sections).filter(([, s]) => !matchTab(s)));
  const notes = Object.fromEntries(Object.entries(state.notes).filter(([, n]) => !matchTab(n)));
  const embeds = Object.fromEntries(Object.entries(state.embeds ?? {}).filter(([, e]) => !matchTab(e)));
  const checkins = Object.fromEntries(Object.entries(state.checkins ?? {}).filter(([, c]) => !matchTab(c)));
  const connectors = Object.fromEntries(Object.entries(state.connectors ?? {}).filter(([, c]) => notes[c.fromId] && notes[c.toId]));
  return {ok: true, state: {...state, sections, notes, embeds, checkins, connectors, settings: {...state.settings, tabs: nextTabs}}, touched: {all: true}};
 },

 'board.gather': gatherBoardItems
};
