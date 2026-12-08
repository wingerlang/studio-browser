// Modaler och Master-panel-händelser för Concept | Deck (0 .innerHTML).

import {attachRefPicker} from '../../suite/refPicker.mjs';
import {DECK_CHART_PRESETS, formatChartItemsText, parseChartItemsText} from '../animatedCharts.mjs';
import {buildInteractivePptxOps} from '../pptxImportPlanner.mjs';
import {deckToHtml, deckToMarkdown} from '../report.mjs';
import {wireMasterDrawerEvents} from './eventsMasterDrawer.mjs';
import {pushDeckSnapshotUndo} from './slideActionsController.mjs';
import {renderSmartSlideGridHtml} from './renderSmartSlideModal.mjs';

function wireEditModal(el, slide) {
 let selectedColor = slide.accent;
 el.shell.querySelectorAll('[data-ed-color]').forEach(b =>
  b.addEventListener('click', () => {
   selectedColor = b.dataset.edColor;
   el.op({type: 'slide.update', slideId: slide.id, patch: {accent: selectedColor}});
  })
 );
 el.shell
  .querySelector('[data-ed="layout"]')
  ?.addEventListener('change', e => el.op({type: 'slide.update', slideId: slide.id, patch: {layout: e.target.value}}));
 el.shell.querySelector('[data-ed="sourcePicker"]')?.addEventListener('change', e => {
  const chosenId = e.target.value;
  const idInput = el.shell.querySelector('[data-ed="sourceId"]');
  if (idInput && chosenId) idInput.value = chosenId;
 });
 el.shell.querySelector('[data-modal-kpi-add]')?.addEventListener('click', () => {
  const kpis = Array.isArray(slide.kpis) ? [...slide.kpis] : [];
  kpis.push({value: 'Ny siffra', label: 'Nyckeltal', delta: '+0%', source: 'Manuell'});
  el.op({type: 'slide.update', slideId: slide.id, patch: {kpis}});
 });
 el.shell.querySelectorAll('[data-modal-kpi-del]').forEach(btn =>
  btn.addEventListener('click', () => {
   const idx = Number(btn.dataset.modalKpiDel);
   el.op({type: 'slide.update', slideId: slide.id, patch: {kpis: (Array.isArray(slide.kpis) ? slide.kpis : []).filter((_, i) => i !== idx)}});
  })
 );
 el.shell.querySelectorAll('[data-chart-preset]').forEach(btn =>
  btn.addEventListener('click', () => {
   const preset = DECK_CHART_PRESETS[btn.dataset.chartPreset];
   if (!preset) return;
   const typeEl = el.shell.querySelector('[data-ed="chartType"]');
   const unitEl = el.shell.querySelector('[data-ed="chartUnit"]');
   const itemsEl = el.shell.querySelector('[data-ed="chartItems"]');
   if (typeEl) typeEl.value = preset.type;
   if (unitEl) unitEl.value = preset.unit || '';
   if (itemsEl) itemsEl.value = formatChartItemsText(preset.items);
  })
 );
 el.shell.querySelector('[data-ed-save]')?.addEventListener('click', () => {
  const val = key => el.shell.querySelector(`[data-ed="${key}"]`)?.value;
  const rawInc = val('includeInToc');
  const includeInToc = rawInc === 'true' ? true : rawInc === 'false' ? false : 'auto';
  const estRaw = val('estimatedMinutes');
  const patch = {
   layout: val('layout') ?? slide.layout,
   transition: val('transition') ?? slide.transition,
   revealMode: val('revealMode') ?? slide.revealMode,
   title: val('title') ?? slide.title,
   subtitle: val('subtitle') ?? '',
   body: val('body') ?? slide.body,
   leftTitle: val('leftTitle') ?? slide.leftTitle,
   leftBody: val('leftBody') ?? slide.leftBody,
   rightTitle: val('rightTitle') ?? slide.rightTitle,
   rightBody: val('rightBody') ?? slide.rightBody,
   quoteAuthor: val('quoteAuthor') ?? slide.quoteAuthor,
   embedTool: val('embedTool') ?? slide.embedTool,
   embedRoomId: val('embedRoomId') ?? slide.embedRoomId,
   includeInToc,
   ownerName: val('ownerName') ?? slide.ownerName,
   sectionGroup: val('sectionGroup') ?? slide.sectionGroup,
   estimatedMinutes: estRaw !== '' && estRaw !== undefined ? Number(estRaw) : null,
   accent: selectedColor,
   notes: val('notes') ?? slide.notes
  };
  const kpiRows = [...el.shell.querySelectorAll('[data-kpi-row]')];
  if (kpiRows.length || el.shell.querySelector('[data-modal-kpi-list]')) {
   patch.kpis = kpiRows
    .map(row => ({
     value: row.querySelector('[data-kpi-col="value"]')?.value?.trim() || '',
     label: row.querySelector('[data-kpi-col="label"]')?.value?.trim() || '',
     delta: row.querySelector('[data-kpi-col="delta"]')?.value?.trim() || '',
     source: row.querySelector('[data-kpi-col="source"]')?.value?.trim() || ''
    }))
    .filter(k => k.value || k.label);
  }
  const spotFacts = val('spotFacts');
  if (spotFacts !== undefined || val('spotBadge') !== undefined || val('spotQr') !== undefined) {
   const facts = (spotFacts || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
     const [label = '', value = ''] = l.split('|').map(x => x.trim());
     return {label, value};
    });
   patch.spotlight = {
    ...(slide.spotlight || {}),
    dateBadge: val('spotBadge') ?? slide.spotlight?.dateBadge ?? '',
    qrUrl: val('spotQr') ?? slide.spotlight?.qrUrl ?? '',
    facts
   };
  }
  if (val('qaSubprompt') !== undefined) patch.qaConfig = {...(slide.qaConfig || {}), subprompt: val('qaSubprompt')};
  const progEl = el.shell.querySelector('[data-ed="showTocProgress"]');
  if (progEl) patch.showTocProgress = progEl.checked;
  const srcId = val('sourceId');
  if (srcId !== undefined && srcId.trim()) {
   patch.sourceBinding = {
    ...(slide.sourceBinding || {}),
    sourceId: srcId.trim(),
    viewId: (val('sourceViewId') || 'v_approved').trim(),
    layout: val('sourceLayout') || 'gallery',
    limit: Number(val('sourceLimit')) || 12,
    mode: slide.sourceBinding?.mode || 'live'
   };
   for (const k of [...el.sourceViewCache.keys()]) {
    if (k.startsWith(`${patch.sourceBinding.sourceId}:`)) el.sourceViewCache.delete(k);
   }
  }
  const chartItemsRaw = val('chartItems');
  if (chartItemsRaw !== undefined || val('chartType') !== undefined) {
   const parsedItems = parseChartItemsText(chartItemsRaw || '');
   patch.chart = {
    ...(slide.chart || {}),
    type: val('chartType') || slide.chart?.type || 'bar',
    unit: (val('chartUnit') ?? slide.chart?.unit ?? '').trim(),
    items: parsedItems.length ? parsedItems : slide.chart?.items || DECK_CHART_PRESETS.growth.items
   };
  }
  el.modalKind = null;
  el.op({type: 'slide.update', slideId: slide.id, patch});
 });
}

function wireUpcomingModal(el, slide) {
 const b = slide.dataBinding || {};
 const gatherUpcomingPatch = () => {
  const selectedUids = [...el.shell.querySelectorAll('[data-up-pick]:checked')].map(node => node.dataset.upPick);
  const customOverrides = {...(b.customOverrides || {})};
  el.shell.querySelectorAll('[data-up-note]').forEach(inp => {
   const uid = inp.dataset.upNote;
   const note = inp.value.trim();
   if (note) customOverrides[uid] = {...(customOverrides[uid] || {}), note};
   else if (customOverrides[uid]) delete customOverrides[uid].note;
  });
  return {
   ...b,
   horizonDays: Number(el.shell.querySelector('[data-up="horizonDays"]')?.value) || 60,
   viewStyle: el.shell.querySelector('[data-up="viewStyle"]')?.value || 'timeline',
   includeOutlook: Boolean(el.shell.querySelector('[data-up="includeOutlook"]')?.checked),
   selectedUids,
   customOverrides,
   routineFooter: el.shell.querySelector('[data-up="routineFooter"]')?.value ?? '',
   promptFooter: el.shell.querySelector('[data-up="promptFooter"]')?.value ?? ''
  };
 };
 el.shell.querySelector('[data-up-sync]')?.addEventListener('click', async () => {
  await el.op({type: 'slide.update', slideId: slide.id, patch: {dataBinding: gatherUpcomingPatch()}});
  const updatedSlide = el.doc?.slides?.find(s => s.id === slide.id) ?? slide;
  await el.syncUpcomingEvents(updatedSlide);
 });
 el.shell.querySelector('[data-up-manual-form]')?.addEventListener('submit', async e => {
  e.preventDefault();
  const title = e.target.querySelector('[name="mTitle"]')?.value?.trim();
  if (!title) return;
  const cur = gatherUpcomingPatch();
  const uid = `manual_${Date.now().toString(36)}`;
  const nextManual = [
   ...(b.manualItems || []),
   {
    uid,
    source: 'manual',
    date: e.target.querySelector('[name="mDate"]')?.value?.trim() || '',
    title,
    location: e.target.querySelector('[name="mLoc"]')?.value?.trim() || ''
   }
  ];
  await el.op({type: 'slide.update', slideId: slide.id, patch: {dataBinding: {...cur, manualItems: nextManual, selectedUids: [...cur.selectedUids, uid]}}});
 });
 el.shell.querySelectorAll('[data-up-lift]').forEach(btn =>
  btn.addEventListener('click', async () => {
   const uid = btn.dataset.upLift;
   const item = [...(b.cachedItems ?? []), ...(b.manualItems ?? [])].find(it => it.uid === uid);
   if (!item) return;
   el.modalKind = null;
   await el.op({type: 'slide.createFromEvent', afterId: slide.id, event: item});
  })
 );
 el.shell.querySelector('[data-up-save]')?.addEventListener('click', async () => {
  const nextBinding = gatherUpcomingPatch();
  el.modalKind = null;
  await el.op({type: 'slide.update', slideId: slide.id, patch: {dataBinding: nextBinding}});
 });
}

function wireFacilitateAndMasterModal(el, slide) {
 if (el.modalKind === 'facilitate') {
  el.shell
   .querySelectorAll('[data-perm-edit]')
   .forEach(b => b.addEventListener('click', () => el.op({type: 'deck.permissions', editMode: b.dataset.permEdit})));
  el.shell.querySelectorAll('[data-perm-nav]').forEach(b => b.addEventListener('click', () => el.op({type: 'deck.permissions', navMode: b.dataset.permNav})));
  el.shell.querySelector('[data-perm-qa]')?.addEventListener('click', e => el.op({type: 'deck.permissions', allowQa: e.currentTarget.dataset.permQa === '1'}));
  el.shell
   .querySelector('[data-perm-rx]')
   ?.addEventListener('click', e => el.op({type: 'deck.permissions', allowReactions: e.currentTarget.dataset.permRx === '1'}));
  el.shell.querySelectorAll('[data-fac-theme]').forEach(b => b.addEventListener('click', () => el.setThemeInstant(b.dataset.facTheme)));
  el.shell.querySelectorAll('[data-fac-timer]').forEach(b =>
   b.addEventListener('click', () => {
    const ms = Number(b.dataset.facTimer);
    el.op({type: 'deck.timer', timer: ms > 0 ? {endsAt: Date.now() + ms, durationMs: ms} : null});
   })
  );
  el.shell.querySelectorAll('[data-fac-wm]').forEach(b =>
   b.addEventListener('click', () => {
    const act = b.dataset.facWm;
    if (act === 'none') return el.op({type: 'deck.watermark', watermark: null});
    if (act === 'consid') return el.op({type: 'deck.watermark', watermark: {preset: 'consid', text: '', style: 'center', opacity: 0.08}});
    const text = el.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
    el.op({type: 'deck.watermark', watermark: text ? {preset: 'custom', text, style: 'center', opacity: 0.08} : null});
   })
  );
  el.shell.querySelector('[data-fac-save-close]')?.addEventListener('click', async () => {
   const text = el.shell.querySelector('[data-fac-wm-text]')?.value?.trim() || '';
   if (text) await el.op({type: 'deck.watermark', watermark: {preset: 'custom', text, style: 'center', opacity: 0.08}});
   el.modalKind = null;
   el.render();
  });
 }

 wireMasterDrawerEvents(el, slide);
}

export function wireDeckModalEvents(el, slide) {
 el.shell
  .querySelectorAll('[data-rx]')
  .forEach(b => b.addEventListener('click', () => el.op({type: 'reaction.send', slideId: slide?.id, emoji: b.dataset.rx})));
 el.shell.querySelector('[data-modal-close]')?.addEventListener('click', () => {
  el.modalKind = null;
  el.render();
 });
 const modalBg = el.shell.querySelector('.deck-modal-bg');
 if (modalBg) {
  let pointerDownOnBg = null;
  modalBg.addEventListener('pointerdown', e => {
   pointerDownOnBg = e.target === modalBg;
  });
  modalBg.addEventListener('click', e => {
   if (e.target === modalBg && pointerDownOnBg !== false) {
    el.modalKind = null;
    el.render();
   }
   pointerDownOnBg = null;
  });
 }

 if (el.modalKind === 'edit' && slide) wireEditModal(el, slide);
 if (el.modalKind === 'context') {
  const cval = k => el.shell.querySelector(`[data-ctx="${k}"]`)?.value ?? '';
  el.shell.querySelectorAll('[data-ctx-token]').forEach(btn =>
   btn.addEventListener('click', () => {
    navigator.clipboard?.writeText?.(btn.dataset.ctxToken);
    btn.classList.add('primary');
   })
  );
  el.shell.querySelector('[data-ctx-freeze]')?.addEventListener('click', async e => {
   await el.op({
    type: 'deck.context.set',
    action: e.currentTarget.dataset.ctxFreeze,
    officeName: cval('officeName'),
    meetingDate: cval('meetingDate'),
    meetingTime: cval('meetingTime'),
    periodStart: cval('periodStart'),
    periodEnd: cval('periodEnd')
   });
   el.modalKind = null;
   el.render();
  });
  el.shell.querySelector('[data-ctx-save]')?.addEventListener('click', async () => {
   await el.op({
    type: 'deck.context.set',
    officeName: cval('officeName'),
    meetingDate: cval('meetingDate'),
    meetingTime: cval('meetingTime'),
    periodStart: cval('periodStart'),
    periodEnd: cval('periodEnd')
   });
   el.modalKind = null;
   el.render();
  });
 }
 if (el.modalKind === 'upcoming' && slide) wireUpcomingModal(el, slide);
 if (el.modalKind === 'slash') {
  const searchEl = el.shell.querySelector('[data-slash-search]');
  const gridEl = el.shell.querySelector('[data-smart-grid]');
  const bindCards = () => {
   el.shell
    .querySelectorAll('[data-slash-add]')
    .forEach(btn => btn.addEventListener('click', () => void el.addSmartSlidePreset(btn.dataset.slashAdd, slide?.id)));
  };
  const refreshGrid = () => {
   if (!gridEl) {
    el.render();
    return;
   }
   el._setNodeHtml(gridEl, renderSmartSlideGridHtml(el.slashQuery, el.slashCategory || 'all'));
   bindCards();
  };
  searchEl?.focus();
  searchEl?.addEventListener('input', e => {
   el.slashQuery = e.target.value;
   refreshGrid();
  });
  searchEl?.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    const firstCard = el.shell.querySelector('[data-slash-add]');
    if (firstCard?.dataset?.slashAdd) {
     e.preventDefault();
     void el.addSmartSlidePreset(firstCard.dataset.slashAdd, slide?.id);
    }
   }
  });
  el.shell.querySelectorAll('[data-smart-cat]').forEach(btn =>
   btn.addEventListener('click', () => {
    el.slashCategory = btn.dataset.smartCat || 'all';
    el.shell.querySelectorAll('[data-smart-cat]').forEach(other => {
     const on = (other.dataset.smartCat || 'all') === el.slashCategory;
     other.classList.toggle('primary', on);
     other.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    refreshGrid();
   })
  );
  bindCards();
 }
 if (el.modalKind === 'pptx-import' && el.pptxDraft) {
  const draft = el.pptxDraft;
  el.shell.querySelectorAll('[data-pptx-mode]').forEach(btn =>
   btn.addEventListener('click', () => {
    draft.mode = btn.dataset.pptxMode;
    el.render();
   })
  );
  el.shell.querySelectorAll('[data-pptx-fidelity]').forEach(btn =>
   btn.addEventListener('click', () => {
    draft.fidelity = btn.dataset.pptxFidelity === 'deck-theme' ? 'deck-theme' : 'preserve';
    el.render();
   })
  );
  el.shell.querySelectorAll('[data-pptx-all]').forEach(btn =>
   btn.addEventListener('click', () => {
    const on = btn.dataset.pptxAll === '1';
    for (const s of draft.slides) s.selected = on;
    el.render();
   })
  );
  el.shell.querySelectorAll('[data-pptx-slide-check]').forEach(chk =>
   chk.addEventListener('change', () => {
    const idx = Number(chk.dataset.pptxSlideCheck);
    if (draft.slides[idx]) draft.slides[idx].selected = chk.checked;
    el.render();
   })
  );
  el.shell.querySelectorAll('[data-pptx-focus]').forEach(btn =>
   btn.addEventListener('click', () => {
    draft.focusIndex = Number(btn.dataset.pptxFocus) || 0;
    el.render();
   })
  );
  const focusSlide = draft.slides[draft.focusIndex || 0];
  if (focusSlide) {
   el.shell.querySelectorAll('[data-pptx-part]').forEach(chk =>
    chk.addEventListener('change', () => {
     const part = chk.dataset.pptxPart;
     if (part === 'title') focusSlide.includeTitle = chk.checked;
     else if (part === 'subtitle') focusSlide.includeSubtitle = chk.checked;
     else if (part === 'notes') focusSlide.includeNotes = chk.checked;
     else if (part === 'bg') focusSlide.includeBackground = chk.checked;
     el.render();
    })
   );
   el.shell.querySelectorAll('[data-pptx-block]').forEach(chk =>
    chk.addEventListener('change', () => {
     const blkIdx = Number(chk.dataset.pptxBlock);
     if (focusSlide.selectedBlocks) focusSlide.selectedBlocks[blkIdx] = chk.checked;
     el.render();
    })
   );
   el.shell.querySelectorAll('[data-pptx-bullet]').forEach(chk =>
    chk.addEventListener('change', () => {
     const bIdx = Number(chk.dataset.pptxBullet);
     focusSlide.selectedBullets[bIdx] = chk.checked;
     el.render();
    })
   );
   el.shell.querySelectorAll('[data-pptx-img]').forEach(chk =>
    chk.addEventListener('change', () => {
     const imgIdx = Number(chk.dataset.pptxImg);
     focusSlide.selectedImages[imgIdx] = chk.checked;
     el.render();
    })
   );
  }
  el.shell.querySelector('[data-pptx-commit]')?.addEventListener('click', async () => {
   const beforeSnap = el.makeSnapshot();
   const existingIds = (el.doc?.slides || []).map(s => s.id);
   const {ops, warnings} = buildInteractivePptxOps(draft, {
    afterId: slide?.id || null,
    existingSlideIds: existingIds,
    activeSlide: slide || null,
    maxTotalSlides: 60
   });
   if (!ops.length) {
    el.showToast(warnings[0] || 'Inget valt att importera.');
    return;
   }
   el.modalKind = null;
   el.pptxDraft = null;
   let applied = 0;
   for (const op of ops) {
    const res = await el.op(op, {skipHistory: true});
    if (res && res.ok === false) {
     if (res.error) el.showToast(res.error);
     break;
    }
    applied += 1;
   }
   if (applied > 0) {
    pushDeckSnapshotUndo(el, 'PowerPoint-import', beforeSnap);
    const warnTxt = warnings.length ? ` (${warnings[0]})` : '';
    el.showToast(`Importerade från ${draft.fileName} ✓${warnTxt}`);
   } else {
    el.render();
   }
  });
 }
 if (el.modalKind === 'qa') {
  el.shell.querySelector('[data-qa-form]')?.addEventListener('submit', e => {
   e.preventDefault();
   const input = e.target.querySelector('[name="qaText"]');
   const text = input?.value?.trim();
   if (!text) return;
   input.value = '';
   el.op({type: 'qa.add', slideId: slide?.id, text});
  });
  el.shell.querySelectorAll('[data-qa-res]').forEach(b => b.addEventListener('click', () => el.op({type: 'qa.resolve', qaId: b.dataset.qaRes})));
  el.shell.querySelectorAll('[data-qa-del]').forEach(b => b.addEventListener('click', () => el.op({type: 'qa.delete', qaId: b.dataset.qaDel})));
 }
 if (el.modalKind === 'report') {
  el.shell.querySelectorAll('[data-rep-tab]').forEach(b =>
   b.addEventListener('click', () => {
    el.reportTab = b.dataset.repTab;
    el.render();
   })
  );
  el.shell.querySelector('[data-rep-copy]')?.addEventListener('click', () => navigator.clipboard?.writeText?.(deckToMarkdown(el.doc)));
  el.shell.querySelector('[data-rep-dl]')?.addEventListener('click', () => {
   const blob = new Blob([deckToHtml(el.doc)], {type: 'text/html;charset=utf-8'});
   const a = document.createElement('a');
   a.href = URL.createObjectURL(blob);
   a.download = `${el.doc.title || 'studio-deck'}.html`;
   a.click();
   URL.revokeObjectURL(a.href);
  });
 }
 wireFacilitateAndMasterModal(el, slide);
}
