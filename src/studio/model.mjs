// Datamodell och reducer för Masterprogrammet Studio (<emergens-studio>):
// Flikar, split-screen (1/2/3/2x2/sidopanel), dra-för-att-dela, global docka och workspace-presets.

export const STUDIO_LAYOUTS = ['1', '2-col', '3-col', '2x2', 'sidebar'];
export const STUDIO_TOOLS = ['notes', 'whiteboard', 'pulse', 'mindmap', 'deck', 'ark', 'source', 'messages'];

export function getVisiblePaneCount(layout) {
 if (layout === '2-col' || layout === 'sidebar') return 2;
 if (layout === '3-col') return 3;
 if (layout === '2x2') return 4;
 return 1;
}

/**
 * Kombinerar sparat lokalt visningsläge med serverdokument utan att dölja nyinlagda serverflikar.
 * @param {Record<string, any>} doc
 * @param {Record<string, any>} [saved]
 */
export function mergeStudioLocalView(doc, saved = {}) {
 if (!doc || !saved || typeof saved !== 'object') return doc;
 const validTabIds = new Set((doc.tabs || []).map(t => t.tabId));
 const known = Array.isArray(saved.knownTabIds) ? new Set(saved.knownTabIds) : null;
 const hasNewServerTabs = known ? (doc.tabs || []).some(t => !known.has(t.tabId)) : false;
 const serverPanesHaveNewTab = known && Array.isArray(doc.panes) ? doc.panes.some(id => !known.has(id)) : false;
 const preserveServerLayout = hasNewServerTabs || serverPanesHaveNewTab;
 const panes = !preserveServerLayout && Array.isArray(saved.panes) && saved.panes.every(id => validTabIds.has(id)) ? saved.panes : doc.panes;
 return {
  ...doc,
  layout: preserveServerLayout ? doc.layout : saved.layout || doc.layout,
  splitRatio: saved.splitRatio || doc.splitRatio,
  panes,
  activePaneIndex: preserveServerLayout ? doc.activePaneIndex : typeof saved.activePaneIndex === 'number' ? saved.activePaneIndex : doc.activePaneIndex,
  theme: saved.theme || doc.theme,
  surface: saved.surface || doc.surface
 };
}

export function createStudioState({
 id = `s_${Date.now().toString(36)}`,
 title = 'Concept | Space',
 theme = 'space',
 watermark = null,
 template = 'blank',
 initialTabs = null
} = {}) {
 const tabs =
  Array.isArray(initialTabs) && initialTabs.length > 0
   ? initialTabs.map((t, i) => ({
      tabId: t.tabId || `tab_${i + 1}`,
      tool: STUDIO_TOOLS.includes(t.tool) ? t.tool : 'notes',
      roomId: String(t.roomId || ''),
      title: String(t.title || 'Ny flik'),
      pinned: Boolean(t.pinned)
     }))
   : template === 'workshop_split'
     ? [
        {
         tabId: 'tab_notes',
         tool: 'notes',
         roomId: `${id}_notes`,
         title: 'Mötesanteckningar',
         pinned: true
        },
        {
         tabId: 'tab_deck',
         tool: 'deck',
         roomId: `${id}_deck`,
         title: 'Presentation',
         pinned: false
        },
        {
         tabId: 'tab_pulse',
         tool: 'pulse',
         roomId: `${id}_pulse`,
         title: 'Live Puls',
         pinned: false
        }
       ]
     : [
        {
         tabId: 'tab_1',
         tool: 'notes',
         roomId: `${id}_notes`,
         title: 'Anteckningar',
         pinned: false
        }
       ];

 const layout = template === 'workshop_split' ? '2-col' : '1';
 const panes = tabs.slice(0, getVisiblePaneCount(layout)).map(t => t.tabId);

 return {
  id,
  title,
  theme,
  surface: 'nebula',
  watermark: watermark || {preset: 'none', text: '', imageUrl: ''},
  timer: null,
  layout,
  splitRatio: 50,
  tabs,
  panes,
  activePaneIndex: 0,
  presets: []
 };
}

function nextTabId() {
 return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

export function applyStudioOp(doc, op) {
 if (!doc || !op || typeof op.type !== 'string') return doc;
 const next = structuredClone(doc);

 switch (op.type) {
  case 'studio:setTitle': {
   next.title = String(op.title ?? '').trim() || 'Concept | Space';
   return next;
  }
  case 'studio:setTheme': {
   if (op.theme) next.theme = String(op.theme);
   return next;
  }
  case 'studio:setSurface': {
   if (op.surface) next.surface = String(op.surface);
   return next;
  }
  case 'studio:setWatermark': {
   next.watermark = {
    preset: op.watermark?.preset || 'none',
    text: String(op.watermark?.text ?? ''),
    imageUrl: String(op.watermark?.imageUrl ?? '')
   };
   return next;
  }
  case 'studio:setTimer': {
   next.timer = op.timer?.endsAt
    ? {
       endsAt: Number(op.timer.endsAt),
       durationMs: Number(op.timer.durationMs || 0),
       label: String(op.timer.label ?? '')
      }
    : null;
   return next;
  }
  case 'studio:setLayout': {
   const layout = STUDIO_LAYOUTS.includes(op.layout) ? op.layout : '1';
   next.layout = layout;
   const needed = getVisiblePaneCount(layout);
   const panes = [...(next.panes || [])];
   while (panes.length < needed) {
    const unused = next.tabs.find(t => !panes.includes(t.tabId)) || (panes.length === 0 ? next.tabs[0] : null);
    if (!unused) break;
    panes.push(unused.tabId);
   }
   next.panes = panes.slice(0, needed);
   if (next.activePaneIndex >= next.panes.length) next.activePaneIndex = 0;
   return next;
  }
  case 'studio:setSplitRatio': {
   const r = Number(op.ratio);
   if (Number.isFinite(r)) next.splitRatio = Math.max(20, Math.min(80, Math.round(r)));
   return next;
  }
  case 'studio:setActivePane': {
   const idx = Number(op.paneIndex);
   if (idx >= 0 && idx < next.panes.length) next.activePaneIndex = idx;
   return next;
  }
  case 'studio:addTab': {
   const tabId = op.tabId || nextTabId();
   const tab = {
    tabId,
    tool: STUDIO_TOOLS.includes(op.tool) ? op.tool : 'notes',
    roomId: String(op.roomId || `${next.id}_${tabId}`),
    title: String(op.title || 'Ny flik'),
    pinned: Boolean(op.pinned)
   };
   next.tabs.push(tab);
   const paneIdx = typeof op.paneIndex === 'number' ? op.paneIndex : next.activePaneIndex || 0;
   if (next.panes.length === 0) next.panes = [tabId];
   else next.panes[Math.min(paneIdx, next.panes.length - 1)] = tabId;
   return next;
  }
  case 'studio:duplicateTab': {
   const src = next.tabs.find(t => t.tabId === op.tabId);
   if (!src) return doc;
   const tabId = op.newTabId || nextTabId();
   next.tabs.push({
    tabId,
    tool: src.tool,
    roomId: src.roomId,
    title: `${src.title} (vy)`,
    pinned: false
   });
   if (next.layout === '1') {
    next.layout = '2-col';
   }
   const needed = getVisiblePaneCount(next.layout);
   if (typeof op.targetPaneIndex === 'number') {
    next.panes[Math.max(0, Math.min(needed - 1, op.targetPaneIndex))] = tabId;
   } else if (next.panes.length < needed) {
    next.panes.push(tabId);
   } else {
    next.panes[next.panes.length - 1] = tabId;
   }
   return next;
  }
  case 'studio:closeTab': {
   const target = next.tabs.find(t => t.tabId === op.tabId);
   if (!target || target.pinned || next.tabs.length <= 1) return doc;
   next.tabs = next.tabs.filter(t => t.tabId !== op.tabId);
   const nextPanes = [];
   for (const pid of next.panes) {
    if (pid !== op.tabId) {
     nextPanes.push(pid);
    } else {
     const unused = next.tabs.find(t => !next.panes.includes(t.tabId) && !nextPanes.includes(t.tabId));
     if (unused) nextPanes.push(unused.tabId);
    }
   }
   next.panes = nextPanes;
   const count = next.panes.length;
   if (count <= 1) next.layout = '1';
   else if (count === 2 && next.layout !== '2-col' && next.layout !== 'sidebar') next.layout = '2-col';
   else if (count === 3 && next.layout === '2x2') next.layout = '3-col';
   if (next.activePaneIndex >= count) next.activePaneIndex = Math.max(0, count - 1);
   return next;
  }
  case 'studio:renameTab': {
   const tab = next.tabs.find(t => t.tabId === op.tabId);
   if (!tab) return doc;
   tab.title = String(op.title ?? '').trim() || tab.title;
   return next;
  }
  case 'studio:togglePinTab': {
   const tab = next.tabs.find(t => t.tabId === op.tabId);
   if (!tab) return doc;
   tab.pinned = !tab.pinned;
   return next;
  }
  case 'studio:activateTab': {
   const tab = next.tabs.find(t => t.tabId === op.tabId);
   if (!tab) return doc;
   const existingIdx = next.panes.indexOf(tab.tabId);
   if (typeof op.paneIndex !== 'number') {
    if (existingIdx >= 0) {
     next.activePaneIndex = existingIdx;
     return next;
    }
    const idx = Math.max(0, Math.min(next.panes.length - 1, next.activePaneIndex || 0));
    next.panes[idx] = tab.tabId;
    next.activePaneIndex = idx;
    return next;
   }
   const targetIdx = Math.max(0, Math.min(next.panes.length - 1, op.paneIndex));
   if (existingIdx >= 0 && existingIdx !== targetIdx) {
    next.panes[existingIdx] = next.panes[targetIdx];
   }
   next.panes[targetIdx] = tab.tabId;
   next.activePaneIndex = targetIdx;
   return next;
  }
  case 'studio:closePane': {
   const visible = getVisiblePaneCount(next.layout);
   if (visible <= 1 || next.panes.length <= 1) return doc;
   const idx = Math.max(0, Math.min(next.panes.length - 1, Number(op.paneIndex) || 0));
   next.panes.splice(idx, 1);
   if (next.layout === '2x2') {
    next.layout = next.panes.length >= 3 ? '3-col' : next.panes.length === 2 ? '2-col' : '1';
   } else if (next.layout === '3-col') {
    next.layout = next.panes.length >= 2 ? '2-col' : '1';
   } else if (next.layout === '2-col' || next.layout === 'sidebar') {
    next.layout = '1';
   }
   const needed = getVisiblePaneCount(next.layout);
   next.panes = next.panes.slice(0, needed);
   if (next.activePaneIndex >= next.panes.length) {
    next.activePaneIndex = Math.max(0, next.panes.length - 1);
   }
   return next;
  }
  case 'studio:moveTabToPane': {
   const tab = next.tabs.find(t => t.tabId === op.tabId);
   if (!tab) return doc;
   const sourceIdx = next.panes.indexOf(tab.tabId);
   const shouldSplitLayout = Boolean(op.splitDirection) && (sourceIdx < 0 || next.panes.length <= 1);
   if (shouldSplitLayout) {
    if (next.panes.length <= 1 && sourceIdx === 0) {
     const fallbackOther = next.tabs.find(t => t.tabId !== tab.tabId);
     if (!fallbackOther) return doc;
     if (op.splitDirection === 'left' || op.splitDirection === 'right') {
      if (next.layout === '1') next.layout = '2-col';
      else if (next.layout === '2-col') next.layout = '3-col';
     } else if (op.splitDirection === 'top' || op.splitDirection === 'bottom') {
      next.layout = '2x2';
     }
     const needed = getVisiblePaneCount(next.layout);
     const moveToStart = op.splitDirection === 'left' || op.splitDirection === 'top';
     const targetIdx = moveToStart ? 0 : Math.min(needed - 1, 1);
     const otherIdx = moveToStart ? 1 : 0;
     const panes = new Array(needed).fill(null);
     panes[targetIdx] = tab.tabId;
     panes[otherIdx] = fallbackOther.tabId;
     for (let i = 0; i < needed; i++) {
      if (!panes[i]) {
       const unused = next.tabs.find(t => !panes.includes(t.tabId));
       if (unused) panes[i] = unused.tabId;
      }
     }
     next.panes = panes.filter(Boolean);
     next.activePaneIndex = Math.min(targetIdx, next.panes.length - 1);
     return next;
    }
    if (op.splitDirection === 'left' || op.splitDirection === 'right') {
     if (next.layout === '1') next.layout = '2-col';
     else if (next.layout === '2-col') next.layout = '3-col';
    } else if (op.splitDirection === 'top' || op.splitDirection === 'bottom') {
     next.layout = '2x2';
    }
   }
   const needed = getVisiblePaneCount(next.layout);
   if (sourceIdx < 0 && next.panes.length < needed && typeof op.paneIndex !== 'number') {
    while (next.panes.length < needed - 1) {
     const unused = next.tabs.find(t => !next.panes.includes(t.tabId) && t.tabId !== tab.tabId);
     if (!unused) break;
     next.panes.push(unused.tabId);
    }
    if (op.splitDirection === 'left' || op.splitDirection === 'top') {
     next.panes.unshift(tab.tabId);
     next.activePaneIndex = 0;
    } else {
     next.panes.push(tab.tabId);
     next.activePaneIndex = next.panes.length - 1;
    }
    next.panes = next.panes.slice(0, needed);
    return next;
   }
   while (next.panes.length < needed) {
    const unused = next.tabs.find(t => !next.panes.includes(t.tabId) && t.tabId !== tab.tabId);
    if (!unused) break;
    next.panes.push(unused.tabId);
   }
   const paneIdx =
    typeof op.paneIndex === 'number'
     ? Math.max(0, Math.min(next.panes.length - 1, op.paneIndex))
     : op.splitDirection === 'left' || op.splitDirection === 'top'
       ? 0
       : next.panes.length - 1;
   if (sourceIdx >= 0 && sourceIdx !== paneIdx) {
    next.panes[sourceIdx] = next.panes[paneIdx];
   }
   next.panes[paneIdx] = tab.tabId;
   next.activePaneIndex = paneIdx;
   return next;
  }
  case 'studio:savePreset': {
   const name = String(op.name ?? '').trim() || `Layout ${(next.presets?.length || 0) + 1}`;
   next.presets = next.presets || [];
   next.presets.push({
    id: op.presetId || `pre_${Date.now().toString(36)}`,
    name,
    layout: next.layout,
    splitRatio: next.splitRatio,
    tabs: next.tabs.map(t => ({...t}))
   });
   return next;
  }
  case 'studio:loadPreset': {
   const preset = (next.presets || []).find(p => p.id === op.presetId);
   if (!preset) return doc;
   next.layout = preset.layout || '1';
   next.splitRatio = preset.splitRatio || 50;
   next.tabs = preset.tabs.map(t => ({...t}));
   next.panes = next.tabs.slice(0, getVisiblePaneCount(next.layout)).map(t => t.tabId);
   return next;
  }
  default:
   return doc;
 }
}

export function applyStudioPatch(doc, patch) {
 if (!patch || typeof patch !== 'object') return doc;
 if (patch.full) return patch.full;
 return {...doc, ...patch};
}
