// Webbkomponent <emergens-ark>: Concept | Ark — realtidskalkyl med tangentbordsförst rutnät,
// multi-cell-markering, Excel/CSV copy-paste, säker formelmotor, kolumntyper, live-markörer & Magic Finder.

import {parseAnyDataToTable} from '../../notes/parsers.mjs';
import {connectRealtime} from '../../realtime/client.mjs';
import {openContextMenu} from '../../suite/contextMenu.mjs';
import {transferItemsToTargetOps} from '../../suite/convert.mjs';
import {createDocumentBarController} from '../../suite/docBar.mjs';
import {attachRefPicker} from '../../suite/refPicker.mjs';
import {openShareQrModal, resolveShareInfo} from '../../suite/share.mjs';
import {getExternalUsageBadges} from '../deps.mjs';
import {
 applyStudioTheme,
 bindHistoryShortcuts,
 bindRemoteBatchUndo,
 createHistoryStack,
 createSuiteSearchController,
 describeSaveState,
 escHtml,
 getThemePalette,
 loadViewState,
 matchesSearchFilter,
 normalizeStudioThemeId,
 openMagicFinder,
 pickReadableInk,
 renderThemeBackdrop,
 renderThemePickerOptions,
 renderWatermarkMarkup,
 resolveColorTone,
 saveViewState,
 toolFullName
} from '../../suite/tokens.mjs';
import {
 buildQuickCalcFormula,
 cellKey,
 colIndexToLabel,
 evaluateWorkbook,
 extractFormulaRefTokens,
 matchFormulaAutocomplete,
 parseCellKey,
 parseNumericInput,
 parseRangeRef,
 previewFormulaResult,
 resolveSmartRangeForQuickCalc,
 shiftFormulaReferences
} from '../formula.mjs';
import {
 ARK_COLUMN_TYPES,
 ARK_DEFAULT_STATUS_OPTIONS,
 applyArkOp,
 applyArkPatch,
 canEditArk,
 createArkState,
 extractArkKpis,
 extractArkRangeTable
} from '../model.mjs';
import {traceCellLineage} from '../deps.mjs';
import {resolveCellConditionalStyle} from '../formatRules.mjs';
import {solveGoalSeek} from '../goalSeek.mjs';
import {arkToCsv, arkToHtml, arkToMarkdown, arkToTsv} from '../report.mjs';
import {computeScenarioDiff, evaluateArkWidgetsPayload, formatDiffBadge, isGuestArkActor} from '../scenarios.mjs';
import {compileSlashCommand, matchSlashCommands} from '../slashCommands.mjs';
import {renderColorAndRulesPopoverHtml, wireColorAndRulesPopover} from './rulesPopover.mjs';

const COL_TYPE_LABELS = {
 text: 'Text',
 number: 'Tal',
 currency: 'Valuta',
 percent: 'Procent',
 date: 'Datum',
 checkbox: 'Kryssruta',
 status: 'Status',
 person: 'Person',
 progress: 'Framsteg'
};

const safeStr = v => (v === null || v === undefined ? '' : String(v));

export class EmergensArk extends HTMLElement {
 constructor() {
  super();
  this.root = this.attachShadow({mode: 'open'});
  this.doc = null;
  this.me = null;
  this.rt = null;
  this.localTheme = null;
  this.themePopOpen = false;
  this.colorPopOpen = false;
  this.sendPopOpen = false;
  this.freezePopOpen = false;
  this.ruleDraft = {op: 'gt', value: '0', value2: '', bg: 'semantic:ok', bold: false};
  this.modalKind = null; // null | 'report' | 'send-target' | 'named-range'
  this.reportTab = 'html';
  this.saveState = 'saved';
  this.docAccess = null;
  this.docBar = null;
  this.docBarEl = null;
  this.toastMsg = '';
  this.toastTimer = null;

  // Selection & editing state
  this.activeCell = {col: 0, row: 0};
  this.selAnchor = {col: 0, row: 0};
  this.selFocus = {col: 0, row: 0};
  this.editingKey = null;
  this.editingDraft = '';
  this.isDraggingSel = false;
  this.isDraggingFill = false;
  this.fillEnd = null;
  this.dragFreeze = null; // {axis: 'row' | 'col', target: number, colLeft: number[]}
  this.internalClipboard = null;
  this.quickCalcPop = null;
  this.pendingPlacement = null;
  this.lastPaste = null;
  this.toastAction = null;
  this.acState = null;
  this.formulaPreview = null;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this.scenarioPopOpen = false;
  this.showScenarioDiff = false;
  this.scenarioDraftName = '';
  this.xrayPinned = false;
  this.xrayAltHeld = false;
  this.externalUsages = [];
  this._whereUsedFetchedAt = 0;
  this._pointingRef = null;

  // Remote cursors: peerId -> {sheetId, key, range, name, color, at}
  this.remoteCursors = new Map();
  this._lastCursorSent = 0;

  this._evalCache = null;
  this._evalDocRef = null;
  this._searchCtrl = null;
  this._searchCursor = 0;
  this._pendingNamedRange = null;
  this._detachRefPicker = null;
  this._suppressEditorBlurCommit = false;

  this._onKeyDown = e => this.handleHostKeyDown(e);
  this._onKeyUp = e => this.handleHostKeyUp(e);
  this._onWindowBlur = () => this.resetTransientDragState();
  this._onCopy = e => this.handleCopyEvent(e);
  this._onCut = e => this.handleCutEvent(e);
  this._onPaste = e => this.handlePasteEvent(e);
  this._onPointerMove = e => this.handleGlobalPointerMove(e);
  this._onPointerUp = () => this.handleGlobalPointerUp();
  this._onPointerCancel = () => this.resetTransientDragState();
 }

 static get observedAttributes() {
  return ['room', 'theme', 'surface', 'template', 'in-studio', 'name', 'mode'];
 }

 get server() {
  return (this.getAttribute('server') || location.origin).replace(/\/$/, '');
 }

 get apiBase() {
  return this.server.endsWith('/tools/live-studio') ? this.server : `${this.server}/tools/live-studio`;
 }

 get roomId() {
  return this.getAttribute('room') || '';
 }

 get isAdmin() {
  return this.me?.role === 'admin' || !this.rt;
 }

 get inStudio() {
  return this.hasAttribute('in-studio');
 }

 connectedCallback() {
  if (!this._initialized) {
   this._initialized = true;
   const critical = document.createElement('style');
   critical.textContent = `:host{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden}.a-frame{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;overflow:hidden}.ark.is-loading{opacity:0}`;
   const suiteLink = document.createElement('link');
   suiteLink.rel = 'stylesheet';
   suiteLink.href = new URL('../../suite/suite.css', import.meta.url).href;
   const link = document.createElement('link');
   link.rel = 'stylesheet';
   link.href = new URL('./ark.css', import.meta.url).href;
   link.addEventListener('load', () => this.shell?.classList.remove('is-loading'));
   this.root.append(critical, suiteLink, link);

   this.frameEl = document.createElement('div');
   this.frameEl.className = 'a-frame';
   this.docBarEl = document.createElement('div');
   this.docBarEl.className = 'suite-docbar';
   this.shell = document.createElement('div');
   this.shell.className = 'ark has-docbar is-loading';
   this.shell.tabIndex = 0;
   this.frameEl.append(this.docBarEl, this.shell);
   this.root.append(this.frameEl);
   this.docBar = createDocumentBarController({
    mountEl: this.docBarEl,
    popoverHostEl: this.root,
    tool: 'ark',
    getRoomId: () => this.roomId,
    getServer: () => this.server,
    getAdminKey: () => this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '',
    getTicket: () => this.getAttribute('ticket') || '',
    getTitle: () => this.doc?.title || 'Concept | Ark',
    getAccess: () => this.docAccess,
    getSaveState: () => this.saveState || 'saved',
    getShareUrl: () => this.getAttribute('share-url') || '',
    isAdmin: () => this.me?.role === 'admin',
    onRename: title => {
     if (title && title !== this.doc?.title) this.sendOp({type: 'ark:setTitle', title});
    },
    onExport: () => {
     this.modalKind = 'report';
     this.render();
    },
    onAccessChanged: access => {
     this.docAccess = access;
     this.docBar?.sync();
    },
    onToast: msg => this.showToast(msg)
   });

   this.history = createHistoryStack(60);
   bindHistoryShortcuts(this.shell, {
    onUndo: () => this.undo(),
    onRedo: () => this.redo(),
    onSave: () => this.saveNow()
   });

   this._searchCtrl = createSuiteSearchController({
    mountEl: this.root,
    placeholder: 'Sök celler, formler, KPI eller fel…',
    types: [
     {id: 'all', label: 'Alla'},
     {id: 'formula', label: 'Formler'},
     {id: 'number', label: 'Tal'},
     {id: 'kpi', label: 'KPI'},
     {id: 'error', label: 'Fel'}
    ],
    getPeople: () => this.getSearchPeople(),
    onChange: () => {
     this._searchCursor = 0;
     this.applySearchState();
    },
    onStepMatch: idx => this.focusSearchMatch(idx),
    onClose: () => this.applySearchState()
   });

   setTimeout(() => this.shell?.classList.remove('is-loading'), 150);
  }

  globalThis.addEventListener('keydown', this._onKeyDown, true);
  globalThis.addEventListener('keyup', this._onKeyUp, true);
  globalThis.addEventListener('blur', this._onWindowBlur);
  this.root.addEventListener('copy', this._onCopy);
  this.root.addEventListener('cut', this._onCut);
  this.root.addEventListener('paste', this._onPaste);
  globalThis.addEventListener('pointermove', this._onPointerMove);
  globalThis.addEventListener('pointerup', this._onPointerUp);
  globalThis.addEventListener('pointercancel', this._onPointerCancel);

  if (this.roomId && !this.rt) {
   this.connect();
  } else if (!this.doc) {
   this.initLocalDoc();
  } else {
   this.render();
  }
 }

 disconnectedCallback() {
  globalThis.removeEventListener('keydown', this._onKeyDown, true);
  globalThis.removeEventListener('keyup', this._onKeyUp, true);
  globalThis.removeEventListener('blur', this._onWindowBlur);
  this.root.removeEventListener('copy', this._onCopy);
  this.root.removeEventListener('cut', this._onCut);
  this.root.removeEventListener('paste', this._onPaste);
  globalThis.removeEventListener('pointermove', this._onPointerMove);
  globalThis.removeEventListener('pointerup', this._onPointerUp);
  globalThis.removeEventListener('pointercancel', this._onPointerCancel);
  clearTimeout(this.toastTimer);
  this._detachRefPicker?.();
  this._detachRefPicker = null;
  this.docBar?.destroy?.();
  this.docBar = null;
  this.rt?.close?.();
  this.rt = null;
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (name === 'room' && oldVal !== newVal && this.isConnected) {
   if (newVal) this.connect();
   else this.initLocalDoc();
   return;
  }
  if (name === 'theme' && oldVal !== newVal) {
   this.localTheme = null;
   if (this.isConnected) {
    const resolved = this.activeThemeId();
    if (this.frameEl) applyStudioTheme(this.frameEl, resolved);
    if (this.shell) applyStudioTheme(this.shell, resolved);
    if (this.docBarEl) applyStudioTheme(this.docBarEl, resolved);
   }
  }
  if ((name === 'theme' || name === 'surface' || name === 'mode') && this.doc && !this.isEditingFocusedElement()) {
   this.render();
  }
 }

 initLocalDoc() {
  const tpl = this.getAttribute('template') || 'blank';
  this.me = {id: 'local', name: this.getAttribute('name') || 'Jag', role: 'admin', color: '#38bdf8'};
  this.doc = createArkState({
   id: this.roomId || 'ark_local',
   theme: this.getAttribute('theme') || 'space',
   template: tpl
  });
  this.saveState = 'local';
  this.render();
  this.emitSourceUpdated();
 }

 connect() {
  this.rt?.close?.();
  if (!this.roomId) {
   this.initLocalDoc();
   return;
  }
  const wsBase = this.server.replace(/^http/, 'ws');
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || undefined;
  const name = this.getAttribute('name') || 'Deltagare';
  try {
   this.rt = connectRealtime({
    url: `${wsBase}/ws`,
    room: this.roomId,
    hello: {tool: 'ark', ticket, adminKey, name},
    reducer: {
     apply: (state, op, actor) => {
      const next = applyArkOp(state, op, actor);
      return next === state ? {ok: false, error: 'Ingen ändring'} : {ok: true, state: next};
     },
     patch: applyArkPatch
    }
   });
  } catch {
   this.initLocalDoc();
   return;
  }

  this.rt.on('welcome', (msg, initialDoc) => {
   this.me = msg?.me ?? this.rt.me;
   this.docAccess = msg?.meta?.access ?? this.docAccess;
   const doc = initialDoc ?? msg?.doc ?? null;
   const saved = loadViewState(this.roomId);
   this.doc = doc
    ? {
       ...doc,
       activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
      }
    : createArkState({id: this.roomId, template: this.getAttribute('template') || 'blank'});
   this.emitSourceUpdated();
   this.render();
  });

  this.rt.on('doc', doc => {
   const saved = loadViewState(this.roomId);
   this.doc = doc
    ? {
       ...doc,
       activeSheetId: saved.activeSheetId && doc.sheets?.[saved.activeSheetId] ? saved.activeSheetId : doc.activeSheetId
      }
    : doc;
   this.emitSourceUpdated();
   this.dispatchEvent(new CustomEvent('studio-activity', {bubbles: true, composed: true, detail: {source: 'ark', room: this.roomId}}));
   if (!this.isEditingFocusedElement()) {
    this.render();
   }
  });

  this.rt.on('signal', (kind, data, from) => {
   if (kind === 'ark-cursor' && data?.key) {
    this.remoteCursors.set(String(from || 'peer'), {...data, at: Date.now()});
    this.renderRemoteCursors();
    return;
   }
   if (kind === 'access-changed' && data?.access) {
    this.docAccess = data.access;
    this.docBar?.sync();
   }
  });

  this.rt.on('saveState', st => {
   this.saveState = st || 'saved';
   this.updateSaveUi();
  });
  bindRemoteBatchUndo(this.rt, this.history, {
   onBatch: info => {
    if (info?.label) this.showToast(`✓ ${info.label} (Ctrl+Z ångrar)`);
   }
  });
 }

 activeThemeId() {
  if (this.inStudio) {
   return normalizeStudioThemeId(this.localTheme || this.getAttribute('theme') || this.doc?.theme || 'space');
  }
  return normalizeStudioThemeId(this.localTheme || this.doc?.theme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this.localTheme = normalized;
  this.themePopOpen = false;
  if (this.frameEl) applyStudioTheme(this.frameEl, normalized);
  if (this.shell) applyStudioTheme(this.shell, normalized);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, normalized);
  this.dispatchEvent(new CustomEvent('studio-theme-change', {bubbles: true, composed: true, detail: {theme: normalized}}));
  if (this.isAdmin && this.doc) this.sendOp({type: 'ark:setTheme', theme: normalized}, {recordUndo: false});
  this.render();
 }

 activeSheet() {
  const srcDoc = this.workingDoc();
  if (!srcDoc) return null;
  const sid = srcDoc.activeSheetId && srcDoc.sheets?.[srcDoc.activeSheetId] ? srcDoc.activeSheetId : srcDoc.sheetOrder?.[0];
  return srcDoc.sheets?.[sid] || null;
 }

 workingDoc() {
  return this.goalSeekPreviewDoc || this.whatIfPreviewDoc || this.doc;
 }

 activeNamedRanges() {
  return Object.values(this.activeSheet()?.namedRanges || {});
 }

 evaluatedWorkbook() {
  const srcDoc = this.workingDoc();
  if (this._evalDocRef !== srcDoc) {
   this._evalDocRef = srcDoc;
   this._evalCache = srcDoc ? evaluateWorkbook(srcDoc) : {sheets: {}};
  }
  return this._evalCache;
 }

 evaluatedSheet(sheetId = null) {
  const sid = sheetId || this.activeSheet()?.id;
  return this.evaluatedWorkbook().sheets?.[sid] || {cells: {}};
 }

 sendOp(op, {recordUndo = true} = {}) {
  if (!this.doc) return false;
  const prevDoc = this.doc;
  const next = applyArkOp(prevDoc, op, this.me || {id: 'local', name: 'Jag', role: 'admin'});
  if (next === prevDoc) return false;

  if (recordUndo && this.history && this.isUndoableOp(op)) {
   const inverse = this.buildInverseOp(prevDoc, op);
   if (inverse) {
    this.history.push({
     undo: () => {
      this.sendOp(inverse, {recordUndo: false});
     },
     redo: () => {
      this.sendOp(op, {recordUndo: false});
     }
    });
   }
  }

  this.doc = next;
  if (this.roomId) saveViewState(this.roomId, {activeSheetId: this.doc.activeSheetId});

  if (this.rt?.op) {
   void this.rt.op(op);
  }
  this.emitSourceUpdated();
  this.render();
  return true;
 }

 isUndoableOp(op) {
  return ['cell:set', 'cell:batch', 'cell:style', 'cell:toggleCheckbox', 'col:update', 'sheet:setFrozen', 'formatRule:upsert', 'formatRule:delete'].includes(
   op?.type
  );
 }

 buildInverseOp(prevDoc, op) {
  const sid = op.sheetId || prevDoc.activeSheetId;
  const sheet = prevDoc.sheets?.[sid];
  if (!sheet) return null;
  if (op.type === 'cell:set' || op.type === 'cell:toggleCheckbox') {
   const parsed = parseCellKey(op.key);
   if (!parsed) return null;
   const prev = sheet.cells?.[parsed.key];
   if (!prev) return {type: 'cell:batch', sheetId: sid, changes: [{key: parsed.key, clear: true}]};
   return {
    type: 'cell:batch',
    sheetId: sid,
    changes: [
     {
      key: parsed.key,
      raw: prev.raw,
      bg: prev.bg || '',
      bold: Boolean(prev.bold),
      italic: Boolean(prev.italic),
      align: prev.align || '',
      note: prev.note || '',
      kpi: Boolean(prev.kpi),
      kpiLabel: prev.kpiLabel || ''
     }
    ]
   };
  }
  if (op.type === 'cell:batch') {
   const changes = [];
   for (const ch of op.changes || []) {
    const parsed = parseCellKey(ch.key);
    if (!parsed) continue;
    const prev = sheet.cells?.[parsed.key];
    if (!prev) changes.push({key: parsed.key, clear: true});
    else {
     changes.push({
      key: parsed.key,
      raw: prev.raw,
      bg: prev.bg || '',
      bold: Boolean(prev.bold),
      italic: Boolean(prev.italic),
      align: prev.align || '',
      note: prev.note || '',
      kpi: Boolean(prev.kpi),
      kpiLabel: prev.kpiLabel || ''
     });
    }
   }
   return changes.length ? {type: 'cell:batch', sheetId: sid, changes} : null;
  }
  if (op.type === 'cell:style') {
   const changes = (op.keys || []).map(k => {
    const prev = sheet.cells?.[k];
    if (!prev) return {key: k, clear: true};
    return {
     key: k,
     raw: prev.raw,
     bg: prev.bg || '',
     bold: Boolean(prev.bold),
     italic: Boolean(prev.italic),
     align: prev.align || '',
     kpi: Boolean(prev.kpi),
     kpiLabel: prev.kpiLabel || ''
    };
   });
   return changes.length ? {type: 'cell:batch', sheetId: sid, changes} : null;
  }
  if (op.type === 'col:update') {
   const prevCol = sheet.columns?.[String(op.col)] || {title: colIndexToLabel(op.col), type: 'text', width: 130};
   return {type: 'col:update', sheetId: sid, col: op.col, patch: {...prevCol}};
  }
  if (op.type === 'sheet:setFrozen') {
   return {
    type: 'sheet:setFrozen',
    sheetId: sid,
    ...(op.frozenRows !== undefined ? {frozenRows: Number(sheet.frozenRows) || 0} : {}),
    ...(op.frozenCols !== undefined ? {frozenCols: Number(sheet.frozenCols) || 0} : {})
   };
  }
  if (op.type === 'formatRule:upsert') {
   const prevRule = op.rule?.id ? (sheet.formatRules || []).find(r => r?.id === op.rule.id) : null;
   if (prevRule) return {type: 'formatRule:upsert', sheetId: sid, rule: {...prevRule}};
   return op.rule?.id ? {type: 'formatRule:delete', sheetId: sid, ruleId: op.rule.id} : null;
  }
  if (op.type === 'formatRule:delete') {
   const prevRule = (sheet.formatRules || []).find(r => r?.id === op.ruleId);
   return prevRule ? {type: 'formatRule:upsert', sheetId: sid, rule: {...prevRule}} : null;
  }
  return null;
 }

 async undo() {
  if (this.history?.canUndo()) {
   await this.history.undo();
  }
 }

 async redo() {
  if (this.history?.canRedo()) {
   await this.history.redo();
  }
 }

 async saveNow() {
  if (this.editingKey) this.commitInlineEdit(true);
  if (!this.rt?.flushNow) {
   this.showToast('Sparat lokalt ✓');
   return true;
  }
  this.saveState = 'saving';
  this.updateSaveUi();
  try {
   await this.rt.flushNow();
   this.saveState = 'saved';
   this.updateSaveUi();
   this.showToast('Sparat!');
   return true;
  } catch {
   this.saveState = 'dirty';
   this.updateSaveUi();
   this.showToast('Kunde inte spara just nu.');
   return false;
  }
 }

 updateSaveUi() {
  this.docBar?.sync();
  const btn = this.shell?.querySelector('[data-action="save"]');
  if (!btn) return;
  const ui = describeSaveState(this.saveState);
  btn.dataset.saveState = this.saveState || 'saved';
  btn.title = ui.title;
  const span = btn.querySelector('span');
  if (span) span.textContent = ui.label;
 }

 showToast(msg, action = null) {
  this.toastMsg = msg;
  this.toastAction = action;
  clearTimeout(this.toastTimer);
  this.toastTimer = setTimeout(
   () => {
    this.toastMsg = '';
    this.toastAction = null;
    if (!this.isEditingFocusedElement()) this.render();
   },
   action ? 4600 : 2400
  );
  if (!this.isEditingFocusedElement()) this.render();
 }

 emitSourceUpdated() {
  if (!this.doc) return;
  this.dispatchEvent(
   new CustomEvent('studio-source-updated', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'ark',
     sourceRoomId: this.roomId || this.doc.id,
     doc: this.doc
    }
   })
  );
 }

 isEditingFocusedElement() {
  const active = this.root.activeElement;
  if (!active) return false;
  return Boolean(active.matches?.('.a-cell-editor, .a-fx-input, .a-title'));
 }

 selectionBounds() {
  const c1 = Math.min(this.selAnchor.col, this.selFocus.col);
  const c2 = Math.max(this.selAnchor.col, this.selFocus.col);
  const r1 = Math.min(this.selAnchor.row, this.selFocus.row);
  const r2 = Math.max(this.selAnchor.row, this.selFocus.row);
  return {c1, c2, r1, r2};
 }

 selectionRangeRef() {
  const {c1, c2, r1, r2} = this.selectionBounds();
  if (c1 === c2 && r1 === r2) return cellKey(c1, r1);
  return `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
 }

 selectedKeys() {
  const {c1, c2, r1, r2} = this.selectionBounds();
  const keys = [];
  for (let r = r1; r <= r2; r++) {
   for (let c = c1; c <= c2; c++) {
    keys.push(cellKey(c, r));
   }
  }
  return keys;
 }

 setSelection(col, row, extend = false) {
  const sheet = this.activeSheet();
  const maxCol = Math.max(0, (sheet?.colCount || 10) - 1);
  const maxRow = Math.max(0, (sheet?.rowCount || 25) - 1);
  const nextCol = Math.max(0, Math.min(maxCol, col));
  const nextRow = Math.max(0, Math.min(maxRow, row));
  this.activeCell = extend ? this.selAnchor : {col: nextCol, row: nextRow};
  if (!extend) this.selAnchor = {col: nextCol, row: nextRow};
  this.selFocus = {col: nextCol, row: nextRow};
  this.broadcastCursor();
  this.updateSelectionVisuals();
 }

 broadcastCursor() {
  const sheet = this.activeSheet();
  if (!sheet || !this.rt?.signal) return;
  const now = Date.now();
  if (now - this._lastCursorSent < 45) return;
  this._lastCursorSent = now;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  this.rt.signal('ark-cursor', {
   sheetId: sheet.id,
   key,
   range: this.selectionRangeRef(),
   name: this.me?.name || this.getAttribute('name') || 'Deltagare',
   color: this.me?.color || '#fbbf24'
  });
 }

 computeSelectionStats() {
  const sheet = this.activeSheet();
  if (!sheet) return {count: 0};
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const keys = this.selectedKeys();
  const nums = [];
  let nonEmpty = 0;
  for (const k of keys) {
   const rec = evalCells[k];
   if (!rec || rec.display === '') continue;
   nonEmpty++;
   if (typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) {
    nums.push(rec.numeric);
   } else if (typeof rec.value === 'number' && Number.isFinite(rec.value)) {
    nums.push(rec.value);
   }
  }
  if (nums.length === 0) return {count: nonEmpty};
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
   count: nonEmpty,
   numCount: nums.length,
   sum,
   avg: sum / nums.length,
   min: Math.min(...nums),
   max: Math.max(...nums)
  };
 }

 startInlineEdit(key, initialChar = null) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const existingRaw = sheet.cells?.[key]?.raw ?? '';
  this.editingKey = key;
  this.editingDraft = initialChar !== null ? initialChar : existingRaw;
  this.render();
  const inp = this.root.querySelector('.a-cell-editor');
  if (inp) {
   inp.focus();
   const len = inp.value.length;
   inp.setSelectionRange?.(initialChar !== null ? len : 0, len);
  }
 }

 commitInlineEdit(keepFocusOnShell = false, moveDir = null) {
  if (!this.editingKey) return;
  const sheet = this.activeSheet();
  const key = this.editingKey;
  const inp = this.root.querySelector('.a-cell-editor');
  let nextRaw = inp ? inp.value : this.editingDraft;
  const trimmed = String(nextRaw || '').trimStart();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
   const slash = matchSlashCommands(trimmed);
   if (slash?.items?.length) {
    this.executeSlashCommand(slash.items[0], slash.arg);
    if (moveDir) this.setSelection(this.selFocus.col + (moveDir.dx || 0), this.selFocus.row + (moveDir.dy || 0), false);
    if (keepFocusOnShell) this.shell?.focus({preventScroll: true});
    return;
   }
  } else if (trimmed.startsWith('//')) {
   nextRaw = trimmed.slice(1);
  }

  this.editingKey = null;
  this.editingDraft = '';

  const prevRaw = sheet?.cells?.[key]?.raw ?? '';
  if (sheet && nextRaw !== prevRaw) {
   this.sendOp({type: 'cell:set', sheetId: sheet.id, key, raw: nextRaw});
  } else {
   this.render();
  }

  if (moveDir) {
   this.setSelection(this.selFocus.col + (moveDir.dx || 0), this.selFocus.row + (moveDir.dy || 0), false);
  }
  if (keepFocusOnShell) {
   this.shell?.focus({preventScroll: true});
  }
 }

 cancelInlineEdit() {
  if (!this.editingKey) return;
  this.editingKey = null;
  this.editingDraft = '';
  this.render();
  this.shell?.focus({preventScroll: true});
 }

 handleHostKeyUp(e) {
  if (e.key === 'Alt' && this.xrayAltHeld) {
   this.xrayAltHeld = false;
   this.renderXrayOverlay();
  }
 }

 clearXrayHold() {
  if (!this.xrayAltHeld) return;
  this.xrayAltHeld = false;
  this.renderXrayOverlay();
 }

 resetTransientDragState() {
  this.isDraggingSel = false;
  this.isDraggingFill = false;
  this.isDraggingPointRef = false;
  this.fillEnd = null;
  this.dragFreeze = null;
  this.clearFreezeDragGuide();
  this._suppressEditorBlurCommit = false;
  this.clearXrayHold();
 }

 handleHostKeyDown(e) {
  if (!this.doc) return;
  const composed = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const inside = composed.includes(this) || this.root.contains(this.root.activeElement);
  if (!inside) return;

  if (e.key === 'Alt' && !this.xrayAltHeld) {
   this.xrayAltHeld = true;
   this.renderXrayOverlay();
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
   e.preventDefault();
   e.stopPropagation();
   this.openSearch();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
   e.preventDefault();
   e.stopPropagation();
   this.openFinder();
   return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
   e.preventDefault();
   e.stopPropagation();
   void this.saveNow();
   return;
  }

  if (e.key === 'Escape') {
   if (this.pendingPlacement) {
    this.pendingPlacement = null;
    this.render();
    return;
   }
   if (this.quickCalcPop) {
    this.quickCalcPop = null;
    this.render();
    return;
   }
   if (this.modalKind) {
    this.modalKind = null;
    this.render();
    return;
   }
   if (this.goalSeek) {
    this.cancelGoalSeek();
    return;
   }
   if (this.whatIf) {
    this.cancelWhatIf();
    return;
   }
   if (this.editingKey) {
    if (this.acState) {
     this.acState = null;
     this.renderAutocompletePopup(null);
     e.preventDefault();
     return;
    }
    e.preventDefault();
    this.cancelInlineEdit();
    return;
   }
   if (this.themePopOpen || this.colorPopOpen || this.scenarioPopOpen || this.sendPopOpen || this.freezePopOpen) {
    this.themePopOpen = false;
    this.colorPopOpen = false;
    this.scenarioPopOpen = false;
    this.sendPopOpen = false;
    this.freezePopOpen = false;
    this.render();
    return;
   }
  }

  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v' && !this.isEditingFocusedElement()) {
   if (this.internalClipboard || navigator.clipboard?.readText) {
    e.preventDefault();
    e.stopPropagation();
    void this.pasteValuesShortcut();
   }
   return;
  }

  const activeEl = this.root.activeElement;
  if (activeEl?.matches?.('.a-title, .a-fx-input, .a-cell-editor, .sf-input, .a-gs-input, .a-gs-select, .a-sc-input, select, textarea')) {
   return;
  }
  if (this.modalKind || this._searchCtrl?.isOpen()) return;

  const sheet = this.activeSheet();
  if (!sheet) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
   e.preventDefault();
   this.toggleBoldSelection();
   return;
  }

  if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
   e.preventDefault();
   const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
   const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
   const base = e.shiftKey ? this.selFocus : this.activeCell;
   this.setSelection(base.col + dx, base.row + dy, e.shiftKey);
   return;
  }

  if (e.key === 'Tab') {
   e.preventDefault();
   const dx = e.shiftKey ? -1 : 1;
   this.setSelection(this.activeCell.col + dx, this.activeCell.row, false);
   return;
  }

  if (e.key === 'Enter') {
   e.preventDefault();
   if (e.shiftKey) {
    this.setSelection(this.activeCell.col, this.activeCell.row - 1, false);
   } else {
    this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row));
   }
   return;
  }

  if (e.key === 'F2') {
   e.preventDefault();
   this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row));
   return;
  }

  if (e.key === ' ') {
   const colType = sheet.columns?.[String(this.activeCell.col)]?.type || 'text';
   const isFrozen = (sheet.frozenRows || 0) > 0 && this.activeCell.row < sheet.frozenRows;
   if (colType === 'checkbox' && !isFrozen && canEditArk(this.doc, this.me)) {
    e.preventDefault();
    this.sendOp({type: 'cell:toggleCheckbox', sheetId: sheet.id, key: cellKey(this.activeCell.col, this.activeCell.row)});
    return;
   }
  }

  if (e.key === 'Delete' || e.key === 'Backspace') {
   e.preventDefault();
   this.clearSelectedCells();
   return;
  }

  if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
   e.preventDefault();
   this.startInlineEdit(cellKey(this.activeCell.col, this.activeCell.row), e.key);
  }
 }

 clearSelectedCells() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const changes = this.selectedKeys().map(key => ({key, raw: ''}));
  if (changes.length) this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
 }

 toggleBoldSelection() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const keys = this.selectedKeys();
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const nextBold = !sheet.cells?.[activeKey]?.bold;
  this.sendOp({type: 'cell:style', sheetId: sheet.id, keys, patch: {bold: nextBold}});
 }

 toggleKpiActiveCell() {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  const cur = sheet.cells?.[key];
  const nextKpi = !cur?.kpi;
  const colHdr = sheet.cells?.[cellKey(this.activeCell.col, 0)]?.raw || sheet.columns?.[String(this.activeCell.col)]?.title || '';
  const rowLbl = sheet.cells?.[cellKey(0, this.activeCell.row)]?.raw || '';
  const autoLabel = [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${key}`;
  this.sendOp({
   type: 'cell:set',
   sheetId: sheet.id,
   key,
   kpi: nextKpi,
   ...(nextKpi ? {kpiLabel: cur?.kpiLabel || autoLabel} : {})
  });
  this.showToast(nextKpi ? `KPI-cell markerad (${key})` : `KPI-markering borttagen`);
 }

 handleCopyEvent(e) {
  if (this.isEditingFocusedElement()) return;
  const sheet = this.activeSheet();
  if (!sheet) return;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const rangeStr = `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
  const tsv = arkToTsv(this.workingDoc(), sheet.id, rangeStr);
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const matrixRaw = [];
  const matrixValues = [];
  let hasFormula = false;
  for (let r = r1; r <= r2; r++) {
   const rowRaw = [];
   const rowVals = [];
   for (let c = c1; c <= c2; c++) {
    const k = cellKey(c, r);
    const raw = sheet.cells?.[k]?.raw ?? '';
    if (raw.startsWith('=')) hasFormula = true;
    const rec = evalCells[k];
    const valStr =
     typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)
      ? String(rec.numeric)
      : rec?.value !== undefined && rec?.value !== null && rec?.value !== ''
        ? String(rec.value)
        : raw.startsWith('=')
          ? ''
          : raw;
    rowRaw.push(raw);
    rowVals.push(valStr);
   }
   matrixRaw.push(rowRaw);
   matrixValues.push(rowVals);
  }
  this.internalClipboard = {tsv, matrixRaw, matrixValues, hasFormula, originCol: c1, originRow: r1};
  if (e?.clipboardData) {
   e.preventDefault();
   e.clipboardData.setData('text/plain', tsv);
  } else {
   navigator.clipboard?.writeText?.(tsv);
  }
  this.showToast(hasFormula ? 'Kopierat! Ctrl+V = formler · Ctrl+Shift+V = värden' : 'Kopierat urval!');
 }

 handleCutEvent(e) {
  if (this.isEditingFocusedElement()) return;
  this.handleCopyEvent(e);
  this.clearSelectedCells();
 }

 pasteInternal({valuesOnly = false} = {}) {
  const sheet = this.activeSheet();
  const clip = this.internalClipboard;
  if (!sheet || !clip || !canEditArk(this.doc, this.me)) return false;
  const dCol = this.activeCell.col - clip.originCol;
  const dRow = this.activeCell.row - clip.originRow;
  const formulaChanges = [];
  const valueChanges = [];
  clip.matrixRaw.forEach((row, ri) => {
   row.forEach((raw, ci) => {
    const targetKey = cellKey(this.activeCell.col + ci, this.activeCell.row + ri);
    const shifted = raw.startsWith('=') ? shiftFormulaReferences(raw, dCol, dRow) : raw;
    const valRaw = clip.matrixValues?.[ri]?.[ci] ?? raw;
    formulaChanges.push({key: targetKey, raw: shifted});
    valueChanges.push({key: targetKey, raw: valRaw});
   });
  });
  const changes = valuesOnly ? valueChanges : formulaChanges;
  if (!changes.length) return false;
  this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
  if (clip.hasFormula) {
   this.lastPaste = {sheetId: sheet.id, formulaChanges, valueChanges, mode: valuesOnly ? 'values' : 'formula'};
   this.showToast(valuesOnly ? `Klistrade in ${changes.length} värden` : `Klistrade in ${changes.length} med formler`, {
    label: valuesOnly ? 'Byt till formler (=)' : 'Byt till bara värden',
    act: 'flip-paste'
   });
  } else {
   this.lastPaste = null;
   this.showToast(`Klistrade in ${changes.length} celler`);
  }
  return true;
 }

 flipLastPaste() {
  const lp = this.lastPaste;
  if (!lp || !canEditArk(this.doc, this.me)) return;
  const nextMode = lp.mode === 'values' ? 'formula' : 'values';
  const changes = nextMode === 'values' ? lp.valueChanges : lp.formulaChanges;
  if (!changes?.length) return;
  this.lastPaste = {...lp, mode: nextMode};
  this.sendOp({type: 'cell:batch', sheetId: lp.sheetId, changes});
  this.showToast(nextMode === 'values' ? 'Växlade till bara värden (t.ex. 20)' : 'Växlade till formler (=)', {
   label: nextMode === 'values' ? 'Byt till formler (=)' : 'Byt till bara värden',
   act: 'flip-paste'
  });
 }

 async pasteValuesShortcut() {
  if (this.internalClipboard && this.pasteInternal({valuesOnly: true})) return;
  try {
   const text = await navigator.clipboard?.readText?.();
   if (text) this.pasteExternalTextAtSelection(text);
  } catch {
   // Urklippsåtkomst nekad; användarens webbläsare hanterar ev. vanlig paste.
  }
 }

 handlePasteEvent(e) {
  if (this.isEditingFocusedElement()) return;
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const text = e?.clipboardData?.getData?.('text/plain') || '';
  if (!text) return;
  e.preventDefault();

  if (this.internalClipboard && text === this.internalClipboard.tsv) {
   this.pasteInternal({valuesOnly: Boolean(e.shiftKey)});
   return;
  }

  this.pasteExternalTextAtSelection(text);
 }

 detectAutoSumRange(sheet, evalCells) {
  const {c1, c2, r1, r2} = this.selectionBounds();
  if (c1 !== c2 || r1 !== r2) {
   return resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2});
  }
  const hasNum = (c, r) => {
   const rec = evalCells?.[cellKey(c, r)];
   return Boolean(
    rec &&
     rec.display !== '' &&
     ((typeof rec.numeric === 'number' && Number.isFinite(rec.numeric)) || (typeof rec.value === 'number' && Number.isFinite(rec.value)))
   );
  };
  const minRow = sheet.frozenRows || 0;
  let upStart = r1;
  while (upStart - 1 >= minRow && hasNum(c1, upStart - 1)) upStart--;
  if (upStart < r1) {
   return {
    c1,
    c2: c1,
    r1: upStart,
    r2: r1 - 1,
    rangeRef: `${cellKey(c1, upStart)}:${cellKey(c1, r1 - 1)}`,
    belowKey: cellKey(c1, r1),
    rightKey: cellKey(c1 + 1, upStart),
    numCount: r1 - upStart
   };
  }
  let leftStart = c1;
  while (leftStart - 1 >= 0 && hasNum(leftStart - 1, r1)) leftStart--;
  if (leftStart < c1) {
   return {
    c1: leftStart,
    c2: c1 - 1,
    r1,
    r2: r1,
    rangeRef: `${cellKey(leftStart, r1)}:${cellKey(c1 - 1, r1)}`,
    belowKey: cellKey(leftStart, r1 + 1),
    rightKey: cellKey(c1, r1),
    numCount: c1 - leftStart
   };
  }
  return resolveSmartRangeForQuickCalc(sheet, evalCells, {c1, c2, r1, r2});
 }

 openQuickCalc(fnName = 'SUMMA') {
  const sheet = this.activeSheet();
  if (!sheet) return;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const smart = this.detectAutoSumRange(sheet, evalCells);
  this.quickCalcPop = {
   fn: String(fnName || 'SUMMA').toUpperCase(),
   ...smart
  };
  this.colorPopOpen = false;
  this.themePopOpen = false;
  this.render();
 }

 placeFormulaAtCell(targetKey, formula, {bold = false} = {}) {
  const sheet = this.activeSheet();
  const parsed = parseCellKey(targetKey);
  if (!sheet || !parsed || !canEditArk(this.doc, this.me)) return;
  this.quickCalcPop = null;
  this.pendingPlacement = null;
  this.sendOp({type: 'cell:set', sheetId: sheet.id, key: parsed.key, raw: formula, ...(bold ? {bold: true} : {})});
  this.setSelection(parsed.col, parsed.row, false);
  this.showToast(`Placerade ${formula} i ${parsed.key}`);
  this.shell?.focus({preventScroll: true});
 }

 activeFormulaInputEl() {
  const active = this.root.activeElement;
  if (active?.matches?.('.a-fx-input, .a-cell-editor') && String(active.value || '').startsWith('=')) return active;
  return null;
 }

 canPickCellForFormula() {
  const inp = this.activeFormulaInputEl();
  if (!inp) return false;
  if (this._pointingRef) return true;
  const pos = inp.selectionStart ?? inp.value.length;
  const before = inp.value.slice(0, pos);
  return /[=(;,+\-*/^&<>:\s]$/.test(before);
 }

 insertOrUpdateFormulaRef(col, row, isDragExtend = false) {
  const inp = this.activeFormulaInputEl() || this._pointingRef?.inputEl;
  if (!inp) return false;
  const val = String(inp.value || '');
  if (!val.startsWith('=')) return false;
  if (!isDragExtend || !this._pointingRef) {
   const selStart = inp.selectionStart ?? val.length;
   const selEnd = inp.selectionEnd ?? selStart;
   const refStr = cellKey(col, row);
   const nextVal = `${val.slice(0, selStart)}${refStr}${val.slice(selEnd)}`;
   inp.value = nextVal;
   const caret = selStart + refStr.length;
   inp.focus();
   inp.setSelectionRange?.(caret, caret);
   this._pointingRef = {anchorCol: col, anchorRow: row, start: selStart, end: caret, inputEl: inp};
  } else {
   const c1 = Math.min(this._pointingRef.anchorCol, col);
   const c2 = Math.max(this._pointingRef.anchorCol, col);
   const r1 = Math.min(this._pointingRef.anchorRow, row);
   const r2 = Math.max(this._pointingRef.anchorRow, row);
   const refStr = c1 === c2 && r1 === r2 ? cellKey(c1, r1) : `${cellKey(c1, r1)}:${cellKey(c2, r2)}`;
   const nextVal = `${val.slice(0, this._pointingRef.start)}${refStr}${val.slice(this._pointingRef.end)}`;
   inp.value = nextVal;
   const caret = this._pointingRef.start + refStr.length;
   this._pointingRef.end = caret;
   inp.focus();
   inp.setSelectionRange?.(caret, caret);
  }
  if (inp.classList.contains('a-cell-editor')) this.editingDraft = inp.value;
  this.updateFormulaAssist(inp, inp.classList.contains('a-cell-editor') ? 'cell' : 'fx');
  return true;
 }

 updateFormulaAssist(inputEl, target = 'fx') {
  const sheet = this.activeSheet();
  if (!sheet || !inputEl) return;
  const val = String(inputEl.value || '');
  const targetKey = this.editingKey || cellKey(this.activeCell.col, this.activeCell.row);

  // 0. /-snabbkommandopalett (tangentbordsförst utan knappbrus)
  const slash = matchSlashCommands(val);
  if (slash && slash.items.length) {
   const previewEl = this.shell?.querySelector('[data-fx-preview]');
   if (previewEl) {
    previewEl.hidden = true;
    previewEl.textContent = '';
   }
   this.applyFormulaRefHighlights('');
   const prevIdx = this.acState?.mode === 'slash' ? this.acState.index || 0 : 0;
   this.acState = {
    mode: 'slash',
    target,
    inputEl,
    index: Math.min(prevIdx, slash.items.length - 1),
    query: slash.query,
    arg: slash.arg,
    items: slash.items
   };
   this.renderAutocompletePopup(inputEl);
   return;
  }

  // 1. Live förhandsgranskning av formelvärde
  const previewEl = this.shell?.querySelector('[data-fx-preview]');
  if (previewEl) {
   const prev = val.startsWith('=') ? previewFormulaResult(this.workingDoc(), sheet.id, targetKey, val) : null;
   if (prev) {
    previewEl.hidden = false;
    previewEl.classList.toggle('is-err', Boolean(prev.error));
    previewEl.textContent = prev.error ? prev.error : `= ${prev.display || prev.value}`;
   } else {
    previewEl.hidden = true;
    previewEl.textContent = '';
   }
  }

  // 2. Färgmarkera refererade celler på bladet
  this.applyFormulaRefHighlights(val);

  // 3. Autocomplete-förslag
  const cursor = inputEl.selectionStart ?? val.length;
  const match = matchFormulaAutocomplete(val, cursor, this.activeNamedRanges());
  if (match && match.items.length) {
   const prevIdx = this.acState?.mode !== 'slash' ? this.acState?.index || 0 : 0;
   this.acState = {
    mode: 'formula',
    target,
    inputEl,
    index: Math.min(prevIdx, match.items.length - 1),
    ...match
   };
   this.renderAutocompletePopup(inputEl);
  } else {
   this.acState = null;
   this.renderAutocompletePopup(null);
  }
 }

 renderAutocompletePopup(anchorInput) {
  const host = this.shell?.querySelector('[data-ac-host]');
  if (!host) return;
  if (!anchorInput || !this.acState?.items?.length) {
   host.innerHTML = '';
   return;
  }
  const rect = anchorInput.getBoundingClientRect();
  const left = Math.max(8, Math.min((globalThis.innerWidth || 1000) - 392, rect.left));
  const top = Math.min((globalThis.innerHeight || 700) - 270, rect.bottom + 4);
  const isSlash = this.acState.mode === 'slash';
  const rows = isSlash
   ? `<div class="a-ac-slash-head">Snabbkommandon (↑↓ + ↵)</div>` +
     this.acState.items
      .slice(0, 10)
      .map(
       (it, idx) => `<button type="button" class="a-ac-item is-slash${idx === this.acState.index ? ' on' : ''}" data-ac-idx="${idx}">
        <span class="a-ac-slash-ico">${escHtml(it.icon || '⚡')}</span>
        <span class="a-ac-name">${escHtml(it.trigger)}</span>
        <span class="a-ac-syntax">${escHtml(it.syntax)}</span>
        <span class="a-ac-kind">${escHtml(it.category)}</span>
        <span class="a-ac-desc">${escHtml(it.desc)}</span>
       </button>`
      )
      .join('')
   : this.acState.items
      .map(
       (it, idx) => `<button type="button" class="a-ac-item${idx === this.acState.index ? ' on' : ''}" data-ac-idx="${idx}">
        <span class="a-ac-name">${escHtml(it.name)}</span>
        <span class="a-ac-syntax">${escHtml(it.syntax)}</span>
        <span class="a-ac-kind">${it.kind === 'range' ? 'Område' : 'Formel'}</span>
        <span class="a-ac-desc">${escHtml(it.desc)}</span>
       </button>`
      )
      .join('');
  host.innerHTML = `<div class="a-ac-pop" role="listbox" aria-label="${isSlash ? 'Snabbkommandon' : 'Formelförslag'}" style="left:${Math.round(left)}px;top:${Math.round(top)}px">${rows}</div>`;
  host.querySelectorAll('[data-ac-idx]').forEach(btn => {
   btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    this.acceptAutocompleteItem(this.acState?.inputEl, Number(btn.dataset.acIdx));
   });
  });
 }

 executeSlashCommand(commandOrId, arg = '') {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc) return false;
  const compiled = compileSlashCommand(this.doc, commandOrId, {
   sheetId: sheet.id,
   col: this.activeCell.col,
   row: this.activeCell.row,
   arg
  });
  this.acState = null;
  this._pointingRef = null;
  this.renderAutocompletePopup(null);
  this.editingKey = null;
  this.editingDraft = '';

  if (!compiled?.ok) {
   this.render();
   return false;
  }

  for (const op of compiled.ops || []) {
   this.sendOp(op);
  }
  if (!compiled.ops?.length) this.render();
  if (compiled.toast) this.showToast(compiled.toast);

  const activeKey = compiled.key;
  if (compiled.uiAction === 'open-finder') {
   this.openFinder();
  } else if (compiled.uiAction === 'open-rules') {
   this.colorPopOpen = true;
   this.themePopOpen = false;
   this.sendPopOpen = false;
   this.freezePopOpen = false;
   this.scenarioPopOpen = false;
   this.render();
  } else if (compiled.uiAction === 'open-send') {
   this.sendPopOpen = true;
   this.themePopOpen = false;
   this.colorPopOpen = false;
   this.freezePopOpen = false;
   this.scenarioPopOpen = false;
   this.render();
  } else if (compiled.uiAction === 'start-whatif') {
   this.startWhatIfSlider(activeKey);
  } else if (compiled.uiAction === 'start-goalseek') {
   this.startGoalSeek(activeKey, {initialTarget: compiled.uiPayload?.targetValue || ''});
  } else if (compiled.uiAction === 'add-widget') {
   this.addWidgetFromActiveCell();
  } else if (compiled.uiAction === 'open-scenarios') {
   this.scenarioPopOpen = true;
   this.render();
  } else if (compiled.uiAction === 'send-board') {
   void this.sendSelectionTo('whiteboard');
  } else if (compiled.uiAction === 'send-deck') {
   void this.sendSelectionTo('deck');
  } else if (compiled.uiAction === 'send-notes') {
   void this.sendSelectionTo('notes');
  } else if (compiled.uiAction === 'focus-edit' || compiled.uiAction === 'insert-formula') {
   this.startInlineEdit(activeKey, compiled.insertText || '');
   return true;
  }

  this.shell?.focus({preventScroll: true});
  return true;
 }

 acceptAutocompleteItem(inputEl, idx = null) {
  if (!this.acState?.items?.length || !inputEl) return false;
  const pickIdx = idx !== null ? idx : this.acState.index || 0;
  const item = this.acState.items[pickIdx];
  if (!item) return false;
  if (this.acState.mode === 'slash') {
   return this.executeSlashCommand(item, this.acState.arg || '');
  }
  const val = String(inputEl.value || '');
  const before = val.slice(0, this.acState.tokenStart);
  const after = val.slice(this.acState.tokenEnd);
  const needsClose = item.insertText.endsWith('(') && !after.startsWith(')');
  const insertion = needsClose ? `${item.insertText})` : item.insertText;
  inputEl.value = `${before}${insertion}${after}`;
  const caret = before.length + item.insertText.length;
  if (inputEl.classList.contains('a-cell-editor')) this.editingDraft = inputEl.value;
  this.acState = null;
  this._pointingRef = null;
  this.renderAutocompletePopup(null);
  inputEl.focus();
  inputEl.setSelectionRange?.(caret, caret);
  this.updateFormulaAssist(inputEl, inputEl.classList.contains('a-cell-editor') ? 'cell' : 'fx');
  return true;
 }

 applyFormulaRefHighlights(formula) {
  if (!this.shell) return;
  this.shell.querySelectorAll('.a-cell[data-ref-color]').forEach(td => delete td.dataset.refColor);
  const sheet = this.activeSheet();
  if (!sheet || !String(formula || '').startsWith('=')) return;
  const tokens = extractFormulaRefTokens(formula);
  for (const tok of tokens) {
   const parsed = parseRangeRef(tok.ref, sheet.name);
   if (!parsed) continue;
   if (parsed.sheetName && parsed.sheetName.toLowerCase() !== sheet.name.toLowerCase()) continue;
   for (let r = parsed.start.row; r <= parsed.end.row; r++) {
    for (let c = parsed.start.col; c <= parsed.end.col; c++) {
     const td = this.shell.querySelector(`.a-cell[data-key="${cellKey(c, r)}"]`);
     if (td) td.dataset.refColor = String(tok.colorIdx);
    }
   }
  }
 }

 startWhatIfSlider(targetKey = null) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const key = targetKey || cellKey(this.activeCell.col, this.activeCell.row);
  const raw = sheet.cells?.[key]?.raw ?? '';
  if (raw.startsWith('=')) {
   this.showToast('Välj ett invärde (inte en formel) för Vad-händer-om-reglaget.');
   return;
  }
  const baseEval = this.evaluatedSheet(sheet.id).cells || {};
  const rec = baseEval[key];
  const parsed = typeof rec?.numeric === 'number' ? rec.numeric : parseNumericInput(raw)?.numeric;
  if (parsed === undefined || !Number.isFinite(parsed)) {
   this.showToast('Välj en cell med ett tal för Vad-händer-om-reglaget.');
   return;
  }
  const span = parsed === 0 ? 100 : Math.max(10, Math.abs(parsed));
  const min = parsed >= 0 ? 0 : Math.round(parsed - span);
  const max = Math.round(Math.max(parsed + span, parsed * 2, 10));
  const step = span >= 1000 ? 10 : span >= 50 ? 1 : 0.5;
  const colHdr = sheet.cells?.[cellKey(parseCellKey(key)?.col || 0, 0)]?.raw || '';
  const rowLbl = sheet.cells?.[cellKey(0, parseCellKey(key)?.row || 0)]?.raw || '';
  const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || key;
  this.whatIf = {
   sheetId: sheet.id,
   key,
   label,
   originalRaw: raw,
   originalNum: parsed,
   currentNum: parsed,
   min,
   max,
   step,
   baseEval
  };
  this.whatIfPreviewDoc = null;
  this.render();
 }

 updateWhatIfValue(val) {
  if (!this.whatIf || !this.doc) return;
  const num = Number(val);
  if (!Number.isFinite(num)) return;
  this.whatIf.currentNum = num;
  const {sheetId, key} = this.whatIf;
  const sheet = this.doc.sheets?.[sheetId];
  if (!sheet) return;
  this.whatIfPreviewDoc = {
   ...this.doc,
   sheets: {
    ...this.doc.sheets,
    [sheetId]: {
     ...sheet,
     columns: sheet.columns,
     cells: {
      ...(sheet.cells || {}),
      [key]: {...(sheet.cells?.[key] || {}), raw: String(num)}
     }
    }
   }
  };
  this._evalDocRef = null;
  this.refreshWhatIfGrid();
 }

 refreshWhatIfGrid() {
  if (!this.shell || !this.whatIf) return;
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(this.whatIf.sheetId).cells || {};
  const labelEl = this.shell.querySelector('[data-whatif-val]');
  if (labelEl) {
   const diff = Math.round((this.whatIf.currentNum - this.whatIf.originalNum) * 100) / 100;
   const sign = diff > 0 ? '+' : '';
   labelEl.textContent = `${this.whatIf.currentNum} (${sign}${diff})`;
  }
  const rangeInp = this.shell.querySelector('[data-whatif-range]');
  if (rangeInp && Number(rangeInp.value) !== this.whatIf.currentNum) rangeInp.value = String(this.whatIf.currentNum);

  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   const k = td.dataset.key;
   const colIdx = Number(td.dataset.col);
   const rowIdx = Number(td.dataset.row);
   const rec = evalCells[k];
   const baseRec = this.whatIf.baseEval[k];
   delete td.dataset.whatifDelta;
   const inner = this.renderCellInner(sheet, colIdx, rowIdx, k, evalCells, this.activeThemeId());
   let badge = '';
   if (k !== this.whatIf.key && typeof rec?.numeric === 'number' && typeof baseRec?.numeric === 'number') {
    const delta = rec.numeric - baseRec.numeric;
    if (Math.abs(delta) > 1e-6) {
     td.dataset.whatifDelta = delta > 0 ? 'up' : 'down';
     const fmtD = new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 1}).format(Math.abs(delta)).replace(/\u00a0/g, ' ');
     badge = `<span class="a-whatif-badge">${delta > 0 ? '+' : '−'}${fmtD}</span>`;
    }
   }
   td.innerHTML = `${inner}${badge}`;
  }
 }

 commitWhatIf() {
  if (!this.whatIf) return;
  const {sheetId, key, currentNum} = this.whatIf;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this._evalDocRef = null;
  this.sendOp({type: 'cell:set', sheetId, key, raw: String(currentNum)});
  this.showToast(`Sparade simulerat värde ${currentNum} i ${key}`);
 }

 cancelWhatIf() {
  if (!this.whatIf) return;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this._evalDocRef = null;
  this.render();
 }

 startGoalSeek(key = null, {initialTarget = ''} = {}) {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc || !canEditArk(this.doc, this.me)) return;
  const tKey = parseCellKey(key)?.key || cellKey(this.activeCell.col, this.activeCell.row);
  const raw = String(sheet.cells?.[tKey]?.raw ?? '');
  if (!raw.startsWith('=')) {
   this.showToast('Välj en formelcell (=…) för att köra Målsök.');
   return;
  }
  const lineage = traceCellLineage(this.doc, sheet.id, tKey);
  const evalRec = this.evaluatedSheet(sheet.id).cells?.[tKey];
  const parsedT = parseCellKey(tKey);
  const colType = parsedT ? sheet.columns?.[String(parsedT.col)]?.type || 'text' : 'text';
  const rowLbl = parsedT ? sheet.cells?.[cellKey(0, parsedT.row)]?.raw || '' : '';
  const colHdr = parsedT ? sheet.cells?.[cellKey(parsedT.col, 0)]?.raw || sheet.columns?.[String(parsedT.col)]?.title || '' : '';
  const label = [rowLbl, colHdr].filter(Boolean).join(' · ') || tKey;
  this.whatIf = null;
  this.whatIfPreviewDoc = null;
  this.goalSeek = {
   sheetId: sheet.id,
   targetKey: tKey,
   targetColType: colType,
   label,
   currentDisplay: evalRec?.display ?? '',
   targetValueInput: String(initialTarget || '').trim(),
   byKey: lineage.inputCandidates[0]?.key || '',
   candidates: lineage.inputCandidates,
   customByMode: lineage.inputCandidates.length === 0,
   result: null
  };
  this.goalSeekPreviewDoc = null;
  if (this.goalSeek.targetValueInput && this.goalSeek.byKey) {
   this.recomputeGoalSeekPreview({skipDomSync: true});
  }
  this.render();
  requestAnimationFrame(() => {
   const inp = this.shell?.querySelector('[data-gs-target]');
   inp?.focus?.();
   inp?.select?.();
  });
 }

 normalizeGoalTargetValue(rawInput, colType) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return '';
  if (colType === 'percent' && !trimmed.includes('%')) {
   const p = parseNumericInput(trimmed);
   if (p && p.kind === 'number' && Math.abs(p.numeric) > 1) {
    return `${trimmed}%`;
   }
  }
  return trimmed;
 }

 formatGoalNum(val) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return String(val ?? '');
  return new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 4}).format(val).replace(/\u00a0/g, ' ');
 }

 recomputeGoalSeekPreview({skipDomSync = false} = {}) {
  if (!this.goalSeek || !this.doc) return;
  const {sheetId, targetKey, targetColType, targetValueInput, byKey} = this.goalSeek;
  const effectiveTarget = this.normalizeGoalTargetValue(targetValueInput, targetColType);
  if (!effectiveTarget || !String(byKey || '').trim()) {
   this.goalSeek.result = null;
  } else {
   this.goalSeek.result = solveGoalSeek(this.doc, {sheetId, targetKey, targetValue: effectiveTarget, byKey});
  }
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  if (!skipDomSync) {
   this.syncGoalSeekHighlights();
   this.refreshGoalSeekBanner();
  }
 }

 syncGoalSeekHighlights() {
  if (!this.shell) return;
  for (const td of this.shell.querySelectorAll('.a-cell[data-gs-role]')) {
   delete td.dataset.gsRole;
  }
  if (!this.goalSeek) return;
  const tKey = parseCellKey(this.goalSeek.targetKey)?.key;
  const bKey = parseCellKey(this.goalSeek.byKey)?.key;
  if (tKey) {
   const tTd = this.shell.querySelector(`.a-cell[data-key="${tKey}"]`);
   if (tTd) tTd.dataset.gsRole = 'target';
  }
  if (bKey && bKey !== tKey) {
   const bTd = this.shell.querySelector(`.a-cell[data-key="${bKey}"]`);
   if (bTd) bTd.dataset.gsRole = 'by';
  }
 }

 goalSeekPreviewText() {
  if (!this.goalSeek) return '';
  const {result, candidates, byKey, targetKey, targetColType, targetValueInput} = this.goalSeek;
  if (!String(targetValueInput || '').trim()) {
   if (!candidates?.length && !String(byKey || '').trim()) {
    return `Formeln i ${targetKey} saknar kopplade sifferceller att justera.`;
   }
   return targetColType === 'percent' ? 'Skriv önskat mål (t.ex. 25%)…' : 'Skriv önskat målvärde…';
  }
  if (!result) return 'Välj vilken siffercell som ska justeras…';
  if (!result.ok) return result.error || 'Ingen lösning hittades.';
  const cand = candidates?.find(c => c.key === result.byKey);
  const byLbl = cand ? cand.label : result.byKey;
  return `✓ Sätt ${byLbl}: ${this.formatGoalNum(result.originalInput)} → ${this.formatGoalNum(result.solvedInput)}`;
 }

 refreshGoalSeekBanner() {
  if (!this.shell || !this.goalSeek) return;
  const previewEl = this.shell.querySelector('[data-gs-preview]');
  const commitBtn = this.shell.querySelector('[data-gs-commit]');
  const res = this.goalSeek.result;
  if (previewEl) {
   previewEl.className = `a-gs-preview${res && !res.ok ? ' err' : ''}`;
   previewEl.textContent = this.goalSeekPreviewText();
  }
  if (commitBtn) commitBtn.disabled = !res?.ok;
 }

 commitGoalSeek() {
  if (!this.goalSeek?.result?.ok) return;
  const res = this.goalSeek.result;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  this.sendOp(res.op);
  this.showToast(`Målsök tillämpad: ${res.byKey} = ${this.formatGoalNum(res.solvedInput)} (Ctrl+Z ångrar)`);
 }

 cancelGoalSeek() {
  if (!this.goalSeek) return;
  this.goalSeek = null;
  this.goalSeekPreviewDoc = null;
  this._evalDocRef = null;
  this.render();
 }

 saveScenario(nameRaw, {setBase = false, visibility = 'org'} = {}) {
  if (!this.doc || !canEditArk(this.doc, this.me)) return;
  const name = String(nameRaw || '')
   .trim()
   .slice(0, 60);
  if (!name) {
   this.showToast('Ange ett scenarionamn (t.ex. Bas, Optimistisk eller Kris).');
   return;
  }
  const sheet = this.activeSheet();
  this.scenarioDraftName = '';
  this.sendOp({
   type: 'scenario:save',
   name,
   sheetId: sheet?.id,
   visibility,
   setBase: setBase || name.toLowerCase() === 'bas'
  });
  this.showToast(`Sparade scenario "${name}"`);
 }

 applyScenario(id) {
  if (!this.doc || !canEditArk(this.doc, this.me)) return;
  const sc = this.doc.scenarios?.[id];
  if (!sc) return;
  this.showScenarioDiff = sc.id !== this.doc.baseScenarioId && String(sc.name || '').toLowerCase() !== 'bas';
  this.sendOp({type: 'scenario:apply', id: sc.id});
  this.showToast(`Växlade till scenario "${sc.name}"`);
 }

 addWidgetFromActiveCell(explicitKind = null) {
  const sheet = this.activeSheet();
  if (!sheet || !this.doc || !canEditArk(this.doc, this.me)) return;
  const key = cellKey(this.activeCell.col, this.activeCell.row);
  const cell = sheet.cells?.[key];
  const colMeta = sheet.columns?.[String(this.activeCell.col)] || {};
  const colType = colMeta.type || 'text';
  const evalRec = this.evaluatedSheet(sheet.id).cells?.[key];
  const p = parseCellKey(key);
  const rowLbl = p ? safeStr(sheet.cells?.[cellKey(0, p.row)]?.raw) : '';
  const colLbl = p ? safeStr(sheet.cells?.[cellKey(p.col, 0)]?.raw || colMeta.title) : '';
  const label = cell?.kpiLabel || [rowLbl, colLbl].filter(Boolean).join(' · ') || key;

  let kind = explicitKind;
  if (!kind) {
   if (cell?.raw?.startsWith('=')) kind = 'kpi';
   else if (colType === 'checkbox' || /^(true|false|sant|falskt|ja|nej)$/i.test(safeStr(cell?.raw).trim())) kind = 'toggle';
   else if (typeof evalRec?.numeric === 'number') kind = 'slider';
   else kind = 'kpi';
  }

  if (kind === 'scenario-switch') {
   this.sendOp({
    type: 'widget:upsert',
    id: 'w_scenarios',
    kind: 'scenario-switch',
    title: 'Scenarier',
    visibility: 'org'
   });
   this.scenarioPopOpen = false;
   this.showToast('La till interaktiv scenarieväxlare');
   return;
  }

  const baseNum = typeof evalRec?.numeric === 'number' ? evalRec.numeric : 0;
  const min = baseNum === 0 ? 0 : Math.min(0, Math.round(baseNum * 0.25 * 100) / 100);
  const max = baseNum === 0 ? 100 : Math.max(Math.abs(baseNum) * 2.5, 10);
  const step = Math.abs(baseNum) >= 100 ? Math.max(1, Math.round(Math.abs(baseNum) / 50)) : Math.abs(baseNum) > 0 && Math.abs(baseNum) <= 2 ? 0.05 : 1;

  this.sendOp({
   type: 'widget:upsert',
   kind,
   title: label,
   sheetId: sheet.id,
   cellKey: key,
   ...(kind === 'slider' ? {min, max, step} : {}),
   visibility: 'org'
  });
  this.scenarioPopOpen = false;
  this.showToast(`Skapade ${kind === 'kpi' ? 'KPI-kort' : 'reglage'} för ${label} (${key})`);
 }

 renderScenarioPopoverHtml() {
  if (!this.scenarioPopOpen || !this.doc) return '';
  const scenarios = Object.values(this.doc.scenarios || {});
  const canEdit = canEditArk(this.doc, this.me);
  const presets = ['Bas', 'Optimistisk', 'Kris'];
  const missingPresets = presets.filter(p => !scenarios.some(s => String(s.name || '').toLowerCase() === p.toLowerCase()));

  return `<div class="a-scenario-pop" role="dialog" aria-label="Scenarier & kalkylreglage">
   <div class="a-sc-head">
    <strong>◈ Scenarier &amp; live Δ-diff</strong>
    <button type="button" class="a-btn" data-sc-close aria-label="Stäng">✕</button>
   </div>
   <div class="a-sc-list">
    ${
     scenarios.length
      ? scenarios
         .map(s => {
          const isAct = s.id === this.doc.activeScenarioId;
          const isBase = s.id === this.doc.baseScenarioId;
          const isPub = s.visibility === 'public-approved';
          return `<div class="a-sc-row${isAct ? ' is-active' : ''}">
           <button type="button" class="a-sc-pick" data-sc-apply="${escHtml(s.id)}">
            <span>${escHtml(s.name)}</span>
            ${isBase ? '<span class="a-sc-tag">Bas</span>' : ''}
           </button>
           ${
            canEdit
             ? `<button type="button" class="a-btn" data-sc-vis="${escHtml(s.id)}" title="${isPub ? 'Publik (synlig via QR)' : 'Intern (endast org)'}">${isPub ? '🌐' : '🔒'}</button>
                <button type="button" class="a-btn" data-sc-del="${escHtml(s.id)}" title="Ta bort scenario">×</button>`
             : ''
           }
          </div>`;
         })
         .join('')
      : '<div style="opacity:.7;font-size:11.5px;padding:4px 2px">Spara ett Bas-scenario för att börja simulera grenar utan filkopior.</div>'
    }
   </div>
   ${
    canEdit
     ? `<div class="a-sc-save-row">
      <input type="text" class="a-sc-input" data-sc-name value="${escHtml(this.scenarioDraftName)}" placeholder="Namn på snapshot…">
      <button type="button" class="a-btn primary" data-sc-save>Spara</button>
     </div>
     ${
      missingPresets.length
       ? `<div class="a-sc-presets">${missingPresets
          .map(p => `<button type="button" class="a-fx-chip" data-sc-preset="${escHtml(p)}">+ Spara ${escHtml(p)}</button>`)
          .join('')}</div>`
       : ''
     }`
     : ''
   }
   <div class="a-sc-foot">
    <button type="button" class="a-fx-chip${this.showScenarioDiff ? ' on' : ''}" data-sc-diff-toggle ${this.doc.baseScenarioId ? '' : 'disabled'}>Δ Visa diff mot Bas</button>
    ${
     canEdit
      ? `<button type="button" class="a-fx-chip" data-sc-add-widget>+ Reglage för vald cell</button>
         ${scenarios.length ? '<button type="button" class="a-fx-chip" data-sc-add-switcher>+ Scenarieväljare</button>' : ''}`
      : ''
    }
   </div>
  </div>`;
 }

 renderWidgetCardHtml(w, evalPayload, {canEdit = false, embedMode = false} = {}) {
  const diffCls = w.direction === 'up' ? 'up' : w.direction === 'down' ? 'down' : '';
  const diffHtml = w.diffBadge ? `<span class="a-delta-pill ${diffCls}">${escHtml(w.diffBadge)}</span>` : '';
  const isPub = w.visibility === 'public-approved';
  const adminCtrls =
   !embedMode && canEdit
    ? `<span style="display:inline-flex;gap:3px">
       <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:10.5px" data-w-vis="${escHtml(w.id)}" title="${isPub ? 'Publik (synlig för QR-gäst)' : 'Intern (visibility: org)'}">${isPub ? '🌐' : '🔒'}</button>
       <button type="button" class="a-btn" style="height:20px;padding:0 5px;font-size:11px" data-w-del="${escHtml(w.id)}" title="Ta bort verktyg">×</button>
      </span>`
    : `<span title="${isPub ? 'Publik' : 'Intern'}">${isPub ? '🌐' : '🔒'}</span>`;

  if (w.kind === 'scenario-switch') {
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>◈ ${escHtml(w.title || 'Scenarier')}</span>${adminCtrls}</div>
    <div class="a-widget-seg">
     ${evalPayload.scenarios
      .map(
       s =>
        `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
      )
      .join('')}
    </div>
   </div>`;
  }

  if (w.kind === 'slider') {
   const num = typeof w.numeric === 'number' ? w.numeric : 0;
   const min = Number.isFinite(w.min) ? w.min : 0;
   const max = Number.isFinite(w.max) ? w.max : Math.max(100, num * 2);
   const step = Number.isFinite(w.step) && w.step > 0 ? w.step : 1;
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
    <div class="a-wcard-val"><span data-w-readout="${escHtml(w.id)}">${escHtml(String(w.currentDisplay || num))}</span>${w.unit ? `<span style="font-size:12px;opacity:.7">${escHtml(w.unit)}</span>` : ''}${diffHtml}</div>
    <input type="range" class="a-wcard-range" data-w-slider="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" min="${min}" max="${max}" step="${step}" value="${num}" ${canEdit ? '' : 'disabled'}>
   </div>`;
  }

  if (w.kind === 'toggle') {
   const checked = w.currentValue === true || /^(true|1|sant|ja)$/i.test(String(w.currentRaw || '').trim());
   return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
    <div class="a-wcard-top"><span>${escHtml(w.title)}</span>${adminCtrls}</div>
    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:600;padding:4px 0">
     <input type="checkbox" class="a-chk" data-w-toggle="${escHtml(w.id)}" data-w-sheet="${escHtml(w.sheetId)}" data-w-key="${escHtml(w.cellKey)}" ${checked ? 'checked' : ''} ${canEdit ? '' : 'disabled'}>
     <span>${checked ? 'Aktiv' : 'Av'}</span>
     ${diffHtml}
    </label>
   </div>`;
  }

  return `<div class="a-wcard" data-widget-id="${escHtml(w.id)}">
   <div class="a-wcard-top"><span>★ ${escHtml(w.title)}</span>${adminCtrls}</div>
   <div class="a-wcard-val"><span>${escHtml(String(w.currentDisplay || '—'))}</span>${diffHtml}</div>
  </div>`;
 }

 renderWidgetsStripHtml() {
  if (!this.doc || !Object.keys(this.doc.widgets || {}).length) return '';
  const evalPayload = evaluateArkWidgetsPayload(this.doc, {actor: this.me || {id: 'local', role: 'admin'}});
  if (!evalPayload.widgets.length) return '';
  const canEdit = canEditArk(this.doc, this.me);
  return `<div class="a-widget-strip">${evalPayload.widgets.map(w => this.renderWidgetCardHtml(w, evalPayload, {canEdit, embedMode: false})).join('')}</div>`;
 }

 renderWidgetMode(themeId) {
  const actor = this.me || (this.rt ? {id: 'g:anon', role: 'guest', via: 'name'} : {id: 'local', role: 'admin'});
  const payload = evaluateArkWidgetsPayload(this.doc, {actor});
  const canEdit = canEditArk(this.doc, this.me);
  const guest = isGuestArkActor(actor);

  const hasSwitcher = payload.scenarios.length > 0 && !payload.widgets.some(w => w.kind === 'scenario-switch');
  const cards = payload.widgets.map(w => this.renderWidgetCardHtml(w, payload, {canEdit, embedMode: true})).join('');

  this.shell.innerHTML = `
   ${renderThemeBackdrop(themeId)}
   <div class="a-widget-embed">
    <div class="a-widget-embed-head">
     <strong style="font-size:14px">◈ ${escHtml(payload.title)}</strong>
     <span style="font-size:11px;opacity:.75">${guest ? '🌐 Publikt läge' : '🔒 Org-vy'}</span>
    </div>
    ${
     hasSwitcher
      ? `<div class="a-widget-seg">${payload.scenarios
         .map(
          s =>
           `<button type="button" class="${s.isActive ? 'on' : ''}" data-w-scenario="${escHtml(s.id)}" ${canEdit ? '' : 'disabled'}>${escHtml(s.name)}</button>`
         )
         .join('')}</div>`
      : ''
    }
    ${
     cards
      ? `<div class="a-widget-embed-grid">${cards}</div>`
      : `<div style="opacity:.72;font-size:12.5px;padding:10px 0">${
         payload.scenarios.length
          ? 'Välj scenario ovan för att se live-uppdatering i modellen.'
          : guest
            ? '🔒 Endast publikt godkända kalkylreglage visas här.'
            : 'Öppna ◈ Scenarier i Ark för att fästa interaktiva reglage eller KPI-kort här.'
        }</div>`
    }
   </div>
  `;
  this.wireScenarioAndWidgetEvents();
 }

 wireScenarioAndWidgetEvents() {
  const s = this.shell;
  if (!s) return;
  s.querySelector('.a-scenario-pop')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelector('[data-action="scenario-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.scenarioPopOpen;
   this.closeAllPopovers();
   this.scenarioPopOpen = next;
   this.render();
  });
  s.querySelector('[data-sc-close]')?.addEventListener('click', () => {
   this.scenarioPopOpen = false;
   this.render();
  });
  const scInp = s.querySelector('[data-sc-name]');
  scInp?.addEventListener('input', () => {
   this.scenarioDraftName = scInp.value;
  });
  scInp?.addEventListener('keydown', e => {
   e.stopPropagation();
   if (e.key === 'Enter') {
    e.preventDefault();
    this.saveScenario(scInp.value);
   }
  });
  s.querySelector('[data-sc-save]')?.addEventListener('click', () => this.saveScenario(scInp?.value || this.scenarioDraftName));
  s.querySelectorAll('[data-sc-preset]').forEach(btn => {
   btn.addEventListener('click', () => this.saveScenario(btn.dataset.scPreset, {setBase: btn.dataset.scPreset === 'Bas'}));
  });
  s.querySelectorAll('[data-sc-apply]').forEach(btn => {
   btn.addEventListener('click', () => this.applyScenario(btn.dataset.scApply));
  });
  s.querySelectorAll('[data-sc-vis]').forEach(btn => {
   btn.addEventListener('click', () => {
    const sc = this.doc?.scenarios?.[btn.dataset.scVis];
    if (!sc) return;
    const nextVis = sc.visibility === 'public-approved' ? 'org' : 'public-approved';
    this.sendOp({type: 'scenario:save', id: sc.id, name: sc.name, description: sc.description, sheetValues: sc.sheetValues, visibility: nextVis});
   });
  });
  s.querySelectorAll('[data-sc-del]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'scenario:delete', id: btn.dataset.scDel}));
  });
  s.querySelector('[data-sc-diff-toggle]')?.addEventListener('click', () => {
   this.showScenarioDiff = !this.showScenarioDiff;
   this.render();
  });
  s.querySelector('[data-sc-add-widget]')?.addEventListener('click', () => this.addWidgetFromActiveCell());
  s.querySelector('[data-sc-add-switcher]')?.addEventListener('click', () => this.addWidgetFromActiveCell('scenario-switch'));

  s.querySelectorAll('[data-w-scenario]').forEach(btn => {
   btn.addEventListener('click', () => this.applyScenario(btn.dataset.wScenario));
  });
  s.querySelectorAll('[data-w-slider]').forEach(inp => {
   inp.addEventListener('input', () => {
    const readout = s.querySelector(`[data-w-readout="${inp.dataset.wSlider}"]`);
    if (readout) readout.textContent = inp.value;
   });
   inp.addEventListener('change', () => {
    this.sendOp({type: 'cell:set', sheetId: inp.dataset.wSheet, key: inp.dataset.wKey, raw: String(inp.value)});
   });
  });
  s.querySelectorAll('[data-w-toggle]').forEach(chk => {
   chk.addEventListener('change', () => {
    this.sendOp({type: 'cell:set', sheetId: chk.dataset.wSheet, key: chk.dataset.wKey, raw: chk.checked ? 'true' : 'false'});
   });
  });
  s.querySelectorAll('[data-w-vis]').forEach(btn => {
   btn.addEventListener('click', () => {
    const w = this.doc?.widgets?.[btn.dataset.wVis];
    if (!w) return;
    this.sendOp({type: 'widget:upsert', ...w, visibility: w.visibility === 'public-approved' ? 'org' : 'public-approved'});
   });
  });
  s.querySelectorAll('[data-w-del]').forEach(btn => {
   btn.addEventListener('click', () => this.sendOp({type: 'widget:delete', id: btn.dataset.wDel}));
  });
 }

 toggleXray() {
  this.xrayPinned = !this.xrayPinned;
  this.renderXrayOverlay();
 }

 async fetchExternalUsages() {
  if (!this.roomId || Date.now() - this._whereUsedFetchedAt < 10_000) return;
  this._whereUsedFetchedAt = Date.now();
  try {
   const headers = {};
   const tkt = this.getAttribute('ticket') || '';
   const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
   if (tkt) headers.authorization = `Bearer ${tkt}`;
   if (adm) headers['x-admin-key'] = adm;
   const res = await fetch(`${this.server}/api/graph/where-used?ref=${encodeURIComponent(this.roomId)}`, {headers});
   if (!res.ok) return;
   const data = await res.json();
   this.externalUsages = Array.isArray(data.usages) ? data.usages : [];
   if (this.xrayPinned || this.xrayAltHeld) this.renderXrayOverlay();
  } catch {
   // Ignorera nätverksfel
  }
 }

 renderXrayOverlay() {
  if (!this.shell) return;
  const active = Boolean(this.xrayPinned || this.xrayAltHeld);
  this.shell.classList.toggle('is-xray', active);
  const badgeBtn = this.shell.querySelector('[data-action="toggle-xray"]');
  if (badgeBtn) {
   badgeBtn.classList.toggle('on', active);
   badgeBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }

  for (const td of this.shell.querySelectorAll('.a-cell[data-xray-role]')) {
   delete td.dataset.xrayRole;
  }
  for (const el of this.shell.querySelectorAll('.a-xray-badge')) el.remove();
  const svg = this.shell.querySelector('.a-xray-svg');
  if (svg) svg.innerHTML = '';

  const sheet = this.activeSheet();
  if (!active || !sheet) return;
  void this.fetchExternalUsages();

  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const lineage = traceCellLineage(this.workingDoc(), sheet.id, activeKey);
  const preSet = new Set(lineage.directPrecedents);
  const depSet = new Set(lineage.directDependents);

  for (const td of this.shell.querySelectorAll('.a-cell[data-key]')) {
   const k = td.dataset.key;
   if (k === activeKey) td.dataset.xrayRole = 'active';
   else if (preSet.has(k)) td.dataset.xrayRole = 'precedent';
   else if (depSet.has(k)) td.dataset.xrayRole = 'dependent';

   const raw = String(sheet.cells?.[k]?.raw || '');
   if (raw.startsWith('=') && (k === activeKey || preSet.has(k) || depSet.has(k))) {
    const tag = document.createElement('span');
    tag.className = 'a-xray-badge';
    tag.textContent = raw;
    td.append(tag);
   }
   const extHits = getExternalUsageBadges(this.workingDoc(), sheet.id, k, this.externalUsages);
   if (extHits.length && k === activeKey) {
    const extTag = document.createElement('span');
    extTag.className = 'a-xray-badge';
    extTag.style.bottom = '2px';
    extTag.style.top = 'auto';
    extTag.textContent = `↗ ${extHits.length} extern${extHits.length > 1 ? 'a' : ''} (${extHits[0].title})`;
    td.append(extTag);
   }
  }

  const table = this.shell.querySelector('.a-table');
  if (!svg || !table) return;
  const tableRect = table.getBoundingClientRect();
  if (!tableRect.width || !tableRect.height) return;
  svg.setAttribute('width', String(Math.ceil(tableRect.width)));
  svg.setAttribute('height', String(Math.ceil(tableRect.height)));
  svg.style.width = `${Math.ceil(tableRect.width)}px`;
  svg.style.height = `${Math.ceil(tableRect.height)}px`;

  const centerOf = k => {
   const td = this.shell.querySelector(`.a-cell[data-key="${k}"]`);
   if (!td) return null;
   const r = td.getBoundingClientRect();
   return {x: r.left - tableRect.left + r.width / 2, y: r.top - tableRect.top + r.height / 2};
  };

  const parts = [
   `<defs>
    <marker id="ax-pre" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/></marker>
    <marker id="ax-dep" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#a855f7"/></marker>
   </defs>`
  ];
  for (const edge of lineage.edges) {
   const p1 = centerOf(edge.from);
   const p2 = centerOf(edge.to);
   if (!p1 || !p2) continue;
   const mx = (p1.x + p2.x) / 2;
   const my = Math.min(p1.y, p2.y) - Math.max(18, Math.abs(p2.x - p1.x) * 0.14);
   const isPre = edge.kind === 'precedent';
   parts.push(
    `<path d="M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}" fill="none" stroke="${isPre ? '#38bdf8' : '#a855f7'}" stroke-width="2" stroke-opacity="0.88" marker-end="url(#${isPre ? 'ax-pre' : 'ax-dep'})"/>`
   );
  }
  svg.innerHTML = parts.join('');
 }

 pasteExternalTextAtSelection(text) {
  const sheet = this.activeSheet();
  if (!sheet || !canEditArk(this.doc, this.me)) return;
  const raw = String(text ?? '');
  let matrix = [];

  if (raw.includes('\t')) {
   matrix = raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n$/, '')
    .split('\n')
    .map(line => line.split('\t'));
  } else {
   const parsed = parseAnyDataToTable(raw);
   if (parsed?.headers?.length) {
    const looksGeneric = parsed.headers.length === 1 && parsed.headers[0] === 'Kolumn 1' && parsed.rows.length === 0;
    if (!looksGeneric) {
     matrix = [parsed.headers, ...parsed.rows];
    }
   }
   if (matrix.length === 0) {
    matrix = raw
     .replace(/\r\n/g, '\n')
     .split('\n')
     .map(l => [l]);
   }
  }

  const changes = [];
  matrix.forEach((row, ri) => {
   row.forEach((val, ci) => {
    changes.push({key: cellKey(this.activeCell.col + ci, this.activeCell.row + ri), raw: safeStr(val)});
   });
  });
  if (changes.length) {
   this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
   this.showToast(`Klistrade in ${changes.length} celler`);
  }
 }

 applyFillDrag() {
  const sheet = this.activeSheet();
  if (!sheet || !this.fillEnd || !canEditArk(this.doc, this.me)) return;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const fc = this.fillEnd.col;
  const fr = this.fillEnd.row;
  const changes = [];

  if (fr > r2) {
   for (let r = r2 + 1; r <= fr; r++) {
    const srcRow = r1 + ((r - r1) % (r2 - r1 + 1));
    const dRow = r - srcRow;
    for (let c = c1; c <= c2; c++) {
     const srcRaw = sheet.cells?.[cellKey(c, srcRow)]?.raw ?? '';
     let nextRaw = srcRaw;
     if (srcRaw.startsWith('=')) {
      nextRaw = shiftFormulaReferences(srcRaw, 0, dRow);
     } else if (r2 === r1) {
      const p = parseNumericInput(srcRaw);
      if (p && p.kind === 'number' && r1 > 0) {
       // Om ovanstående cell är också ett rent tal, fortsätt stegningen; annars kopiera
       const prevRaw = sheet.cells?.[cellKey(c, srcRow - 1)]?.raw;
       const pPrev = prevRaw !== undefined ? parseNumericInput(prevRaw) : null;
       if (pPrev && pPrev.kind === 'number') {
        const step = p.numeric - pPrev.numeric;
        nextRaw = String(p.numeric + step * (r - r2));
       }
      }
     }
     changes.push({key: cellKey(c, r), raw: nextRaw});
    }
   }
  } else if (fc > c2) {
   for (let c = c2 + 1; c <= fc; c++) {
    const srcCol = c1 + ((c - c1) % (c2 - c1 + 1));
    const dCol = c - srcCol;
    for (let r = r1; r <= r2; r++) {
     const srcRaw = sheet.cells?.[cellKey(srcCol, r)]?.raw ?? '';
     const nextRaw = srcRaw.startsWith('=') ? shiftFormulaReferences(srcRaw, dCol, 0) : srcRaw;
     changes.push({key: cellKey(c, r), raw: nextRaw});
    }
   }
  }

  if (changes.length) {
   this.sendOp({type: 'cell:batch', sheetId: sheet.id, changes});
   this.selFocus = {col: Math.max(c2, fc), row: Math.max(r2, fr)};
   this.updateSelectionVisuals();
  }
 }

 clearFreezeDragGuide() {
  this.shell?.querySelectorAll('.a-freeze-guide-h, .a-freeze-guide-v, .a-freeze-drag-pill').forEach(el => el.remove());
  this.shell?.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
 }

 updateFreezeDragGuide(e) {
  if (!this.dragFreeze || !this.shell) return;
  const wrap = this.shell.querySelector('.a-grid-wrap');
  const table = this.shell.querySelector('.a-table');
  if (!wrap || !table) return;
  const tRect = table.getBoundingClientRect();
  this.clearFreezeDragGuide();

  const pill = document.createElement('div');
  pill.className = 'a-freeze-drag-pill';
  pill.style.left = `${Math.round(e.clientX + 12)}px`;
  pill.style.top = `${Math.round(e.clientY + 12)}px`;

  if (this.dragFreeze.axis === 'row') {
   const relY = e.clientY - tRect.top;
   const targetRows = Math.max(0, Math.min(10, Math.round((relY - 28) / 29)));
   this.dragFreeze.target = targetRows;
   const guide = document.createElement('div');
   guide.className = 'a-freeze-guide-h';
   guide.style.top = `${28 + targetRows * 29}px`;
   wrap.append(guide);
   pill.textContent = targetRows > 0 ? `❄️ Frys ${targetRows} ${targetRows === 1 ? 'rad' : 'rader'}` : '❄️ Lås upp frysta rader';
  } else {
   const relX = e.clientX - tRect.left;
   const stops = this.dragFreeze.colLeft || [44];
   const maxCols = Math.min(5, stops.length - 1);
   let bestIdx = 0;
   let bestDist = Infinity;
   for (let i = 0; i <= maxCols; i++) {
    const d = Math.abs(relX - stops[i]);
    if (d < bestDist) {
     bestDist = d;
     bestIdx = i;
    }
   }
   this.dragFreeze.target = bestIdx;
   const guide = document.createElement('div');
   guide.className = 'a-freeze-guide-v';
   guide.style.left = `${stops[bestIdx]}px`;
   wrap.append(guide);
   pill.textContent = bestIdx > 0 ? `❄️ Frys ${bestIdx} ${bestIdx === 1 ? 'kolumn' : 'kolumner'}` : '❄️ Lås upp frysta kolumner';
  }
  this.shell.append(pill);
 }

 handleGlobalPointerMove(e) {
  if (this.dragFreeze) {
   this.updateFreezeDragGuide(e);
   return;
  }
  if (!this.isDraggingSel && !this.isDraggingFill && !this.isDraggingPointRef) return;
  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const td = path.find(el => el instanceof Element && el.classList?.contains('a-cell'));
  if (!td) return;
  const col = Number(td.dataset.col);
  const row = Number(td.dataset.row);
  if (!Number.isInteger(col) || !Number.isInteger(row)) return;
  if (this.isDraggingPointRef) {
   this.insertOrUpdateFormulaRef(col, row, true);
  } else if (this.isDraggingSel) {
   this.selFocus = {col, row};
   this.updateSelectionVisuals();
  } else if (this.isDraggingFill) {
   this.fillEnd = {col, row};
  }
 }

 handleGlobalPointerUp() {
  if (this.dragFreeze) {
   const df = this.dragFreeze;
   this.dragFreeze = null;
   this.clearFreezeDragGuide();
   const sheet = this.activeSheet();
   if (sheet) {
    if (df.axis === 'row' && df.target !== (sheet.frozenRows || 0)) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: df.target});
     this.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
    } else if (df.axis === 'col' && df.target !== (sheet.frozenCols || 0)) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: df.target});
     this.showToast(df.target > 0 ? `Fryst ${df.target} ${df.target === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
    }
   }
  }
  if (this.isDraggingPointRef) {
   this.isDraggingPointRef = false;
  }
  if (this.isDraggingSel) {
   this.isDraggingSel = false;
   this.broadcastCursor();
  }
  if (this.isDraggingFill) {
   this.isDraggingFill = false;
   this.applyFillDrag();
   this.fillEnd = null;
  }
 }

 openSearch() {
  this._searchCtrl?.open();
 }

 getSearchPeople() {
  const map = new Map();
  const sheet = this.activeSheet();
  if (sheet) {
   for (const [colIdx, colMeta] of Object.entries(sheet.columns || {})) {
    if (colMeta?.type !== 'person') continue;
    for (let r = 1; r < sheet.rowCount; r++) {
     const name = safeStr(sheet.cells?.[cellKey(Number(colIdx), r)]?.raw).trim();
     if (name) map.set(name, name);
    }
   }
  }
  for (const peer of this.rt?.peers?.values?.() || []) {
   if (peer?.name) map.set(peer.id || peer.name, peer.name);
  }
  return [...map.entries()].map(([id, name]) => ({id, name}));
 }

 applySearchState() {
  if (!this.shell || !this._searchCtrl) return;
  const active = this._searchCtrl.isActive();
  const f = this._searchCtrl.getState();
  this.shell.dataset.searchActive = active ? 'on' : 'off';
  this.shell.dataset.searchMode = f.mode || 'dim';
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  const matchedEls = [];
  let total = 0;

  for (const tr of this.shell.querySelectorAll('.a-row[data-row]')) {
   const rowIdx = Number(tr.dataset.row);
   let rowHasMatch = false;
   for (const td of tr.querySelectorAll('.a-cell[data-key]')) {
    const key = td.dataset.key;
    const cell = sheet?.cells?.[key];
    const rec = evalCells[key];
    if (!cell && !rec?.display) {
     td.dataset.searchMatch = active ? 'false' : 'true';
     delete td.dataset.searchCurrent;
     continue;
    }
    total++;
    const type = rec?.error ? 'error' : cell?.kpi ? 'kpi' : rec?.isFormula ? 'formula' : typeof rec?.numeric === 'number' ? 'number' : 'text';
    const searchText = [key, cell?.raw, rec?.display, cell?.kpiLabel].filter(Boolean).join(' ');
    const matched = !active || matchesSearchFilter({searchText, type}, f);
    td.dataset.searchMatch = matched ? 'true' : 'false';
    delete td.dataset.searchCurrent;
    if (matched) {
     rowHasMatch = true;
     if (active) matchedEls.push(td);
    }
   }
   tr.dataset.rowMatch = !active || rowHasMatch ? 'true' : 'false';
  }

  this._searchCtrl.setStats(active ? matchedEls.length : 0, total, this._searchCursor);
  if (active && matchedEls.length) {
   const idx = Math.min(this._searchCursor, matchedEls.length - 1);
   matchedEls[idx].dataset.searchCurrent = 'true';
  }
 }

 focusSearchMatch(idx) {
  this._searchCursor = idx;
  this.applySearchState();
  const cur = this.shell?.querySelector('[data-search-current="true"]');
  if (cur) {
   const col = Number(cur.dataset.col);
   const row = Number(cur.dataset.row);
   if (Number.isInteger(col) && Number.isInteger(row)) {
    this.setSelection(col, row, false);
   }
   cur.scrollIntoView?.({behavior: 'smooth', block: 'center', inline: 'center'});
  }
 }

 openFinder() {
  if (!this.root || !this.doc) return;
  openMagicFinder({
   mountEl: this.root,
   targetTool: 'ark',
   apiBase: this.apiBase,
   getSourceDocs: () => {
    const docs = [{tool: 'ark', roomId: this.roomId || this.doc.id, title: this.doc.title, doc: this.doc}];
    this.dispatchEvent(new CustomEvent('studio-query-sources', {bubbles: true, composed: true, detail: {docs}}));
    return docs;
   },
   onInsert: async (prepared, mode) => {
    const sheet = this.activeSheet();
    if (!sheet) return;
    const ops = transferItemsToTargetOps('ark', prepared, {
     targetDoc: this.doc,
     sheetId: sheet.id,
     startCol: this.activeCell.col,
     startRow: this.activeCell.row,
     liveLink: mode === 'live'
    });
    for (const op of ops) this.sendOp(op);
    if (ops.length) this.showToast(`Infogade data i ${sheet.name}!`);
   }
  });
 }

 sendSelectionTo(targetTool) {
  const sheet = this.activeSheet();
  if (!sheet) return;
  const rangeStr = this.selectionRangeRef();
  const bounds = this.selectionBounds();
  const isSingle = bounds.c1 === bounds.c2 && bounds.r1 === bounds.r2;
  const evalCells = this.evaluatedSheet(sheet.id).cells || {};
  const sourceRoomId = this.roomId || this.doc.id;
  let items = [];

  if (isSingle) {
   const k = cellKey(bounds.c1, bounds.r1);
   const cell = sheet.cells?.[k];
   const rec = evalCells[k];
   const colHdr = sheet.cells?.[cellKey(bounds.c1, 0)]?.raw || sheet.columns?.[String(bounds.c1)]?.title || '';
   const rowLbl = sheet.cells?.[cellKey(0, bounds.r1)]?.raw || '';
   const label = cell?.kpiLabel || [rowLbl, colHdr].filter(Boolean).join(' · ') || `${sheet.name} ${k}`;
   items = [
    {
     kind: 'note',
     title: label,
     items: [rec?.display || cell?.raw || ''],
     sourceTool: 'ark',
     sourceRoomId,
     sourceEntityId: `${sheet.id}!${k}`,
     blockKind: 'kpi'
    }
   ];
  } else {
   const tbl = extractArkRangeTable(this.doc, sheet.id, rangeStr);
   items = [
    {
     kind: 'table',
     title: `${this.doc.title} · ${sheet.name} (${rangeStr})`,
     items: tbl.headers,
     rows: tbl.rows,
     sourceTool: 'ark',
     sourceRoomId,
     sourceEntityId: `${sheet.id}!${rangeStr}`,
     blockKind: 'table'
    }
   ];
  }

  this.dispatchEvent(
   new CustomEvent('studio-transfer', {
    bubbles: true,
    composed: true,
    detail: {
     sourceTool: 'ark',
     sourceRoomId,
     targetTool,
     items
    }
   })
  );
  this.modalKind = null;
  this.render();
 }

 updateSelectionVisuals() {
  if (!this.shell) return;
  const {c1, c2, r1, r2} = this.selectionBounds();
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const bottomRightKey = cellKey(c2, r2);

  this.shell.querySelector('.a-addr').textContent = this.selectionRangeRef();
  const fxInp = this.shell.querySelector('.a-fx-input');
  const sheet = this.activeSheet();
  if (fxInp && this.root.activeElement !== fxInp) {
   fxInp.value = sheet?.cells?.[activeKey]?.raw ?? '';
  }

  this.shell.querySelectorAll('.a-col-hdr').forEach(el => {
   const c = Number(el.dataset.colHdr);
   el.classList.toggle('sel', c >= c1 && c <= c2);
  });
  this.shell.querySelectorAll('.a-row-hdr').forEach(el => {
   const r = Number(el.dataset.rowHdr);
   el.classList.toggle('sel', r >= r1 && r <= r2);
  });
  this.shell.querySelectorAll('.a-cell').forEach(td => {
   const c = Number(td.dataset.col);
   const r = Number(td.dataset.row);
   const k = td.dataset.key;
   td.classList.toggle('in-sel', c >= c1 && c <= c2 && r >= r1 && r <= r2);
   td.classList.toggle('is-active', k === activeKey);
   const existingHandle = td.querySelector('.a-fill-handle');
   if (k === bottomRightKey && !this.editingKey) {
    if (!existingHandle) {
     const h = document.createElement('div');
     h.className = 'a-fill-handle';
     h.title = 'Dra för att fylla nedåt eller åt höger';
     h.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      ev.stopPropagation();
      this.isDraggingFill = true;
      this.fillEnd = {col: c2, row: r2};
     });
     td.append(h);
    }
   } else if (existingHandle) {
    existingHandle.remove();
   }
  });

  // Update footer stats
  const statsEl = this.shell.querySelector('[data-ark-stats]');
  if (statsEl) statsEl.innerHTML = this.renderStatsHtml();

  // Sync topbar active-cell controls
  const colTypeSel = this.shell.querySelector('[data-col-type]');
  if (colTypeSel && sheet) {
   colTypeSel.value = sheet.columns?.[String(this.activeCell.col)]?.type || 'text';
  }
  const boldBtn = this.shell.querySelector('[data-action="bold"]');
  if (boldBtn && sheet) {
   boldBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.bold));
  }
  const kpiBtn = this.shell.querySelector('[data-action="kpi"]');
  if (kpiBtn && sheet) {
   kpiBtn.classList.toggle('on', Boolean(sheet.cells?.[activeKey]?.kpi));
  }
  const barBtn = this.shell.querySelector('[data-action="databar"]');
  if (barBtn && sheet) {
   barBtn.classList.toggle('on', Boolean(sheet.columns?.[String(this.activeCell.col)]?.databar));
  }
  const simOrSeekBtn = this.shell.querySelector('[data-sim-or-seek]');
  if (simOrSeekBtn && sheet) {
   const isFormula = Boolean(sheet.cells?.[activeKey]?.raw?.startsWith('='));
   const evalRec = this.evaluatedSheet(sheet.id).cells?.[activeKey];
   const canSim = !isFormula && typeof evalRec?.numeric === 'number';
   if (isFormula) {
    simOrSeekBtn.dataset.action = 'goalseek';
    simOrSeekBtn.disabled = false;
    simOrSeekBtn.textContent = '🎯 Målsök';
    simOrSeekBtn.title = 'Målsök (Goal Seek): räkna baklänges till önskat resultat';
   } else {
    simOrSeekBtn.dataset.action = 'whatif';
    simOrSeekBtn.disabled = !canSim;
    simOrSeekBtn.textContent = '🎚 Simulera';
    simOrSeekBtn.title = 'Live Vad-händer-om-reglage på valt invärde';
   }
  }
  this.renderXrayOverlay();
 }

 renderRemoteCursors() {
  if (!this.shell) return;
  this.shell.querySelectorAll('.a-peer-ring').forEach(el => el.remove());
  const sheet = this.activeSheet();
  if (!sheet) return;
  const now = Date.now();
  for (const [peerId, cur] of this.remoteCursors.entries()) {
   if (now - cur.at > 20_000) {
    this.remoteCursors.delete(peerId);
    continue;
   }
   if (cur.sheetId !== sheet.id) continue;
   const td = this.shell.querySelector(`.a-cell[data-key="${cur.key}"]`);
   if (!td) continue;
   const ring = document.createElement('div');
   ring.className = 'a-peer-ring';
   ring.style.setProperty('--peer-color', cur.color || '#fbbf24');
   ring.innerHTML = `<span class="a-peer-tag">${escHtml(cur.name || 'Deltagare')}</span>`;
   td.append(ring);
  }
 }

 renderStatsHtml() {
  const st = this.computeSelectionStats();
  if (!st.count && !st.numCount) return '<span>Markera rader/celler för snabb Summa, Medel, Min/Max</span>';
  const parts = [
   `<button type="button" class="a-stat-btn" data-quick-fn="ANTAL" title="Klicka för att placera =ANTAL(…)">Antal: <strong>${st.count}</strong></button>`
  ];
  if (st.numCount > 0) {
   const fmt = n => new Intl.NumberFormat('sv-SE', {maximumFractionDigits: 2}).format(n).replace(/\u00a0/g, ' ');
   parts.push(
    `<button type="button" class="a-stat-btn" data-quick-fn="SUMMA" title="Klicka för att se/placera =SUMMA(…)">Summa: <strong>${fmt(st.sum)}</strong></button>`
   );
   if (st.numCount > 1) {
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MEDEL" title="Klicka för att se/placera =MEDEL(…)">Medel: <strong>${fmt(st.avg)}</strong></button>`
    );
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MIN" title="Klicka för att se/placera =MIN(…)">Min: <strong>${fmt(st.min)}</strong></button>`
    );
    parts.push(
     `<button type="button" class="a-stat-btn" data-quick-fn="MAX" title="Klicka för att se/placera =MAX(…)">Max: <strong>${fmt(st.max)}</strong></button>`
    );
   }
  }
  if (this.selectedKeys().length > 1) {
   parts.push(
    `<button type="button" class="a-stat-btn" data-name-selection title="Namnge markerat område för användning med Ark@... i hela sviten">🏷 Namnge område</button>`
   );
  }
  return parts.join('');
 }

 renderQuickCalcPopoverHtml(sheet, evalCells) {
  const qc = this.quickCalcPop;
  if (!qc || !sheet) return '';
  const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
  const res = previewFormulaResult(this.workingDoc(), sheet.id, qc.belowKey, formula);
  const valText = res?.error ? res.error : res?.display || String(res?.value ?? '');
  const fns = ['SUMMA', 'MEDEL', 'ANTAL', 'MIN', 'MAX'];
  return `<div class="a-qcalc-pop" role="dialog" aria-label="Snabbräkning och placering">
   <div class="a-qcalc-head">
    <div>
     <div style="font-size:11px;color:var(--muted)">${escHtml(qc.fn)}(${escHtml(qc.rangeRef)})</div>
     <div class="a-qcalc-val">${escHtml(valText)}</div>
    </div>
    <button type="button" class="a-btn" data-qcalc-place="close" aria-label="Stäng">✕</button>
   </div>
   <div class="a-qcalc-fns">
    ${fns.map(f => `<button type="button" class="a-fx-chip${qc.fn === f ? ' on' : ''}" style="${qc.fn === f ? 'border-color:var(--accent);color:var(--accent)' : ''}" data-qcalc-fn="${f}">${f}</button>`).join('')}
   </div>
   <div class="a-qcalc-acts">
    <button type="button" class="a-btn primary" data-qcalc-place="below" title="Lägger ${escHtml(formula)} i ${escHtml(qc.belowKey)}">↓ Placera nedanför (${escHtml(qc.belowKey)})</button>
    <button type="button" class="a-btn" data-qcalc-place="right" title="Lägger ${escHtml(formula)} i ${escHtml(qc.rightKey)}">→ Placera till höger (${escHtml(qc.rightKey)})</button>
    <button type="button" class="a-btn" data-qcalc-place="pick">🎯 Välj cell på arket…</button>
    <button type="button" class="a-btn" data-qcalc-place="copy">📋 Kopiera värdet (${escHtml(valText)})</button>
   </div>
  </div>`;
 }

 closeAllPopovers() {
  this.themePopOpen = false;
  this.colorPopOpen = false;
  this.sendPopOpen = false;
  this.freezePopOpen = false;
  this.scenarioPopOpen = false;
  this.quickCalcPop = null;
 }

 positionFixedPopovers() {
  if (!this.shell) return;
  const place = (popSel, triggerSel, {alignRight = false} = {}) => {
   const pop = this.shell.querySelector(popSel);
   const trg = this.shell.querySelector(triggerSel);
   if (!pop || !trg) return;
   const rect = trg.getBoundingClientRect();
   const popW = pop.offsetWidth || 260;
   const vw = globalThis.innerWidth || 1200;
   const vh = globalThis.innerHeight || 800;
   const rawLeft = alignRight ? rect.right - popW : rect.left;
   const left = Math.max(8, Math.min(vw - popW - 8, rawLeft));
   const top = Math.max(8, Math.min(vh - Math.min(pop.offsetHeight || 220, vh - 24) - 8, rect.bottom + 6));
   pop.style.left = `${Math.round(left)}px`;
   pop.style.right = 'auto';
   pop.style.top = `${Math.round(top)}px`;
  };
  if (this.colorPopOpen) place('[data-color-pop]', '[data-action="color-pop"]');
  if (this.themePopOpen) place('[data-theme-pop]', '[data-action="theme-pop"]', {alignRight: true});
  if (this.sendPopOpen) place('[data-send-pop]', '[data-action="send-pop"]', {alignRight: true});
  if (this.freezePopOpen) place('[data-freeze-pop]', '[data-action="freeze-pop"]');
  if (this.scenarioPopOpen) place('.a-scenario-pop', '[data-action="scenario-pop"]', {alignRight: true});
 }

 renderActivePopoversHtml(sheet, themeId, palette) {
  if (!sheet) return '';
  const rangeRef = this.selectionRangeRef();
  const frozenRows = Math.max(0, Number(sheet.frozenRows) || 0);
  const parts = [];
  if (this.colorPopOpen) {
   const draft = {
    scope: `col:${this.activeCell.col}`,
    ...this.ruleDraft
   };
   parts.push(
    renderColorAndRulesPopoverHtml({
     sheet,
     activeCol: this.activeCell.col,
     rangeRef,
     themeId,
     palette,
     draft
    })
   );
  }
  if (this.themePopOpen) {
   parts.push(`<div class="a-theme-pop" data-theme-pop role="dialog" aria-label="Byt tema">${renderThemePickerOptions(themeId)}</div>`);
  }
  if (this.sendPopOpen) {
   const activeRec = this.evaluatedSheet(sheet.id).cells?.[cellKey(this.activeCell.col, this.activeCell.row)];
   const activeRaw = sheet.cells?.[cellKey(this.activeCell.col, this.activeCell.row)]?.raw || '';
   const canWidget = Boolean(
    !activeRaw.startsWith('=') && (typeof activeRec?.numeric === 'number' || sheet.columns?.[String(this.activeCell.col)]?.type === 'checkbox')
   );
   parts.push(`<div class="a-send-pop" data-send-pop role="menu" aria-label="Skicka till Concept-verktyg">
    <div class="a-pop-head">Skicka ${escHtml(rangeRef)} till…</div>
    <button type="button" class="a-pop-item" data-send-menu="deck"><span>Concept | Deck</span><span class="a-pop-sub">Slides</span></button>
    <button type="button" class="a-pop-item" data-send-menu="whiteboard"><span>Concept | Board</span><span class="a-pop-sub">Tavla</span></button>
    <button type="button" class="a-pop-item" data-send-menu="notes"><span>Concept | Notes</span><span class="a-pop-sub">Anteckning</span></button>
    ${
     canWidget
      ? `<div style="height:1px;background:var(--border);margin:2px 0"></div>
         <button type="button" class="a-pop-item" data-send-menu="widget"><span>🎚 Skapa interaktivt reglage</span><span class="a-pop-sub">Widget</span></button>`
      : ''
    }
   </div>`);
  }
  if (this.freezePopOpen) {
   const frozenCols = Math.max(0, Number(sheet.frozenCols) || 0);
   const curRow = this.activeCell.row + 1;
   const curCol = this.activeCell.col + 1;
   const curColLbl = colIndexToLabel(this.activeCell.col);
   parts.push(`<div class="a-freeze-pop" data-freeze-pop role="menu" aria-label="Frys rader och kolumner">
    <div class="a-pop-head">Fryst vy (${frozenRows} ${frozenRows === 1 ? 'rad' : 'rader'} · ${frozenCols} ${frozenCols === 1 ? 'kol' : 'kol'})</div>
    <button type="button" class="a-pop-item" data-freeze-rows="1"><span>❄️ Frys rad 1 (rubrik)</span>${frozenRows === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
    ${
     curRow > 1 && curRow <= 10
      ? `<button type="button" class="a-pop-item" data-freeze-rows="${curRow}"><span>❄️ Frys t.o.m. rad ${curRow}</span>${frozenRows === curRow ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>`
      : ''
    }
    <button type="button" class="a-pop-item" data-freeze-cols="1"><span>❄️ Frys kolumn A</span>${frozenCols === 1 ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>
    ${
     curCol > 1 && curCol <= 5
      ? `<button type="button" class="a-pop-item" data-freeze-cols="${curCol}"><span>❄️ Frys t.o.m. kolumn ${escHtml(curColLbl)}</span>${frozenCols === curCol ? '<span class="a-pop-sub">Aktiv</span>' : ''}</button>`
      : ''
    }
    <button type="button" class="a-pop-item" data-freeze-reset ${frozenRows === 0 && frozenCols === 0 ? 'disabled' : ''}><span>Lås upp alla frysningar</span></button>
    <div style="padding:4px 8px 2px;font-size:10.5px;color:var(--muted)">Tips: dra i listen vid hörnet ◢ för att frysa fritt.</div>
   </div>`);
  }
  if (this.scenarioPopOpen) {
   parts.push(this.renderScenarioPopoverHtml());
  }
  return parts.join('');
 }

 renderCellInner(sheet, colIdx, rowIdx, key, evalCells, themeId, databarPct = 0, condStyle = null) {
  const cell = sheet.cells?.[key];
  const rec = evalCells[key];
  const colMeta = sheet.columns?.[String(colIdx)] || {};
  const colType = colMeta.type || 'text';
  const isEditing = this.editingKey === key;

  if (isEditing) {
   return `<input type="text" class="a-cell-editor" value="${escHtml(this.editingDraft)}" aria-label="Redigera ${escHtml(key)}">`;
  }

  const barHtml = databarPct > 0 ? `<span class="a-databar" style="width:${databarPct}%"></span>` : '';
  const kpiBadge = cell?.kpi ? '<span class="a-kpi-dot" title="KPI-cell (visas i Magic Finder & rapport)">★</span>' : '';
  const isFrozenRow = (sheet.frozenRows || 0) > 0 && rowIdx < sheet.frozenRows;
  const rawTrim = safeStr(cell?.raw).trim();
  const isBoolOrEmpty = rawTrim === '' || /^(true|false|1|0|sant|falskt|ja|nej)$/i.test(rawTrim);

  // Kryssruta ska alltid synas på datarrader i kryssrutekolumn — även i tomma celler
  if (colType === 'checkbox' && !isFrozenRow && (rowIdx > 0 || isBoolOrEmpty)) {
   const checked = rec?.value === true || /^(true|1|sant|ja)$/i.test(rawTrim);
   return `${barHtml}${kpiBadge}<input type="checkbox" class="a-chk" data-chk-key="${escHtml(key)}" ${checked ? 'checked' : ''} aria-label="Kryssruta ${escHtml(key)}">`;
  }

  if (!cell && !rec?.display) return '';
  if (rec?.error) {
   return `${barHtml}${kpiBadge}<span class="a-cell-text">${escHtml(rec.error)}</span>`;
  }

  if (!isFrozenRow && (rowIdx > 0 || !sheet.frozenRows)) {
   if (colType === 'status' && rec?.display) {
    const low = rec.display.toLowerCase();
    return `${barHtml}${kpiBadge}<button type="button" class="a-status-pill" data-status-key="${escHtml(key)}" data-status="${escHtml(low)}">${escHtml(rec.display)}</button>`;
   }
   if (colType === 'progress' && (typeof rec?.value === 'number' || parseNumericInput(rec?.display))) {
    const num = typeof rec?.value === 'number' ? rec.value : parseNumericInput(rec?.display)?.numeric || 0;
    const pct = Math.max(0, Math.min(100, Math.round(num)));
    return `${kpiBadge}<div class="a-progress"><div class="a-progress-track"><div class="a-progress-fill" style="width:${pct}%"></div></div><span class="a-progress-val">${pct}%</span></div>`;
   }
  }

  const resolvedBg = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
  const textColor = resolvedBg ? pickReadableInk(resolvedBg) : '';
  const spanStyle = textColor ? ` style="color:${escHtml(textColor)}"` : '';
  return `${barHtml}${kpiBadge}<span class="a-cell-text"${spanStyle}>${escHtml(rec?.display ?? cell?.raw ?? '')}</span>`;
 }

 render() {
  if (!this.shell || !this.doc) return;
  const prevWrap = this.shell.querySelector('.a-grid-wrap');
  const savedScroll = prevWrap ? {left: prevWrap.scrollLeft, top: prevWrap.scrollTop} : null;

  const themeId = this.activeThemeId();
  if (this.frameEl) applyStudioTheme(this.frameEl, themeId);
  applyStudioTheme(this.shell, themeId);
  if (this.docBarEl) applyStudioTheme(this.docBarEl, themeId);
  this.docBar?.sync();

  if (this.getAttribute('mode') === 'widget') {
   this.renderWidgetMode(themeId);
   return;
  }

  const sheet = this.activeSheet();
  const scenarioDiff = this.showScenarioDiff && !this.whatIf && !this.goalSeek ? computeScenarioDiff(this.doc) : null;
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};
  const activeKey = cellKey(this.activeCell.col, this.activeCell.row);
  const activeCellData = sheet?.cells?.[activeKey];
  const activeColMeta = sheet?.columns?.[String(this.activeCell.col)] || {};
  const activeColType = activeColMeta.type || 'text';
  const activeColDatabar = Boolean(activeColMeta.databar);
  const activeRec = evalCells[activeKey];
  const canSimulateActive = Boolean(sheet && !activeCellData?.raw?.startsWith('=') && typeof activeRec?.numeric === 'number');
  const {c1, c2, r1, r2} = this.selectionBounds();
  const bottomRightKey = cellKey(c2, r2);
  const saveUi = describeSaveState(this.saveState);
  const palette = getThemePalette(themeId);
  const wmMarkup = renderWatermarkMarkup(this.doc.watermark);
  const frozenRows = Math.max(0, Number(sheet?.frozenRows) || 0);
  const frozenCols = Math.max(0, Number(sheet?.frozenCols) || 0);
  const ruleCount = Array.isArray(sheet?.formatRules) ? sheet.formatRules.length : 0;
  const gsTargetKey = this.goalSeek ? parseCellKey(this.goalSeek.targetKey)?.key : '';
  const gsByKey = this.goalSeek ? parseCellKey(this.goalSeek.byKey)?.key : '';

  const colCount = sheet?.colCount || 10;
  const rowCount = sheet?.rowCount || 25;
  const colWidths = Array.from({length: colCount}, (_, c) => sheet?.columns?.[String(c)]?.width || 130);
  const colLeft = [44];
  for (let c = 0; c < colCount; c++) colLeft.push(colLeft[c] + colWidths[c]);

  // Förbered max-värde per kolumn om stapelvisualisering (databar) är aktiv
  const colMaxAbs = {};
  for (let c = 0; c < colCount; c++) {
   if (!sheet.columns?.[String(c)]?.databar) continue;
   let maxAbs = 0;
   const startR = frozenRows;
   for (let r = startR; r < rowCount; r++) {
    const rec = evalCells[cellKey(c, r)];
    if (typeof rec?.numeric === 'number' && Number.isFinite(rec.numeric)) {
     maxAbs = Math.max(maxAbs, Math.abs(rec.numeric));
    }
   }
   if (maxAbs > 0) colMaxAbs[c] = maxAbs;
  }

  const colHeadersHtml = Array.from({length: colCount}, (_, c) => {
   const meta = sheet.columns?.[String(c)] || {};
   const width = colWidths[c];
   const lbl = colIndexToLabel(c);
   const title = meta.title && meta.title !== lbl ? `${lbl} · ${meta.title}` : lbl;
   const typeBadge = meta.type && meta.type !== 'text' ? `<span class="a-col-type">${escHtml(COL_TYPE_LABELS[meta.type] || meta.type)}</span>` : '';
   const isFrozenCol = frozenCols > 0 && c < frozenCols;
   const isFrozenColEdge = isFrozenCol && c === frozenCols - 1;
   const thCls = ['a-col-hdr', c >= c1 && c <= c2 ? 'sel' : '', isFrozenCol ? 'is-frozen-col' : '', isFrozenColEdge ? 'is-frozen-col-edge' : '']
    .filter(Boolean)
    .join(' ');
   const leftStyle = isFrozenCol ? `left:${colLeft[c]}px;` : '';
   return `<th class="${thCls}" data-col-hdr="${c}" style="width:${width}px;min-width:${width}px;${leftStyle}" title="Klicka för att markera · Högerklicka för att frysa"><span class="a-col-title">${escHtml(title)} ${typeBadge}</span><button type="button" class="a-hdr-plus a-col-plus" data-insert-col-at="${c + 1}" title="Infoga kolumn efter ${lbl}">+</button><span class="a-col-resize" data-col-resize="${c}" title="Dra för att ändra bredd"></span></th>`;
  }).join('');

  const rowsHtml = Array.from({length: rowCount}, (_, r) => {
   const isFrozenRow = frozenRows > 0 && r < frozenRows;
   const isFrozenEdge = isFrozenRow && r === frozenRows - 1;
   const frozenTopPx = 28 + r * 29;
   const frozenTopStyle = isFrozenRow ? `top:${frozenTopPx}px;` : '';

   const cellsHtml = Array.from({length: colCount}, (_, c) => {
    const k = cellKey(c, r);
    const cell = sheet.cells?.[k];
    const rec = evalCells[k];
    const colMeta = sheet.columns?.[String(c)] || {};
    const colType = colMeta.type || 'text';
    const isFrozenCol = frozenCols > 0 && c < frozenCols;
    const isFrozenColEdge = isFrozenCol && c === frozenCols - 1;
    const frozenLeftStyle = isFrozenCol ? `left:${colLeft[c]}px;` : '';
    const isNum = !isFrozenRow && (['number', 'currency', 'percent'].includes(colType) || typeof rec?.numeric === 'number');
    const isCenter = !isFrozenRow && colType === 'checkbox';
    const inSel = c >= c1 && c <= c2 && r >= r1 && r <= r2;
    const isActive = k === activeKey;
    const condStyle = !isFrozenRow ? resolveCellConditionalStyle(sheet, c, r, k, cell, rec, themeId) : null;
    const bgHex = cell?.bg ? resolveColorTone(cell.bg, themeId) : condStyle?.bgHex || '';
    const bgStyle = bgHex ? `background:${escHtml(bgHex)};color:${escHtml(pickReadableInk(bgHex))};` : '';
    const styleStr = `${frozenTopStyle}${frozenLeftStyle}${bgStyle}`;
    const databarPct =
     !isFrozenRow && colMaxAbs[c] && typeof rec?.numeric === 'number' ? Math.max(4, Math.min(96, Math.round((Math.abs(rec.numeric) / colMaxAbs[c]) * 96))) : 0;

    const cls = [
     'a-cell',
     isFrozenRow ? 'is-frozen-row' : '',
     isFrozenEdge ? 'is-frozen-edge' : '',
     isFrozenCol ? 'is-frozen-col' : '',
     isFrozenColEdge ? 'is-frozen-col-edge' : '',
     isNum ? 'is-num' : '',
     isCenter ? 'is-center' : '',
     cell?.bold || (!cell?.bg && condStyle?.bold) ? 'is-bold' : '',
     cell?.italic ? 'is-italic' : '',
     rec?.error ? 'is-error' : '',
     inSel ? 'in-sel' : '',
     isActive ? 'is-active' : '',
     this.pendingPlacement ? 'is-place-target' : ''
    ]
     .filter(Boolean)
     .join(' ');

    const fillHtml =
     k === bottomRightKey && !this.editingKey && !this.pendingPlacement
      ? '<div class="a-fill-handle" title="Dra för att fylla nedåt eller åt höger"></div>'
      : '';
    const diffEntry = scenarioDiff?.bySheet?.[sheet.id]?.[k] || null;
    const diffAttr = diffEntry && (diffEntry.direction === 'up' || diffEntry.direction === 'down') ? ` data-whatif-delta="${diffEntry.direction}"` : '';
    const gsRoleAttr = this.goalSeek ? (k === gsTargetKey ? ' data-gs-role="target"' : k === gsByKey ? ' data-gs-role="by"' : '') : '';
    const diffBadgeHtml = diffEntry ? `<span class="a-whatif-badge">${escHtml(formatDiffBadge(diffEntry))}</span>` : '';
    const inner = this.renderCellInner(sheet, c, r, k, evalCells, themeId, databarPct, condStyle);

    return `<td class="${cls}" data-key="${escHtml(k)}" data-col="${c}" data-row="${r}"${diffAttr}${gsRoleAttr}${styleStr ? ` style="${styleStr}"` : ''}>${inner}${diffBadgeHtml}${fillHtml}</td>`;
   }).join('');

   const rowHdrCls = ['a-row-hdr', r >= r1 && r <= r2 ? 'sel' : '', isFrozenRow ? 'is-frozen-row' : '', isFrozenEdge ? 'is-frozen-edge' : '']
    .filter(Boolean)
    .join(' ');
   return `<tr class="a-row" data-row="${r}"><th class="${rowHdrCls}" data-row-hdr="${r}"${frozenTopStyle ? ` style="${frozenTopStyle}"` : ''} title="Klicka för att markera rad · Högerklicka för att frysa"><span>${r + 1}</span><button type="button" class="a-hdr-plus a-row-plus" data-insert-row-at="${r + 1}" title="Infoga rad under rad ${r + 1}">+</button></th>${cellsHtml}<td class="a-edge-spacer"></td></tr>`;
  }).join('');

  const sheetTabsHtml = (this.doc.sheetOrder || [])
   .map(sid => {
    const s = this.doc.sheets[sid];
    if (!s) return '';
    const isActive = sid === sheet?.id;
    return `<button type="button" class="a-tab${isActive ? ' on' : ''}" data-sheet-tab="${escHtml(sid)}"><span>${escHtml(s.name)}</span>${
     this.doc.sheetOrder.length > 1 ? `<span class="a-tab-close" data-close-sheet="${escHtml(sid)}" title="Ta bort blad">×</span>` : ''
    }</button>`;
   })
   .join('');

  const isFormulaActive = Boolean(activeCellData?.raw?.startsWith('='));
  const xrayActive = Boolean(this.xrayPinned || this.xrayAltHeld);
  const showManualBy = Boolean(this.goalSeek && (this.goalSeek.customByMode || !this.goalSeek.candidates?.length));
  const goalSeekHtml = this.goalSeek
   ? `<div class="a-goalseek-bar">
    <strong>🎯 Målsök</strong>
    <span>För <strong>${escHtml(this.goalSeek.label)}</strong> (${escHtml(this.goalSeek.targetKey)}${this.goalSeek.currentDisplay ? `, nu ${escHtml(this.goalSeek.currentDisplay)}` : ''})</span>
    <label style="display:inline-flex;align-items:center;gap:4px">Vill nå: <input type="text" class="a-gs-input" data-gs-target value="${escHtml(this.goalSeek.targetValueInput)}" placeholder="${this.goalSeek.targetColType === 'percent' ? 't.ex. 25%' : 'Målvärde…'}" aria-label="Målvärde"></label>
    <label style="display:inline-flex;align-items:center;gap:4px">Genom att ändra:
     ${
      this.goalSeek.candidates?.length
       ? `<select class="a-gs-select" data-gs-by-pick aria-label="Föreslagna celler">${this.goalSeek.candidates
          .map(c => `<option value="${escHtml(c.key)}"${!showManualBy && c.key === this.goalSeek.byKey ? ' selected' : ''}>${escHtml(c.label)}</option>`)
          .join('')}<option value="__custom"${showManualBy ? ' selected' : ''}>Annan cell…</option></select>`
       : ''
     }
     ${showManualBy ? `<input type="text" class="a-gs-input sm" data-gs-by value="${escHtml(this.goalSeek.byKey)}" placeholder="B4" aria-label="Justeringscell">` : ''}
    </label>
    <span class="a-gs-preview${this.goalSeek.result && !this.goalSeek.result.ok ? ' err' : ''}" data-gs-preview>${escHtml(this.goalSeekPreviewText())}</span>
    <button type="button" class="a-btn primary" data-gs-commit ${this.goalSeek.result?.ok ? '' : 'disabled'}>Applicera</button>
    <button type="button" class="a-btn" data-gs-cancel>Avbryt</button>
   </div>`
   : '';

  const whatIfHtml = this.whatIf
   ? `<div class="a-whatif-bar">
    <strong>🎚 Vad händer om · ${escHtml(this.whatIf.label)} (${escHtml(this.whatIf.key)})</strong>
    <input type="range" class="a-whatif-range" data-whatif-range min="${this.whatIf.min}" max="${this.whatIf.max}" step="${this.whatIf.step}" value="${this.whatIf.currentNum}">
    <strong data-whatif-val>${escHtml(String(this.whatIf.currentNum))}</strong>
    <button type="button" class="a-fx-chip" data-whatif-pct="-20">-20%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="-10">-10%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="10">+10%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="20">+20%</button>
    <button type="button" class="a-fx-chip" data-whatif-pct="50">+50%</button>
    <button type="button" class="a-btn primary" data-whatif-commit>Behåll</button>
    <button type="button" class="a-btn" data-whatif-cancel>Återställ</button>
   </div>`
   : '';

  const placementHtml = this.pendingPlacement
   ? `<div class="a-place-banner">
    <span>🎯 Klicka på valfri cell på arket för att placera <code>${escHtml(this.pendingPlacement.formula)}</code> (${escHtml(this.pendingPlacement.display || '')})</span>
    <button type="button" class="a-btn" data-cancel-place>Avbryt (Esc)</button>
   </div>`
   : '';

  this.shell.innerHTML = `
   ${renderThemeBackdrop(themeId)}
   ${wmMarkup ? `<div class="suite-watermark">${wmMarkup}</div>` : ''}
   <header class="a-topbar">
    <div class="a-group">
     <span class="a-brand">${escHtml(toolFullName('ark'))}</span>
     <input type="text" class="a-title" value="${escHtml(this.doc.title)}" aria-label="Arbetsbokens namn">
     <button type="button" class="a-btn" data-action="undo" ${this.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
     <button type="button" class="a-btn" data-action="redo" ${this.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
     <span class="a-sep"></span>
     <button type="button" class="a-btn${activeCellData?.bold ? ' on' : ''}" data-action="bold" title="Fetstil (Ctrl+B)"><strong>B</strong></button>
     <button type="button" class="a-btn${this.colorPopOpen ? ' on' : ''}" data-action="color-pop" title="Cellfärg & regelbaserad färgsättning">🎨${ruleCount ? '<span class="a-dot-badge"></span>' : ''}</button>
     <select class="a-select" data-col-type aria-label="Kolumntyp" title="Kolumntyp för vald kolumn">
      ${ARK_COLUMN_TYPES.map(t => `<option value="${t}"${activeColType === t ? ' selected' : ''}>${escHtml(COL_TYPE_LABELS[t] || t)}</option>`).join('')}
     </select>
     <button type="button" class="a-btn${activeColDatabar ? ' on' : ''}" data-action="databar" title="Visa/dölj datastaplar i aktiv kolumn">📊 Staplar</button>
     <button type="button" class="a-btn${activeCellData?.kpi ? ' on' : ''}" data-action="kpi" title="Markera cell som KPI för Magic Finder & rapporter">★ KPI</button>
     <button type="button" class="a-btn" data-action="sort-asc" title="Sortera aktiv kolumn A–Ö">↑↓ Sortera</button>
     <button type="button" class="a-btn" data-action="insert-row" title="Infoga rad">+ Rad</button>
     <button type="button" class="a-btn" data-action="insert-col" title="Infoga kolumn">+ Kol</button>
     <button type="button" class="a-btn${frozenRows > 0 || frozenCols > 0 || this.freezePopOpen ? ' on' : ''}" data-action="freeze-pop" title="Frys rader &amp; kolumner (eller dra i hörnets fryslist)">❄️${frozenRows > 0 || frozenCols > 0 ? ` ${frozenRows || 0}${frozenCols > 0 ? `×${frozenCols}` : ''}` : ''}</button>
    </div>
    <div class="a-group">
     <button type="button" class="a-btn primary" data-action="finder" title="Öppna Magic Finder (Ctrl+K)">✦ Infoga</button>
     <button type="button" class="a-btn${this.sendPopOpen ? ' on' : ''}" data-action="send-pop" title="Skicka markerat område eller KPI till Deck, Board eller Notes">Skicka till ▾</button>
     <button type="button" class="a-btn" data-action="search" title="Sök & filtrera (Ctrl+F)">⌕</button>
     <div class="a-theme-wrap">
      <button type="button" class="a-btn${this.themePopOpen ? ' on' : ''}" data-action="theme-pop" title="Byt tema">🎨 Tema</button>
     </div>
     <button type="button" class="a-btn" data-action="qr" title="Dela via QR & länk">QR</button>
     <button type="button" class="a-btn" data-action="report" title="Rapport & Export (CSV, TSV, Markdown, HTML)">📄 Export</button>
     <button type="button" class="a-btn" data-action="save" data-save-state="${escHtml(this.saveState)}" title="${escHtml(saveUi.title)}"><span>${escHtml(saveUi.label)}</span></button>
    </div>
   </header>

   <div class="a-fxbar">
    <span class="a-addr">${escHtml(this.selectionRangeRef())}</span>
    <button type="button" class="a-fx-badge${xrayActive ? ' on' : ''}" data-action="toggle-xray" aria-pressed="${xrayActive ? 'true' : 'false'}" title="Formel-röntgen — visa spårpilar (eller håll ned Alt)">fx</button>
    <input type="text" class="a-fx-input" value="${escHtml(activeCellData?.raw ?? '')}" placeholder="Skriv värde eller =formel (t.ex. =SUMMA(…))…" aria-label="Formelfält">
    <span class="a-fx-preview" data-fx-preview hidden></span>
    <div class="a-qcalc-wrap">
     <div class="a-fx-quick">
      <button type="button" class="a-fx-chip" data-quick-fn="SUMMA" title="Beräkna och placera SUMMA för markerade rader/celler">Σ Summa</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MEDEL" title="Beräkna och placera MEDEL för markerade rader/celler">Medel</button>
      <button type="button" class="a-fx-chip" data-quick-fn="ANTAL" title="Beräkna och placera ANTAL för markerade rader/celler">Antal</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MIN" title="Beräkna och placera MIN">Min</button>
      <button type="button" class="a-fx-chip" data-quick-fn="MAX" title="Beräkna och placera MAX">Max</button>
      <button type="button" class="a-fx-chip" data-sim-or-seek ${isFormulaActive ? 'data-action="goalseek" title="Målsök (Goal Seek): räkna baklänges till önskat resultat"' : `data-action="whatif" ${canSimulateActive ? '' : 'disabled'} title="Live Vad-händer-om-reglage på valt invärde"`}>${isFormulaActive ? '🎯 Målsök' : '🎚 Simulera'}</button>
      <div class="a-sc-wrap">
       <button type="button" class="a-fx-chip${Object.keys(this.doc.scenarios || {}).length || this.showScenarioDiff ? ' on' : ''}" data-action="scenario-pop" title="Scenario-snapshots (Bas/Optimistisk/Kris), live Δ-diff & reglage">◈ ${escHtml(this.doc.activeScenarioId && this.doc.scenarios?.[this.doc.activeScenarioId]?.name ? this.doc.scenarios[this.doc.activeScenarioId].name : 'Scenarier')}${this.showScenarioDiff ? ' · Δ' : ''}</button>
      </div>
     </div>
     ${this.renderQuickCalcPopoverHtml(sheet, evalCells)}
    </div>
    <div class="a-ac-host" data-ac-host></div>
   </div>

   ${this.renderWidgetsStripHtml()}
   ${placementHtml}

   <div class="a-grid-wrap">
    <div class="a-freeze-handle-row" data-freeze-drag="row" style="top:${28 + frozenRows * 29 - 3}px" title="Dra nedåt/uppåt för att frysa rader (${frozenRows} frysta)"></div>
    <div class="a-freeze-handle-col" data-freeze-drag="col" style="left:${colLeft[Math.min(frozenCols, colCount)] - 3}px" title="Dra åt höger/vänster för att frysa kolumner (${frozenCols} frysta)"></div>
    <svg class="a-xray-svg" aria-hidden="true"></svg>
    <table class="a-table" role="grid" aria-label="${escHtml(sheet?.name || 'Kalkylblad')}">
     <thead>
      <tr>
       <th class="a-corner" data-select-all title="Markera allt">◢</th>
       ${colHeadersHtml}
       <th class="a-col-add"><button type="button" class="a-col-add-btn" data-append-col title="Lägg till kolumn">+</button></th>
      </tr>
     </thead>
     <tbody>
      ${rowsHtml}
      <tr class="a-row-add"><td colspan="${colCount + 2}"><div class="a-add-strip"><button type="button" class="a-add-strip-btn" data-append-row>+ Lägg till rad</button><button type="button" class="a-add-strip-btn" data-append-rows="5">+ 5 rader</button></div></td></tr>
     </tbody>
    </table>
   </div>

   ${whatIfHtml}${goalSeekHtml}

   <footer class="a-footer">
    <div class="a-tabs">
     ${sheetTabsHtml}
     <button type="button" class="a-btn" data-action="add-sheet" style="height:26px;padding:2px 8px" title="Nytt blad">+ Blad</button>
    </div>
    <div class="a-stats" data-ark-stats>
     ${this.renderStatsHtml()}
    </div>
   </footer>

   ${this.renderActivePopoversHtml(sheet, themeId, palette)}
   ${this.renderModal()}
   ${
    this.toastMsg
     ? `<div class="a-toast"><span>${escHtml(this.toastMsg)}</span>${this.toastAction ? `<button type="button" class="a-toast-btn" data-toast-act="${escHtml(this.toastAction.act)}">${escHtml(this.toastAction.label)}</button>` : ''}</div>`
     : ''
   }
  `;

  if (savedScroll) {
   const nextWrap = this.shell.querySelector('.a-grid-wrap');
   if (nextWrap) {
    nextWrap.scrollLeft = savedScroll.left;
    nextWrap.scrollTop = savedScroll.top;
   }
  }

  this.positionFixedPopovers();
  this.bindEvents();
  this.renderRemoteCursors();
  this.renderXrayOverlay();
  if (this._searchCtrl?.isActive()) this.applySearchState();
 }

 renderModal() {
  if (!this.modalKind) return '';
  if (this.modalKind === 'send-target') {
   const rangeRef = this.selectionRangeRef();
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Skicka ${escHtml(rangeRef)} till Concept-verktyg</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <p style="margin:0;color:var(--muted);font-size:13px">Välj mottagare i arbetsytan. En enskild cell skickas som KPI-kort, ett område som live-tabell.</p>
     <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
      <button type="button" class="a-btn primary" style="justify-content:center;height:40px" data-send-to="deck">Concept | Deck</button>
      <button type="button" class="a-btn primary" style="justify-content:center;height:40px" data-send-to="whiteboard">Concept | Board</button>
      <button type="button" class="a-btn primary" style="justify-content:center;height:40px" data-send-to="notes">Concept | Notes</button>
     </div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'named-range') {
   const rng = this._pendingNamedRange || this.selectionRangeRef();
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Namnge område (${escHtml(rng)})</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="display:grid;gap:8px">
      <input id="a-nr-name" type="text" class="a-fx-input" placeholder="T.ex. Q4_Intakter eller KPI_Marginal" style="width:100%">
      <select id="a-nr-kind" class="a-select" style="width:100%">
       <option value="range">Tabellområde (visas i Magic Finder &amp; @-väljare)</option>
       <option value="kpi">KPI-nyckeltal</option>
      </select>
      <select id="a-nr-vis" class="a-select" style="width:100%">
       <option value="org">🏢 Intern (Org — blockeras alltid för QR-gäster)</option>
       <option value="public-approved">🌐 Publikt godkänd</option>
      </select>
      <button type="button" class="a-btn primary" data-save-nr style="justify-content:center">Spara område</button>
     </div>
    </div>
   </div>`;
  }
  if (this.modalKind === 'report') {
   const kpis = extractArkKpis(this.doc);
   const content =
    this.reportTab === 'csv'
     ? arkToCsv(this.doc)
     : this.reportTab === 'tsv'
       ? arkToTsv(this.doc)
       : this.reportTab === 'md'
         ? arkToMarkdown(this.doc)
         : arkToHtml(this.doc);
   return `<div class="a-modal-backdrop" data-close-modal>
    <div class="a-modal" data-stop-modal>
     <div style="display:flex;justify-content:space-between;align-items:center">
      <h3 style="margin:0">Rapport & Export · ${escHtml(this.doc.title)}</h3>
      <button type="button" class="a-btn" data-close-modal>Stäng</button>
     </div>
     <div style="font-size:12px;color:var(--muted)">${this.doc.sheetOrder.length} blad · ${kpis.length} KPI-mått · CSV skyddas automatiskt mot Excel-formelinjektion.</div>
     <div style="display:flex;gap:6px;flex-wrap:wrap">
      <button type="button" class="a-btn${this.reportTab === 'html' ? ' on' : ''}" data-rep-tab="html">HTML</button>
      <button type="button" class="a-btn${this.reportTab === 'md' ? ' on' : ''}" data-rep-tab="md">Markdown</button>
      <button type="button" class="a-btn${this.reportTab === 'csv' ? ' on' : ''}" data-rep-tab="csv">CSV</button>
      <button type="button" class="a-btn${this.reportTab === 'tsv' ? ' on' : ''}" data-rep-tab="tsv">TSV</button>
     </div>
     <textarea readonly style="width:100%;height:220px;font-family:monospace;font-size:12px;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text)">${escHtml(content)}</textarea>
     <div style="display:flex;justify-content:flex-end;gap:8px">
      <button type="button" class="a-btn" data-copy-export>Kopiera</button>
      <button type="button" class="a-btn primary" data-download-export>Ladda ner fil</button>
     </div>
    </div>
   </div>`;
  }
  return '';
 }

 bindEvents() {
  const s = this.shell;
  if (!s) return;
  const sheet = this.activeSheet();
  const evalCells = this.evaluatedSheet(sheet?.id).cells || {};

  const titleInp = s.querySelector('.a-title');
  titleInp?.addEventListener('change', () => {
   this.sendOp({type: 'ark:setTitle', title: titleInp.value});
  });
  titleInp?.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    titleInp.blur();
   }
   e.stopPropagation();
  });

  const fxInp = s.querySelector('.a-fx-input');
  fxInp?.addEventListener('focus', () => this.updateFormulaAssist(fxInp, 'fx'));
  fxInp?.addEventListener('input', () => {
   this._pointingRef = null;
   this.updateFormulaAssist(fxInp, 'fx');
  });
  fxInp?.addEventListener('blur', () => {
   setTimeout(() => {
    if (!this.isDraggingPointRef && this.root.activeElement !== fxInp) {
     if (this.acState?.target === 'fx') {
      this.acState = null;
      this.renderAutocompletePopup(null);
     }
     if (!this.editingKey) this.applyFormulaRefHighlights('');
    }
   }, 140);
  });
  fxInp?.addEventListener('keydown', e => {
   e.stopPropagation();
   if (this.acState?.items?.length && this.acState.target === 'fx') {
    if (e.key === 'ArrowDown') {
     e.preventDefault();
     this.acState.index = (this.acState.index + 1) % this.acState.items.length;
     this.renderAutocompletePopup(fxInp);
     return;
    }
    if (e.key === 'ArrowUp') {
     e.preventDefault();
     this.acState.index = (this.acState.index - 1 + this.acState.items.length) % this.acState.items.length;
     this.renderAutocompletePopup(fxInp);
     return;
    }
    if (e.key === 'Tab' || e.key === 'Enter') {
     e.preventDefault();
     this.acceptAutocompleteItem(fxInp);
     return;
    }
    if (e.key === 'Escape') {
     e.preventDefault();
     this.acState = null;
     this.renderAutocompletePopup(null);
     return;
    }
   }
   if (e.key === 'Enter') {
    e.preventDefault();
    this.acState = null;
    this._pointingRef = null;
    this.renderAutocompletePopup(null);
    this.applyFormulaRefHighlights('');
    if (sheet) {
     const k = cellKey(this.activeCell.col, this.activeCell.row);
     this.sendOp({type: 'cell:set', sheetId: sheet.id, key: k, raw: fxInp.value});
     this.setSelection(this.activeCell.col, this.activeCell.row + 1, false);
    }
    this.shell?.focus({preventScroll: true});
   } else if (e.key === 'Escape') {
    e.preventDefault();
    this.acState = null;
    this._pointingRef = null;
    this.renderAutocompletePopup(null);
    this.applyFormulaRefHighlights('');
    const k = cellKey(this.activeCell.col, this.activeCell.row);
    fxInp.value = sheet?.cells?.[k]?.raw ?? '';
    this.shell?.focus({preventScroll: true});
   }
  });

  s.querySelectorAll('[data-quick-fn]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.openQuickCalc(btn.dataset.quickFn);
   });
  });

  this._detachRefPicker?.();
  this._detachRefPicker = null;
  if (fxInp) {
   this._detachRefPicker = attachRefPicker(fxInp, {
    server: this.server,
    shadowRoot: this.root,
    getHeaders: () => {
     const h = {};
     const tkt = this.getAttribute('ticket') || '';
     const adm = this.getAttribute('admin-key') || localStorage.getItem(`emergens.board.admin.${this.roomId}`) || '';
     if (tkt) h.authorization = `Bearer ${tkt}`;
     if (adm) h['x-admin-key'] = adm;
     return h;
    }
   });
  }

  s.querySelector('[data-ark-stats]')?.addEventListener('click', e => {
   const btn = e.target.closest?.('[data-quick-fn]');
   if (btn) this.openQuickCalc(btn.dataset.quickFn);
   const nrBtn = e.target.closest?.('[data-name-selection]');
   if (nrBtn) {
    this._pendingNamedRange = this.selectionRangeRef();
    this.modalKind = 'named-range';
    this.render();
   }
  });

  s.querySelectorAll('[data-qcalc-fn]').forEach(btn => {
   btn.addEventListener('click', () => {
    if (!this.quickCalcPop) return;
    this.quickCalcPop = {...this.quickCalcPop, fn: btn.dataset.qcalcFn};
    this.render();
   });
  });

  s.querySelectorAll('[data-qcalc-place]').forEach(btn => {
   btn.addEventListener('click', () => {
    const qc = this.quickCalcPop;
    if (!qc || !sheet) return;
    const act = btn.dataset.qcalcPlace;
    const formula = buildQuickCalcFormula(qc.fn, qc.rangeRef);
    const res = previewFormulaResult(this.workingDoc(), sheet.id, qc.belowKey, formula);
    const display = res?.error || res?.display || String(res?.value ?? '');
    if (act === 'close') {
     this.quickCalcPop = null;
     this.render();
    } else if (act === 'below') {
     this.placeFormulaAtCell(qc.belowKey, formula, {bold: qc.fn === 'SUMMA' || qc.fn === 'MEDEL'});
    } else if (act === 'right') {
     this.placeFormulaAtCell(qc.rightKey, formula);
    } else if (act === 'pick') {
     this.pendingPlacement = {formula, label: formula, display};
     this.quickCalcPop = null;
     this.render();
    } else if (act === 'copy') {
     navigator.clipboard?.writeText?.(display);
     this.quickCalcPop = null;
     this.showToast(`Kopierade ${display}`);
    }
   });
  });

  s.querySelector('[data-cancel-place]')?.addEventListener('click', () => {
   this.pendingPlacement = null;
   this.render();
  });

  // What-If simulator, Goal Seek, X-Ray & toast swap actions
  s.querySelector('[data-action="toggle-xray"]')?.addEventListener('click', e => {
   e.stopPropagation();
   this.toggleXray();
  });
  s.querySelector('[data-sim-or-seek]')?.addEventListener('click', e => {
   const act = e.currentTarget.dataset.action;
   if (act === 'goalseek') this.startGoalSeek();
   else this.startWhatIfSlider();
  });
  s.querySelector('[data-gs-target]')?.addEventListener('input', e => {
   if (!this.goalSeek) return;
   this.goalSeek.targetValueInput = e.target.value;
   this.recomputeGoalSeekPreview();
  });
  s.querySelector('[data-gs-target]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && this.goalSeek?.result?.ok) {
    e.preventDefault();
    this.commitGoalSeek();
   }
  });
  s.querySelector('[data-gs-by-pick]')?.addEventListener('change', e => {
   if (!this.goalSeek) return;
   const val = e.target.value;
   if (val !== '__custom') {
    this.goalSeek.customByMode = false;
    this.goalSeek.byKey = val;
    this.recomputeGoalSeekPreview({skipDomSync: true});
    this.render();
   } else {
    this.goalSeek.customByMode = true;
    this.render();
    requestAnimationFrame(() => this.shell?.querySelector('[data-gs-by]')?.focus());
   }
  });
  s.querySelector('[data-gs-by]')?.addEventListener('input', e => {
   if (!this.goalSeek) return;
   this.goalSeek.byKey = e.target.value.toUpperCase();
   this.recomputeGoalSeekPreview();
  });
  s.querySelector('[data-gs-by]')?.addEventListener('keydown', e => {
   if (e.key === 'Enter' && this.goalSeek?.result?.ok) {
    e.preventDefault();
    this.commitGoalSeek();
   }
  });
  s.querySelector('[data-gs-commit]')?.addEventListener('click', () => this.commitGoalSeek());
  s.querySelector('[data-gs-cancel]')?.addEventListener('click', () => this.cancelGoalSeek());
  s.querySelector('[data-whatif-range]')?.addEventListener('input', e => this.updateWhatIfValue(e.target.value));
  s.querySelectorAll('[data-whatif-pct]').forEach(btn => {
   btn.addEventListener('click', () => {
    if (!this.whatIf) return;
    const pct = Number(btn.dataset.whatifPct) || 0;
    const next = Math.round(this.whatIf.originalNum * (1 + pct / 100) * 100) / 100;
    this.updateWhatIfValue(next);
   });
  });
  s.querySelector('[data-whatif-commit]')?.addEventListener('click', () => this.commitWhatIf());
  s.querySelector('[data-whatif-cancel]')?.addEventListener('click', () => this.cancelWhatIf());
  s.querySelector('[data-toast-act]')?.addEventListener('click', e => {
   if (e.currentTarget.dataset.toastAct === 'flip-paste') this.flipLastPaste();
  });

  // Outside click closes open popovers cleanly without locking interaction
  s.addEventListener('pointerdown', e => {
   const target = e.target;
   if (target?.closest?.('[data-color-pop], [data-theme-pop], [data-send-pop], [data-freeze-pop], .a-scenario-pop, .a-qcalc-pop, .a-topbar, .a-fxbar')) {
    if (this.editingKey && target?.closest?.('.a-topbar button, .a-fxbar button')) {
     this._suppressEditorBlurCommit = true;
     this.commitInlineEdit(false);
     this._suppressEditorBlurCommit = false;
    }
    return;
   }
   if (this.colorPopOpen || this.themePopOpen || this.sendPopOpen || this.freezePopOpen || this.scenarioPopOpen) {
    this.closeAllPopovers();
    this.render();
   }
  });

  // Topbar actions
  s.querySelector('[data-action="undo"]')?.addEventListener('click', () => void this.undo());
  s.querySelector('[data-action="redo"]')?.addEventListener('click', () => void this.redo());
  this.wireScenarioAndWidgetEvents();
  s.querySelector('[data-action="bold"]')?.addEventListener('click', () => this.toggleBoldSelection());
  s.querySelector('[data-action="databar"]')?.addEventListener('click', () => {
   if (!sheet) return;
   const cur = Boolean(sheet.columns?.[String(this.activeCell.col)]?.databar);
   this.sendOp({type: 'col:update', sheetId: sheet.id, col: this.activeCell.col, patch: {databar: !cur}});
  });
  s.querySelector('[data-action="kpi"]')?.addEventListener('click', () => this.toggleKpiActiveCell());
  s.querySelector('[data-action="sort-asc"]')?.addEventListener('click', () => {
   if (sheet) this.sendOp({type: 'sheet:sort', sheetId: sheet.id, col: this.activeCell.col, dir: 'asc'});
  });
  s.querySelector('[data-action="insert-row"]')?.addEventListener('click', () => {
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: this.activeCell.row + 1, count: 1});
  });
  s.querySelector('[data-action="insert-col"]')?.addEventListener('click', () => {
   if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: this.activeCell.col + 1, count: 1});
  });
  s.querySelector('[data-col-type]')?.addEventListener('change', e => {
   if (sheet) this.sendOp({type: 'col:update', sheetId: sheet.id, col: this.activeCell.col, patch: {type: e.target.value}});
  });
  s.querySelector('[data-action="color-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.colorPopOpen;
   this.closeAllPopovers();
   this.colorPopOpen = next;
   this.render();
  });
  if (this.colorPopOpen && sheet) {
   wireColorAndRulesPopover({
    popEl: s.querySelector('[data-color-pop]'),
    sheet,
    draft: {scope: `col:${this.activeCell.col}`, ...this.ruleDraft},
    onDraftChange: (patch, shouldRender) => {
     this.ruleDraft = {...this.ruleDraft, ...patch};
     if (shouldRender) this.render();
    },
    onApplyTone: tone => {
     this.colorPopOpen = false;
     this.sendOp({type: 'cell:style', sheetId: sheet.id, keys: this.selectedKeys(), patch: {bg: tone || ''}});
    },
    onAddRule: rule => {
     this.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule});
     this.showToast('Färgregel tillagd (Ctrl+Z ångrar)');
    },
    onToggleRule: (ruleId, enabled) => {
     const existing = (sheet.formatRules || []).find(r => r?.id === ruleId);
     if (existing) this.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule: {...existing, enabled}});
    },
    onDeleteRule: ruleId => {
     this.sendOp({type: 'formatRule:delete', sheetId: sheet.id, ruleId});
    }
   });
  }

  s.querySelector('[data-action="freeze-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.freezePopOpen;
   this.closeAllPopovers();
   this.freezePopOpen = next;
   this.render();
  });
  s.querySelector('[data-freeze-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-freeze-rows]').forEach(btn => {
   btn.addEventListener('click', () => {
    const n = Math.max(0, Math.min(10, Number(btn.dataset.freezeRows) || 0));
    this.freezePopOpen = false;
    if (sheet) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: n});
     this.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
    }
   });
  });
  s.querySelectorAll('[data-freeze-cols]').forEach(btn => {
   btn.addEventListener('click', () => {
    const n = Math.max(0, Math.min(5, Number(btn.dataset.freezeCols) || 0));
    this.freezePopOpen = false;
    if (sheet) {
     this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: n});
     this.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
    }
   });
  });
  s.querySelector('[data-freeze-reset]')?.addEventListener('click', () => {
   this.freezePopOpen = false;
   if (sheet) {
    this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: 0, frozenCols: 0});
    this.showToast('Alla frysningar upplåsta');
   }
  });
  s.querySelectorAll('[data-freeze-drag]').forEach(handle => {
   handle.addEventListener('pointerdown', e => {
    if (!sheet || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const axis = handle.dataset.freezeDrag === 'col' ? 'col' : 'row';
    const colCnt = sheet.colCount || 10;
    const cWidths = Array.from({length: colCnt}, (_, c) => sheet.columns?.[String(c)]?.width || 130);
    const cLeft = [44];
    for (let c = 0; c < colCnt; c++) cLeft.push(cLeft[c] + cWidths[c]);
    handle.classList.add('is-dragging');
    this.dragFreeze = {
     axis,
     target: axis === 'row' ? sheet.frozenRows || 0 : sheet.frozenCols || 0,
     colLeft: cLeft
    };
    this.updateFreezeDragGuide(e);
   });
  });

  s.querySelector('[data-action="finder"]')?.addEventListener('click', () => this.openFinder());
  s.querySelector('[data-action="send-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.sendPopOpen;
   this.closeAllPopovers();
   this.sendPopOpen = next;
   this.render();
  });
  s.querySelector('[data-send-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-send-menu]').forEach(btn => {
   btn.addEventListener('click', () => {
    const act = btn.dataset.sendMenu;
    this.sendPopOpen = false;
    if (act === 'widget') {
     this.addWidgetFromActiveCell();
    } else {
     this.sendSelectionTo(act);
    }
   });
  });
  s.querySelector('[data-action="search"]')?.addEventListener('click', () => this.openSearch());
  s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   const next = !this.themePopOpen;
   this.closeAllPopovers();
   this.themePopOpen = next;
   this.render();
  });
  s.querySelector('[data-theme-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
  s.querySelectorAll('[data-studio-theme-opt]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.setThemeInstant(btn.dataset.studioThemeOpt);
   });
  });
  s.querySelector('[data-action="qr"]')?.addEventListener('click', () => {
   const info = resolveShareInfo({
    roomId: this.roomId || this.doc.id,
    tool: 'ark',
    server: this.server,
    shareUrl: this.getAttribute('share-url') || ''
   });
   openShareQrModal(this.root, {title: `Dela ${this.doc.title}`, joinUrl: info.joinUrl, code: info.code});
  });
  s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
   this.modalKind = 'report';
   this.render();
  });
  s.querySelector('[data-action="save"]')?.addEventListener('click', () => void this.saveNow());

  // Inline editor events
  const cellEditor = s.querySelector('.a-cell-editor');
  if (cellEditor) {
   this.updateFormulaAssist(cellEditor, 'cell');
   cellEditor.addEventListener('input', () => {
    this.editingDraft = cellEditor.value;
    this._pointingRef = null;
    this.updateFormulaAssist(cellEditor, 'cell');
   });
   cellEditor.addEventListener('keydown', e => {
    e.stopPropagation();
    if (this.acState?.items?.length && this.acState.target === 'cell') {
     if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.acState.index = (this.acState.index + 1) % this.acState.items.length;
      this.renderAutocompletePopup(cellEditor);
      return;
     }
     if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.acState.index = (this.acState.index - 1 + this.acState.items.length) % this.acState.items.length;
      this.renderAutocompletePopup(cellEditor);
      return;
     }
     if (e.key === 'Tab' || e.key === 'Enter') {
      e.preventDefault();
      this.acceptAutocompleteItem(cellEditor);
      return;
     }
     if (e.key === 'Escape') {
      e.preventDefault();
      this.acState = null;
      this.renderAutocompletePopup(null);
      return;
     }
    }
    if (e.key === 'Enter') {
     e.preventDefault();
     this.acState = null;
     this._pointingRef = null;
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(true, {dx: 0, dy: e.shiftKey ? -1 : 1});
    } else if (e.key === 'Tab') {
     e.preventDefault();
     this.acState = null;
     this._pointingRef = null;
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(true, {dx: e.shiftKey ? -1 : 1, dy: 0});
    } else if (e.key === 'Escape') {
     e.preventDefault();
     this.acState = null;
     this._pointingRef = null;
     this.applyFormulaRefHighlights('');
     this.cancelInlineEdit();
    }
   });
   cellEditor.addEventListener('blur', () => {
    if (this.editingKey && !this.isDraggingPointRef && !this._suppressEditorBlurCommit) {
     this.acState = null;
     this.renderAutocompletePopup(null);
     this.applyFormulaRefHighlights('');
     this.commitInlineEdit(false);
    }
   });
  }

  // Grid cell interactions
  s.querySelectorAll('.a-cell[data-key]').forEach(td => {
   const col = Number(td.dataset.col);
   const row = Number(td.dataset.row);
   const key = td.dataset.key;

   td.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (this.pendingPlacement) {
     e.preventDefault();
     e.stopPropagation();
     this.placeFormulaAtCell(key, this.pendingPlacement.formula);
     return;
    }
    if (this.canPickCellForFormula()) {
     e.preventDefault();
     e.stopPropagation();
     this.insertOrUpdateFormulaRef(col, row, false);
     this.isDraggingPointRef = true;
     return;
    }
    if (e.target.closest?.('.a-chk, .a-status-pill, .a-fill-handle, .a-cell-editor')) return;
    if (this.editingKey && this.editingKey !== key) {
     this.commitInlineEdit(false);
    }
    this.setSelection(col, row, e.shiftKey);
    if (!e.shiftKey) this.isDraggingSel = true;
    this.shell?.focus({preventScroll: true});
   });

   td.addEventListener('dblclick', e => {
    if (e.target.closest?.('.a-chk, .a-status-pill')) return;
    e.preventDefault();
    this.setSelection(col, row, false);
    this.startInlineEdit(key);
   });

   td.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (!this.selectedKeys().includes(key)) {
     this.setSelection(col, row, false);
    }
    const rangeRef = this.selectionRangeRef();
    const pasteMenuItems = this.internalClipboard
     ? [
        {
         label: this.internalClipboard.hasFormula ? 'Klistra in med formler (=)' : 'Klistra in',
         hint: 'Ctrl+V',
         onSelect: () => this.pasteInternal({valuesOnly: false})
        },
        ...(this.internalClipboard.hasFormula
         ? [{label: 'Klistra in bara värden (t.ex. 20)', hint: 'Ctrl+Shift+V', onSelect: () => this.pasteInternal({valuesOnly: true})}]
         : [])
       ]
     : [];
    const evalRec = evalCells[key];
    const isFormula = Boolean(sheet?.cells?.[key]?.raw?.startsWith('='));
    const canSim = !isFormula && typeof evalRec?.numeric === 'number';
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `${sheet?.name || 'Blad'} · ${rangeRef}`,
     items: [
      {label: 'Redigera cell', hint: 'F2', onSelect: () => this.startInlineEdit(key)},
      {label: 'Σ Snabbräkna & placera (Summa/Medel…)', onSelect: () => this.openQuickCalc('SUMMA')},
      ...(isFormula ? [{label: '🎯 Målsök… (räkna baklänges)', onSelect: () => this.startGoalSeek(key)}] : []),
      ...(canSim ? [{label: '🎚 Vad händer om… (Live-reglage)', onSelect: () => this.startWhatIfSlider(key)}] : []),
      {label: sheet?.cells?.[key]?.kpi ? 'Ta bort KPI-markering' : 'Markera som KPI ★', onSelect: () => this.toggleKpiActiveCell()},
      {
       label: 'Namnge område för Magic Finder…',
       onSelect: () => {
        this._pendingNamedRange = rangeRef;
        this.modalKind = 'named-range';
        this.render();
       }
      },
      {divider: true},
      {label: 'Infoga rad ovanför', onSelect: () => sheet && this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: row, count: 1})},
      {label: 'Infoga kolumn till vänster', onSelect: () => sheet && this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: col, count: 1})},
      {label: 'Ta bort rad', danger: true, onSelect: () => sheet && this.sendOp({type: 'row:delete', sheetId: sheet.id, atRow: row, count: 1})},
      {label: 'Ta bort kolumn', danger: true, onSelect: () => sheet && this.sendOp({type: 'col:delete', sheetId: sheet.id, atCol: col, count: 1})},
      {divider: true},
      {
       label: 'Skicka till… (Deck, Board, Notes)',
       onSelect: () => {
        this.modalKind = 'send-target';
        this.render();
       }
      },
      {divider: true},
      {label: 'Kopiera urval (TSV)', hint: 'Ctrl+C', onSelect: () => this.handleCopyEvent(null)},
      ...pasteMenuItems
     ]
    });
   });
  });

  // Inline + buttons on rows, columns & sheet edges
  s.querySelectorAll('[data-insert-row-at]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: Number(btn.dataset.insertRowAt), count: 1});
   });
  });
  s.querySelectorAll('[data-insert-col-at]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: Number(btn.dataset.insertColAt), count: 1});
   });
  });
  s.querySelector('[data-append-col]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: sheet.colCount, count: 1});
  });
  s.querySelector('[data-append-row]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: sheet.rowCount, count: 1});
  });
  s.querySelector('[data-append-rows]')?.addEventListener('click', e => {
   e.stopPropagation();
   if (sheet) this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: sheet.rowCount, count: Number(e.currentTarget.dataset.appendRows) || 5});
  });

  // Checkbox & status quick actions
  s.querySelectorAll('[data-chk-key]').forEach(chk => {
   chk.addEventListener('pointerdown', e => e.stopPropagation());
   chk.addEventListener('click', e => e.stopPropagation());
   chk.addEventListener('change', e => {
    e.stopPropagation();
    if (sheet) this.sendOp({type: 'cell:toggleCheckbox', sheetId: sheet.id, key: chk.dataset.chkKey});
   });
  });

  s.querySelectorAll('[data-status-key]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    const k = btn.dataset.statusKey;
    const opts = sheet?.columns?.[String(parseCellKey(k)?.col)]?.options || ARK_DEFAULT_STATUS_OPTIONS;
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: 'Välj status',
     items: opts.map(opt => ({
      label: opt,
      onSelect: () => sheet && this.sendOp({type: 'cell:set', sheetId: sheet.id, key: k, raw: opt})
     }))
    });
   });
  });

  // Column & row headers + column resize
  s.querySelector('[data-select-all]')?.addEventListener('click', () => {
   if (!sheet) return;
   this.selAnchor = {col: 0, row: 0};
   this.selFocus = {col: sheet.colCount - 1, row: sheet.rowCount - 1};
   this.activeCell = {col: 0, row: 0};
   this.updateSelectionVisuals();
  });

  s.querySelectorAll('[data-col-hdr]').forEach(th => {
   th.addEventListener('click', e => {
    if (e.target.closest?.('.a-col-resize, .a-hdr-plus') || !sheet) return;
    const c = Number(th.dataset.colHdr);
    this.selAnchor = {col: c, row: 0};
    this.selFocus = {col: c, row: sheet.rowCount - 1};
    this.activeCell = {col: c, row: 0};
    this.updateSelectionVisuals();
   });
   th.addEventListener('contextmenu', e => {
    if (!sheet) return;
    e.preventDefault();
    const c = Number(th.dataset.colHdr);
    const lbl = colIndexToLabel(c);
    const frozenColsCount = Math.max(0, Number(sheet.frozenCols) || 0);
    const targetCols = Math.max(1, Math.min(5, c + 1));
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Kolumn ${lbl}`,
     items: [
      ...(c < 5
       ? [
          {
           label: `❄️ Frys t.o.m. kolumn ${lbl}`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: targetCols});
            this.showToast(`Fryst ${targetCols} ${targetCols === 1 ? 'kolumn' : 'kolumner'} till vänster`);
           }
          }
         ]
       : []),
      ...(frozenColsCount > 0
       ? [
          {
           label: `Lås upp frysta kolumner (${frozenColsCount} st)`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenCols: 0});
            this.showToast('Frysta kolumner upplåsta');
           }
          }
         ]
       : []),
      {divider: true},
      {label: 'Infoga kolumn till vänster', onSelect: () => this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: c, count: 1})},
      {label: 'Infoga kolumn till höger', onSelect: () => this.sendOp({type: 'col:insert', sheetId: sheet.id, atCol: c + 1, count: 1})},
      {label: 'Ta bort kolumn', danger: true, onSelect: () => this.sendOp({type: 'col:delete', sheetId: sheet.id, atCol: c, count: 1})}
     ]
    });
   });
  });

  s.querySelectorAll('[data-row-hdr]').forEach(th => {
   th.addEventListener('click', e => {
    if (e.target.closest?.('.a-hdr-plus') || !sheet) return;
    const r = Number(th.dataset.rowHdr);
    this.selAnchor = {col: 0, row: r};
    this.selFocus = {col: sheet.colCount - 1, row: r};
    this.activeCell = {col: 0, row: r};
    this.updateSelectionVisuals();
   });
   th.addEventListener('contextmenu', e => {
    if (!sheet) return;
    e.preventDefault();
    const r = Number(th.dataset.rowHdr);
    const frozenCount = Math.max(0, Number(sheet.frozenRows) || 0);
    const targetFrozen = Math.max(1, Math.min(10, r + 1));
    openContextMenu(this.root, {
     x: e.clientX,
     y: e.clientY,
     title: `Rad ${r + 1}`,
     items: [
      {
       label: `❄️ Frys t.o.m. rad ${targetFrozen}`,
       onSelect: () => {
        this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: targetFrozen});
        this.showToast(`Fryst ${targetFrozen} ${targetFrozen === 1 ? 'rad' : 'rader'} överst`);
       }
      },
      ...(frozenCount > 0
       ? [
          {
           label: `Lås upp frysta rader (${frozenCount} st)`,
           onSelect: () => {
            this.sendOp({type: 'sheet:setFrozen', sheetId: sheet.id, frozenRows: 0});
            this.showToast('Frysta rader upplåsta');
           }
          }
         ]
       : []),
      {divider: true},
      {label: 'Infoga rad ovanför', onSelect: () => this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: r, count: 1})},
      {label: 'Infoga rad nedanför', onSelect: () => this.sendOp({type: 'row:insert', sheetId: sheet.id, atRow: r + 1, count: 1})},
      {label: 'Ta bort rad', danger: true, onSelect: () => this.sendOp({type: 'row:delete', sheetId: sheet.id, atRow: r, count: 1})}
     ]
    });
   });
  });

  s.querySelectorAll('[data-col-resize]').forEach(handle => {
   handle.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    if (!sheet) return;
    const col = Number(handle.dataset.colResize);
    const startX = e.clientX;
    const startW = sheet.columns?.[String(col)]?.width || 130;
    const th = handle.closest('.a-col-hdr');
    let lastW = startW;
    const onMove = mv => {
     lastW = Math.max(60, Math.min(460, Math.round(startW + (mv.clientX - startX))));
     if (th) {
      th.style.width = `${lastW}px`;
      th.style.minWidth = `${lastW}px`;
     }
    };
    const onUp = () => {
     globalThis.removeEventListener('pointermove', onMove);
     globalThis.removeEventListener('pointerup', onUp);
     if (lastW !== startW) this.sendOp({type: 'col:update', sheetId: sheet.id, col, patch: {width: lastW}});
    };
    globalThis.addEventListener('pointermove', onMove);
    globalThis.addEventListener('pointerup', onUp);
   });
  });

  // Fill handle on initial render
  s.querySelector('.a-fill-handle')?.addEventListener('pointerdown', e => {
   e.preventDefault();
   e.stopPropagation();
   this.isDraggingFill = true;
   const {c2, r2} = this.selectionBounds();
   this.fillEnd = {col: c2, row: r2};
  });

  // Sheet tabs
  s.querySelectorAll('[data-sheet-tab]').forEach(btn => {
   const sid = btn.dataset.sheetTab;
   btn.addEventListener('click', e => {
    if (e.target.closest?.('[data-close-sheet]')) return;
    this.sendOp({type: 'sheet:setActive', sheetId: sid}, {recordUndo: false});
   });
   btn.addEventListener('dblclick', () => {
    const curName = this.doc?.sheets?.[sid]?.name || '';
    const nextName = globalThis.prompt?.('Nytt bladnamn:', curName);
    if (nextName && nextName.trim()) {
     this.sendOp({type: 'sheet:rename', sheetId: sid, name: nextName.trim()}, {recordUndo: false});
    }
   });
  });
  s.querySelectorAll('[data-close-sheet]').forEach(btn => {
   btn.addEventListener('click', e => {
    e.stopPropagation();
    this.sendOp({type: 'sheet:delete', sheetId: btn.dataset.closeSheet}, {recordUndo: false});
   });
  });
  s.querySelector('[data-action="add-sheet"]')?.addEventListener('click', () => {
   this.sendOp({type: 'sheet:add'}, {recordUndo: false});
  });

  // Modal events
  s.querySelectorAll('[data-close-modal]').forEach(el => {
   el.addEventListener('click', () => {
    this.modalKind = null;
    this.render();
   });
  });
  s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());
  s.querySelectorAll('[data-send-to]').forEach(btn => {
   btn.addEventListener('click', () => this.sendSelectionTo(btn.dataset.sendTo));
  });
  s.querySelector('[data-save-nr]')?.addEventListener('click', () => {
   const name = s.querySelector('#a-nr-name')?.value?.trim();
   const kind = s.querySelector('#a-nr-kind')?.value || 'range';
   const visibility = s.querySelector('#a-nr-vis')?.value || 'org';
   if (sheet && name) {
    this.sendOp(
     {type: 'range:upsert', sheetId: sheet.id, name, range: this._pendingNamedRange || this.selectionRangeRef(), kind, visibility},
     {recordUndo: false}
    );
    this.modalKind = null;
    this.showToast(`Sparade området "${name}"`);
   }
  });
  s.querySelectorAll('[data-rep-tab]').forEach(btn => {
   btn.addEventListener('click', () => {
    this.reportTab = btn.dataset.repTab;
    this.render();
   });
  });
  s.querySelector('[data-copy-export]')?.addEventListener('click', () => {
   const txt = s.querySelector('.a-modal textarea')?.value || '';
   navigator.clipboard?.writeText?.(txt);
   this.showToast('Exporterad data kopierad!');
  });
  s.querySelector('[data-download-export]')?.addEventListener('click', () => {
   const txt = s.querySelector('.a-modal textarea')?.value || '';
   const ext = this.reportTab === 'md' ? 'md' : this.reportTab;
   const blob = new Blob([txt], {type: 'text/plain;charset=utf-8'});
   const url = URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = `${(this.doc.title || 'concept-ark').replace(/[^\p{L}\p{N}_-]+/gu, '-')}.${ext}`;
   a.click();
   setTimeout(() => URL.revokeObjectURL(url), 500);
  });
 }
}

if (!globalThis.customElements?.get?.('emergens-ark')) {
 globalThis.customElements?.define?.('emergens-ark', EmergensArk);
}
