// Händelsekopplingar (paneler, flikar, split-zoner, laserpekare, modaler och 1-klicks konceptbindning) för <emergens-studio> (noll innerHTML).

import {studioToHtml, studioToMarkdown} from '../report.mjs';
import {getStudioTheme} from '../../suite/tokens.mjs';
import {bindStudioTabToConcept, deliverTransferToTool, markStudioTabAsUnbound, promoteStudioTabToActive} from './studioBridgeController.mjs';
import {renderExistingDocsListNodes} from './studioLauncherModal.mjs';
import {toolFullName} from './studioRenderer.mjs';

const TRANSFER_MIME = 'application/x-emergens-studio';
const TAB_MIME = 'application/x-emergens-studio-tab';

export function bindStudioSplitZoneEvents(host) {
 if (!host.splitZonesEl) return;
 host.splitZonesEl.querySelectorAll('.s-split-zone').forEach(zone => {
  zone.addEventListener('dragover', e => {
   if (host.draggingTabId) {
    e.preventDefault();
    zone.classList.add('hover');
   }
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('hover'));
  zone.addEventListener('drop', e => {
   e.preventDefault();
   zone.classList.remove('hover');
   const tabId = e.dataTransfer?.getData(TAB_MIME) || host.draggingTabId;
   host.draggingTabId = null;
   host.splitZonesEl?.classList.remove('on');
   if (tabId) {
    if (e.altKey) {
     host.sendOp({
      type: 'studio:duplicateTab',
      tabId,
      newTabId: `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`
     });
    } else {
     host.sendOp({type: 'studio:moveTabToPane', tabId, splitDirection: zone.dataset.dir});
    }
   }
  });
 });
}

export function bindStudioSinglePaneEvents(host, pane) {
 pane.querySelector('.s-pane-close')?.addEventListener('click', e => {
  e.stopPropagation();
  const paneIndex = Number(e.currentTarget.dataset.closePaneIdx ?? pane.dataset.paneIdx ?? 0);
  host.sendOp({type: 'studio:closePane', paneIndex});
 });
 pane.addEventListener('mousedown', () => {
  const paneIdx = Number(pane.dataset.paneIdx);
  if (host.doc && host.doc.activePaneIndex !== paneIdx) {
   host.doc.activePaneIndex = paneIdx;
   host.workspaceEl?.querySelectorAll('.s-pane').forEach(p => p.classList.toggle('active', Number(p.dataset.paneIdx) === paneIdx));
  }
 });
 pane.addEventListener('dragover', e => {
  const types = e.dataTransfer?.types || [];
  if (host.draggingTabId || types.includes(TRANSFER_MIME)) {
   e.preventDefault();
   pane.classList.add('drop-ready');
  }
 });
 pane.addEventListener('dragleave', () => pane.classList.remove('drop-ready'));
 pane.addEventListener('drop', async e => {
  pane.classList.remove('drop-ready');
  const transferRaw = e.dataTransfer?.getData(TRANSFER_MIME);
  if (transferRaw) {
   e.preventDefault();
   try {
    const payload = JSON.parse(transferRaw);
    const tab = host.doc.tabs.find(t => t.tabId === pane.dataset.paneTab);
    if (tab && Array.isArray(payload.items)) {
     const srcTool = payload.sourceTool || '';
     const srcRoom = payload.sourceRoomId || '';
     const items = payload.items.map(it => ({
      ...it,
      sourceTool: it.sourceTool || srcTool,
      sourceRoomId: it.sourceRoomId || srcRoom
     }));
     host.pendingTransfer = {
      sourceTool: srcTool,
      sourceRoomId: srcRoom,
      targetTool: tab.tool,
      items,
      targetTabId: tab.tabId
     };
     host.modalKind = 'transfer-mode';
     host.render();
    }
   } catch {
    // Ignorera ogiltig JSON
   }
   return;
  }
  const tabId = e.dataTransfer?.getData(TAB_MIME) || host.draggingTabId;
  if (tabId) {
   e.preventDefault();
   const paneIdx = Number(pane.dataset.paneIdx);
   host.draggingTabId = null;
   host.splitZonesEl?.classList.remove('on');
   if (e.altKey) {
    const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    host.sendOp({type: 'studio:duplicateTab', tabId, newTabId, targetPaneIndex: paneIdx});
   } else {
    host.sendOp({type: 'studio:moveTabToPane', tabId, paneIndex: paneIdx});
   }
  }
 });
}

export function bindStudioLaserTracking(host) {
 if (!host.workspaceEl) return;
 host.workspaceEl.addEventListener(
  'pointermove',
  e => {
   if (!host.laserOn) return;
   const paneEl = host.paneAtPoint(e.clientX, e.clientY);
   if (!paneEl) {
    host._localLaser = null;
    host.renderLasers();
    return;
   }
   const rect = paneEl.getBoundingClientRect();
   if (!rect.width || !rect.height) return;
   const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
   const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
   const tabId = paneEl.dataset.paneTab || '';
   const name = host.me?.name || host.getAttribute('name') || 'Pekare';
   const color = host.me?.color || '#ef4444';
   host._localLaser = {tabId, rx, ry, name, color};
   host.renderLasers();
   const now = performance.now();
   if (now - host._laserLastSend >= 16) {
    host._laserLastSend = now;
    host.rt?.signal('laser', {tabId, rx, ry, name, color});
    host.rt?.cursor(Math.round(rx * 1000), Math.round(ry * 1000));
   }
  },
  {passive: true}
 );
 host.workspaceEl.addEventListener('pointerleave', () => {
  if (host._localLaser) {
   host._localLaser = null;
   host.renderLasers();
  }
 });
}

export function bindStudioDivider(host, divider) {
 divider.addEventListener('mousedown', e => {
  e.preventDefault();
  const ws = host.workspaceEl;
  if (!ws) return;
  const rect = ws.getBoundingClientRect();
  const onMove = ev => {
   const pct = Math.max(20, Math.min(80, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
   ws.style.setProperty('--split-left', `${pct}fr`);
   ws.style.setProperty('--split-right', `${100 - pct}fr`);
  };
  const onUp = ev => {
   globalThis.removeEventListener('mousemove', onMove);
   globalThis.removeEventListener('mouseup', onUp);
   const pct = Math.max(20, Math.min(80, Math.round(((ev.clientX - rect.left) / rect.width) * 100)));
   host.sendOp({type: 'studio:setSplitRatio', ratio: pct});
  };
  globalThis.addEventListener('mousemove', onMove);
  globalThis.addEventListener('mouseup', onUp);
 });
}

export function bindStudioDockAndTabEvents(host) {
 const dock = host.dockEl;
 const tabbar = host.tabbarEl;
 if (!dock || !tabbar) return;

 const sDock = dock.querySelector('.s-dock');
 if (sDock && !sDock.dataset.bound) {
  sDock.dataset.bound = '1';
  const titleInp = dock.querySelector('.s-title');
  titleInp?.addEventListener('change', e => {
   host.sendOp({type: 'studio:setTitle', title: e.target.value});
  });
  titleInp?.addEventListener('keydown', e => {
   if (e.key === 'Enter') {
    e.preventDefault();
    host.sendOp({type: 'studio:setTitle', title: titleInp.value});
    titleInp.blur();
   } else if (e.key === 'Escape') {
    e.preventDefault();
    titleInp.value = host.doc?.title || '';
    titleInp.blur();
   }
   e.stopPropagation();
  });
  dock.querySelectorAll('[data-layout]').forEach(btn => {
   btn.addEventListener('click', () => host.sendOp({type: 'studio:setLayout', layout: btn.dataset.layout}));
  });
  dock.querySelector('[data-action="undo-active"]')?.addEventListener('click', () => void host.getActivePaneElement()?.undo?.());
  dock.querySelector('[data-action="redo-active"]')?.addEventListener('click', () => void host.getActivePaneElement()?.redo?.());
  dock.querySelector('[data-action="finder-active"]')?.addEventListener('click', () => host.openActiveFinder());
  dock.querySelector('[data-action="concept-hub"]')?.addEventListener('click', () => host.openConceptHub());
  dock.querySelector('[data-action="demo-gallery"]')?.addEventListener('click', () => host.openDemoGallery());
  dock.querySelector('[data-action="search-active"]')?.addEventListener('click', () => host.openActiveSearch());
  dock.querySelector('[data-action="laser"]')?.addEventListener('click', () => host.toggleLaser());
  dock.querySelector('[data-action="qr"]')?.addEventListener('click', () => host.openStudioQrModal());
  dock.querySelector('[data-action="theme-pop"]')?.addEventListener('click', e => {
   e.stopPropagation();
   host.themePopOpen = !host.themePopOpen;
   host.render();
  });
  sDock.addEventListener(
   'scroll',
   () => {
    if (host.themePopOpen) {
     host.themePopOpen = false;
     host.render();
    }
   },
   {passive: true}
  );
  dock.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
   host.modalKind = 'settings';
   host.render();
  });
  dock.querySelector('[data-action="save-all"]')?.addEventListener('click', () => void host.saveAll());
  dock.querySelector('[data-bind-active-tab]')?.addEventListener('click', e => {
   e.stopPropagation();
   host.bindingTabId = e.currentTarget.dataset.bindActiveTab;
   host.modalKind = 'bind-concept';
   host.render();
  });
 }

 tabbar.querySelectorAll('[data-tab-id]').forEach(tabEl => {
  const tabId = tabEl.dataset.tabId;
  tabEl.addEventListener('click', () => host.sendOp({type: 'studio:activateTab', tabId}));
  tabEl.addEventListener('dragstart', e => {
   host.draggingTabId = tabId;
   if (e.dataTransfer) {
    e.dataTransfer.setData(TAB_MIME, tabId);
    e.dataTransfer.effectAllowed = 'copyMove';
   }
   host.splitZonesEl?.classList.add('on');
  });
  tabEl.addEventListener('dragend', () => {
   host.draggingTabId = null;
   host.splitZonesEl?.classList.remove('on');
  });
 });

 tabbar.querySelectorAll('[data-bind-tab]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.bindingTabId = btn.dataset.bindTab;
   host.modalKind = 'bind-concept';
   host.render();
  });
 });
 tabbar.querySelectorAll('[data-promote-tab]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   promoteStudioTabToActive(host, btn.dataset.promoteTab);
  });
 });
 tabbar.querySelectorAll('[data-dup-tab]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const newTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   host.sendOp({type: 'studio:duplicateTab', tabId: btn.dataset.dupTab, newTabId});
  });
 });
 tabbar.querySelectorAll('[data-popout-tab]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   const tab = host.doc.tabs.find(t => t.tabId === btn.dataset.popoutTab);
   if (tab?.roomId) globalThis.open?.(`${host.apiBase}/rooms/${encodeURIComponent(tab.roomId)}`, '_blank', 'noopener');
  });
 });
 tabbar.querySelectorAll('[data-close-tab]').forEach(btn => {
  btn.addEventListener('click', e => {
   e.stopPropagation();
   host.sendOp({type: 'studio:closeTab', tabId: btn.dataset.closeTab});
  });
 });
 tabbar.querySelector('[data-action="new-tab"]')?.addEventListener('click', () => {
  host.launcherMode = 'new';
  host.launcherSearch = '';
  host.launcherFilterTool = 'all';
  host.modalKind = 'launcher';
  host.render();
  void host.loadLauncherDocuments?.();
 });
}

export function bindStudioModalEvents(host) {
 const s = host.modalHostEl;
 if (!s) return;

 s.querySelector('[data-confirm-bind-tab]')?.addEventListener('click', e => {
  const tabId = e.currentTarget.dataset.confirmBindTab;
  const conceptTitle = s.querySelector('#s-bind-concept-title')?.value?.trim() || '';
  const lifecycleStatus = s.querySelector('#s-bind-lifecycle')?.value || 'active';
  if (!conceptTitle) return;
  bindStudioTabToConcept(host, tabId, {conceptTitle, lifecycleStatus});
  host.bindingTabId = null;
  host.modalKind = null;
  host.render();
 });

 s.querySelectorAll('[data-transfer-mode]').forEach(btn => {
  btn.addEventListener('click', async () => {
   const mode = btn.dataset.transferMode;
   const dest = s.querySelector('#s-xfer-dest')?.value || '';
   const req = host.pendingTransfer;
   host.pendingTransfer = null;
   host.modalKind = null;
   host.render();
   if (req) {
    let targetTool = req.targetTool;
    let targetTabId = req.targetTabId;
    let createNew = false;
    if (dest.startsWith('tab:')) {
     targetTabId = dest.slice(4);
     const t = host.doc?.tabs?.find(x => x.tabId === targetTabId);
     if (t) targetTool = t.tool;
    } else if (dest.startsWith('new:')) {
     targetTool = dest.slice(4);
     targetTabId = null;
     createNew = true;
    }
    await deliverTransferToTool(host, targetTool, req.items, targetTabId, {liveLink: mode === 'live', createNew});
   }
  });
 });

 s.querySelector('[data-theme-select]')?.addEventListener('change', e => host.setThemeInstant(e.target.value));
 s.querySelector('[data-surface-select]')?.addEventListener('change', e => {
  const surface = e.target.value;
  host.sendOp({type: 'studio:setSurface', surface});
  for (const el of host.paneElements.values()) el.setAttribute('surface', surface);
 });
 s.querySelector('[data-action="report"]')?.addEventListener('click', () => {
  host.modalKind = 'report';
  host.render();
 });
 s.querySelectorAll('[data-close-modal]').forEach(el => {
  el.addEventListener('click', () => {
   host.modalKind = null;
   host.bindingTabId = null;
   host.render();
  });
 });
 s.querySelector('[data-stop-modal]')?.addEventListener('click', e => e.stopPropagation());

 s.querySelector('#s-launch-title')?.addEventListener('input', e => {
  host.launcherDraftTitle = e.target.value;
 });
 s.querySelector('#s-launch-title')?.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
   e.preventDefault();
   s.querySelector('[data-confirm-launch]')?.click();
  }
 });
 s.querySelector('#s-launch-room')?.addEventListener('input', e => {
  host.launcherDraftRoom = e.target.value;
 });
 s.querySelectorAll('[data-launcher-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.launcherMode = btn.dataset.launcherMode === 'existing' ? 'existing' : 'new';
   host.render();
   if (host.launcherMode === 'existing') void host.loadLauncherDocuments?.();
  });
 });
 s.querySelectorAll('[data-launcher-filter-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.launcherFilterTool = btn.dataset.launcherFilterTool || 'all';
   host.render();
  });
 });
 const bindExistingClicks = rootEl => {
  rootEl?.querySelectorAll('[data-open-existing-room]').forEach(btn => {
   btn.addEventListener('click', () => {
    const roomId = btn.dataset.openExistingRoom;
    const tool = btn.dataset.openExistingTool || 'notes';
    const title = btn.dataset.openExistingTitle || toolFullName(tool);
    if (!roomId) return;
    const existing = host.doc?.tabs?.find(t => t.roomId === roomId);
    host.modalKind = null;
    host.launcherSearch = '';
    if (existing) {
     host.sendOp({type: 'studio:activateTab', tabId: existing.tabId});
    } else {
     const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
     host.sendOp({type: 'studio:addTab', tabId, tool, roomId, title});
    }
   });
  });
 };
 bindExistingClicks(s.querySelector('#s-existing-list'));
 s.querySelector('#s-launch-search')?.addEventListener('input', e => {
  host.launcherSearch = e.target.value;
  const listEl = s.querySelector('#s-existing-list');
  if (listEl) {
   const themeMode = getStudioTheme(host.activeThemeId()).mode === 'light' ? 'light' : 'dark';
   listEl.replaceChildren(...renderExistingDocsListNodes(document, host, {themeMode}));
   bindExistingClicks(listEl);
  }
 });
 s.querySelector('[data-confirm-launch-room]')?.addEventListener('click', () => {
  const roomId = s.querySelector('#s-launch-room')?.value?.trim();
  if (!roomId) return;
  const existing = host.doc?.tabs?.find(t => t.roomId === roomId);
  host.launcherDraftRoom = '';
  host.modalKind = null;
  if (existing) {
   host.sendOp({type: 'studio:activateTab', tabId: existing.tabId});
   return;
  }
  const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const tool = host.launcherTool || 'notes';
  host.sendOp({type: 'studio:addTab', tabId, tool, roomId, title: toolFullName(tool)});
 });
 s.querySelectorAll('[data-pick-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.launcherDraftTitle = s.querySelector('#s-launch-title')?.value ?? host.launcherDraftTitle;
   host.launcherDraftRoom = s.querySelector('#s-launch-room')?.value ?? host.launcherDraftRoom;
   host.launcherTool = btn.dataset.pickTool;
   host.render();
  });
 });

 s.querySelector('[data-confirm-launch]')?.addEventListener('click', async () => {
  if (host._launching) return;
  host._launching = true;
  try {
   const customRoom = s.querySelector('#s-launch-room')?.value?.trim();
   const title = s.querySelector('#s-launch-title')?.value?.trim() || toolFullName(host.launcherTool);
   const tpl = s.querySelector('#s-launch-tpl')?.value || 'blank';
   const room = customRoom ? {roomId: customRoom, title} : await host.createRoomOnHost(host.launcherTool, tpl, title);
   if (!room?.roomId) return;
   host.launcherDraftTitle = '';
   host.launcherDraftRoom = '';
   host.modalKind = null;
   const tabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
   host.sendOp({type: 'studio:addTab', tabId, tool: host.launcherTool, roomId: room.roomId, title: room.title});
   const createdTab = host.doc?.tabs?.find(t => t.tabId === tabId);
   if (createdTab) markStudioTabAsUnbound(host, createdTab);
   host.announceLive(`Öppnade löst utkast ${room.title}.`);
  } finally {
   host._launching = false;
  }
 });

 s.querySelectorAll('[data-timer-min]').forEach(btn => {
  btn.addEventListener('click', () => {
   const mins = Number(btn.dataset.timerMin);
   const timer = mins > 0 ? {endsAt: Date.now() + mins * 60000, durationMs: mins * 60000, label: `${mins} min`} : null;
   host.sendOp({type: 'studio:setTimer', timer});
  });
 });
 s.querySelector('[data-save-wm]')?.addEventListener('click', () => {
  const preset = s.querySelector('#s-wm-preset')?.value || 'none';
  const text = s.querySelector('#s-wm-text')?.value || '';
  host.sendOp({type: 'studio:setWatermark', watermark: {preset, text}});
  host.modalKind = null;
  host.showToast('Vattenmärke uppdaterat!');
 });
 s.querySelector('[data-save-preset]')?.addEventListener('click', () => {
  const name = s.querySelector('#s-preset-name')?.value?.trim();
  const presetId = `pre_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  host.sendOp({type: 'studio:savePreset', presetId, name});
  host.showToast('Layout sparad som preset!');
 });
 s.querySelectorAll('[data-load-preset]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.sendOp({type: 'studio:loadPreset', presetId: btn.dataset.loadPreset});
   host.modalKind = null;
  });
 });
 s.querySelectorAll('[data-rep-tab]').forEach(btn => {
  btn.addEventListener('click', () => {
   host.reportTab = btn.dataset.repTab;
   host.render();
  });
 });
 s.querySelector('[data-copy-report]')?.addEventListener('click', () => {
  const docs = host.collectPaneDocs();
  const content = host.reportTab === 'md' ? studioToMarkdown(host.doc, docs) : studioToHtml(host.doc, docs);
  navigator.clipboard?.writeText?.(content);
  host.showToast('Samlad rapport kopierad!');
 });
}
