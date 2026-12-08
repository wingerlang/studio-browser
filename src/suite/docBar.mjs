// Gemensam DocumentHostAdapter & Apple-stilren Dokument-bar ("Allt är dokument") för alla 7 Concept-verktyg.

import {qrSvg} from '../qr/qr.mjs';
import {createAiCommandBarController} from './aiCommandBar.mjs';
import {openPaletteForHost, registerCommandHost} from './commandPalette.mjs';
import {openConceptDocumentDialog} from './conceptOpenDialog.mjs';
import {openDemoSandboxOverlay} from './demoGalleryModal.mjs';
import {createDocBarFacilitateBridge} from './docBarFacilitate.mjs';
import {queryLiveSpaceDocs} from './graphClient.mjs';
import {getHostAdapter} from './hostAdapter.mjs';
import {openLiveGuideModal} from './liveGuideModal.mjs';
import {createMyInboxController} from './myInbox.mjs';
import {attachRootRefPicker} from './refPicker.mjs';
import {escHtml, syncOverlayThemeMode} from './tokens.mjs';
import {handleTopSuiteOverlayEscape, hasOpenSuiteOverlay, isTopSuiteOverlay, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const TOOL_SEGMENTS = {
 whiteboard: 'b',
 board: 'b',
 mindmap: 'm',
 pulse: 'p',
 deck: 'd',
 notes: 'n',
 ark: 'a',
 source: 'src',
 messages: 'msg',
 studio: 's'
};

const TOOL_LABELS = {
 whiteboard: 'Board',
 mindmap: 'Mind',
 pulse: 'Pulse',
 deck: 'Deck',
 notes: 'Notes',
 ark: 'Ark',
 source: 'Source',
 messages: 'Messages',
 studio: 'Space'
};

/** Skapar en gemensam HTTP-adapter mot Concept-serverns dokument-, åtkomst- och export-endpoints. */
export function createDocumentHostAdapter({server = '', roomId = '', tool = 'whiteboard', getAdminKey = null, getTicket = null} = {}) {
 const base = () => String(server || globalThis.location?.origin || '').replace(/\/+$/, '');
 const authHeaders = () => {
  const h = {'content-type': 'application/json'};
  const adm = typeof getAdminKey === 'function' ? getAdminKey() : getAdminKey;
  const tkt = typeof getTicket === 'function' ? getTicket() : getTicket;
  if (adm) h['x-admin-key'] = adm;
  if (tkt) h.authorization = `Bearer ${tkt}`;
  return h;
 };

 return {
  toolUrl(id, targetTool = tool) {
   const seg = TOOL_SEGMENTS[targetTool] || 'b';
   const metaEl = /** @type {HTMLMetaElement | null} */ (globalThis.document?.querySelector?.('meta[name=emergens-base]'));
   const metaBase = metaEl?.content ?? '';
   return `${metaBase}/${seg}/${encodeURIComponent(id)}`;
  },
  async listDocs() {
   const res = await fetch(`${base()}/api/docs`, {headers: authHeaders()});
   if (!res.ok) return [];
   return res.json();
  },
  async createDoc({targetTool = tool, title = '', template = 'blank', access = 'private'} = {}) {
   const res = await fetch(`${base()}/api/docs`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({tool: targetTool, title, template, access})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Kunde inte skapa dokument.');
   return data;
  },
  async duplicateDoc(id = roomId, {title = ''} = {}) {
   const res = await fetch(`${base()}/api/docs/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({title})
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Kunde inte duplicera.');
   return data;
  },
  async getAccess(id = roomId) {
   const res = await fetch(`${base()}/api/docs/${encodeURIComponent(id)}/access`, {headers: authHeaders()});
   if (!res.ok) return null;
   return res.json();
  },
  async setAccess(id = roomId, patch = {}) {
   const res = await fetch(`${base()}/api/docs/${encodeURIComponent(id)}/access`, {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify(patch)
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Kunde inte uppdatera åtkomst.');
   return data;
  },
  exportUrl(id = roomId, fmt = 'html') {
   return `${base()}/api/docs/${encodeURIComponent(id)}/export.${fmt}`;
  }
 };
}

/** Formaterar den kompakta texten och stilen för det enda Åtkomst-pillret. */
export function describeAccessPill(access) {
 const a = access || {mode: 'public', legacy: true, publicActive: true};
 if (a.mode === 'private') return {mode: 'private', icon: '🔒', label: 'Privat'};
 if (a.mode === 'invite') {
  const count = Number(a.inviteCount ?? a.invites?.length ?? 0);
  return {
   mode: 'invite',
   icon: '👥',
   label: count > 0 ? `Inbjudna (${count})` : 'Inbjudna'
  };
 }
 return {
  mode: 'public',
  icon: '●',
  label: a.code ? `Publik · ${a.code}` : 'Publik · LIVE'
 };
}

/**
 * Skapar en fristående controller för den gemensamma Dokument-baren.
 * Renderar in i valfritt mount-element (som döljs automatiskt av `:host([in-studio])`).
 * @param {{
 *  mountEl?: HTMLElement | null,
 *  hostEl?: HTMLElement | null,
 *  popoverHostEl?: HTMLElement | ShadowRoot | null,
 *  tool?: string,
 *  getRoomId?: () => string,
 *  getServer?: () => string,
 *  getAdminKey?: () => string,
 *  getTicket?: () => string,
 *  getTitle?: () => string,
 *  getAccess?: () => Record<string, unknown> | null,
 *  getSaveState?: () => 'saved' | 'dirty' | 'saving' | 'local',
 *  getShareUrl?: (() => string) | null,
 *  isAdmin?: () => boolean,
 *  canRename?: (() => boolean) | null,
 *  onRename?: ((title: string) => void) | null,
 *  onOpenDoc?: ((arg: string | { id: string, tool?: string, adminKey?: string }, tool?: string) => unknown | Promise<unknown>) | null,
 *  onImport?: (() => void) | null,
 *  onExport?: (() => void) | null,
 *  onHistory?: (() => void) | null,
 *  onAccessChanged?: ((next: unknown) => void) | null,
 *  onToast?: ((msg: string) => void) | null,
 *  canShowInbox?: (() => boolean) | null,
 *  getFacilitateState?: (() => import('../types/core.d.mts').FacilitateState | null | undefined) | null,
 *  onFacilitateChange?: ((next: import('../types/core.d.mts').FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onFacilitateAction?: ((action: import('../types/core.d.mts').FacilitateAction, result?: Record<string, unknown>) => void) | null,
 *  onFacilitateActions?: ((actions: import('../types/core.d.mts').FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  getFacilitateContext?: (() => Record<string, unknown>) | null,
 *  facilitateCapabilities?: Parameters<typeof import('./docBarFacilitate.mjs').createDocBarFacilitateBridge>[0]['facilitateCapabilities'],
 *  showFacilitate?: (() => boolean) | boolean | null
 * }} [opts]
 */
export function createDocumentBarController({
 mountEl = null,
 hostEl = null,
 popoverHostEl = null,
 tool = 'whiteboard',
 getRoomId = () => '',
 getServer = () => '',
 getAdminKey = () => '',
 getTicket = () => '',
 getTitle = () => '',
 getAccess = () => null,
 getSaveState = () => 'saved',
 getShareUrl = null,
 isAdmin = () => true,
 onRename = null,
 onOpenDoc = null,
 onImport = null,
 onExport = null,
 onHistory = null,
 onAccessChanged = null,
 onToast = null,
 canShowInbox = null,
 getFacilitateState = null,
 onFacilitateChange = null,
 onFacilitateAction = null,
 onFacilitateActions = null,
 getFacilitateContext = null,
 facilitateCapabilities = undefined,
 showFacilitate = null
} = {}) {
 let openMenu = null; // null | 'file' | 'access'
 let subView = 'menu'; // 'menu' | 'open' | 'new'
 let docsCache = [];
 let docsQuery = '';
 let newDocTitle = '';
 let newDocTool = tool;
 let inviteEmail = '';
 let inviteRole = 'editor';
 let busy = false;
 let lastSyncSig = '';
 let inboxBadge = 0;

 const showInbox = () => {
  if (typeof canShowInbox === 'function') return Boolean(canShowInbox());
  const adm = typeof getAdminKey === 'function' ? getAdminKey() : getAdminKey;
  const tkt = typeof getTicket === 'function' ? getTicket() : getTicket;
  return Boolean(tkt || adm || isAdmin?.());
 };

 const adapter = createDocumentHostAdapter({
  server: typeof getServer === 'function' ? getServer() : getServer || '',
  tool,
  getAdminKey,
  getTicket
 });

 const getHost = () => {
  const root = mountEl?.getRootNode?.();
  const rootDiv = root && 'querySelector' in root ? /** @type {HTMLElement | null} */ (/** @type {ShadowRoot} */ (root).querySelector('div')) : null;
  return /** @type {HTMLElement | null} */ (popoverHostEl || rootDiv || mountEl);
 };

 const authHeaders = () => {
  const h = {};
  const adm = typeof getAdminKey === 'function' ? getAdminKey() : getAdminKey;
  const tkt = typeof getTicket === 'function' ? getTicket() : getTicket;
  if (adm) h['x-admin-key'] = adm;
  if (tkt) h.authorization = `Bearer ${tkt}`;
  return h;
 };

 const rootNode = /** @type {ShadowRoot | Document | null} */ (mountEl?.getRootNode?.() ?? null);
 const rootHost = /** @type {(Element & { openFinder?: () => void }) | null} */ (rootNode && 'host' in rootNode ? rootNode.host : null);
 const detachRefPicker =
  tool !== 'studio' && tool !== 'pulse' && rootNode && rootNode !== globalThis.document
   ? attachRootRefPicker(rootNode, {
      getServer: () => String(typeof getServer === 'function' ? getServer() : getServer || ''),
      getHeaders: authHeaders,
      popoverHostEl: getHost(),
      queryDocs: () => queryLiveSpaceDocs(rootHost || mountEl),
      onOpenFinder: () => rootHost?.openFinder?.(),
      humanMentions: tool === 'notes' || tool === 'deck'
     })
   : () => {};

 const aiBar = createAiCommandBarController({
  getServer: () => String(typeof getServer === 'function' ? getServer() : getServer || ''),
  getRoomId: () => String(typeof getRoomId === 'function' ? getRoomId() : getRoomId || ''),
  getHeaders: authHeaders,
  getHostEl: getHost,
  canUse: () => Boolean(showInbox() && Boolean(getRoomId?.())),
  onToast: msg => onToast?.(msg)
 });

 const inbox = createMyInboxController({
  getServer: () => String(typeof getServer === 'function' ? getServer() : getServer || ''),
  getHeaders: authHeaders,
  getHostEl: getHost,
  onOpenDoc,
  toolUrl: adapter.toolUrl,
  onCountsChanged: ({openTodoCount, unreadCount}) => {
   inboxBadge = Number(openTodoCount || 0) + Number(unreadCount || 0);
   lastSyncSig = '';
   sync();
  },
  onToast
 });

 const facBridge = createDocBarFacilitateBridge({
  tool,
  getFacilitateState,
  onFacilitateChange,
  onFacilitateAction,
  onFacilitateActions,
  getFacilitateContext,
  facilitateCapabilities,
  showFacilitate,
  onBeforeOpen: () => {
   closeMenu();
   inbox.close();
   aiBar.close();
  }
 });

 const docBarMenuToken = {kind: 'docbar-menu'};
 let activePopEl = null;

 function closeMenu() {
  if (!openMenu) return;
  openMenu = null;
  subView = 'menu';
  removeSuiteOverlay(docBarMenuToken);
  removePopover();
  updateTriggerStates();
 }

 function removePopover() {
  activePopEl = null;
  removeSuiteOverlay(docBarMenuToken);
  getHost()
   ?.querySelectorAll?.('.suite-doc-popover:not(.suite-fac-popover)')
   ?.forEach(el => el.remove());
 }

 function updateTriggerStates() {
  mountEl?.querySelector('[data-doc-menu="file"]')?.setAttribute('aria-expanded', openMenu === 'file' ? 'true' : 'false');
  mountEl?.querySelector('[data-doc-menu="access"]')?.setAttribute('aria-expanded', openMenu === 'access' ? 'true' : 'false');
 }

 function positionPopover(pop, trigger) {
  if (!pop || !trigger) return;
  const r = trigger.getBoundingClientRect();
  const pr = pop.getBoundingClientRect();
  const vw = globalThis.innerWidth || 1024;
  const vh = globalThis.innerHeight || 768;
  const pw = pr.width || 280;
  const ph = pr.height || 300;
  const left = Math.round(Math.max(10, Math.min(vw - pw - 10, openMenu === 'access' ? r.right - pw : r.left)));
  const top = Math.round(Math.max(10, Math.min(vh - ph - 10, r.bottom + 6)));
  pop.style.left = `${left}px`;
  pop.style.top = `${top}px`;
 }

 async function navigateToDoc(id, targetTool = tool, adminKey = '') {
  if (adminKey) localStorage.setItem(`emergens.board.admin.${id}`, adminKey);
  if (typeof onOpenDoc === 'function') {
   const handled = await onOpenDoc({id, tool: targetTool, adminKey});
   if (handled !== false) {
    closeMenu();
    return;
   }
  }
  if (globalThis.location) {
   globalThis.location.href = adapter.toolUrl(id, targetTool);
  }
 }

 async function renderPopover() {
  removePopover();
  if (!openMenu || !mountEl) return;
  const host = getHost();
  if (!host) return;
  const trigger = mountEl.querySelector(`[data-doc-menu="${openMenu}"]`);
  const roomId = getRoomId?.() || '';
  const access = getAccess?.() || {
   mode: 'public',
   legacy: true,
   publicActive: true
  };
  const admin = Boolean(isAdmin?.());
  const toolLabel = TOOL_LABELS[tool] || tool;

  const pop = document.createElement('div');
  pop.className = 'suite-doc-popover';
  syncOverlayThemeMode(pop, mountEl || host);
  pop.setAttribute('role', 'dialog');
  let shareUrl = getShareUrl?.() || (globalThis.location ? `${globalThis.location.origin}${adapter.toolUrl(roomId, tool)}` : '');

  if (openMenu === 'file') {
   if (subView === 'open') {
    const q = docsQuery.trim().toLowerCase();
    const list = docsCache.filter(
     d =>
      !q ||
      String(d.title || '')
       .toLowerCase()
       .includes(q) ||
      String(d.tool || '')
       .toLowerCase()
       .includes(q)
    );
    pop.innerHTML = `
     <div class="suite-pop-head">
      <button type="button" class="suite-pop-back" data-pop-nav="menu">‹ Arkiv</button>
      <strong>Öppna dokument</strong>
     </div>
     <input type="search" class="suite-pop-input" data-pop-search placeholder="Sök i alla dokument…" value="${escHtml(docsQuery)}">
     <div class="suite-pop-list">
      ${
       list.length
        ? list
           .slice(0, 20)
           .map(d => {
            const pill = describeAccessPill(d.access);
            return `<button type="button" class="suite-pop-item ${d.id === roomId ? 'is-current' : ''}" data-open-id="${escHtml(d.id)}" data-open-tool="${escHtml(d.tool || tool)}">
             <span class="suite-pop-item-title">${escHtml(d.title || d.id)}</span>
             <span class="suite-pop-item-meta">${escHtml(TOOL_LABELS[d.tool] || d.tool)} · ${pill.icon}</span>
            </button>`;
           })
           .join('')
        : '<div class="suite-pop-empty">Inga matchande dokument ännu.</div>'
      }
     </div>
    `;
   } else if (subView === 'new') {
    pop.innerHTML = `
     <div class="suite-pop-head">
      <button type="button" class="suite-pop-back" data-pop-nav="menu">‹ Arkiv</button>
      <strong>Nytt dokument</strong>
     </div>
     <label class="suite-pop-label">Verktyg
      <select class="suite-pop-input" data-new-tool>
       ${Object.entries(TOOL_LABELS)
        .map(([k, lbl]) => `<option value="${k}" ${newDocTool === k ? 'selected' : ''}>Concept | ${escHtml(lbl)}</option>`)
        .join('')}
      </select>
     </label>
     <label class="suite-pop-label">Namn
      <input type="text" class="suite-pop-input" data-new-title placeholder="T.ex. Kvartalsgenomgång" value="${escHtml(newDocTitle)}">
     </label>
     <button type="button" class="suite-pop-primary" data-create-doc ${busy ? 'disabled' : ''}>Skapa privat dokument</button>
    `;
   } else {
    pop.innerHTML = `
     <div class="suite-pop-section">
      <button type="button" class="suite-pop-item" data-pop-nav="open"><span>📂 Öppna dokument… (Ctrl+O)</span></button>
      <button type="button" class="suite-pop-item" data-pop-nav="new"><span>✦ + Nytt tomt dokument…</span></button>
      <button type="button" class="suite-pop-item" data-doc-act="duplicate" ${busy ? 'disabled' : ''}><span>⧉ Duplicera som privat</span></button>
     </div>
     <div class="suite-pop-sep"></div>
     <div class="suite-pop-section">
      ${onImport ? '<button type="button" class="suite-pop-item" data-doc-act="import"><span>⤵ Importera…</span></button>' : ''}
      ${onExport ? '<button type="button" class="suite-pop-item" data-doc-act="export"><span>📄 Läs-vy / Exportera</span></button>' : ''}
      ${onHistory ? '<button type="button" class="suite-pop-item" data-doc-act="history"><span>🕘 Versionshistorik</span></button>' : ''}
     </div>
    `;
   }
  } else if (openMenu === 'access') {
   const pill = describeAccessPill(access);
   const invites = Array.isArray(access.invites) ? access.invites : [];
   const qr = access.mode === 'public' && shareUrl ? qrSvg(shareUrl, {size: 168, dark: '#0f172a', light: '#ffffff'}) : '';

   pop.innerHTML = `
    <div class="suite-pop-head">
     <strong>Åtkomst · Concept | ${escHtml(toolLabel)}</strong>
     <span class="suite-pop-badge mode-${escHtml(pill.mode)}">${pill.icon} ${escHtml(pill.label)}</span>
    </div>
    ${
     admin
      ? `<div class="suite-seg-3" role="group" aria-label="Åtkomstnivå">
       <button type="button" class="${access.mode === 'private' ? 'on' : ''}" data-set-mode="private" ${busy ? 'disabled' : ''}>🔒 Privat</button>
       <button type="button" class="${access.mode === 'invite' ? 'on' : ''}" data-set-mode="invite" ${busy ? 'disabled' : ''}>👥 Inbjudna</button>
       <button type="button" class="${access.mode === 'public' ? 'on' : ''}" data-set-mode="public" ${busy ? 'disabled' : ''}>🟢 Publik</button>
      </div>`
      : '<p class="suite-pop-hint">Endast dokumentets ägare kan ändra åtkomstnivå.</p>'
    }
    ${access.mode === 'private' ? '<p class="suite-pop-hint">Bara du ser detta dokument. Slå på Inbjudna eller Publik när du vill samarbeta.</p>' : ''}
    ${
     admin && access.mode === 'invite'
      ? `<div class="suite-pop-invite">
       <div class="suite-pop-row">
        <input type="email" class="suite-pop-input" data-inv-email placeholder="kollega@bolag.se" value="${escHtml(inviteEmail)}">
        <select class="suite-pop-select" data-inv-role>
         <option value="editor" ${inviteRole === 'editor' ? 'selected' : ''}>Redigera</option>
         <option value="viewer" ${inviteRole === 'viewer' ? 'selected' : ''}>Visa</option>
         <option value="admin" ${inviteRole === 'admin' ? 'selected' : ''}>Admin</option>
        </select>
        <button type="button" class="suite-pop-mini" data-add-invite ${busy ? 'disabled' : ''}>Bjud in</button>
       </div>
       ${
        invites.length
         ? `<div class="suite-pop-invites">${invites
            .map(
             inv => `<div class="suite-pop-inv-row">
             <span>${escHtml(inv.email || inv.userId)} <small>(${escHtml(inv.role)})</small></span>
             <button type="button" data-rm-invite="${escHtml(inv.email || inv.userId)}" title="Ta bort">×</button>
            </div>`
            )
            .join('')}</div>`
         : ''
       }
      </div>`
      : ''
    }
    ${
     access.mode === 'public'
      ? `<div class="suite-pop-live">
       <div class="suite-pop-qr">${qr}</div>
       ${access.code ? `<div class="suite-pop-code"><span>Kod</span><strong>${escHtml(access.code)}</strong></div>` : ''}
       <div class="suite-pop-row">
        <input type="text" readonly class="suite-pop-input" value="${escHtml(shareUrl)}">
        <button type="button" class="suite-pop-mini" data-copy-share>Kopiera</button>
       </div>
       ${admin ? `<button type="button" class="suite-pop-danger" data-set-mode="invite" ${busy ? 'disabled' : ''}>Stäng live-läge (dokumentet sparas)</button>` : ''}
      </div>`
      : ''
    }
   `;
  }

  host.append(pop);
  activePopEl = pop;
  pushSuiteOverlay({el: pop, token: docBarMenuToken, kind: 'docbar-menu', close: closeMenu});
  positionPopover(pop, trigger);

  // Wire popover actions
  pop.querySelectorAll('[data-pop-nav]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', async e => {
    e.stopPropagation();
    const targetNav = btn.dataset.popNav || 'menu';
    if (targetNav === 'open') {
     closeMenu();
     openDocumentPicker();
     return;
    }
    subView = targetNav;
    await renderPopover();
   });
  });

  pop.querySelector('[data-pop-search]')?.addEventListener('input', e => {
   const inp = e.target instanceof HTMLInputElement ? e.target : null;
   docsQuery = inp?.value ?? '';
   void renderPopover();
   requestAnimationFrame(() => /** @type {HTMLElement | null} */ (pop.querySelector('[data-pop-search]'))?.focus());
  });

  pop.querySelectorAll('[data-open-id]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', () => {
    void navigateToDoc(btn.dataset.openId, btn.dataset.openTool);
   });
  });

  pop.querySelector('[data-new-tool]')?.addEventListener('change', e => {
   const sel = e.target instanceof HTMLSelectElement ? e.target : null;
   newDocTool = sel?.value ?? tool;
  });
  pop.querySelector('[data-new-title]')?.addEventListener('input', e => {
   const inp = e.target instanceof HTMLInputElement ? e.target : null;
   newDocTitle = inp?.value ?? '';
  });
  pop.querySelector('[data-create-doc]')?.addEventListener('click', async () => {
   if (busy) return;
   busy = true;
   try {
    const created = await adapter.createDoc({
     targetTool: newDocTool,
     title: newDocTitle.trim() || undefined,
     access: 'private'
    });
    newDocTitle = '';
    await navigateToDoc(created.id, newDocTool, created.adminKey);
   } catch (err) {
    onToast?.(err.message || 'Kunde inte skapa dokument.');
   } finally {
    busy = false;
   }
  });

  pop.querySelector('[data-doc-act="duplicate"]')?.addEventListener('click', async () => {
   if (busy) return;
   busy = true;
   try {
    const copy = await adapter.duplicateDoc(roomId, {
     title: `${getTitle?.() || 'Dokument'} (kopia)`
    });
    onToast?.('Kopia skapad ✓');
    await navigateToDoc(copy.id, copy.tool || tool, copy.adminKey);
   } catch (err) {
    onToast?.(err.message || 'Kunde inte duplicera.');
   } finally {
    busy = false;
   }
  });
  pop.querySelector('[data-doc-act="import"]')?.addEventListener('click', () => {
   closeMenu();
   onImport?.();
  });
  pop.querySelector('[data-doc-act="export"]')?.addEventListener('click', () => {
   closeMenu();
   onExport?.();
  });
  pop.querySelector('[data-doc-act="history"]')?.addEventListener('click', () => {
   closeMenu();
   onHistory?.();
  });

  pop.querySelectorAll('[data-set-mode]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    try {
     const next = await adapter.setAccess(roomId, {
      mode: btn.dataset.setMode
     });
     onAccessChanged?.(next);
     await renderPopover();
     sync();
    } catch (err) {
     onToast?.(err.message || 'Kunde inte ändra åtkomst.');
    } finally {
     busy = false;
    }
   });
  });

  pop.querySelector('[data-inv-email]')?.addEventListener('input', e => {
   const inp = e.target instanceof HTMLInputElement ? e.target : null;
   inviteEmail = inp?.value ?? '';
  });
  pop.querySelector('[data-inv-role]')?.addEventListener('change', e => {
   const sel = e.target instanceof HTMLSelectElement ? e.target : null;
   inviteRole = sel?.value ?? 'editor';
  });
  pop.querySelector('[data-add-invite]')?.addEventListener('click', async () => {
   const email = inviteEmail.trim().toLowerCase();
   if (!email || busy) return;
   busy = true;
   try {
    const existing = Array.isArray(access.invites) ? access.invites : [];
    const next = await adapter.setAccess(roomId, {
     mode: 'invite',
     invites: [...existing.filter(i => i.email !== email), {email, role: inviteRole}]
    });
    inviteEmail = '';
    onAccessChanged?.(next);
    await renderPopover();
    sync();
   } catch (err) {
    onToast?.(err.message || 'Kunde inte bjuda in.');
   } finally {
    busy = false;
   }
  });

  pop.querySelectorAll('[data-rm-invite]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    try {
     const target = btn.dataset.rmInvite;
     const existing = Array.isArray(access.invites) ? access.invites : [];
     const next = await adapter.setAccess(roomId, {
      mode: access.mode,
      invites: existing.filter(i => (i.email || i.userId) !== target)
     });
     onAccessChanged?.(next);
     await renderPopover();
     sync();
    } catch (err) {
     onToast?.(err.message || 'Kunde inte ta bort inbjudan.');
    } finally {
     busy = false;
    }
   });
  });

  pop.querySelector('[data-copy-share]')?.addEventListener('click', () => {
   globalThis.navigator?.clipboard?.writeText?.(shareUrl);
   onToast?.('Delningslänk kopierad ✓');
  });
 }

 const onDocPointerDown = e => {
  if (!openMenu) return;
  if (activePopEl?.isConnected === false) {
   closeMenu();
   return;
  }
  const path = e.composedPath ? e.composedPath() : [e.target];
  if (path.some(el => el?.classList?.contains?.('suite-doc-popover') || el?.dataset?.docMenu)) return;
  closeMenu();
 };
 const onDocKeyDown = e => {
  if (e.key === 'Escape' && openMenu) {
   if (activePopEl?.isConnected === false) {
    closeMenu();
    return;
   }
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(docBarMenuToken)) return;
   handleTopSuiteOverlayEscape(e, docBarMenuToken, closeMenu);
  }
 };
 globalThis.addEventListener?.('pointerdown', onDocPointerDown, true);
 globalThis.addEventListener?.('keydown', onDocKeyDown, true);

 function sync() {
  if (!mountEl) return;
  facBridge.syncMounted();
  const title = String(getTitle?.() || `Concept | ${TOOL_LABELS[tool] || tool}`);
  const access = getAccess?.() || {
   mode: 'public',
   legacy: true,
   publicActive: true
  };
  const pill = describeAccessPill(access);
  const saveState = getSaveState?.() || 'saved';
  const inboxEligible = showInbox();
  const sig = `${title}|${pill.mode}|${pill.label}|${saveState}|${Boolean(isAdmin?.())}|${inboxEligible}|${inboxBadge}|${facBridge.enabled}`;
  const editingTitle = Boolean(mountEl.querySelector('.suite-doc-title-input:focus'));
  if (sig === lastSyncSig || editingTitle) return;
  lastSyncSig = sig;

  const syncIcon = saveState === 'dirty' || saveState === 'saving' ? '•' : '✓';
  const syncTitle = saveState === 'saving' ? 'Synkar…' : saveState === 'dirty' ? 'Osparade ändringar' : 'Allt synkat';

  mountEl.innerHTML = `
   <div class="suite-docbar-left">
    <span class="suite-doc-badge">${escHtml(TOOL_LABELS[tool] || tool)}</span>
    <input type="text" class="suite-doc-title-input" value="${escHtml(title)}" aria-label="Dokumentnamn" title="Klicka för att byta namn" ${isAdmin?.() ? '' : 'readonly'}>
    <button type="button" class="suite-doc-btn" data-doc-menu="file" aria-haspopup="menu" aria-expanded="${openMenu === 'file' ? 'true' : 'false'}">Arkiv ▾</button>
   </div>
   <div class="suite-docbar-right">
    <button type="button" class="suite-doc-btn" data-doc-action="guide" aria-haspopup="dialog" title="Live-guide &amp; exempel (?)">?</button>
    <button type="button" class="suite-doc-btn" data-doc-action="palette" aria-haspopup="dialog" title="Kommandopalett &amp; snabbsök (Ctrl+K)">⌘K</button>
    ${
     inboxEligible
      ? `<button type="button" class="suite-doc-btn" data-doc-action="ai" aria-haspopup="dialog" title="Concept AI (Ctrl+J)">✦</button><button type="button" class="suite-doc-btn suite-doc-mitt" data-doc-action="mitt" aria-haspopup="dialog" title="Mitt — Taggningar & uppgifter">Mitt${inboxBadge > 0 ? ` <span class="suite-doc-mitt-badge">${inboxBadge}</span>` : ''}</button>`
      : ''
    }
    <span class="suite-doc-sync" data-state="${escHtml(saveState)}" title="${escHtml(syncTitle)}" aria-label="${escHtml(syncTitle)}">${syncIcon}</span>
    ${facBridge.enabled ? '<span class="suite-doc-fac-slot" data-doc-fac-slot="1"></span>' : ''}
    <button type="button" class="suite-doc-pill mode-${escHtml(pill.mode)}" data-doc-menu="access" aria-haspopup="dialog" aria-expanded="${openMenu === 'access' ? 'true' : 'false'}" title="Dokumentets åtkomst & delning">${pill.icon} <span>${escHtml(pill.label)}</span></button>
   </div>
  `;

  const titleInp = /** @type {HTMLInputElement | null} */ (mountEl.querySelector('.suite-doc-title-input'));
  titleInp?.addEventListener('change', () => {
   const v = titleInp.value.trim();
   if (v && v !== title) onRename?.(v);
  });
  titleInp?.addEventListener('keydown', rawEvent => {
   const e = /** @type {KeyboardEvent} */ (rawEvent);
   if (e.key === 'Enter') {
    e.preventDefault();
    titleInp.blur();
    e.stopPropagation();
   } else if (e.key === 'Escape') {
    if (hasOpenSuiteOverlay()) return;
    titleInp.value = title;
    titleInp.blur();
    e.stopPropagation();
   } else {
    e.stopPropagation();
   }
  });

  mountEl.querySelector('[data-doc-action="guide"]')?.addEventListener('click', e => {
   e.stopPropagation();
   facBridge.close();
   closeMenu();
   inbox.close();
   aiBar.close();
   openLiveGuideModal(globalThis.document?.body || getHost(), {
    tool,
    themeSourceEl: getHost(),
    onOpenDemo: demoId =>
     openDemoSandboxOverlay(globalThis.document?.body || getHost(), {
      demoId,
      themeSourceEl: getHost(),
      loadArkModule: () => import('../ark/web/element.mjs')
     })
   });
  });

  mountEl.querySelector('[data-doc-action="palette"]')?.addEventListener('click', e => {
   e.stopPropagation();
   facBridge.close();
   closeMenu();
   inbox.close();
   aiBar.close();
   openPalette();
  });

  mountEl.querySelector('[data-doc-action="ai"]')?.addEventListener('click', e => {
   e.stopPropagation();
   facBridge.close();
   closeMenu();
   inbox.close();
   aiBar.toggle();
  });

  mountEl.querySelector('[data-doc-action="mitt"]')?.addEventListener('click', e => {
   e.stopPropagation();
   facBridge.close();
   closeMenu();
   aiBar.close();
   void inbox.toggle();
  });

  mountEl.querySelectorAll('[data-doc-menu]').forEach(node => {
   const btn = /** @type {HTMLElement} */ (node);
   btn.addEventListener('click', async e => {
    e.stopPropagation();
    facBridge.close();
    inbox.close();
    aiBar.close();
    const kind = btn.dataset.docMenu || '';
    if (openMenu === kind) {
     closeMenu();
     return;
    }
    openMenu = kind;
    subView = 'menu';
    updateTriggerStates();
    if (kind === 'access') {
     const fresh = await adapter.getAccess(getRoomId?.()).catch(() => null);
     if (fresh) onAccessChanged?.(fresh);
    }
    await renderPopover();
   });
  });

  facBridge.mount(mountEl.querySelector('[data-doc-fac-slot]'), getHost());
 }

 const popRoot = /** @type {ShadowRoot | Document | null} */ (popoverHostEl?.getRootNode?.() ?? null);
 const popHost = popRoot && 'host' in popRoot ? popRoot.host : null;
 const resolvedHost = /** @type {HTMLElement | null} */ (hostEl || rootHost || popHost || null);

 function openDocumentPicker(dialogOpts = {}) {
  const hostAdapter = getHostAdapter();
  const dialogMount = globalThis.document?.body || getHost();
  const loadDocuments = typeof hostAdapter.listDocuments === 'function' ? hostAdapter.listDocuments : () => adapter.listDocs().catch(() => []);
  return openConceptDocumentDialog(dialogMount, {
   tool,
   themeSourceEl: getHost(),
   activeDocumentId: getRoomId?.() || null,
   items: docsCache,
   loadDocuments,
   onOpenDocument: async item => {
    await navigateToDoc(item.uuid, item.tool || tool);
   },
   onCreateNew: async targetTool => {
    if (typeof hostAdapter.createDocument === 'function') {
     const created = await hostAdapter.createDocument({tool: targetTool, visibility: 'personal'});
     const cid = created && typeof created === 'object' ? String(created.uuid || created.id || '') : '';
     if (cid) await navigateToDoc(cid, String(created.tool || targetTool));
     return;
    }
    const created = await adapter.createDoc({targetTool, access: 'private'});
    await navigateToDoc(created.id, targetTool, created.adminKey);
   },
   ...dialogOpts
  });
 }

 const unregisterCommandHost = resolvedHost
  ? registerCommandHost(resolvedHost, () => ({
     tool,
     adapter,
     getRoomId,
     getServer,
     getTitle,
     getAccess,
     getSaveState,
     getShareUrl,
     isAdmin,
     onRename,
     onOpenDoc,
     onImport,
     onExport,
     onHistory,
     onAccessChanged,
     onToast,
     aiBar,
     inbox,
     navigateToDoc,
     openDocumentPicker,
     popoverHostEl: getHost()
    }))
  : () => {};

 function openPalette(opts = {}) {
  if (!resolvedHost) return null;
  return openPaletteForHost(resolvedHost, {initialMode: 'hybrid', ...opts});
 }

 function destroy() {
  globalThis.removeEventListener?.('pointerdown', onDocPointerDown, true);
  globalThis.removeEventListener?.('keydown', onDocKeyDown, true);
  unregisterCommandHost();
  detachRefPicker?.();
  facBridge.destroy();
  aiBar.destroy();
  inbox.destroy();
  removePopover();
 }

 return {sync, closeMenu, destroy, openPalette, openDocumentPicker, adapter, inbox, aiBar, facilitateBar: facBridge.controller};
}
