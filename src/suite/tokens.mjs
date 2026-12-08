// Delade konstanter, färgpalett, teman, varumärke, vattenmärke och timer-hjälpare för hela sviten.

import {escHtml, sanitizeImageUrl} from '../core/sanitize.mjs';
export {escHtml};

export {
 configureSuiteBrand,
 DEFAULT_SUITE_BRAND,
 getSuiteBrand,
 normalizeBrandToolKey,
 registerSuiteBrandTool,
 resetSuiteBrand,
 SUITE_BRAND,
 suiteName,
 toolFullName,
 toolShortName,
 toolTagline
} from './brand.mjs';

export {findIdsInRect, normalizeRect, rectsIntersect, renderBulkBarHtml, toggleSelection} from './multiSelect.mjs';
export {openMediaViewer} from './mediaViewer.mjs';
export {computeResizedDimensions, startCornerResize} from './resize.mjs';
export {createSuiteSearchController, matchesSearchFilter} from './searchBar.mjs';
export {
 applyStudioTheme,
 contrastRatio,
 getStudioTheme,
 getThemePalette,
 getThemePaletteHexes,
 LEGACY_THEME_ALIASES,
 listStudioThemes,
 normalizeStudioThemeId,
 parseThemeTone,
 pickReadableInk,
 registerStudioTheme,
 renderThemePickerOptions,
 resolveColorTone,
 resolveElementThemeMode,
 SUITE_THEMES,
 syncOverlayThemeMode,
 THEME_PALETTE_SIZE,
 unregisterStudioTheme
} from './themes.mjs';

export const SUITE_PALETTE = [
 {hex: '#fff3a8', label: 'Solgul'},
 {hex: '#ffd8be', label: 'Persika'},
 {hex: '#ffc9de', label: 'Rosa'},
 {hex: '#d8f5a2', label: 'Lime'},
 {hex: '#b2f2bb', label: 'Mint'},
 {hex: '#a5d8ff', label: 'Himmel'},
 {hex: '#d0bfff', label: 'Lavendel'},
 {hex: '#38bdf8', label: 'Cyan'},
 {hex: '#a855f7', label: 'Violett'},
 {hex: '#f43f5e', label: 'Hallon'}
];

export const SUITE_SURFACES = [
 {id: 'nebula', label: 'Space & Gasmoln'},
 {id: 'ocean', label: 'Ocean & Vågor'},
 {id: 'aurora', label: 'Norrsken & Stjärnor'},
 {id: 'void', label: 'Djup Rymd & Stoft'},
 {id: 'solar', label: 'Solstorm & Koppar'},
 {id: 'cyber', label: 'Kvantnät & Indigo'},
 {id: 'consid', label: 'Consid Sammet'},
 {id: 'christmas', label: 'Vinterglöd'},
 {id: 'clean', label: 'Stilla yta'}
];

export function renderSurfaceBackdrop(surfaceId = 'nebula') {
 const id = ['nebula', 'ocean', 'aurora', 'void', 'solar', 'cyber', 'consid', 'christmas', 'clean'].includes(surfaceId) ? surfaceId : 'nebula';
 if (id === 'clean') {
  return '<div class="suite-surface" data-surface="clean" aria-hidden="true"></div>';
 }
 if (id === 'ocean') {
  return '<div class="suite-surface" data-surface="ocean" aria-hidden="true"><div class="suite-ocean-caustic"></div><div class="suite-ocean-wave-1"></div><div class="suite-ocean-wave-2"></div><div class="suite-vignette"></div></div>';
 }
 if (id === 'consid') {
  return '<div class="suite-surface" data-surface="consid" aria-hidden="true"><div class="suite-consid-glow-a"></div><div class="suite-consid-glow-b"></div><div class="suite-vignette"></div></div>';
 }
 if (id === 'christmas') {
  return '<div class="suite-surface" data-surface="christmas" aria-hidden="true"><div class="suite-xmas-glow"></div><div class="suite-stars-1"></div><div class="suite-vignette"></div></div>';
 }
 return `<div class="suite-surface" data-surface="${id}" aria-hidden="true"><div class="suite-nebula-a"></div><div class="suite-nebula-b"></div><div class="suite-nebula-c"></div><div class="suite-stars-1"></div><div class="suite-stars-2"></div><div class="suite-vignette"></div></div>`;
}

export function renderThemeBackdrop(themeId = 'space') {
 const id = String(themeId ?? '')
  .trim()
  .toLowerCase();
 if (id === 'simple' || id === 'light') return renderSurfaceBackdrop('clean');
 if (id === 'ocean' || id === 'water') return renderSurfaceBackdrop('ocean');
 if (id === 'consid') return renderSurfaceBackdrop('consid');
 if (id === 'christmas') return renderSurfaceBackdrop('christmas');
 return renderSurfaceBackdrop('nebula');
}

export function loadViewState(roomId, fallback = {}) {
 if (!roomId || typeof localStorage === 'undefined') return fallback;
 try {
  const raw = localStorage.getItem(`emergens.studio.view.${roomId}`);
  if (!raw) return fallback;
  return {...fallback, ...JSON.parse(raw)};
 } catch {
  return fallback;
 }
}

export function saveViewState(roomId, patch) {
 if (!roomId || typeof localStorage === 'undefined') return;
 try {
  const cur = loadViewState(roomId, {});
  localStorage.setItem(`emergens.studio.view.${roomId}`, JSON.stringify({...cur, ...patch, updatedAt: Date.now()}));
 } catch {
  // Ignorera vid fullt localStorage eller privat läge
 }
}

export function formatTimerMs(ms) {
 const total = Math.max(0, Math.ceil(ms / 1000));
 const m = Math.floor(total / 60);
 const s = total % 60;
 return `${m}:${String(s).padStart(2, '0')}`;
}

export function renderWatermarkMarkup(wm) {
 if (!wm || (wm.preset === 'none' && !wm.text && !wm.imageUrl)) return '';
 if (wm.preset === 'consid') {
  return `<div class="wm-svg" aria-hidden="true"><svg viewBox="0 0 280 64" width="320" height="74" fill="currentColor"><text x="50%" y="46" text-anchor="middle" font-family="'Consid Sans', sans-serif" font-weight="800" font-size="44" letter-spacing="6">CONSID</text></svg>${wm.text ? `<span style="display:block;font-size:14px;letter-spacing:2px;margin-top:4px">${escHtml(wm.text)}</span>` : ''}</div>`;
 }
 if (wm.preset === 'image' && wm.imageUrl) {
  const safeImg = sanitizeImageUrl(wm.imageUrl);
  if (!safeImg) return wm.text ? `<span>${escHtml(wm.text)}</span>` : '';
  return `<img class="wm-img" src="${escHtml(safeImg)}" alt="">${wm.text ? `<span>${escHtml(wm.text)}</span>` : ''}`;
 }
 return `<span>${escHtml(wm.text)}</span>`;
}
export function formatRelativeTimeSv(ts, now = Date.now()) {
 const num = typeof ts === 'number' ? ts : ts ? Date.parse(String(ts)) : NaN;
 if (!Number.isFinite(num) || num <= 0) return '';
 const diffSec = Math.max(0, Math.round((now - num) / 1000));
 if (diffSec < 12) return 'just nu';
 if (diffSec < 60) return `${diffSec} s sedan`;
 const diffMin = Math.round(diffSec / 60);
 if (diffMin < 60) return `${diffMin} min sedan`;
 const d = new Date(num);
 const cur = new Date(now);
 const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
 if (d.toDateString() === cur.toDateString()) return hhmm;
 const yest = new Date(cur);
 yest.setDate(yest.getDate() - 1);
 if (d.toDateString() === yest.toDateString()) return `igår ${hhmm}`;
 return `${d.getDate()}/${d.getMonth() + 1} ${hhmm}`;
}

export function createHistoryStack(limit = 50) {
 const undoStack = [];
 const redoStack = [];
 return {
  push(entry) {
   if (!entry || typeof entry.undo !== 'function' || typeof entry.redo !== 'function') return;
   undoStack.push({...entry, at: entry.at || Date.now()});
   if (undoStack.length > limit) undoStack.shift();
   redoStack.length = 0;
  },
  canUndo: () => undoStack.length > 0,
  canRedo: () => redoStack.length > 0,
  list() {
   return {
    past: undoStack.map((e, index) => ({index, label: e.label || 'Ändring', at: e.at || 0})),
    future: redoStack.map((e, index) => ({index, label: e.label || 'Ändring', at: e.at || 0}))
   };
  },
  async undo() {
   const entry = undoStack.pop();
   if (!entry) return false;
   const ok = await entry.undo();
   if (ok === false) {
    undoStack.push(entry);
    return false;
   }
   redoStack.push(entry);
   return true;
  },
  async redo() {
   const entry = redoStack.pop();
   if (!entry) return false;
   const ok = await entry.redo();
   if (ok === false) {
    redoStack.push(entry);
    return false;
   }
   undoStack.push(entry);
   return true;
  },
  clear() {
   undoStack.length = 0;
   redoStack.length = 0;
  }
 };
}

export function bindRemoteBatchUndo(rt, history, {onBatch = undefined, getActorId = undefined} = {}) {
 if (!rt?.on || !history?.push) return () => {};
 return rt.on('batch', info => {
  if (!info?.batchId) return;
  const actorId = typeof getActorId === 'function' ? getActorId() : '';
  if (actorId && info?.by && info.by !== actorId) return;
  history.push({
   label: info.label || 'Batch',
   batchId: info.batchId,
   undo: async () => {
    const res = await rt.undoBatch?.(info.batchId);
    return res?.ok !== false;
   },
   redo: async () => {
    const res = await rt.redoBatch?.(info.batchId);
    return res?.ok !== false;
   }
  });
  onBatch?.(info);
 });
}

export function bindHistoryShortcuts(target, {onUndo = undefined, onRedo = undefined, onSave = undefined} = {}) {
 if (!target?.addEventListener) return () => {};
 const onKeyDown = e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const key = String(e.key || '').toLowerCase();
  if (key === 's' && typeof onSave === 'function') {
   e.preventDefault();
   e.stopPropagation();
   void onSave();
   return;
  }
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const insideField = path.some(node => node instanceof Element && node.matches?.('input, textarea, select, [contenteditable], .ProseMirror'));
  if (insideField) return;
  if (key === 'z' && !e.shiftKey && typeof onUndo === 'function') {
   e.preventDefault();
   e.stopPropagation();
   void onUndo();
   return;
  }
  if ((key === 'y' || (key === 'z' && e.shiftKey)) && typeof onRedo === 'function') {
   e.preventDefault();
   e.stopPropagation();
   void onRedo();
  }
 };
 target.addEventListener('keydown', onKeyDown);
 return () => target.removeEventListener('keydown', onKeyDown);
}

export function describeSaveState(state) {
 const st = String(state || 'saved');
 if (st === 'saving') return {label: 'Sparar…', title: 'Sparar ändringar till servern…', busy: true, dirty: false};
 if (st === 'dirty') return {label: 'Spara', title: 'Osparade ändringar — klicka för att spara nu (Ctrl+S)', busy: false, dirty: true};
 if (st === 'local') return {label: 'Spara lokalt', title: 'Sparad i webbläsaren — klicka för att försöka synka nu (Ctrl+S)', busy: false, dirty: true};
 return {label: 'Sparad ✓', title: 'Allt sparat — klicka för att spara omedelbart (Ctrl+S)', busy: false, dirty: false};
}

export {
 extractFileSlices,
 extractRoomSlices,
 listFinderProviders,
 openMagicFinder,
 prepareFinderInsertItems,
 registerFinderProvider,
 unregisterFinderProvider
} from './magicFinder.mjs';

export {
 BUILTIN_MASTER_COMMANDS,
 COMMAND_COLLECT_EVENT,
 clearCustomGlobalCommands,
 filterSubItems,
 foldSv,
 listGlobalCommands,
 matchMasterCommands,
 parsePaletteInput,
 registerGlobalCommand,
 resolveAvailableCommands,
 unregisterGlobalCommand
} from './commands.mjs';

export {
 collectCommandContext,
 consumePendingPaletteIntent,
 getTopSuiteOverlay,
 hasOpenSuiteOverlay,
 isCommandPaletteOpen,
 isEventInsideSuiteModal,
 isSuiteModalOpen,
 listRegisteredCommandHosts,
 openCommandPalette,
 openPaletteForActiveHost,
 openPaletteForHost,
 registerCommandHost,
 trackOpenSuiteModal
} from './commandPalette.mjs';
