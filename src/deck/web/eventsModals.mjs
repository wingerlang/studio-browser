// Modaler och Master-panel-händelser för Concept | Deck (0 .innerHTML).

import {attachRefPicker} from '../../suite/refPicker.mjs';
import {deckToHtml, deckToMarkdown} from '../report.mjs';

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

 if (el.modalKind === 'master') {
  const val = k => el.shell.querySelector(`[data-m="${k}"]`)?.value ?? '';
  const updateTarget = (target, patch) =>
   target === 'slideNumber' ? el.op({type: 'deck.master', slideNumber: patch}) : el.op({type: 'deck.master', zones: {[target]: patch}});
  const getTargetCfg = target => (target === 'slideNumber' ? el.master.slideNumber : el.master.zones[target] || {});
  el.shell.querySelectorAll('[data-m-tab]').forEach(btn =>
   btn.addEventListener('click', () => {
    el.masterTab = btn.dataset.mTab;
    el.render();
   })
  );
  el.shell
   .querySelectorAll('[data-m-sn-mode]')
   .forEach(btn => btn.addEventListener('click', () => void el.op({type: 'deck.master', slideNumber: {mode: btn.dataset.mSnMode}})));
  el.shell.querySelectorAll('[data-m-sn-pos]').forEach(btn =>
   btn.addEventListener('click', () => {
    const curMode = el.master.slideNumber.mode;
    void el.op({type: 'deck.master', slideNumber: {position: btn.dataset.mSnPos, ...(curMode === 'off' ? {mode: 'number'} : {})}});
   })
  );
  el.shell.querySelectorAll('[data-m-align]').forEach(btn =>
   btn.addEventListener('click', () => {
    const [target, align] = btn.dataset.mAlign.split(':');
    void updateTarget(target, {align});
   })
  );
  el.shell.querySelectorAll('[data-m-orient]').forEach(btn =>
   btn.addEventListener('click', () => {
    const [target, orientation] = btn.dataset.mOrient.split(':');
    void updateTarget(target, {orientation, rotation: 0});
   })
  );
  el.shell.querySelectorAll('[data-m-rot-delta]').forEach(btn =>
   btn.addEventListener('click', () => {
    const [target, d] = btn.dataset.mRotDelta.split(':');
    let next = (Number(getTargetCfg(target).rotation) || 0) + Number(d);
    if (next > 180) next -= 360;
    if (next < -180) next += 360;
    void updateTarget(target, {rotation: next});
   })
  );
  el.shell.querySelectorAll('[data-m-rot-set]').forEach(btn =>
   btn.addEventListener('click', () => {
    const [target, angle] = btn.dataset.mRotSet.split(':');
    void updateTarget(target, {rotation: Number(angle), orientation: 'horizontal'});
   })
  );
  el.shell.querySelectorAll('[data-m-nudge]').forEach(btn =>
   btn.addEventListener('click', e => {
    const [target, dxRaw, dyRaw] = btn.dataset.mNudge.split(':');
    const mult = e.shiftKey ? 3 : 1;
    const cur = getTargetCfg(target);
    void updateTarget(target, {offsetX: (Number(cur.offsetX) || 0) + Number(dxRaw) * mult, offsetY: (Number(cur.offsetY) || 0) + Number(dyRaw) * mult});
   })
  );
  el.shell
   .querySelectorAll('[data-m-reset-pos]')
   .forEach(btn =>
    btn.addEventListener('click', () => void updateTarget(btn.dataset.mResetPos, {offsetX: 0, offsetY: 0, rotation: 0, orientation: 'horizontal'}))
   );
  el.shell
   .querySelector('[data-m-footer-title]')
   ?.addEventListener('change', e => void el.op({type: 'deck.master', showDeckTitleInFooter: Boolean(e.target.checked)}));
  const liveTextInp = el.shell.querySelector('[data-m-live-text]');
  if (liveTextInp) {
   attachRefPicker(liveTextInp, el.buildDeckInlinePickerOptions(slide));
   const zoneKey = liveTextInp.dataset.mLiveText;
   liveTextInp.addEventListener('change', e => void el.op({type: 'deck.master', [zoneKey]: e.target.value}));
   liveTextInp.addEventListener('blur', e => {
    if (e.target.value !== el.master[zoneKey]) void el.op({type: 'deck.master', [zoneKey]: e.target.value});
   });
  }
  el.shell.querySelector('[data-m="font"]')?.addEventListener('change', e => void el.op({type: 'deck.master', font: e.target.value}));
  el.shell
   .querySelector('[data-m-reset-slide]')
   ?.addEventListener('click', () => slide && void el.op({type: 'slide.update', slideId: slide.id, patch: {stageSize: null}}));
  el.shell
   .querySelector('[data-m-apply-size]')
   ?.addEventListener('click', () => void el.op({type: 'deck.master', stageSize: {w: Number(val('stageW')) || 960, h: Number(val('stageH')) || 540}}));
 }
}

export function wireDeckModalEvents(el, slide) {
 el.shell
  .querySelectorAll('[data-rx]')
  .forEach(b => b.addEventListener('click', () => el.op({type: 'reaction.send', slideId: slide?.id, emoji: b.dataset.rx})));
 el.shell.querySelector('[data-modal-close]')?.addEventListener('click', () => {
  el.modalKind = null;
  el.render();
 });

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
  searchEl?.focus();
  searchEl?.addEventListener('input', e => {
   el.slashQuery = e.target.value;
   el.render();
   const nextInp = el.shell.querySelector('[data-slash-search]');
   if (nextInp) {
    nextInp.focus();
    nextInp.setSelectionRange(nextInp.value.length, nextInp.value.length);
   }
  });
  el.shell
   .querySelectorAll('[data-slash-add]')
   .forEach(btn => btn.addEventListener('click', () => void el.addSmartSlidePreset(btn.dataset.slashAdd, slide?.id)));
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
