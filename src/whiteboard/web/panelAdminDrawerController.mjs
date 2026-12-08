// Facilitatorns sidopanel: körschema, rundor, röstning, regler, mallar, vattenmärke och avslut.

import {findOpenSpot, newId} from '../model.mjs';
import {TEMPLATES} from '../templates.mjs';
import {toast} from './fx.mjs';
import {DEFAULT_PHASES, buildAdminFlowTab, buildAdminReportTab, buildAdminRulesTab, buildAdminSurfaceTab, refreshVotingUi} from './panelAdminTabs.mjs';
import {confirmDialog, dom, iconNode, loadCustomTemplates, saveCustomTemplate} from './panelDom.mjs';
import {openExport} from './panelExportController.mjs';
import {openReplay} from './panelModalsController.mjs';

/** Ge mallens id:n ett unikt prefix när den läggs bredvid befintligt innehåll. */
function prefixTemplate(tpl, unique) {
 if (!unique) return tpl;
 const p = Date.now().toString(36);
 return {
  ...tpl,
  sections: tpl.sections.map(s => ({...s, id: `${s.id}_${p}`})),
  notes: tpl.notes.map(n => ({...n, id: `${n.id}_${p}`}))
 };
}

export function openAdminDrawer(board) {
 const layer = board.$('.layer');
 const s = board.doc.settings;
 const wm = s.watermark ?? {preset: 'none', text: '', imageUrl: '', style: 'center', opacity: 0.08};
 let templates = [...Object.values(TEMPLATES), ...Object.values(loadCustomTemplates())];

 const tabs = [
  {id: 'flow', label: 'Flöde'},
  {id: 'rules', label: 'Regler'},
  {id: 'surface', label: 'Yta'},
  {id: 'report', label: 'Rapport'}
 ];
 let activeTab = board._adminTab ?? 'flow';

 const drawer = dom(
  'aside',
  {className: 'drawer', role: 'dialog', 'aria-label': 'Facilitatorpanel'},
  dom(
   'header',
   null,
   dom('h2', iconNode('sliders', 17), ' Facilitera'),
   dom('button', {type: 'button', className: 'mini close', 'aria-label': 'Stäng'}, iconNode('x', 18))
  ),
  dom(
   'div',
   {className: 'drawer-tabs', role: 'tablist', 'aria-label': 'Facilitera-flikar'},
   tabs.map(t =>
    dom(
     'button',
     {
      type: 'button',
      role: 'tab',
      'aria-selected': String(t.id === activeTab),
      'data-dtab': t.id,
      className: t.id === activeTab ? 'on' : ''
     },
     t.label
    )
   )
  ),
  buildAdminFlowTab(board, s, activeTab !== 'flow'),
  buildAdminRulesTab(s, activeTab !== 'rules'),
  buildAdminSurfaceTab(board, wm, templates, activeTab !== 'surface'),
  buildAdminReportTab(board, activeTab !== 'report')
 );
 const backdrop = dom('div', {className: 'drawer-backdrop'}, drawer);
 layer.replaceChildren(backdrop);

 fetch(`${board.server}/api/templates`)
  .then(r => (r.ok ? r.json() : null))
  .then(list => {
   if (!Array.isArray(list) || !list.length) return;
   const byId = new Map(templates.map(t => [t.id, t]));
   for (const r of list) if (!byId.has(r.id)) byId.set(r.id, r);
   templates = [...byId.values()];
   const sel = drawer.querySelector('select[name=template]');
   if (sel) sel.replaceChildren(...templates.map(t => dom('option', {value: t.id}, `${t.emoji ?? ''} ${t.name}`)));
  })
  .catch(() => {});

 let closed = false;
 const onEsc = e => {
  if (e.key === 'Escape' && !closed) {
   e.stopPropagation();
   close();
  }
 };
 const close = () => {
  if (closed) return;
  closed = true;
  globalThis.removeEventListener('keydown', onEsc, true);
  layer.replaceChildren();
 };
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop || e.target.closest('.close')) close();
 });
 globalThis.addEventListener('keydown', onEsc, true);

 drawer.addEventListener('change', e => {
  const input = e.target;
  if (['template', 'ghostSeconds', 'tplName', 'wmPreset', 'wmText', 'wmImageUrl', 'wmStyle', 'wmOpacity'].includes(input.name)) return;
  const value = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
  board.op({type: 'board.settings', patch: {[input.name]: value}}).then(r => {
   if (r.ok) refreshVotingUi(drawer, board.doc.settings);
  });
 });

 drawer.querySelector('#tpl-save-form').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const name = form.tplName.value.trim();
  if (!name) return;
  const id = `custom_${Date.now().toString(36)}`;
  const tpl = {
   id,
   name,
   emoji: '📌',
   title: name,
   sections: Object.values(board.doc.sections ?? {}).map(sec => ({...sec})),
   notes: Object.values(board.doc.notes ?? {}).map(n => ({...n})),
   settings: {...(board.doc.settings ?? {})}
  };
  saveCustomTemplate(id, tpl);
  const sel = drawer.querySelector('[name=template]');
  if (sel) {
   sel.append(dom('option', {value: id}, `📌 ${name}`));
   sel.value = id;
  }
  if (board.server) {
   try {
    await fetch(`${board.server}/api/boards/${encodeURIComponent(board.boardId)}/template`, {
     method: 'POST',
     headers: {'content-type': 'application/json'},
     body: JSON.stringify({name})
    });
   } catch {
    // Saved locally even if host has no /template endpoint
   }
  }
  form.hidden = true;
  toast(board.boardEl, `Mallen ”${name}” är sparad.`);
 });

 drawer.addEventListener('click', async e => {
  const dtab = e.target.closest('[data-dtab]')?.dataset.dtab;
  if (dtab) {
   activeTab = dtab;
   board._adminTab = dtab;
   drawer.querySelectorAll('[data-dtab]').forEach(b => {
    const on = b.dataset.dtab === dtab;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', String(on));
   });
   drawer.querySelectorAll('[data-dpanel]').forEach(p => {
    p.hidden = p.dataset.dpanel !== dtab;
   });
   return;
  }
  const phaseIdx = e.target.closest('[data-phase]')?.dataset.phase;
  if (phaseIdx !== undefined) {
   const idx = Number(phaseIdx);
   await board.applyPhase(idx, DEFAULT_PHASES);
   drawer.querySelectorAll('[data-phase]').forEach(b => b.classList.toggle('on', Number(b.dataset.phase) === idx));
   return;
  }
  const modeBtn = e.target.closest('[data-pickmode]');
  if (modeBtn) {
   const pickMode = modeBtn.dataset.pickmode;
   const r = await board.op({type: 'board.settings', patch: {pickMode}});
   if (r.ok) refreshVotingUi(drawer, board.doc.settings);
   return;
  }
  const nBtn = e.target.closest('[data-pickn]');
  if (nBtn) {
   const pickLimit = Number(nBtn.dataset.pickn);
   drawer.querySelector('input[name="pickLimit"]').value = String(pickLimit);
   const r = await board.op({type: 'board.settings', patch: {pickLimit}});
   if (r.ok) refreshVotingUi(drawer, board.doc.settings);
   return;
  }
  const bBtn = e.target.closest('[data-budgetn]');
  if (bBtn) {
   const pointBudget = Number(bBtn.dataset.budgetn);
   drawer.querySelector('input[name="pointBudget"]').value = String(pointBudget);
   const r = await board.op({type: 'board.settings', patch: {pointBudget}});
   if (r.ok) refreshVotingUi(drawer, board.doc.settings);
   return;
  }
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (!a) return;
  await handleAdminAction(board, drawer, a, close);
 });
}

async function handleAdminAction(board, drawer, a, close) {
 const center = board.viewCenter();
 const tplId = drawer.querySelector('[name=template]')?.value;
 if (a === 'phase-next') {
  const nextIdx = board.doc.settings.phase ? (board.doc.settings.phase.index + 1) % DEFAULT_PHASES.length : 0;
  await board.applyPhase(nextIdx, DEFAULT_PHASES);
  close();
 } else if (a === 'phase-clear') {
  await board.op({type: 'phase.set', phase: null});
  close();
 } else if (a === 'spotlight') {
  await board.toggleSpotlight?.();
  close();
 } else if (a === 'wm-apply') {
  const preset = drawer.querySelector('[name=wmPreset]').value;
  const text = drawer.querySelector('[name=wmText]').value.trim();
  const imageUrl = drawer.querySelector('[name=wmImageUrl]').value.trim();
  const style = drawer.querySelector('[name=wmStyle]').value;
  const opacity = Number(drawer.querySelector('[name=wmOpacity]').value);
  const hasAny = preset === 'consid' || Boolean(text) || (preset === 'image' && Boolean(imageUrl));
  const r = await board.op({type: 'board.settings', patch: {watermark: hasAny ? {preset, text, imageUrl, style, opacity} : null}});
  if (r.ok) toast(board.boardEl, hasAny ? 'Vattenmärke uppdaterat.' : 'Vattenmärke borttaget.');
 } else if (a === 'wm-clear') {
  drawer.querySelector('[name=wmPreset]').value = 'none';
  drawer.querySelector('[name=wmText]').value = '';
  drawer.querySelector('[name=wmImageUrl]').value = '';
  const r = await board.op({type: 'board.settings', patch: {watermark: null}});
  if (r.ok) toast(board.boardEl, 'Vattenmärke borttaget.');
 } else if (a === 'ghost') {
  await board.op({type: 'round.ghost', seconds: Number(drawer.querySelector('[name=ghostSeconds]').value)});
  close();
 } else if (a === 'reveal') {
  await board.op({type: 'round.reveal'});
  close();
 } else if (a === 'magnet') {
  const r = await board.op({type: 'magnet.run'});
  if (r.ok) {
   close();
   const groups = (board.doc?.clusters ?? []).filter(c => c.label !== 'Övrigt');
   toast(
    board.boardEl,
    groups.length ? `Grupperade lapparna i ${groups.length} teman efter innehåll.` : 'Hittade inga tydliga teman – lägg till fler lappar med text.'
   );
   setTimeout(() => board.fit(), 400);
  }
 } else if (a === 'unmagnet') {
  board.op({type: 'clusters.clear'});
 } else if (a === 'summon') {
  board.summonAll?.();
 } else if (a === 'celebrate') {
  board.celebrateAll?.();
 } else if (a === 'fit') {
  board.fit();
 } else if (a === 'section') {
  close();
  await board.createSection();
 } else if (a === 'pinned') {
  close();
  await board.createNote({text: 'Instruktion: ', color: '#ffffff', pinned: true});
 } else if (a === 'tpl-add' || a === 'tpl-replace') {
  if (a === 'tpl-replace') {
   const ok = globalThis.confirm ? globalThis.confirm('Ersätta allt med mallen? Alla nuvarande sektioner och lappar på boardet tas bort.') : true;
   if (!ok) return;
  }
  const custom = loadCustomTemplates();
  let tpl = TEMPLATES[tplId] || custom[tplId];
  if (!tpl) {
   try {
    const res = await fetch(`${board.server}/api/templates/${encodeURIComponent(tplId)}`);
    if (res.ok) tpl = await res.json();
   } catch {
    // ignore
   }
  }
  if (!tpl) {
   toast(board.boardEl, 'Kunde inte hitta mallen.', {tone: 'warn'});
   return;
  }
  const boxes = [...Object.values(board.doc.sections), ...Object.values(board.doc.notes)];
  const offsetX = a === 'tpl-add' && boxes.length ? Math.max(...boxes.map(b => b.x + b.w)) + 200 : 0;
  const r = await board.op({type: 'board.load', template: prefixTemplate(tpl, a === 'tpl-add'), replace: a === 'tpl-replace', offsetX});
  if (r.ok) {
   close();
   setTimeout(() => board.fit(), 200);
   toast(board.boardEl, a === 'tpl-replace' ? `Laddade mallen ”${tpl.name}”.` : `La till mallen ”${tpl.name}”.`);
  }
 } else if (a === 'tpl-save') {
  const form = drawer.querySelector('#tpl-save-form');
  form.hidden = false;
  const inp = form.querySelector('input');
  inp.focus();
  inp.select();
 } else if (a === 'tpl-save-cancel') {
  drawer.querySelector('#tpl-save-form').hidden = true;
 } else if (a === 'export') {
  openExport(board);
 } else if (a === 'replay') {
  openReplay(board);
 } else if (a === 'checkin-scale') {
  close();
  const spot = findOpenSpot(board.doc, board.activeTabId || 'tab_main', 480, 170, center);
  await board.op({
   type: 'checkin.create',
   id: newId('chk'),
   kind: 'scale',
   tabId: board.activeTabId || 'tab_main',
   title: 'Var landar du just nu?',
   leftLabel: 'Tveksam',
   rightLabel: 'Trygg',
   x: spot.x,
   y: spot.y,
   w: 480,
   h: 170
  });
 } else if (a === 'checkin-matrix') {
  close();
  const spot = findOpenSpot(board.doc, board.activeTabId || 'tab_main', 400, 320, center);
  await board.op({
   type: 'checkin.create',
   id: newId('chk'),
   kind: 'matrix',
   tabId: board.activeTabId || 'tab_main',
   title: 'Energi vs Tydlighet',
   leftLabel: 'Oklar',
   rightLabel: 'Tydlig',
   topLabel: 'Hög energi',
   bottomLabel: 'Låg energi',
   x: spot.x,
   y: spot.y,
   w: 400,
   h: 320
  });
 } else if (a === 'teams-merge') {
  if (await board.mergeTabsToMain?.()) close();
 } else if (a === 'teams-shuffle' || a === 'teams-tabs' || a === 'teams-sections') {
  const count = Math.max(2, Math.min(6, Number(drawer.querySelector('[name=teamCount]')?.value) || 2));
  const teamsHidden = Boolean(drawer.querySelector('[name=teamsHidden]')?.checked);
  if (a === 'teams-shuffle') {
   const teams = board.shuffleTeams?.(count) ?? [];
   drawer._teams = teams;
   const prev = drawer.querySelector('#teams-preview');
   if (prev) {
    prev.replaceChildren(...teams.map(t => dom('div', null, dom('strong', `${t.title}:`), ` ${t.members.join(', ') || 'Öppet lag'}`)));
   }
  } else {
   const mode = a === 'teams-tabs' ? 'tabs' : 'sections';
   await board.createTeamGroups?.({count, mode, hidden: teamsHidden, teams: drawer._teams});
   close();
  }
 } else if (a === 'capsule-create') {
  const topNotes = Object.values(board.doc.notes)
   .filter(n => n.kind === 'note' || n.kind === 'ticket')
   .sort((x, y) => (y.picks?.length ?? 0) - (x.picks?.length ?? 0))
   .slice(0, 5)
   .map(n => ({text: n.title || n.text || 'Åtagande', ownerName: n.claimedBy?.name ?? ''}));
  const items = topNotes.length ? topNotes : [{text: 'Följ upp beslutet i nästa möte', ownerName: ''}];
  const r = await board.op({type: 'capsule.create', sourceTitle: board.doc.title, items});
  if (r.ok) {
   close();
   toast(board.boardEl, 'Tidskapsel förseglad för nästa möte.');
  }
 } else if (a === 'close') {
  const ok = await confirmDialog(board, {
   title: 'Avsluta sessionen?',
   body: 'Boardet låses för deltagare och automatisk export körs.',
   confirmLabel: 'Avsluta sessionen',
   danger: true
  });
  if (ok) {
   await board.op({type: 'board.close'});
   board.celebrateAll?.();
  }
 } else if (a === 'reopen') {
  board.op({type: 'board.close', reopen: true});
 }
}
