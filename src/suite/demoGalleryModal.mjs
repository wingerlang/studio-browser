// Concept Showcase Demo-galleri Modal & Sandlåde-bricka (T-1777).
// Ren ESM med ren DOM-konstruktion (< 500 rader). Stänger på klick utanför och Escape.

import {DEMO_BANNER_COPY, listDemoBundles} from '../ark/demoGallery.mjs';
import {toolShortName} from './brand.mjs';
import {openConceptHubModal} from './conceptHubView.mjs';
import {GUIDE_SAMPLE_WORKSPACE} from './liveGuideCatalog.mjs';
import {mountLiveGuideView, openLiveGuideModal} from './liveGuideModal.mjs';
import {resolveElementThemeInfo, resolveElementThemeMode, syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

function makeEl(doc, tag, className = '', text = '') {
 const el = doc.createElement(tag);
 if (className) el.className = className;
 if (text !== '') el.textContent = text;
 return el;
}

/**
 * Skapar den tunna avfärdningsbara toppbrickan för aktivt demo-läge
 * ("Demo-läge — ändringar sparas inte i dina dokument · Återställ · Stäng demo").
 * @param {Document} [docObj]
 * @param {{ title?: string, onReset?: () => void, onClose?: () => void }} [opts]
 */
export function renderDemoBannerNode(docObj = globalThis.document, {title = '', onReset = null, onClose = null} = {}) {
 const doc = docObj || globalThis.document;
 if (!doc) return null;
 const banner = makeEl(doc, 'div', 'a-prop-banner is-sandbox suite-demo-banner');
 banner.setAttribute('role', 'status');
 banner.setAttribute('data-demo-banner', '1');

 const msg = makeEl(doc, 'span', 'suite-demo-banner-text');
 msg.textContent = title ? `${title} · ${DEMO_BANNER_COPY.text}` : DEMO_BANNER_COPY.text;

 const actions = makeEl(doc, 'div', 'suite-demo-banner-actions');
 actions.style.marginLeft = 'auto';
 actions.style.display = 'inline-flex';
 actions.style.gap = '6px';

 const resetBtn = makeEl(doc, 'button', 'a-btn', DEMO_BANNER_COPY.resetLabel);
 resetBtn.type = 'button';
 resetBtn.setAttribute('data-demo-reset', '1');
 resetBtn.addEventListener('click', () => onReset?.());

 const closeBtn = makeEl(doc, 'button', 'a-btn', DEMO_BANNER_COPY.closeLabel);
 closeBtn.type = 'button';
 closeBtn.setAttribute('data-demo-exit', '1');
 closeBtn.addEventListener('click', () => onClose?.());

 actions.append(resetBtn, closeBtn);
 banner.append(msg, actions);
 return banner;
}

/**
 * Öppnar den isolerade Concept Showcase Demo-gallerimodalen med inbyggda offline-demos.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{
 *  activeDemoId?: string | null,
 *  themeMode?: 'dark' | 'light' | null,
 *  themeSourceEl?: Node | Element | ShadowRoot | null,
 *  onSelectDemo?: (demoId: string) => void | Promise<void>,
 *  onClose?: () => void
 * }} [opts]
 */
export function openDemoGalleryModal(mountEl, {activeDemoId = null, themeMode = null, themeSourceEl = null, onSelectDemo = null, onClose = null} = {}) {
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;

 root.querySelectorAll?.('.suite-demo-backdrop')?.forEach?.(el => {
  removeSuiteOverlay(el);
  el.remove();
 });

 const demos = listDemoBundles();
 let activeFilter = 'alla';
 const categories = ['alla', ...new Set(demos.map(d => d.category))];

 const themeSource = themeSourceEl || mountEl;
 const mode = themeMode === 'light' || themeMode === 'dark' ? themeMode : resolveElementThemeMode(themeSource);
 const backdrop = makeEl(doc, 'div', 'suite-info-backdrop suite-demo-backdrop');
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', 'Concept Showcase · Demo-galleri');
 backdrop.setAttribute('data-demo-gallery-modal', '1');
 backdrop.style.position = 'fixed';
 backdrop.style.inset = '0';
 backdrop.style.zIndex = '1260';
 backdrop.style.display = 'flex';
 backdrop.style.alignItems = 'center';
 backdrop.style.justifyContent = 'center';
 backdrop.style.padding = '16px';
 backdrop.style.backdropFilter = 'blur(18px) saturate(135%)';
 backdrop.style.webkitBackdropFilter = 'blur(18px) saturate(135%)';

 const dialog = makeEl(doc, 'div', 'suite-info-dialog suite-demo-dialog');
 dialog.style.width = 'min(94vw, 760px)';
 dialog.style.maxHeight = 'min(88vh, 720px)';
 dialog.style.overflow = 'auto';
 dialog.style.borderRadius = '8px';
 dialog.style.backdropFilter = 'blur(28px) saturate(140%)';
 dialog.style.webkitBackdropFilter = 'blur(28px) saturate(140%)';
 syncOverlayThemeMode(backdrop, themeSource, mode);
 syncOverlayThemeMode(dialog, themeSource, mode);

 const head = makeEl(doc, 'header', 'suite-info-head');
 const titleWrap = makeEl(doc, 'div');
 const titleEl = makeEl(doc, 'div', 'suite-info-title', '✨ Concept Showcase · Demo-galleri');
 const subEl = makeEl(doc, 'div', 'suite-info-sub', `${demos.length} körbara offline-demos i isolerad sandlåda — ändringar sparas aldrig i dina dokument.`);
 titleWrap.append(titleEl, subEl);

 const closeBtn = makeEl(doc, 'button', 'suite-mv-btn suite-mv-close', '×');
 closeBtn.type = 'button';
 closeBtn.setAttribute('aria-label', 'Stäng (Esc)');
 closeBtn.setAttribute('data-demo-close', '1');
 head.append(titleWrap, closeBtn);

 const filterRow = makeEl(doc, 'div', 'suite-help-tabs');
 filterRow.style.padding = '10px 16px 0';
 filterRow.style.display = 'flex';
 filterRow.style.flexWrap = 'wrap';
 filterRow.style.gap = '6px';
 const filterBtns = new Map();

 const body = makeEl(doc, 'div', 'suite-info-body');
 const grid = makeEl(doc, 'div', 'suite-info-grid');
 grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(280px, 1fr))';
 grid.style.gap = '10px';

 const foot = makeEl(doc, 'div', 'suite-info-foot');
 const footHint = makeEl(doc, 'span', 'suite-info-sub', 'Tips: öppna direkt med /demo i Ark eller ?demo=<id> i URL');
 footHint.style.marginRight = 'auto';
 const footCloseBtn = makeEl(doc, 'button', 'c-rev-btn', 'Stäng (Esc)');
 footCloseBtn.type = 'button';
 footCloseBtn.setAttribute('data-demo-close', '1');
 foot.append(footHint, footCloseBtn);

 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
  onClose?.();
 };

 const renderCards = () => {
  grid.textContent = '';
  const visible = activeFilter === 'alla' ? demos : demos.filter(d => d.category === activeFilter);
  for (const demo of visible) {
   const card = makeEl(doc, 'article', 'suite-info-card suite-demo-card');
   card.setAttribute('data-demo-card', demo.id);
   card.style.display = 'flex';
   card.style.flexDirection = 'column';
   card.style.gap = '8px';
   if (activeDemoId === demo.id) {
    card.style.borderColor = 'var(--c-accent, #38bdf8)';
   }

   const cardHead = makeEl(doc, 'div');
   cardHead.style.display = 'flex';
   cardHead.style.alignItems = 'flex-start';
   cardHead.style.justifyContent = 'space-between';
   cardHead.style.gap = '8px';

   const cardTitle = makeEl(doc, 'div', 'suite-info-title', `${demo.icon} ${demo.title}`);
   cardTitle.style.fontSize = '13.5px';
   const catTag = makeEl(doc, 'span', 'suite-rev-tag', demo.category);
   cardHead.append(cardTitle, catTag);

   const sub = makeEl(doc, 'div', 'suite-info-sub', demo.subtitle || demo.description);
   const desc = makeEl(doc, 'p', '', demo.description);
   desc.style.margin = '0';
   desc.style.fontSize = '12px';
   desc.style.color = 'var(--c-ink, inherit)';
   desc.style.opacity = '0.88';
   desc.style.lineHeight = '1.45';

   const cardFoot = makeEl(doc, 'div');
   cardFoot.style.display = 'flex';
   cardFoot.style.alignItems = 'center';
   cardFoot.style.justifyContent = 'space-between';
   cardFoot.style.gap = '8px';
   cardFoot.style.marginTop = 'auto';

   const toolsWrap = makeEl(doc, 'div');
   toolsWrap.style.display = 'flex';
   toolsWrap.style.flexWrap = 'wrap';
   toolsWrap.style.gap = '4px';
   for (const t of demo.tools) {
    const badge = makeEl(doc, 'span', 'suite-rev-tag', toolShortName(t) || t);
    toolsWrap.append(badge);
   }

   const launchBtn = makeEl(doc, 'button', 'c-rev-btn', activeDemoId === demo.id ? 'Aktiv demo · Starta om' : 'Kör i sandlåda');
   launchBtn.type = 'button';
   launchBtn.setAttribute('data-demo-launch', demo.id);
   launchBtn.addEventListener('click', () => {
    close();
    void onSelectDemo?.(demo.id);
   });

   cardFoot.append(toolsWrap, launchBtn);
   card.append(cardHead, sub, desc, cardFoot);
   grid.append(card);
  }
 };

 for (const cat of categories) {
  const btn = makeEl(doc, 'button', `suite-help-tab${activeFilter === cat ? ' is-active' : ''}`, cat === 'alla' ? `Alla (${demos.length})` : cat);
  btn.type = 'button';
  btn.setAttribute('data-demo-cat', cat);
  btn.addEventListener('click', () => {
   activeFilter = cat;
   for (const [k, b] of filterBtns) b.classList.toggle('is-active', k === activeFilter);
   renderCards();
  });
  filterBtns.set(cat, btn);
  filterRow.append(btn);
 }

 renderCards();
 body.append(grid, foot);
 dialog.append(head, filterRow, body);
 backdrop.append(dialog);

 const onKeyDown = e => {
  if (backdrop.isConnected === false) {
   close();
   return;
  }
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  }
 };

 closeBtn.addEventListener('click', () => close());
 footCloseBtn.addEventListener('click', () => close());
 backdrop.addEventListener('click', e => {
  const target = e.target;
  if (target === backdrop || (target instanceof Node && !dialog.contains(target))) close();
 });

 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'demo-gallery', close});
 root.append(backdrop);
 globalThis.requestAnimationFrame?.(() => closeBtn.focus?.());

 return {backdrop, close, demos};
}

/**
 * Monterar en fristående isolerad Ark-demovy i en värdbehållare (`?demo=<id>` eller startsidans galleri).
 * @param {{ appEl?: HTMLElement | null, demoId?: string, base?: string, loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export async function mountStandaloneDemoSandbox(opts = {}) {
 const {appEl = null, demoId = '', base = '', loadArkModule = null, onExit = null} = opts;
 if (!appEl || !demoId) return null;
 if (typeof loadArkModule === 'function') await loadArkModule();
 const doc = appEl.ownerDocument || globalThis.document;
 const el = /** @type {HTMLElement & { launchDemoSandbox?: (id: string) => void, closeDemoSandboxUi?: () => void }} */ (doc.createElement('emergens-ark'));
 if (base && globalThis.location?.origin) el.setAttribute('server', `${globalThis.location.origin}${base}`);
 el.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100dvh;overflow:hidden';
 appEl.replaceChildren(el);
 el.launchDemoSandbox?.(demoId);
 el.closeDemoSandboxUi = () => onExit?.();
 return el;
}

/**
 * Kopplar `[data-open-demo-gallery]` på startsidan till Demo-gallerimodalen och fristående sandlåda.
 * @param {{ root?: ParentNode | null, appEl?: HTMLElement | null, base?: string, loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export function bindLandingDemoGallery(opts = {}) {
 const {root = null, appEl = null, base = '', loadArkModule = null, onExit = null} = opts;
 root?.querySelector('[data-open-demo-gallery]')?.addEventListener('click', () => {
  openDemoGalleryModal(globalThis.document?.body, {
   onSelectDemo: demoId => {
    globalThis.history?.replaceState?.(null, '', `${base || '/'}?demo=${encodeURIComponent(demoId)}`);
    void mountStandaloneDemoSandbox({appEl, demoId, base, loadArkModule, onExit});
   }
  });
 });
}

/**
 * Öppnar valfri demo isolerat i ett helskärms-overlay utan att ändra URL eller aktuell sida.
 * Delad mellan både :4410-sviten och C3-semester (:8000).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{ demoId?: string, themeMode?: 'dark' | 'light' | null, themeSourceEl?: Node | Element | ShadowRoot | null, loadArkModule?: (() => Promise<unknown>) | null, onClose?: (() => void) | null }} [opts]
 */
export async function openDemoSandboxOverlay(mountEl, opts = {}) {
 const {demoId = '', loadArkModule = null, onClose = null, themeSourceEl = null, themeMode = null} = opts;
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc || !demoId) return null;

 if (typeof loadArkModule === 'function') await loadArkModule();
 root.querySelectorAll?.('.suite-demo-sandbox-backdrop')?.forEach?.(n => {
  removeSuiteOverlay(n);
  n.remove();
 });

 const themeSource = themeSourceEl || mountEl;
 const themeInfo = resolveElementThemeInfo(themeSource);
 const backdrop = makeEl(doc, 'div', 'suite-info-backdrop suite-demo-sandbox-backdrop');
 backdrop.setAttribute('role', 'dialog');
 backdrop.setAttribute('aria-modal', 'true');
 backdrop.setAttribute('aria-label', 'Demo-sandlåda');
 backdrop.setAttribute('data-demo-sandbox-overlay', demoId);
 backdrop.style.cssText = 'position:fixed;inset:0;z-index:1270;display:flex;background:var(--suite-bg,var(--c-bg,#060919))';
 const resolvedMode = syncOverlayThemeMode(backdrop, themeSource, themeMode);
 const arkTheme = resolvedMode === 'light' ? 'simple' : themeInfo.mode === 'dark' && themeInfo.themeId ? themeInfo.themeId : 'space';

 const arkEl = /** @type {HTMLElement & { launchDemoSandbox?: (id: string) => void, closeDemoSandboxUi?: () => void }} */ (doc.createElement('emergens-ark'));
 arkEl.style.cssText = 'display:flex;flex-direction:column;width:100%;height:100%';
 arkEl.dataset.view = 'embedded';
 arkEl.setAttribute('theme', arkTheme);
 backdrop.append(arkEl);

 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
  onClose?.();
 };
 const onKeyDown = e => {
  if (backdrop.isConnected === false) return close();
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  }
 };
 arkEl.launchDemoSandbox?.(demoId);
 arkEl.closeDemoSandboxUi = close;
 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'demo-sandbox', close});
 root.append(backdrop);
 return {backdrop, arkEl, close};
}

/**
 * Hanterar utökade suite-rutter (t.ex. `/guide`) utan att låta `app.mjs` växa över 300 rader.
 * @param {{ relPath?: string, appEl?: HTMLElement | null, base?: string, themeMode?: 'dark' | 'light', loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export function handleLandingExtensionRoute({relPath = '', appEl = null, base = '', themeMode = 'dark', loadArkModule = null, onExit = null} = {}) {
 if (relPath !== '/guide' || !appEl) return false;
 const resolvedTheme = themeMode === 'light' ? 'light' : 'dark';
 appEl.style.cssText = 'padding:20px;max-width:1040px;margin:0 auto';
 mountLiveGuideView(appEl, {
  themeMode: resolvedTheme,
  onOpenDemo: demoId => {
   globalThis.history?.replaceState?.(null, '', `${base || '/'}?demo=${encodeURIComponent(demoId)}`);
   void mountStandaloneDemoSandbox({appEl, demoId, base, loadArkModule, onExit});
  }
 });
 return true;
}

/**
 * Injecterar Hub & Live-guide-knappar och binder samtliga landningssidans trigger-knappar.
 * @param {{ root?: HTMLElement | null, base?: string, themeMode?: 'dark' | 'light', loadArkModule?: (() => Promise<unknown>) | null, onExit?: (() => void) | null }} [opts]
 */
export function bindLandingSuiteTriggers(opts = {}) {
 const {root = null, base = '', themeMode = 'dark', loadArkModule = null, onExit = null} = opts;
 const galleryBtn = root?.querySelector?.('[data-open-demo-gallery]');
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !galleryBtn || !doc) return;
 const resolvedTheme = themeMode === 'light' ? 'light' : 'dark';
 const segs = {ark: '/a/', deck: '/d/', notes: '/n/', source: '/src/', messages: '/msg/', studio: '/s/'};
 const onOpenDemo = id => {
  globalThis.history?.replaceState?.(null, '', `${base || '/'}?demo=${encodeURIComponent(id)}`);
  void mountStandaloneDemoSandbox({appEl: root, demoId: id, base, loadArkModule, onExit});
 };
 galleryBtn.setAttribute('title', `Utforska ${listDemoBundles().length} körbara offline-demos i isolerad sandlåda`);
 const hubBtn = makeEl(doc, 'button', 'btn', '🧭 Översikt (Hub)');
 hubBtn.type = 'button';
 const guideBtn = makeEl(doc, 'button', 'btn', '📖 Live-guide (?)');
 guideBtn.type = 'button';
 galleryBtn.parentNode?.insertBefore?.(hubBtn, galleryBtn);
 galleryBtn.parentNode?.insertBefore?.(guideBtn, galleryBtn);
 const openGuide = () => openLiveGuideModal(doc.body || root, {themeMode: resolvedTheme, onOpenDemo});
 guideBtn.addEventListener('click', openGuide);
 galleryBtn.addEventListener('click', () => openDemoGalleryModal(doc.body || root, {onSelectDemo: onOpenDemo}));
 hubBtn.addEventListener('click', async () => {
  const docs = await fetch(`${base}/api/docs`)
   .then(r => (r.ok ? r.json() : []))
   .catch(() => []);
  const mappedDocs = (Array.isArray(docs) ? docs : []).map(d => ({
   id: d.id,
   itemType: d.tool || 'whiteboard',
   appType: d.tool || 'whiteboard',
   title: d.title || 'Namnlöst dokument',
   summary: `Öppna i ${d.tool || 'whiteboard'}`,
   status: 'gällande',
   visibilityPartition: 'office',
   occurredAt: d.createdAt || Date.now()
  }));
  openConceptHubModal(doc.body || root, {
   themeMode: resolvedTheme,
   items: mappedDocs.length ? mappedDocs : [...GUIDE_SAMPLE_WORKSPACE],
   onOpenGuide: openGuide,
   onOpenConcept: id => {
    const hit = (Array.isArray(docs) ? docs : []).find(d => d.id === id);
    if (hit && globalThis.location) globalThis.location.href = `${base}${segs[hit.tool] || '/b/'}${hit.id}`;
   }
  });
 });
}
