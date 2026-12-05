// Deltagarpanel, fasbanner, spotlight, timepoll, tyst runda och nudge för Concept | Board (0 .innerHTML).

import {escHtml} from '../../core/sanitize.mjs';
import {formatClock} from './boardConstants.mjs';
import {icon} from './icons.mjs';
import {DEFAULT_PHASES} from './panels.mjs';
import {embedMatchesParticipant, noteMatchesParticipant, renderParticipantsDrawerHtml} from './participantsDrawer.mjs';

const esc = escHtml;

export function bindBoardParticipantsDrawer(el) {
 const tab = el.$('.people-edge-tab');
 const drawer = el.$('.people-drawer');
 const filterBar = el.$('.person-filter-bar');
 if (!drawer) return;
 const cancelClose = () => clearTimeout(el._drawerCloseTimer);
 const scheduleClose = () => {
  cancelClose();
  if (el.drawerPinned) return;
  el._drawerCloseTimer = setTimeout(() => el.closeParticipantsDrawer(), 280);
 };
 tab?.addEventListener('pointerenter', () => {
  cancelClose();
  el.openParticipantsDrawer(false);
 });
 tab?.addEventListener('pointerleave', scheduleClose);
 tab?.addEventListener('click', e => {
  e.stopPropagation();
  el.drawerPinned = !el.drawerOpen || !el.drawerPinned;
  if (el.drawerPinned) el.openParticipantsDrawer(true);
  else el.closeParticipantsDrawer(true);
 });
 drawer.addEventListener('pointerenter', cancelClose);
 drawer.addEventListener('pointerleave', scheduleClose);
 drawer.addEventListener('click', e => {
  e.stopPropagation();
  const act = e.target.closest('[data-pd-act]')?.dataset.pdAct;
  if (act === 'close') {
   el.drawerPinned = false;
   return el.closeParticipantsDrawer(true);
  }
  if (act === 'pin') {
   el.drawerPinned = !el.drawerPinned;
   return renderBoardParticipantsDrawer(el);
  }
  if (act === 'clear-filter') return el.togglePersonHighlight(null);
  if (act === 'summon') return el.summonAll();
  if (act === 'spotlight') return void el.toggleSpotlight();
  if (act === 'celebrate') return el.celebrateAll();
  if (act === 'groups-toggle') {
   el.pdGroupsOpen = !el.pdGroupsOpen;
   return renderBoardParticipantsDrawer(el);
  }
  if (act === 'teams-tabs') return void el.createTeamGroups({count: el.pdTeamCount, mode: 'tabs', hidden: el.pdTeamsHidden});
  if (act === 'teams-sections') return void el.createTeamGroups({count: el.pdTeamCount, mode: 'sections', hidden: el.pdTeamsHidden});
  if (act === 'teams-merge') return void el.mergeTabsToMain();
  const followCid = e.target.closest('[data-person-follow]')?.dataset.personFollow;
  if (followCid) {
   el.follow(Number(followCid));
   return renderBoardParticipantsDrawer(el);
  }
  const personId = e.target.closest('[data-person-pick]')?.dataset.personPick;
  if (personId) el.togglePersonHighlight(el.highlightPersonId === personId ? null : personId);
 });
 drawer.addEventListener('change', e => {
  if (e.target.matches('[data-pd-team-count]')) {
   el.pdTeamCount = Math.max(2, Math.min(6, Number(e.target.value) || 2));
   renderBoardParticipantsDrawer(el);
  } else if (e.target.matches('[data-pd-teams-hidden]')) {
   el.pdTeamsHidden = Boolean(e.target.checked);
   renderBoardParticipantsDrawer(el);
  }
 });
 filterBar?.addEventListener('click', e => {
  const act = e.target.closest('[data-pf-act]')?.dataset.pfAct;
  if (act === 'clear') el.togglePersonHighlight(null);
  if (act === 'focus') focusBoardPersonContributions(el);
 });
}

export function focusBoardPersonContributions(el) {
 if (!el.doc || !el.highlightPersonId || el.isAnonymizedView()) return;
 const person = el.getParticipantsList().find(p => p.id === el.highlightPersonId);
 if (!person) return;
 const tabId = el.activeTabId || 'tab_main';
 const boxes = [
  ...Object.values(el.doc.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId && noteMatchesParticipant(n, person)),
  ...Object.values(el.doc.embeds ?? {}).filter(emb => (emb.tabId || 'tab_main') === tabId && embedMatchesParticipant(emb, person))
 ];
 if (!boxes.length) return;
 const minX = Math.min(...boxes.map(b => b.x));
 const minY = Math.min(...boxes.map(b => b.y));
 const maxX = Math.max(...boxes.map(b => b.x + (b.w || 220)));
 const maxY = Math.max(...boxes.map(b => b.y + (b.h || 160)));
 const pad = 90;
 const z = Math.min(
  1.15,
  Math.max(0.25, Math.min((el.viewport.clientWidth - pad * 2) / Math.max(1, maxX - minX), (el.viewport.clientHeight - pad * 2 - 80) / Math.max(1, maxY - minY)))
 );
 el.centerOn({x: (minX + maxX) / 2, y: (minY + maxY) / 2, z}, true);
}

export function renderBoardParticipantsDrawer(el) {
 const drawer = el.$('.people-drawer');
 const tab = el.$('.people-edge-tab');
 const filterBar = el.$('.person-filter-bar');
 if (!drawer || !el.doc) return;
 const anon = el.isAnonymizedView();
 const participants = el.getParticipantsList();
 if ((anon && el.highlightPersonId) || (el.highlightPersonId && !participants.some(p => p.id === el.highlightPersonId))) {
  el.highlightPersonId = null;
  el.boardEl.dataset.personFilter = 'off';
 }
 const activePerson = !anon && el.highlightPersonId ? participants.find(p => p.id === el.highlightPersonId) : null;
 if (tab) {
  const tabSig = `${participants.length}|${Boolean(activePerson)}`;
  if (tab._sig !== tabSig) {
   tab._sig = tabSig;
   el._setNodeHtml(tab, `${icon('user', 14)}<span>${participants.length}</span>`);
   tab.classList.toggle('has-filter', Boolean(activePerson));
  }
 }
 if (filterBar) {
  if (activePerson) {
   const tabId = el.activeTabId || 'tab_main';
   const matchCount =
    Object.values(el.doc.notes ?? {}).filter(n => (n.tabId || 'tab_main') === tabId && noteMatchesParticipant(n, activePerson)).length +
    Object.values(el.doc.embeds ?? {}).filter(emb => (emb.tabId || 'tab_main') === tabId && embedMatchesParticipant(emb, activePerson)).length;
   const fSig = `${activePerson.id}|${matchCount}`;
   filterBar.hidden = false;
   if (filterBar._sig !== fSig) {
    filterBar._sig = fSig;
    el._setNodeHtml(
     filterBar,
     `<span class="pf-dot" style="background:${esc(activePerson.color)}"></span><span>Bidrag från <strong>${esc(activePerson.name)}</strong> (${matchCount})</span>${matchCount > 0 ? '<button type="button" class="btn sm" data-pf-act="focus">Centrera</button>' : ''}<button type="button" class="btn sm" data-pf-act="clear">Rensa (Esc)</button>`
    );
   }
  } else filterBar.hidden = true;
 }
 drawer.dataset.open = el.drawerOpen || el.drawerPinned ? 'true' : 'false';
 const tabCount = Array.isArray(el.doc.settings?.tabs) ? el.doc.settings.tabs.length : 1;
 const spotlightActive = Boolean(el.doc.settings?.spotlight);
 const sig = JSON.stringify([
  participants.map(p => [p.id, p.online, p.totalCount, p.color]),
  el.highlightPersonId,
  el.drawerOpen,
  el.drawerPinned,
  el.following,
  anon,
  el.isAdmin,
  spotlightActive,
  el.pdGroupsOpen,
  tabCount,
  el.pdTeamCount,
  el.pdTeamsHidden
 ]);
 if (drawer._sig === sig) return;
 drawer._sig = sig;
 el._setNodeHtml(
  drawer,
  renderParticipantsDrawerHtml({
   participants,
   selectedId: el.highlightPersonId,
   open: el.drawerOpen,
   pinned: el.drawerPinned,
   anonymousMode: anon,
   followingId: el.following,
   isAdmin: el.isAdmin,
   spotlightActive,
   groupsOpen: el.pdGroupsOpen,
   tabCount,
   teamCount: el.pdTeamCount,
   teamsHidden: el.pdTeamsHidden
  })
 );
}

export function renderBoardPhaseBanner(el) {
 const banner = el.$('.phase-banner');
 if (!banner) return;
 const p = el.doc?.settings.phase;
 if (!p?.steps?.length) {
  banner.hidden = true;
  return;
 }
 banner.hidden = false;
 const label = p.steps[p.index] ?? '';
 const html = `<span>Fas ${p.index + 1}/${p.steps.length}</span><b>${esc(label)}</b>${el.isAdmin ? `<button type="button" class="btn sm" data-pa="next">${icon('arrowRight', 13)} Nästa</button><button type="button" class="mini" data-pa="clear" aria-label="Avsluta körschema">${icon('x', 13)}</button>` : ''}`;
 if (banner._html !== html) {
  banner._html = html;
  el._setNodeHtml(banner, html);
  banner.onclick = e => {
   const pa = e.target.closest('[data-pa]')?.dataset.pa;
   if (!pa || !el.doc?.settings.phase) return;
   const cur = el.doc.settings.phase;
   if (pa === 'next')
    el.applyPhase(
     (cur.index + 1) % cur.steps.length,
     cur.steps.map(s => DEFAULT_PHASES.find(d => d.label === s) ?? {label: s, patch: {}})
    );
   else if (pa === 'clear') el.op({type: 'phase.set', phase: null});
  };
 }
}

export function renderBoardSpotlight(el) {
 const bar = el.$('.spotlight-bar');
 const sp = el.doc?.settings.spotlight;
 const note = sp?.noteId ? el.doc?.notes[sp.noteId] : null;
 el.boardEl.dataset.spotlight = note ? 'on' : '';
 if (!note) {
  el.lastSpotlightId = null;
  if (bar) bar.hidden = true;
  return;
 }
 if (el.lastSpotlightId !== note.id) {
  el.lastSpotlightId = note.id;
  el.centerOn(note, true);
 }
 if (!bar) return;
 bar.hidden = false;
 const raw = note.title || note.text || 'Fokuserad lapp';
 const snippet = raw.length > 42 ? `${raw.slice(0, 41)}…` : raw;
 const html = `<b>${icon('target', 14)} Spotlight</b><span>${esc(snippet)}</span><button type="button" class="btn sm" data-sa="agree">${icon('thumbsUp', 13)} Instämmer</button><button type="button" class="btn sm" data-sa="question">${icon('helpCircle', 13)} Fråga</button><button type="button" class="btn sm" data-sa="park">${icon('pauseCircle', 13)} Parkera</button>${el.isAdmin ? `<button type="button" class="btn sm primary" data-sa="next">${icon('arrowRight', 13)} Nästa</button><button type="button" class="btn sm ghost" data-sa="stop">Avsluta</button>` : ''}`;
 if (bar._html !== html) {
  bar._html = html;
  el._setNodeHtml(bar, html);
  bar.onclick = e => {
   const sa = e.target.closest('[data-sa]')?.dataset.sa;
   if (!sa) return;
   const signals = {agree: '👍', question: '❓', park: '⏸️'};
   if (signals[sa]) {
    el.rt?.signal('spot-pulse', {emoji: signals[sa]});
    if (el.doc?.settings.spotlight?.noteId) el.burstAtNote(el.doc.settings.spotlight.noteId, signals[sa], 4);
   } else if (sa === 'next') el.nextSpotlight();
   else if (sa === 'stop') el.op({type: 'spotlight.set', noteId: null});
  };
 }
}

export function renderBoardTimePoll(el) {
 const bar = el.$('.timepoll-bar');
 if (!bar) return;
 const poll = el.doc?.settings.timePoll;
 if (!poll) {
  bar.hidden = true;
  return;
 }
 bar.hidden = false;
 const left = Math.max(0, Math.ceil((poll.endsAt - Date.now()) / 1000));
 const votes = Object.values(poll.votes ?? {});
 const moreVotes = votes.filter(v => v === 'more').length;
 const nextVotes = votes.filter(v => v === 'next').length;
 const mine = poll.votes?.[el.me?.id];
 const html = `<b>Tiden är ute · ${left}s</b><button type="button" class="btn sm${mine === 'more' ? ' on' : ''}" data-tp="more">+2 min till (${moreVotes})</button><button type="button" class="btn sm${mine === 'next' ? ' on' : ''}" data-tp="next">Nästa punkt (${nextVotes})</button>${el.isAdmin ? `<button type="button" class="btn sm" data-tp="close">Stäng</button>` : ''}`;
 if (bar._html !== html) {
  bar._html = html;
  el._setNodeHtml(bar, html);
  bar.onclick = e => {
   const tp = e.target.closest('[data-tp]')?.dataset.tp;
   if (tp === 'more' || tp === 'next') el.op({type: 'timepoll.vote', choice: tp});
   else if (tp === 'close') el.op({type: 'timepoll.close', applyWinner: true});
  };
 }
}

export function renderBoardGhostBanner(el) {
 const banner = el.$('.ghost-banner');
 const ghost = el.doc?.settings.ghost;
 if (!ghost) {
  banner.hidden = true;
  return;
 }
 banner.hidden = false;
 const remaining = ghost.endsAt ? Math.max(0, Math.ceil((ghost.endsAt - Date.now()) / 1000)) : null;
 const time = remaining !== null ? formatClock(remaining) : '';
 const masked = Object.values(el.doc.notes).filter(n => n.masked).length;
 const html = `<span class="pulse" aria-hidden="true"></span><b>Tyst runda</b><span class="hint">Skriv fritt – ingen ser din text förrän avslöjandet.</span>${masked ? `<span class="chip">${icon('eyeOff', 12)} ${masked} hemliga lappar</span>` : ''}${time ? `<span class="timer${remaining <= 10 ? ' urgent' : ''}">${time}</span>` : ''}${el.isAdmin ? `<button class="btn primary" data-reveal>${icon('eye', 14)} Avslöja nu</button>` : ''}`;
 if (banner._html !== html) {
  banner._html = html;
  el._setNodeHtml(banner, html);
  banner.querySelector('[data-reveal]')?.addEventListener('click', () => el.op({type: 'round.reveal'}));
 }
}

export function renderBoardNudge(el) {
 const bar = el.$('.nudge-bar');
 if (!bar || !el.doc) return;
 const tabId = el.activeTabId || 'tab_main';
 const hasInteractiveEmbed = Object.values(el.doc.embeds ?? {}).some(
  emb => (emb.tabId || 'tab_main') === tabId && (emb.tool === 'pulse' || emb.tool === 'mindmap')
 );
 const timerRunning = Boolean(el.doc.settings?.timer?.endsAt && el.doc.settings.timer.endsAt > Date.now());
 const modalOpen = Boolean(el.$('.layer')?.childElementCount);
 const paneHidden = el.hasAttribute('embed') || el.getAttribute('mode') === 'embed' || el.offsetParent === null;
 const peopleCount = new Set([...(el.rt?.peers?.values() ?? [])].map(p => p.id)).size;
 const noteCount = Object.values(el.doc.notes ?? {}).filter(
  n => (n.tabId || 'tab_main') === tabId && !n.pinned && n.kind !== 'heading' && n.kind !== 'text'
 ).length;
 const show =
  el.isAdmin &&
  !el.nudgeDismissed &&
  !paneHidden &&
  !modalOpen &&
  !timerRunning &&
  !hasInteractiveEmbed &&
  peopleCount > 2 &&
  Date.now() - el.lastActivityAt > 120_000 &&
  noteCount >= 3 &&
  el.doc.settings.pickMode === 'off' &&
  !el.doc.settings.ghost;
 bar.hidden = !show;
 if (!show) return;
 const html = `<span>${icon('flame', 14)} Tyst i rummet – dags att rösta eller gruppera?</span><button type="button" class="btn sm primary" data-nudge="vote">Starta 100p</button><button type="button" class="btn sm" data-nudge="dismiss">Inte nu</button>`;
 if (bar._html !== html) {
  bar._html = html;
  el._setNodeHtml(bar, html);
  bar.onclick = e => {
   const act = e.target.closest('[data-nudge]')?.dataset.nudge;
   if (act === 'vote') {
    el.nudgeDismissed = true;
    el.op({type: 'board.settings', patch: {pickMode: 'points', pointBudget: 100}});
   } else if (act === 'dismiss') {
    el.nudgeDismissed = true;
    bar.hidden = true;
   }
  };
 }
}
