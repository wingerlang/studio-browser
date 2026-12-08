// Händelselyssnare för alla popovers (färg/regler, sannolikhet, beräkningar, visning, sammanslagning, röntgen, kontroll, frys, sortering, skicka, tema).

import {saveViewState} from '../../suite/tokens.mjs';
import {parseSimpleRules} from '../formatRules.mjs';
import {cellKey, parseCellKey} from '../formula.mjs';
import {getGroupEstimateSpec, isGroupEstimateRevealed} from '../groupEstimate.mjs';
import {extractTemplateRulesFromSheet, mergeRuleTemplates} from '../ruleTemplates.mjs';
import {applyViewLayerPreset, DEFAULT_VIEW_LAYERS} from '../viewLayers.mjs';
import {wireAssertPopover} from './assertPopover.mjs';
import {wireCalcRowsPopover} from './calcRowsPopover.mjs';
import {wireLockPopover} from './lockPopover.mjs';
import {wireGroupEstimatePopover} from './groupEstimatePopover.mjs';
import {wireMergePopover} from './mergePopover.mjs';
import {wireProbInspectorPopover} from './probPopover.mjs';
import {wireColorAndRulesPopover} from './rulesPopover.mjs';
import {wireViewLayersPopover} from './viewLayersPopover.mjs';
import {wireXrayPopover} from './xrayPopover.mjs';

const safeStr = v => (v === null || v === undefined ? '' : String(v));

function wireFreezeAndSortPopovers(host, s, sheet, evalCells, togglePop) {
 s.querySelector('[data-action="sort-pop"]')?.addEventListener('click', e => {
  e.stopPropagation();
  const next = !host.sortPopOpen;
  host.closeAllPopovers();
  if (next && sheet?.sortState) {
   host.sortDraft = {
    axis: sheet.sortState.axis === 'cols' ? 'cols' : 'rows',
    scope: sheet.sortState.scope || (sheet.sortState.axis === 'cols' ? 'cols' : 'rows'),
    keepHeaderRow: sheet.sortState.keepHeaderRow !== false,
    keepHeaderCol: Boolean(sheet.sortState.keepHeaderCol)
   };
  }
  host.sortPopOpen = next;
  host.render();
 });
 s.querySelector('[data-sort-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelector('[data-sort-close]')?.addEventListener('click', () => {
  host.sortPopOpen = false;
  host.render();
 });
 s.querySelectorAll('[data-sort-axis]').forEach(btn => {
  btn.addEventListener('click', () => {
   const axis = btn.dataset.sortAxis === 'cols' ? 'cols' : 'rows';
   host.sortDraft = {
    ...host.sortDraft,
    axis,
    scope: axis === 'cols' ? 'cols' : 'rows'
   };
   host.render();
  });
 });
 s.querySelectorAll('[data-sort-scope]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.sortDraft = {...host.sortDraft, scope: btn.dataset.sortScope};
   host.render();
  });
 });
 s.querySelector('[data-sort-keep-hdr]')?.addEventListener('change', e => {
  if (host.sortDraft.axis === 'cols') host.sortDraft = {...host.sortDraft, keepHeaderCol: e.target.checked};
  else host.sortDraft = {...host.sortDraft, keepHeaderRow: e.target.checked};
  host.render();
 });
 s.querySelectorAll('[data-sort-run]').forEach(btn => {
  btn.addEventListener('click', () => {
   if (!sheet) return;
   const dir = btn.dataset.sortRun;
   const selTbl = host.selectedTable(sheet);
   host.sortPopOpen = false;
   if (dir === 'none') {
    if (sheet.sortState) {
     host.sendOp({type: 'sheet:sort', sheetId: sheet.id, dir: 'none'});
     host.showToast('Återställde till normal ordning');
    } else if (selTbl?.sortDir) {
     host.sendOp({
      type: 'table:sort',
      sheetId: sheet.id,
      tableId: selTbl.id,
      dir: 'none'
     });
     host.showToast(`Återställde "${selTbl.name}" till normal ordning`);
    } else host.render();
    return;
   }
   const draft = host.sortDraft || {
    axis: 'rows',
    scope: 'rows',
    keepHeaderRow: true,
    keepHeaderCol: false
   };
   if (draft.axis === 'rows' && draft.scope === 'rows' && selTbl) {
    host.sendOp({
     type: 'table:sort',
     sheetId: sheet.id,
     tableId: selTbl.id,
     col: host.activeCell.col,
     dir,
     evaluatedCells: evalCells
    });
    host.showToast(`Sorterade "${selTbl.name}" (${dir === 'desc' ? 'Ö–A' : 'A–Ö'})`);
    return;
   }
   const b = host.selectionBounds();
   const ok = host.sendOp({
    type: 'sheet:sort',
    sheetId: sheet.id,
    axis: draft.axis,
    scope: draft.scope,
    col: host.activeCell.col,
    row: host.activeCell.row,
    colStart: b.c1,
    colEnd: b.c2,
    rowStart: b.r1,
    rowEnd: b.r2,
    keepHeaderRow: draft.keepHeaderRow,
    keepHeaderCol: draft.keepHeaderCol,
    dir
   });
   if (!ok) {
    host.render();
    host.showToast('Behöver minst 2 rader/kolumner med data att sortera.');
   }
  });
 });

 s.querySelector('[data-action="freeze-pop"]')?.addEventListener('click', togglePop('freezePopOpen'));
 s.querySelector('[data-freeze-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelectorAll('[data-freeze-rows]').forEach(btn => {
  btn.addEventListener('click', () => {
   const n = Math.max(0, Math.min(10, Number(btn.dataset.freezeRows) || 0));
   host.freezePopOpen = false;
   if (sheet) {
    host.sendOp({
     type: 'sheet:setFrozen',
     sheetId: sheet.id,
     frozenRows: n
    });
    host.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'rad' : 'rader'} överst` : 'Frysta rader upplåsta');
   }
  });
 });
 s.querySelectorAll('[data-freeze-cols]').forEach(btn => {
  btn.addEventListener('click', () => {
   const n = Math.max(0, Math.min(5, Number(btn.dataset.freezeCols) || 0));
   host.freezePopOpen = false;
   if (sheet) {
    host.sendOp({
     type: 'sheet:setFrozen',
     sheetId: sheet.id,
     frozenCols: n
    });
    host.showToast(n > 0 ? `Fryst ${n} ${n === 1 ? 'kolumn' : 'kolumner'} till vänster` : 'Frysta kolumner upplåsta');
   }
  });
 });
 s.querySelector('[data-freeze-reset]')?.addEventListener('click', () => {
  host.freezePopOpen = false;
  if (sheet) {
   host.sendOp({
    type: 'sheet:setFrozen',
    sheetId: sheet.id,
    frozenRows: 0,
    frozenCols: 0
   });
   host.showToast('Alla frysningar upplåsta');
  }
 });

 s.querySelector('[data-action="send-pop"]')?.addEventListener('click', togglePop('sendPopOpen'));
 s.querySelector('[data-send-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelectorAll('[data-send-menu]').forEach(btn => {
  btn.addEventListener('click', () => {
   const act = btn.dataset.sendMenu;
   const mode = btn.dataset.sendMode || null;
   host.sendPopOpen = false;
   if (act === 'widget') host.addWidgetFromActiveCell();
   else if (act === 'live-board') void host.startLiveBoardProjection();
   else if (act === 'vault-ark') {
    host.dispatchEvent(
     new CustomEvent('concept-create-vault-ark', {
      bubbles: true,
      composed: true,
      detail: {
       roomId: host.roomId || null,
       sheetId: host.doc?.activeSheetId || null,
       columns: ['A', 'B', 'C']
      }
     })
    );
   } else host.sendSelectionTo(act, mode);
  });
 });

 s.querySelector('[data-action="theme-pop"]')?.addEventListener('click', togglePop('themePopOpen'));
 s.querySelector('[data-theme-pop]')?.addEventListener('pointerdown', e => e.stopPropagation());
 s.querySelectorAll('[data-theme-opt]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.setThemeInstant(btn.dataset.themeOpt);
  });
 });
}

/** Kopplar alla popover-kontroller i Concept | Ark. */
export function wirePopoverEvents(host, s, sheet, evalCells) {
 const togglePop = prop => e => {
  e.stopPropagation();
  const next = !host[prop];
  host.closeAllPopovers();
  host[prop] = next;
  host.render();
 };

 s.querySelector('[data-action="calc-pop"]')?.addEventListener('click', togglePop('calcPopOpen'));
 if (host.calcPopOpen && sheet) {
  wireCalcRowsPopover({
   popEl: s.querySelector('[data-calc-pop]'),
   onChange: patch => host.updateCalcRowPrefs(patch)
  });
 }
 s.querySelector('[data-action="view-pop"]')?.addEventListener('click', togglePop('viewPopOpen'));
 if (host.viewPopOpen) {
  wireViewLayersPopover({
   popEl: s.querySelector('[data-view-pop]'),
   onPreset: presetId => host.updateViewLayers(applyViewLayerPreset(presetId)),
   onToggle: (key, checked) => host.updateViewLayers({[key]: checked}),
   onToggleReactions: enabled => {
    if (!sheet || !host.canMutateDoc() || host.isTimeTraveling()) return;
    host.sendOp({type: 'sheet:setReactions', sheetId: sheet.id, enabled: Boolean(enabled)});
    host.showToast(enabled ? 'Emojis & röstningar aktiverade i bladet' : 'Emojis & röstningar dolda i bladet');
   },
   onToggleTimeline: () => {
    host.viewPopOpen = false;
    host.toggleTimelinePopup?.();
   },
   onReset: () =>
    host.updateViewLayers(DEFAULT_VIEW_LAYERS, {
     toast: 'Visar allt igen'
    })
  });
 }
 if (host.mergePopOpen) {
  wireMergePopover({
   popEl: s.querySelector('[data-merge-pop]'),
   onSelectScope: nextScope => {
    host.mergePopScope = nextScope;
    host.render();
   },
   onSelectStrategy: id => host.mergeSelectedCells({strategy: id, scope: host.mergePopScope || 'full'}),
   onCustomSeparator: sep => host.mergeSelectedCells({strategy: 'custom', separator: sep, scope: host.mergePopScope || 'full'}),
   onClose: () => {
    host.mergePopOpen = false;
    host.render();
   }
  });
 }
 s.querySelector('[data-action="xray-pop"]')?.addEventListener('click', togglePop('xrayPopOpen'));
 if (host.xrayPopOpen && sheet) {
  wireXrayPopover({
   popEl: s.querySelector('[data-xray-pop]'),
   onSelectLens: lens => host.setXrayLens(lens, {enable: true}),
   onToggle: () => {
    host.xrayPinned = !host.xrayPinned;
    host.render();
   },
   onJumpCell: key => {
    const p = parseCellKey(key);
    if (!p) return;
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
    host.render();
   },
   onPickTarget: key => {
    host.xraySensitivityTarget = key;
    host.xrayPinned = true;
    host.render();
   }
  });
 }
 s.querySelector('[data-action="assert-pop"]')?.addEventListener('click', togglePop('assertPopOpen'));
 if (host.assertPopOpen && sheet) {
  wireAssertPopover({
   popEl: s.querySelector('[data-assert-pop]'),
   onJumpCell: (targetSid, targetKey) => {
    const p = parseCellKey(targetKey);
    if (!p) return;
    host.assertPopOpen = false;
    if (targetSid && targetSid !== sheet.id && host.doc?.sheets?.[targetSid]) host.sendOp({type: 'sheet:setActive', sheetId: targetSid});
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
    host.render();
   },
   onQuickAdd: () => {
    host.assertPopOpen = false;
    host.startInlineEdit(cellKey(host.activeCell.col, host.activeCell.row), '=KONTROLL(; "Kontroll bruten")');
   }
  });
 }

 s.querySelector('[data-action="color-pop"]')?.addEventListener('click', togglePop('colorPopOpen'));
 if (host.colorPopOpen && sheet) {
  wireColorAndRulesPopover({
   popEl: s.querySelector('[data-color-pop]'),
   sheet,
   draft: {scope: `col:${host.activeCell.col}`, ...host.ruleDraft},
   onDraftChange: (patch, shouldRender) => {
    host.ruleDraft = {...host.ruleDraft, ...patch};
    if (shouldRender) host.render();
   },
   onApplyTone: tone => {
    host.colorPopOpen = false;
    host.sendOp({
     type: 'cell:style',
     sheetId: sheet.id,
     keys: host.selectedKeys(),
     patch: {bg: tone || ''}
    });
   },
   onAddRule: rule => {
    const wasEditing = Boolean(host.ruleDraft?.editingId && rule?.id === host.ruleDraft.editingId);
    host.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule});
    if (wasEditing) {
     host.ruleDraft = {editingId: null, op: 'gt', value: '0', value2: '', bg: 'semantic:ok', bold: false};
     host.render();
    }
    host.showToast(wasEditing ? 'Färgregel uppdaterad (Ctrl+Z ångrar)' : 'Färgregel tillagd (Ctrl+Z ångrar)');
   },
   onEditRule: ruleId => {
    const existing = (sheet.formatRules || []).find(r => r?.id === ruleId);
    if (!existing) return;
    host.ruleDraft = {
     editingId: existing.id,
     scope: existing.scope,
     op: existing.op,
     value: existing.value ?? '',
     value2: existing.value2 ?? '',
     bg: existing.bg || 'semantic:ok',
     bold: Boolean(existing.bold),
     metric: existing.metric || ''
    };
    host.render();
   },
   onCancelEditRule: () => {
    host.ruleDraft = {editingId: null, op: 'gt', value: '0', value2: '', bg: 'semantic:ok', bold: false};
    host.render();
   },
   onToggleRule: (ruleId, enabled) => {
    const existing = (sheet.formatRules || []).find(r => r?.id === ruleId);
    if (existing)
     host.sendOp({
      type: 'formatRule:upsert',
      sheetId: sheet.id,
      rule: {...existing, enabled}
     });
   },
   onDeleteRule: ruleId => {
    if (host.ruleDraft?.editingId === ruleId) {
     host.ruleDraft = {editingId: null, op: 'gt', value: '0', value2: '', bg: 'semantic:ok', bold: false};
    }
    host.sendOp({type: 'formatRule:delete', sheetId: sheet.id, ruleId});
   },
   onQuickRuleChange: text => {
    host.quickRuleText = text;
    host.quickRuleError = '';
    const okEl = s.querySelector('.a-rule-quick-ok, .a-rule-quick-err');
    const scopeVal = s.querySelector('[data-rule-scope]')?.value || `col:${host.activeCell.col}`;
    if (okEl) {
     const parsed = text.trim()
      ? parseSimpleRules(text, {
         defaultScope: scopeVal,
         activeCol: host.activeCell.col,
         activeRow: host.activeCell.row
        })
      : null;
     okEl.textContent = parsed?.ok ? `✓ ${parsed.rules.length} regel redo` : parsed?.error || '';
    }
   },
   onQuickRuleSubmit: (text, scope) => {
    const parsed = parseSimpleRules(text, {
     defaultScope: scope,
     activeCol: host.activeCell.col,
     activeRow: host.activeCell.row
    });
    if (!parsed.ok) {
     host.quickRuleText = text;
     host.quickRuleError = parsed.error || 'Ogiltig snabbregel.';
     host.render();
     return;
    }
    host.quickRuleText = '';
    host.quickRuleError = '';
    for (const rule of parsed.rules) host.sendOp({type: 'formatRule:upsert', sheetId: sheet.id, rule});
    host.showToast(`Lade till ${parsed.rules.length} ${parsed.rules.length === 1 ? 'regel' : 'regler'} (Ctrl+Z ångrar)`);
   },
   onApplyTemplate: (templateId, scope) => {
    const tpl = mergeRuleTemplates(host.doc?.ruleTemplates || {}, host.personalRuleTemplates || []).find(t => t.id === templateId);
    if (!tpl?.rules?.length) return;
    const ruleIds = tpl.rules.map((_, i) => `fr_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 5)}`);
    host.sendOp({
     type: 'ruleTemplate:apply',
     sheetId: sheet.id,
     templateId,
     rules: tpl.rules,
     scope,
     fallbackCol: host.activeCell.col,
     ruleIds
    });
    host.showToast(`Applicerade mall "${tpl.name}" (Ctrl+Z ångrar)`);
   },
   onSaveTemplate: (rawName, scope) => {
    const rules = extractTemplateRulesFromSheet(sheet, {scope});
    if (!rules.length) {
     host.showToast('Skapa minst en regel först.');
     return;
    }
    const name = safeStr(rawName).trim() || `Mall ${Object.keys(host.doc?.ruleTemplates || {}).length + 1}`;
    const template = {
     id: `rtpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
     name,
     rules
    };
    host.personalRuleTemplates = [
     ...(host.personalRuleTemplates || []).filter(t => t?.name?.toLowerCase() !== name.toLowerCase()),
     {...template, builtin: false}
    ].slice(-20);
    saveViewState('ark_rule_templates', host.personalRuleTemplates);
    host.sendOp({type: 'ruleTemplate:save', sheetId: sheet.id, template});
    host.showToast(`Sparade återanvändbar mall "${name}"`);
   },
   onDeleteTemplate: templateId => {
    host.personalRuleTemplates = (host.personalRuleTemplates || []).filter(t => t?.id !== templateId);
    saveViewState('ark_rule_templates', host.personalRuleTemplates);
    if (host.doc?.ruleTemplates?.[templateId]) host.sendOp({type: 'ruleTemplate:delete', id: templateId});
    else host.render();
    host.showToast('Tog bort regelmall');
   }
  });
 }

 s.querySelectorAll('[data-prob-inspect]').forEach(btn => {
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const key = btn.dataset.probInspect;
   const same = host.probPopKey === key;
   host.closeAllPopovers();
   host.probPopKey = same ? null : key;
   const p = parseCellKey(key);
   if (p) {
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
   }
   host.render();
  });
 });
 if (host.probPopKey && sheet) {
  wireProbInspectorPopover({
   popEl: s.querySelector('[data-prob-pop]'),
   onClose: () => {
    host.probPopKey = null;
    host.render();
   },
   onJumpCell: (targetSid, targetKey) => {
    const p = parseCellKey(targetKey);
    if (!p) return;
    host.probPopKey = null;
    if (targetSid && targetSid !== sheet.id && host.doc?.sheets?.[targetSid]) host.sendOp({type: 'sheet:setActive', sheetId: targetSid});
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
    host.render();
   },
   onInsertFormula: fnName => {
    const srcKey = host.probPopKey;
    const p = parseCellKey(srcKey);
    if (!p || !srcKey) return;
    const rightKey = cellKey(p.col + 1, p.row);
    const belowKey = cellKey(p.col, p.row + 1);
    const targetKey = !sheet.cells?.[rightKey]?.raw ? rightKey : !sheet.cells?.[belowKey]?.raw ? belowKey : rightKey;
    const formula = fnName === 'CHANS' ? `=CHANS(${srcKey}; ">0")` : `=${fnName}(${srcKey})`;
    host.probPopKey = null;
    host.sendOp({
     type: 'cell:set',
     sheetId: sheet.id,
     key: targetKey,
     raw: formula
    });
    if (fnName === 'CHANS') {
     const tp = parseCellKey(targetKey);
     if (tp)
      host.sendOp({
       type: 'col:update',
       sheetId: sheet.id,
       col: tp.col,
       patch: {type: 'percent', decimals: 1}
      });
    }
    host.showToast(`Infogade ${formula} i ${targetKey}`);
   },
   onReroll: () => {
    host.sendOp({type: 'ark:rerollSeed', all: true});
    host.showToast('Körde ny Monte Carlo-simulering');
   }
  });
 }

 if (host.lockPopKey && sheet) {
  wireLockPopover(host, s.querySelector('[data-lock-pop]'), sheet);
 }

 s.querySelectorAll('[data-ge-open]').forEach(btn => {
  btn.addEventListener('pointerdown', e => e.stopPropagation());
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const key = btn.dataset.geOpen;
   const same = host.gePopKey === key;
   host.closeAllPopovers();
   host.gePopKey = same ? null : key;
   const p = parseCellKey(key);
   if (p) {
    host.activeCell = {col: p.col, row: p.row};
    host.selAnchor = {col: p.col, row: p.row};
    host.selFocus = {col: p.col, row: p.row};
   }
   host.render();
  });
 });
 if (host.gePopKey && sheet) {
  const geKey = host.gePopKey;
  const geSpec = getGroupEstimateSpec(sheet, geKey);
  const revealed = geSpec ? isGroupEstimateRevealed(geSpec, host.workingDoc()?.facilitate) : false;
  wireGroupEstimatePopover({
   popEl: s.querySelector('[data-ge-pop]'),
   unit: geSpec?.unit || 'number',
   onClose: () => {
    host.gePopKey = null;
    host.render();
   },
   onStart: cfg => {
    host.sendOp({type: 'groupEstimate:configure', sheetId: sheet.id, key: geKey, enabled: true, ...cfg});
    host.showToast(`Startade Gruppgissning i ${geKey}`);
   },
   onSubmitValue: value => {
    host.sendOp({type: 'groupEstimate:submit', sheetId: sheet.id, key: geKey, value});
   },
   onToggleReveal: () => {
    host.sendOp({type: 'groupEstimate:reveal', sheetId: sheet.id, key: geKey, revealed: !revealed});
   },
   onOpenMc: () => {
    host.closeAllPopovers();
    host.probPopKey = geKey;
    host.render();
   },
   onRemove: () => {
    host.gePopKey = null;
    host.sendOp({type: 'groupEstimate:remove', sheetId: sheet.id, key: geKey});
    host.showToast(`Tog bort Gruppgissning från ${geKey}`);
   }
  });
 }

 wireFreezeAndSortPopovers(host, s, sheet, evalCells, togglePop);
}
