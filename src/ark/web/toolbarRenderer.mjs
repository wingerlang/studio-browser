// Verktygsrad, formellist, bladflikar, statusrad, sidfotsstatistik och banderoller för Concept | Ark.

import {computeDocumentStats, formatSaveStatusSummary} from '../../suite/docStats.mjs';
import {describeSaveState, escHtml, toolFullName, toolShortName} from '../../suite/tokens.mjs';
import {colIndexToLabel} from '../formula.mjs';
import {ARK_COLUMN_TYPES, canEditArk} from '../model.mjs';
import {analyzeSelectionPattern, inspectPatternFillAhead} from '../patterns.mjs';
import {summarizeViewLayers} from '../viewLayers.mjs';
import {XRAY_LENS_META} from '../xray.mjs';
import {renderAssertPillHtml} from './assertPopover.mjs';
import {COL_TYPE_LABELS} from './gridRenderer.mjs';
import {renderQuickCalcPopoverHtml} from './popoverRenderer.mjs';

const LOCK_SVG = `<span class="a-lock-ico" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="10" height="7" rx="1"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg></span>`;

export function renderStatsHtml(host) {
 const docStats = host.doc ? computeDocumentStats('ark', host.doc) : null;
 const saveLabel = formatSaveStatusSummary(host.saveState, host.lastSavedAt || docStats?.updatedAt);
 const idleMetaHtml = docStats
  ? `<span class="a-foot-meta"><button type="button" class="a-foot-meta-btn" data-open-about title="Om dokument (/about)">${escHtml(docStats.title)}</button><span>·</span><span>${escHtml(docStats.primaryLabel)}</span><span>·</span><button type="button" class="a-foot-meta-btn" data-open-revisions title="Revisioner (/revisions)">${escHtml(saveLabel)}</button></span>`
  : '';

 const st = host.computeSelectionStats();
 if (!st.count && !st.numCount) {
  return idleMetaHtml || '<span>Markera rader/celler för snabb Summa, Medel, Min/Max</span>';
 }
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
 if (host.selectedKeys().length > 1) {
  parts.push(
   `<button type="button" class="a-stat-btn" data-name-selection title="Namnge markerat område för användning med Ark@... i hela sviten">🏷 Namnge område</button>`
  );
  const sheet = host.activeSheet();
  if (sheet && canEditArk(host.doc, host.me)) {
   const bounds = host.selectionBounds();
   const pat = analyzeSelectionPattern(sheet, host.lastEvalCells || {}, bounds);
   if (pat && pat.confidence >= 0.9) {
    const ahead = inspectPatternFillAhead(sheet, host.lastEvalCells || {}, bounds, pat, {defaultCount: 5});
    const warnSuffix =
     ahead.wouldOverwriteCount > 0 && ahead.gapCount > 0
      ? ` · ⚠ Data om ${ahead.gapCount}`
      : ahead.wouldOverwriteCount > 0
        ? ` · ⚠ Skriver över ${ahead.wouldOverwriteCount}`
        : ' · +5';
    parts.push(
     `<button type="button" class="a-stat-btn a-pattern-pill" data-apply-pattern="values" title="Fortsätt mönster automatiskt (Ctrl+Space)">✦ Mönster: ${escHtml(pat.label)}${warnSuffix} (Ctrl+Space)</button>`,
     `<button type="button" class="a-stat-btn" data-apply-pattern="repeat" title="Upprepa exakt samma värde +5 utan uppräkning">⧉ Kopiera samma värde</button>`
    );
    if (pat.formulaTemplate) {
     parts.push(
      `<button type="button" class="a-stat-btn a-pattern-pill" data-apply-pattern="formula" title="Infoga som levande formel (${escHtml(pat.formulaTemplate)})">ƒx Formel</button>`
     );
    }
   }
  }
 }
 if (idleMetaHtml) parts.unshift(idleMetaHtml);
 return parts.join('');
}

export function renderTopbarHtml(host, ctx) {
 const {
  sheet,
  activeCellData,
  activeColType,
  activeColDatabar,
  isReadOnlyTimeline,
  roDis,
  ruleCount,
  isSortActive,
  sortBtnLabel,
  frozenRows,
  frozenCols,
  selectedTbl,
  viewLayers,
  hasRandomFormulas
 } = ctx;
 const saveUi = describeSaveState(host.saveState);
 const linkedFile = sheet ? host.linkedFiles?.get(sheet.id) || null : null;
 const liveBoardBinding = (sheet?.projectionBindings || []).find(b => b && b.sourceTool === 'whiteboard' && !b.paused) || null;
 const liveBoardPillHtml = liveBoardBinding
  ? `<span class="a-file-link-pill a-live-proj-pill" title="Synkad 1:1 med Concept | Board"><span>⇄ Live-Board</span><button type="button" class="a-live-bar-btn" data-action="open-live-board">Öppna</button></span>`
  : '';
 const linkedFileHtml = linkedFile
  ? `<span class="a-file-link-pill" title="Tvåvägskopplad fil (${escHtml(linkedFile.canWriteBack ? 'skriver direkt till disk' : 'spara via väljare/nedladdning')})"><span>⇄ ${escHtml(linkedFile.filename)}${linkedFile.dirty ? ' •' : ''}</span><button type="button" class="a-live-bar-btn" data-action="save-linked-file">Spara fil</button>${linkedFile.handle ? '<button type="button" class="a-live-bar-btn" data-action="reload-linked-file" title="Läs in filen igen">↻</button>' : ''}<button type="button" class="a-live-bar-btn is-unlink" data-action="unlink-file" title="Koppla loss fil">×</button></span>`
  : '';

 return `<header class="a-topbar">
  <div class="a-group">
   <span class="a-brand">${escHtml(toolFullName('ark'))}</span>
   <input type="text" class="a-title" data-rev-skip="1" value="${escHtml(host.workingDoc()?.title || host.doc.title)}"${roDis} aria-label="Arbetsbokens namn">
   <button type="button" class="a-btn" data-action="undo" ${!isReadOnlyTimeline && host.history?.canUndo() ? '' : 'disabled'} title="Ångra (Ctrl+Z)">↶</button>
   <button type="button" class="a-btn" data-action="redo" ${!isReadOnlyTimeline && host.history?.canRedo() ? '' : 'disabled'} title="Gör om (Ctrl+Y)">↷</button>
   <span class="a-sep"></span>
   <button type="button" class="a-btn${activeCellData?.bold ? ' on' : ''}" data-action="bold"${roDis} title="Fetstil (Ctrl+B)"><strong>B</strong></button>
   <button type="button" class="a-btn${host.colorPopOpen ? ' on' : ''}" data-action="color-pop"${roDis} title="Cellfärg & regelbaserad färgsättning">🎨${ruleCount ? '<span class="a-dot-badge"></span>' : ''}</button>
   <select class="a-select" data-col-type${roDis} aria-label="Kolumntyp" title="Kolumntyp för vald kolumn">
    ${ARK_COLUMN_TYPES.map(t => `<option value="${t}"${activeColType === t ? ' selected' : ''}>${escHtml(COL_TYPE_LABELS[t] || t)}</option>`).join('')}
   </select>
   <button type="button" class="a-btn${activeColDatabar ? ' on' : ''}" data-action="databar"${roDis} title="Visa/dölj datastaplar i aktiv kolumn">📊 Staplar</button>
   <button type="button" class="a-btn${activeCellData?.kpi ? ' on' : ''}" data-action="kpi"${roDis} title="Markera cell som KPI för Magic Finder & rapporter">★ KPI</button>
   <button type="button" class="a-btn${isSortActive || host.sortPopOpen ? ' on' : ''}" data-action="sort-pop"${roDis} title="Sortera rader eller kolumner (A–Ö, Ö–A eller återgå till normal)">${escHtml(sortBtnLabel)}</button>
   <button type="button" class="a-btn" data-action="insert-row"${roDis} title="Infoga rad">+ Rad</button>
   <button type="button" class="a-btn" data-action="insert-col"${roDis} title="Infoga kolumn">+ Kol</button>
   <button type="button" class="a-btn${frozenRows > 0 || frozenCols > 0 || host.freezePopOpen ? ' on' : ''}" data-action="freeze-pop"${roDis} title="Frys rader &amp; kolumner (eller dra i hörnets fryslist)">${LOCK_SVG}<span>${frozenRows > 0 || frozenCols > 0 ? `${frozenRows || 0}${frozenCols > 0 ? `×${frozenCols}` : ''}` : 'Lås'}</span></button>
   <button type="button" class="a-btn${selectedTbl ? ' on' : ''}" data-action="create-table"${roDis} title="${selectedTbl ? `Markerad tabell: ${escHtml(selectedTbl.name)}` : 'Skapa sök- och sorteringsbar tabell av markeringen'}">⊞ Tabell</button>
   <button type="button" class="a-btn${host.selectionHasMerge(sheet) || host.mergePopOpen ? ' on' : ''}" data-action="merge-cells"${roDis} title="${host.selectionHasMerge(sheet) ? 'Dela upp sammanslagna celler' : 'Slå ihop markerade celler'}">${host.selectionHasMerge(sheet) ? '⊟ Dela upp' : '⊟ Slå ihop'}</button>
   <button type="button" class="a-btn" data-action="create-chart"${roDis} title="Skapa diagram i ett klick av markeringen">📈 Diagram</button>
   <button type="button" class="a-btn${host.viewPopOpen || summarizeViewLayers(viewLayers) !== 'Visa' ? ' on' : ''}" data-action="view-pop" title="Välj vad som visas (diagram, tabell, text, formler)">👁 ${escHtml(summarizeViewLayers(viewLayers))}</button>
  </div>
  <div class="a-group">
   ${isReadOnlyTimeline ? `<span class="a-stat-btn a-readonly-pill" title="Skrivskyddat läge under tidsresa — använd tidslinjen nedan för att återgå till nuet">🔒 Skrivskyddat · Tidsresa</span>` : ''}
   ${host.isDemoAnonymized() ? `<span class="a-stat-btn a-pattern-pill" title="Icke-destruktivt anonymt demoläge aktivt — riktiga data är orörda">🎭 Anonymt demoläge</span>` : ''}
   ${hasRandomFormulas ? `<button type="button" class="a-btn" data-action="reroll-seed"${roDis} title="Slumpa om alla slumptal (=SLUMP, =VAL, =EXEMPEL) · Ctrl+Z ångrar">🎲 Slumpa om</button>` : ''}
   <button type="button" class="a-btn primary" data-action="finder"${roDis} title="Infoga data, mallar eller block">✦ Infoga</button>
   <button type="button" class="a-btn${host.sendPopOpen ? ' on' : ''}" data-action="send-pop" title="Skicka markerat område eller KPI till Deck, Board eller Notes">Skicka till ▾</button>
   <button type="button" class="a-btn" data-action="search" title="Sök & filtrera (Ctrl+F)">⌕</button>
   <div class="a-theme-wrap"><button type="button" class="a-btn${host.themePopOpen ? ' on' : ''}" data-action="theme-pop" title="Byt tema">🎨 Tema</button></div>
   <button type="button" class="a-btn" data-action="qr" title="Dela via QR & länk">QR</button>
   ${liveBoardPillHtml}
   ${linkedFileHtml}
   <button type="button" class="a-btn" data-action="open-data-file"${roDis} title="Öppna CSV, TSV eller tabulär JSON med tvåvägssparande">📂 CSV/JSON</button>
   <button type="button" class="a-btn" data-action="report" title="Rapport & Export (CSV, TSV, JSON, Markdown, HTML)">📄 Export</button>
   <button type="button" class="a-btn" data-action="save" data-save-state="${escHtml(host.saveState)}" title="${escHtml(saveUi.title)}"><span>${escHtml(saveUi.label)}</span></button>
  </div>
 </header>`;
}

export function renderFxBarHtml(host, ctx) {
 const {
  sheet,
  evalCells,
  activeKey,
  activeCellData,
  isReadOnlyTimeline,
  roDis,
  formulaAnalysis,
  effectiveCalc,
  assertionSummary,
  unitAnalysis,
  isFormulaActive,
  canSimulateActive
 } = ctx;
 const xrayActive = Boolean(host.xrayPinned || host.xrayAltHeld);
 const pendingPropsCount = Object.values(host.doc?.proposals || {}).filter(p => p && p.status === 'pending').length;

 return `<div class="a-fxbar${host.fxExpanded ? ' is-expanded' : ''}">
  <span class="a-addr">${escHtml(host.selectionRangeRef())}</span>
  <div class="a-calc-split">
   <button type="button" class="a-fx-badge${xrayActive ? ' on' : ''}" data-action="toggle-xray" aria-pressed="${xrayActive ? 'true' : 'false'}" title="Röntgen — ${escHtml(XRAY_LENS_META[host.xrayLens]?.label || 'Beroendepilar')} (eller håll ned Alt)">${host.xrayLens !== 'lineage' ? `fx · ${escHtml(XRAY_LENS_META[host.xrayLens]?.shortLabel || '')}` : 'fx'}</button>
   <button type="button" class="a-fx-chip a-calc-caret${host.xrayPopOpen ? ' on' : ''}" data-action="xray-pop" aria-label="Välj röntgenlins" title="Välj röntgenlins (Beroendepilar, Härkomst, Känslighet, Död kod)">▾</button>
  </div>
  ${
   host.fxExpanded
    ? `<textarea class="a-fx-input is-expanded" rows="3"${isReadOnlyTimeline ? ' readonly' : ''} placeholder="Skriv värde eller =formel (t.ex. =SUMMA(…))…" aria-label="Formelfält">${escHtml(activeCellData?.raw ?? '')}</textarea>`
    : `<input type="text" class="a-fx-input" value="${escHtml(activeCellData?.raw ?? '')}"${isReadOnlyTimeline ? ' readonly' : ''} placeholder="Skriv värde eller =formel (t.ex. =SUMMA(…))…" aria-label="Formelfält">`
  }
  <button type="button" class="a-btn a-fx-expand-btn${host.fxExpanded ? ' on' : ''}" data-action="toggle-fx-expand" title="${host.fxExpanded ? 'Förminska formelfältet' : 'Förstora formelfältet för längre text/formler'}" aria-label="Förstora formelfältet">${host.fxExpanded ? '▴' : '▾'}</button>
  <span class="a-fx-preview" data-fx-preview hidden></span>
  ${
   activeCellData?.liveRef
    ? `<div class="a-live-bar-pill" title="⚡ Live-länkad cell — uppdateras automatiskt från källan">
     <span>⚡ Live från <strong>${escHtml([toolShortName(activeCellData.liveRef.sourceTool) || activeCellData.liveRef.sourceTool, activeCellData.liveRef.sourceTitle].filter(Boolean).join(' · ') || 'Källa')}</strong></span>
     <button type="button" class="a-live-bar-btn" data-action="live-jump" data-key="${escHtml(activeKey)}">Öppna källa</button>
     <button type="button" class="a-live-bar-btn is-unlink" data-action="live-unlink" data-key="${escHtml(activeKey)}" title="Gör cellen statisk">Koppla loss</button>
    </div>`
    : ''
  }
  <div class="a-qcalc-wrap">
   <div class="a-fx-quick">
    <button type="button" class="a-fx-chip" data-quick-fn="SUMMA" title="Beräkna och placera SUMMA för markerade rader/celler">Σ Summa</button>
    <button type="button" class="a-fx-chip" data-quick-fn="MEDEL" title="Beräkna och placera MEDEL för markerade rader/celler">Medel</button>
    <button type="button" class="a-fx-chip" data-quick-fn="ANTAL" title="Beräkna och placera ANTAL för markerade rader/celler">Antal</button>
    <button type="button" class="a-fx-chip" data-quick-fn="MIN" title="Beräkna och placera MIN">Min</button>
    <button type="button" class="a-fx-chip" data-quick-fn="MAX" title="Beräkna och placera MAX">Max</button>
    <button type="button" class="a-fx-chip" data-sim-or-seek ${isFormulaActive ? `data-action="goalseek"${roDis} title="Målsök (Goal Seek): räkna baklänges till önskat resultat"` : `data-action="whatif" ${canSimulateActive && !isReadOnlyTimeline ? '' : 'disabled'} title="Live Vad-händer-om-reglage på valt invärde"`}>${isFormulaActive ? '🎯 Målsök' : '🎚 Simulera'}</button>
    <div class="a-calc-split">
     <button type="button" class="a-fx-chip${host.calcRowPrefs.filter !== 'all' || host.calcRowPrefs.showFormulas || effectiveCalc.autoActive ? ' on' : ''}" data-action="toggle-calc-filter" title="Växla filter för beräkningsrader (Alt+Shift+F) · ${formulaAnalysis.totalFormulaRows} rader">ƒx ${host.calcRowPrefs.filter === 'only-formulas' ? 'Endast formler' : host.calcRowPrefs.filter === 'hide-formulas' ? 'Döljer formler' : 'Beräkningar'}${formulaAnalysis.totalFormulaRows ? ` (${formulaAnalysis.totalFormulaRows})` : ''}</button>
     <button type="button" class="a-fx-chip a-calc-caret${host.calcPopOpen ? ' on' : ''}" data-action="calc-pop" aria-label="Inställningar för beräkningsrader" title="Visualisering, filter &amp; auto-toggle för beräkningsrader">▾</button>
    </div>
    <div class="a-sc-wrap">
     <button type="button" class="a-fx-chip${Object.keys(host.doc.scenarios || {}).length || host.showScenarioDiff || pendingPropsCount || Array.isArray(host.sandboxDraftOps) ? ' on' : ''}" data-action="scenario-pop" title="Scenario-snapshots (Bas/Optimistisk/Kris), förslagsgrenar & reglage">◈ ${escHtml(host.doc.activeScenarioId && host.doc.scenarios?.[host.doc.activeScenarioId]?.name ? host.doc.scenarios[host.doc.activeScenarioId].name : 'Scenarier')}${host.showScenarioDiff ? ' · Δ' : ''}${pendingPropsCount ? ` · 🌿${pendingPropsCount}` : ''}</button>
    </div>
    ${renderAssertPillHtml(assertionSummary, host.assertPopOpen)}
    ${unitAnalysis.summary.warningCount > 0 ? `<button type="button" class="a-unit-warn-pill" data-action="next-unit-warn" title="Hoppa till nästa enhetsvarning (${unitAnalysis.summary.warningCount} st)">⚠ ${unitAnalysis.summary.warningCount} ${unitAnalysis.summary.warningCount === 1 ? 'enhet' : 'enheter'}</button>` : ''}
   </div>
   ${renderQuickCalcPopoverHtml(host, sheet, evalCells)}
  </div>
  <div class="a-ac-host" data-ac-host></div>
 </div>`;
}

export function renderBannersHtml(host) {
 const activeProp = host.previewProposalId ? host.doc?.proposals?.[host.previewProposalId] || null : null;
 const branchBannerHtml = activeProp
  ? `<div class="a-prop-banner"><span>👁 Förhandsvisar förslag: <strong>${escHtml(activeProp.title)}</strong></span><button type="button" class="a-btn primary" style="height:22px;padding:0 8px;font-size:11px" data-prop-banner-accept="${escHtml(activeProp.id)}">✓ Verkställ</button><button type="button" class="a-btn" style="height:22px;padding:0 8px;font-size:11px" data-prop-banner-close>Stäng</button></div>`
  : Array.isArray(host.sandboxDraftOps)
    ? `<div class="a-prop-banner is-sandbox"><span>🌿 Sandlåda aktiv (${host.sandboxDraftOps.length} ${host.sandboxDraftOps.length === 1 ? 'ändring' : 'ändringar'})</span><button type="button" class="a-btn primary" style="height:22px;padding:0 8px;font-size:11px" data-sandbox-save ${host.sandboxDraftOps.length ? '' : 'disabled'}>Spara förslag</button><button type="button" class="a-btn" style="height:22px;padding:0 8px;font-size:11px" data-sandbox-cancel>Avbryt</button></div>`
    : '';
 const placementHtml = host.pendingPlacement
  ? `<div class="a-place-banner"><span>🎯 Klicka på valfri cell på arket för att placera <code>${escHtml(host.pendingPlacement.formula)}</code> (${escHtml(host.pendingPlacement.display || '')})</span><button type="button" class="a-btn" data-cancel-place>Avbryt (Esc)</button></div>`
  : '';
 return `${branchBannerHtml}${host.renderWidgetsStripHtml()}${placementHtml}`;
}

export function renderBottomBarsHtml(host, sheet, scale, roDis, isReadOnlyTimeline) {
 const showManualBy = Boolean(host.goalSeek && (host.goalSeek.customByMode || !host.goalSeek.candidates?.length));
 const goalSeekHtml = host.goalSeek
  ? `<div class="a-goalseek-bar">
   <strong>🎯 Målsök</strong>
   <span>För <strong>${escHtml(host.goalSeek.label)}</strong> (${escHtml(host.goalSeek.targetKey)}${host.goalSeek.currentDisplay ? `, nu ${escHtml(host.goalSeek.currentDisplay)}` : ''})</span>
   <label style="display:inline-flex;align-items:center;gap:4px">Vill nå: <input type="text" class="a-gs-input" data-gs-target value="${escHtml(host.goalSeek.targetValueInput)}" placeholder="${host.goalSeek.targetColType === 'percent' ? 't.ex. 25%' : 'Målvärde…'}" aria-label="Målvärde"></label>
   <label style="display:inline-flex;align-items:center;gap:4px">Genom att ändra:
    ${
     host.goalSeek.candidates?.length
      ? `<select class="a-gs-select" data-gs-by-pick aria-label="Föreslagna celler">${host.goalSeek.candidates
         .map(c => `<option value="${escHtml(c.key)}"${!showManualBy && c.key === host.goalSeek.byKey ? ' selected' : ''}>${escHtml(c.label)}</option>`)
         .join('')}<option value="__custom"${showManualBy ? ' selected' : ''}>Annan cell…</option></select>`
      : ''
    }
    ${showManualBy ? `<input type="text" class="a-gs-input sm" data-gs-by value="${escHtml(host.goalSeek.byKey)}" placeholder="B4" aria-label="Justeringscell">` : ''}
   </label>
   <span class="a-gs-preview${host.goalSeek.result && !host.goalSeek.result.ok ? ' err' : ''}" data-gs-preview>${escHtml(host.goalSeekPreviewText())}</span>
   <button type="button" class="a-btn primary" data-gs-commit ${host.goalSeek.result?.ok ? '' : 'disabled'}>Applicera</button>
   <button type="button" class="a-btn" data-gs-cancel>Avbryt</button>
  </div>`
  : '';
 const whatIfHtml = host.whatIf
  ? `<div class="a-whatif-bar">
   <strong>🎚 Vad händer om · ${escHtml(host.whatIf.label)} (${escHtml(host.whatIf.key)})</strong>
   <input type="range" class="a-whatif-range" data-whatif-range min="${host.whatIf.min}" max="${host.whatIf.max}" step="${host.whatIf.step}" value="${host.whatIf.currentNum}">
   <strong data-whatif-val>${escHtml(String(host.whatIf.currentNum))}</strong>
   <button type="button" class="a-fx-chip" data-whatif-pct="-20">-20%</button>
   <button type="button" class="a-fx-chip" data-whatif-pct="-10">-10%</button>
   <button type="button" class="a-fx-chip" data-whatif-pct="10">+10%</button>
   <button type="button" class="a-fx-chip" data-whatif-pct="20">+20%</button>
   <button type="button" class="a-fx-chip" data-whatif-pct="50">+50%</button>
   <button type="button" class="a-btn primary" data-whatif-commit>Behåll</button>
   <button type="button" class="a-btn" data-whatif-cancel>Återställ</button>
  </div>`
  : '';

 const workingTabsOrder = host.workingDoc()?.sheetOrder || host.doc.sheetOrder || [];
 const workingSheetsMap = host.workingDoc()?.sheets || host.doc.sheets || {};
 const sheetTabsHtml = workingTabsOrder
  .map(sid => {
   const s = workingSheetsMap[sid];
   if (!s) return '';
   const isActive = sid === sheet?.id;
   if (!isReadOnlyTimeline && host.editingSheetTabId === sid) {
    return `<div class="a-tab is-renaming${isActive ? ' on' : ''}" data-sheet-tab="${escHtml(sid)}"><input type="text" class="a-tab-rename-input" data-sheet-rename="${escHtml(sid)}" value="${escHtml(s.name)}" aria-label="Döp om blad ${escHtml(s.name)}"></div>`;
   }
   return `<button type="button" class="a-tab${isActive ? ' on' : ''}" data-sheet-tab="${escHtml(sid)}" title="Klicka för att byta · Dubbelklicka för att döpa om · Högerklicka för meny"><span>${escHtml(s.name)}</span>${
    !isReadOnlyTimeline && workingTabsOrder.length > 1 ? `<span class="a-tab-close" data-close-sheet="${escHtml(sid)}" title="Ta bort blad">×</span>` : ''
   }</button>`;
  })
  .join('');

 return `${whatIfHtml}${goalSeekHtml}<footer class="a-footer">
  <div class="a-tabs">${sheetTabsHtml}<button type="button" class="a-btn" data-action="add-sheet"${roDis} style="height:26px;padding:2px 8px" title="Nytt blad">+ Blad</button></div>
  <div class="a-footer-right">
   <div class="a-stats" data-ark-stats>${renderStatsHtml(host)}</div>
   <div class="a-zoom-ctrl" role="group" aria-label="Storlek på rutor och rutnät">
    <button type="button" class="a-zoom-btn" data-grid-zoom="out" ${scale <= 0.85 ? 'disabled' : ''} title="Förminska rutor">−</button>
    <button type="button" class="a-zoom-val" data-grid-zoom="reset" title="Återställ till 100%">${Math.round(scale * 100)}%</button>
    <button type="button" class="a-zoom-btn" data-grid-zoom="in" ${scale >= 1.5 ? 'disabled' : ''} title="Förstora rutor">+</button>
   </div>
  </div>
 </footer>`;
}

export function resolveSortToolbarInfo(sheet, selectedTbl) {
 const activeSort = sheet?.sortState || null;
 const isSortActive = Boolean(activeSort || selectedTbl?.sortDir);
 const sortBtnLabel = activeSort
  ? activeSort.axis === 'cols'
   ? `←→ Rad ${activeSort.row + 1} ${activeSort.dir === 'desc' ? '↓' : '↑'}`
   : `${activeSort.dir === 'desc' ? '↓' : '↑'} ${colIndexToLabel(activeSort.col)}`
  : selectedTbl?.sortDir
    ? `${selectedTbl.sortDir === 'desc' ? '↓' : '↑'} ${colIndexToLabel(selectedTbl.sortCol)}`
    : '↑↓ Sortera';
 return {isSortActive, sortBtnLabel};
}
