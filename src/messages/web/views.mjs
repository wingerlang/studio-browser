// Säkra DOM-vyer för <emergens-messages> (`T-1811`): 0 DOM-sträng-injektion, 4 lugna flikar på vardagssvenska,
// bevarat fokus i sökrutan, DSL-chips, sköldknapp ("Dela skärm tryggt") och sandboxad iframe (`sandbox=""`).

import {buildSandboxedMailSrcdoc, MAIL_IFRAME_SANDBOX_ATTR, sanitizeMailHtml} from '../sanitizeHtml.mjs';

export const MESSAGE_TABS = Object.freeze([
 {id: 'inbox', label: 'Inkorg & @Notiser', query: ''},
 {id: 'mail', label: 'Mejl & Arkiv', query: 'kanal:mejl'},
 {id: 'chat', label: 'Chatt & Grupper', query: 'kanal:chatt eller kanal:notis eller kanal:kommentar'},
 {id: 'broadcast', label: 'Utskick & Aviseringar', query: 'kanal:utskick'}
]);

function el(doc, tag, className = '', text = '') {
 const node = doc.createElement(tag);
 if (className) node.className = className;
 if (text) node.textContent = text;
 return node;
}

function formatShortTime(ms) {
 const n = Number(ms);
 if (!Number.isFinite(n) || n <= 0) return '';
 try {
  return new Date(n).toLocaleString('sv-SE', {month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'});
 } catch {
  return new Date(n).toISOString().slice(0, 16).replace('T', ' ');
 }
}

function partitionBadgeInfo(thread) {
 if (thread.visibilityPartition === 'private') return {label: 'Privat', cls: 'msg-badge is-private'};
 if (thread.channel === 'broadcast') return {label: 'Utskick', cls: 'msg-badge is-broadcast'};
 if (thread.channel === 'chat' || thread.channel === 'mention') return {label: 'Chatt', cls: 'msg-badge'};
 return {label: 'Kontoret', cls: 'msg-badge'};
}

function focusTabKey(e, tabsEl, handlers) {
 const keys = MESSAGE_TABS.map(t => t.id);
 const curId = e.target?.dataset?.tabId;
 const idx = keys.indexOf(curId);
 if (idx < 0) return;
 let nextIdx = -1;
 if (e.key === 'ArrowRight') nextIdx = (idx + 1) % keys.length;
 else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + keys.length) % keys.length;
 else if (e.key === 'Home') nextIdx = 0;
 else if (e.key === 'End') nextIdx = keys.length - 1;
 if (nextIdx < 0) return;
 e.preventDefault();
 const nextId = keys[nextIdx];
 handlers.onSelectTab(nextId);
 tabsEl.querySelector(`[data-tab-id="${nextId}"]`)?.focus?.();
}

function captureFocusKey(host, container) {
 const active = host?.activeElement;
 if (!active || !container?.contains?.(active)) return null;
 if (active.dataset?.threadId) return {attr: 'data-thread-id', val: active.dataset.threadId};
 if (active.dataset?.action) return {attr: 'data-action', val: active.dataset.action};
 if (active.dataset?.allowImg) return {attr: 'data-allow-img', val: active.dataset.allowImg};
 return null;
}

function restoreFocusKey(container, key) {
 if (!key) return;
 const target = [...container.querySelectorAll(`[${key.attr}]`)].find(n => n.getAttribute(key.attr) === key.val);
 target?.focus?.();
}

function ensureMessagesShell({doc, host, handlers}) {
 let shell = host.querySelector?.('.msg-shell');
 if (shell && shell.__msgRefs) {
  shell.__msgRefs.handlers = handlers;
  return shell;
 }
 shell = el(doc, 'div', 'msg-shell');
 const header = el(doc, 'header', 'msg-header');
 const tabsEl = el(doc, 'div', 'msg-tabs');
 tabsEl.setAttribute('role', 'tablist');
 tabsEl.setAttribute('aria-label', 'Meddelandevyer');
 const tabButtons = new Map();
 for (const t of MESSAGE_TABS) {
  const btn = el(doc, 'button', 'msg-tab', t.label);
  btn.type = 'button';
  btn.id = `msg-tab-${t.id}`;
  btn.dataset.tabId = t.id;
  btn.setAttribute('role', 'tab');
  btn.setAttribute('aria-controls', 'msg-tabpanel');
  btn.addEventListener('click', () => shell.__msgRefs.handlers.onSelectTab(t.id));
  tabsEl.appendChild(btn);
  tabButtons.set(t.id, btn);
 }
 tabsEl.addEventListener('keydown', e => focusTabKey(e, tabsEl, shell.__msgRefs.handlers));
 header.appendChild(tabsEl);

 const controls = el(doc, 'div', 'msg-controls');
 const unreadPill = el(doc, 'span', 'msg-unread-pill', '0 olästa');
 unreadPill.setAttribute('aria-live', 'polite');
 controls.appendChild(unreadPill);

 const statusPill = el(doc, 'span', 'msg-status-pill', '');
 controls.appendChild(statusPill);

 const search = doc.createElement('input');
 search.type = 'search';
 search.className = 'msg-search';
 search.placeholder = 'Sök eller skriv #Koncept, kanal:mejl, oläst:ja…';
 search.setAttribute('aria-label', 'Sök i meddelanden');
 search.addEventListener('input', () => shell.__msgRefs.handlers.onQueryInput(search.value));
 controls.appendChild(search);

 const shield = el(doc, 'button', 'msg-shield-btn', 'Dela skärm tryggt');
 shield.type = 'button';
 shield.addEventListener('click', () => shell.__msgRefs.handlers.onToggleAudienceView());

 const newChatBtn = el(doc, 'button', 'msg-action-btn msg-compose-trigger', '+ Nytt meddelande');
 newChatBtn.type = 'button';
 newChatBtn.dataset.composeMode = 'chat';
 newChatBtn.addEventListener('click', () => shell.__msgRefs.handlers.onOpenCompose?.('chat'));

 const newMailBtn = el(doc, 'button', 'msg-action-btn msg-compose-trigger', '✉ Skicka mejl');
 newMailBtn.type = 'button';
 newMailBtn.dataset.composeMode = 'mail';
 newMailBtn.addEventListener('click', () => shell.__msgRefs.handlers.onOpenCompose?.('mail'));

 controls.append(newChatBtn, newMailBtn, shield);
 header.appendChild(controls);

 const composePanel = el(doc, 'div', 'msg-compose-panel');
 composePanel.hidden = true;
 const errorBanner = el(doc, 'div', 'msg-error-banner');
 errorBanner.setAttribute('role', 'alert');
 errorBanner.hidden = true;

 const chipsRow = el(doc, 'div', 'msg-chips');
 chipsRow.hidden = true;
 const body = el(doc, 'div', 'msg-body');
 body.id = 'msg-tabpanel';
 body.setAttribute('role', 'tabpanel');
 body.setAttribute('aria-labelledby', 'msg-tab-inbox');

 const listEl = el(doc, 'aside', 'msg-list');
 listEl.setAttribute('aria-label', 'Trådlista');
 const detailEl = el(doc, 'main', 'msg-detail');
 detailEl.setAttribute('aria-label', 'Meddelandetråd');
 body.append(listEl, detailEl);
 shell.append(header, errorBanner, composePanel, chipsRow, body);
 shell.__msgRefs = {
  handlers,
  tabButtons,
  unreadPill,
  statusPill,
  search,
  newChatBtn,
  newMailBtn,
  shield,
  composePanel,
  errorBanner,
  chipsRow,
  body,
  listEl,
  detailEl
 };

 const kept = [];
 for (const child of [...host.children]) {
  if (child.tagName === 'STYLE' || child.tagName === 'LINK' || child.hasAttribute?.('data-suite-live-region')) {
   kept.push(child);
  }
 }
 host.replaceChildren(...kept, shell);
 return shell;
}

/**
 * @typedef {{
 *   threadId: string,
 *   subject?: string,
 *   visibilityPartition?: string,
 *   channel?: string,
 *   unreadCount: number,
 *   latestOccurredAt?: number | string,
 *   participants?: Array<{ name?: string }>,
 *   messageCount: number,
 *   hasAttachments?: boolean,
 *   preview?: string,
 *   messageIds?: string[]
 * }} MessageThreadView
 *
 * @typedef {{
 *   id: string,
 *   subject?: string,
 *   from?: { name?: string },
 *   occurredAt?: number | string,
 *   sanitizedHtml?: string,
 *   blockedExternalImages?: number,
 *   bodyText?: string,
 *   preview?: string,
 *   attachments?: Array<{ filename?: string }>
 * }} MessageItemView
 *
 * Uppdaterar `<emergens-messages>` inkrementellt så sökrutan aldrig tappar fokus vid skrivning.
 * @param {{
 *   doc: Document,
 *   host: ShadowRoot,
 *   state: {
 *     activeTab: string,
 *     query: string,
 *     audienceView: boolean,
 *     selectedThreadId: string | null,
 *     allowExternalImagesByMsg: Set<string>,
 *     threads: MessageThreadView[],
 *     messagesById: Record<string, MessageItemView>,
 *     chips: Array<{ key: string, label: string, raw: string }>,
 *     unreadCount: number,
 *     connectionStatus?: string,
 *     errorMessage?: string
 *   },
 *   handlers: {
 *     onSelectTab: (tabId: string) => void,
 *     onQueryInput: (val: string) => void,
 *     onToggleAudienceView: () => void,
 *     onSelectThread: (threadId: string) => void,
 *     onAction: (action: string, msg: MessageItemView, thread?: MessageThreadView | null) => void,
 *     onAllowImages: (msgId: string) => void,
 *     getRawHtml?: ((msg: MessageItemView) => string | null) | null
 *   }
 * }} ctx
 */
export function renderMessagesWorkspace({doc, host, state, handlers}) {
 const shell = ensureMessagesShell({doc, host, handlers});
 const {tabButtons, unreadPill, statusPill, search, newChatBtn, newMailBtn, shield, composePanel, errorBanner, chipsRow, body, listEl, detailEl} =
  shell.__msgRefs;
 const listFocus = captureFocusKey(host, listEl);
 const detailFocus = captureFocusKey(host, detailEl);

 for (const [id, btn] of tabButtons.entries()) {
  const active = state.activeTab === id;
  btn.className = `msg-tab${active ? ' is-active' : ''}`;
  btn.setAttribute('aria-selected', String(active));
  btn.tabIndex = active ? 0 : -1;
 }
 body.setAttribute('aria-labelledby', `msg-tab-${state.activeTab}`);

 const unreadTotal = Number(state.unreadCount) || 0;
 unreadPill.textContent = unreadTotal === 1 ? '1 oläst' : `${unreadTotal} olästa`;
 unreadPill.className = `msg-unread-pill${unreadTotal > 0 ? ' has-unread' : ''}`;

 const st = state.connectionStatus || 'local';
 statusPill.textContent = st === 'connected' ? 'Synkad' : st === 'connecting' || st === 'reconnecting' ? 'Ansluter…' : 'Lokalt läge';
 statusPill.className = `msg-status-pill is-${st === 'connected' ? 'connected' : st === 'connecting' || st === 'reconnecting' ? 'connecting' : 'local'}`;

 if (state.errorMessage) {
  errorBanner.hidden = false;
  errorBanner.textContent = state.errorMessage;
 } else {
  errorBanner.hidden = true;
  errorBanner.textContent = '';
 }

 if (search.value !== (state.query || '')) {
  search.value = state.query || '';
 }

 shield.className = `msg-shield-btn${state.audienceView ? ' is-active' : ''}`;
 shield.textContent = state.audienceView ? 'Skärm trygg (Privat dolt)' : 'Dela skärm tryggt';
 shield.setAttribute('aria-pressed', String(Boolean(state.audienceView)));

 newChatBtn.hidden = Boolean(state.audienceView);
 newMailBtn.hidden = Boolean(state.audienceView);
 if (state.composeMode && !state.audienceView) {
  composePanel.hidden = false;
  if (composePanel.dataset.mode !== state.composeMode) {
   composePanel.dataset.mode = state.composeMode;
   const isMail = state.composeMode === 'mail';
   const titleLbl = el(doc, 'strong', '', isMail ? '✉ Skicka mejl inom Concept' : '💬 Nytt chattmeddelande');
   const toInp = doc.createElement('input');
   toInp.type = 'text';
   toInp.className = 'msg-compose-input';
   toInp.placeholder = isMail ? 'Mottagare (e-post, t.ex. kollega@consid.se)…' : 'Till kollega eller lämna tomt för kontorschatt…';
   const subjInp = doc.createElement('input');
   subjInp.type = 'text';
   subjInp.className = 'msg-compose-input';
   subjInp.placeholder = 'Ämne…';
   subjInp.hidden = !isMail;
   const bodyInp = doc.createElement('textarea');
   bodyInp.rows = 3;
   bodyInp.className = 'msg-compose-textarea';
   bodyInp.placeholder = isMail ? 'Skriv ditt mejl…' : 'Skriv chattmeddelande…';
   const sendBtn = el(doc, 'button', 'msg-action-btn is-primary', isMail ? 'Skicka mejl' : 'Skicka chatt');
   sendBtn.type = 'button';
   sendBtn.addEventListener('click', () => {
    handlers.onSubmitCompose?.({mode: state.composeMode, to: toInp.value, subject: subjInp.value, body: bodyInp.value});
   });
   const cancelBtn = el(doc, 'button', 'msg-action-btn', 'Avbryt');
   cancelBtn.type = 'button';
   cancelBtn.addEventListener('click', () => handlers.onOpenCompose?.(null));
   const acts = el(doc, 'div', 'msg-actions');
   acts.append(sendBtn, cancelBtn);
   composePanel.replaceChildren(titleLbl, toInp, subjInp, bodyInp, acts);
  }
 } else {
  composePanel.hidden = true;
  delete composePanel.dataset.mode;
  composePanel.replaceChildren();
 }

 if (state.chips?.length) {
  chipsRow.hidden = false;
  chipsRow.replaceChildren(...state.chips.map(ch => el(doc, 'span', 'msg-chip', ch.label)));
 } else {
  chipsRow.hidden = true;
  chipsRow.replaceChildren();
 }

 if (!state.threads.length) {
  listEl.replaceChildren(el(doc, 'div', 'msg-empty', 'Inga meddelanden matchar vyn just nu.'));
 } else {
  const cards = [];
  for (const thr of state.threads) {
   const isSel = thr.threadId === state.selectedThreadId;
   const card = el(doc, 'button', `msg-thread-card${isSel ? ' is-selected' : ''}${thr.unreadCount > 0 ? ' is-unread' : ''}`);
   card.type = 'button';
   card.dataset.threadId = thr.threadId;
   if (isSel) card.setAttribute('aria-current', 'true');
   card.addEventListener('click', () => handlers.onSelectThread(thr.threadId));

   const meta = el(doc, 'div', 'msg-thread-meta');
   const badgeInfo = partitionBadgeInfo(thr);
   meta.appendChild(el(doc, 'span', badgeInfo.cls, badgeInfo.label));
   if (thr.unreadCount > 0) meta.appendChild(el(doc, 'span', 'msg-unread-dot', `${thr.unreadCount} oläst`));
   meta.appendChild(el(doc, 'span', '', formatShortTime(thr.latestOccurredAt)));
   card.appendChild(meta);

   card.appendChild(el(doc, 'strong', '', thr.subject || '(Inget ämne)'));

   const sub = el(doc, 'div', 'msg-thread-meta');
   const senderNames = (thr.participants || [])
    .slice(0, 2)
    .map(p => p.name)
    .join(', ');
   sub.appendChild(el(doc, 'span', '', `${senderNames || 'Okänd'}${thr.messageCount > 1 ? ` (${thr.messageCount})` : ''}`));
   if (thr.hasAttachments) sub.appendChild(el(doc, 'span', '', '📎 Bilaga'));
   card.appendChild(sub);

   if (thr.preview) {
    const prev = el(doc, 'div', '', thr.preview);
    prev.style.cssText = 'font-size:12px;opacity:0.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
    card.appendChild(prev);
   }
   cards.push(card);
  }
  listEl.replaceChildren(...cards);
  restoreFocusKey(listEl, listFocus);
 }

 const activeThread = state.threads.find(t => t.threadId === state.selectedThreadId) || state.threads[0] || null;
 if (!activeThread) {
  detailEl.replaceChildren(
   el(
    doc,
    'div',
    'msg-empty',
    state.threads.length ? 'Välj en tråd i listan för att läsa och agera.' : 'Sök, byt flik eller anslut en inkorg för att se meddelanden.'
   )
  );
  return;
 }

 const detailNodes = [el(doc, 'h2', '', activeThread.subject || '(Inget ämne)')];
 const threadMsgs = (activeThread.messageIds || []).map(id => state.messagesById[id]).filter(Boolean);
 const latestMsg = threadMsgs[threadMsgs.length - 1] || null;

 if (latestMsg) {
  const actionsBar = el(doc, 'div', 'msg-actions');
  const actionDefs = [
   ['bind-concept', 'Fäst på Koncept…'],
   ['create-action', 'Gör till uppgift'],
   ['create-decision', 'Skapa beslut'],
   ['extract-data', 'Skicka fakta till Data / Ark'],
   ['insert-ref', 'Infoga i Deck / Notes'],
   ['mark-thread-read', 'Markera läst']
  ];
  for (const [act, label] of actionDefs) {
   const b = el(doc, 'button', 'msg-action-btn', label);
   b.type = 'button';
   b.dataset.action = act;
   b.addEventListener('click', () => handlers.onAction(act, latestMsg, activeThread));
   actionsBar.appendChild(b);
  }
  detailNodes.push(actionsBar);
 }

 for (const m of threadMsgs) {
  const msgCard = el(doc, 'section', 'msg-plaintext');
  const head = el(doc, 'div', 'msg-thread-meta');
  head.appendChild(el(doc, 'strong', '', m.from?.name || 'Okänd'));
  head.appendChild(el(doc, 'span', '', formatShortTime(m.occurredAt)));
  msgCard.appendChild(head);

  if (m.sanitizedHtml) {
   const allowImgs = state.allowExternalImagesByMsg.has(m.id);
   const rawForRestore = allowImgs ? handlers.getRawHtml?.(m) : null;
   const san =
    allowImgs && rawForRestore ? sanitizeMailHtml(rawForRestore, {allowExternalImages: true}) : sanitizeMailHtml(m.sanitizedHtml, {allowExternalImages: false});
   const blockedCount = Math.max(Number(m.blockedExternalImages) || 0, san.blockedExternalImages);
   if (blockedCount > 0 && !allowImgs) {
    const imgBar = el(doc, 'div', 'msg-thread-meta');
    imgBar.style.margin = '6px 0';
    imgBar.appendChild(
     el(doc, 'span', '', blockedCount === 1 ? '1 extern bild blockerad för integritet.' : `${blockedCount} externa bilder blockerade för integritet.`)
    );
    if (typeof handlers.getRawHtml === 'function') {
     const showBtn = el(doc, 'button', 'msg-action-btn', 'Visa externa bilder');
     showBtn.type = 'button';
     showBtn.dataset.allowImg = m.id;
     showBtn.addEventListener('click', () => handlers.onAllowImages(m.id));
     imgBar.appendChild(showBtn);
    }
    msgCard.appendChild(imgBar);
   }
   const iframe = doc.createElement('iframe');
   iframe.className = 'msg-iframe';
   iframe.setAttribute('sandbox', MAIL_IFRAME_SANDBOX_ATTR);
   iframe.setAttribute('referrerpolicy', 'no-referrer');
   iframe.setAttribute('title', `Mejl: ${m.subject || 'Innehåll'}`);
   iframe.srcdoc = buildSandboxedMailSrcdoc(san.html, {allowExternalImages: Boolean(allowImgs && rawForRestore)});
   msgCard.appendChild(iframe);
  } else {
   msgCard.appendChild(el(doc, 'div', '', m.bodyText || m.preview || ''));
  }

  if (Array.isArray(m.attachments) && m.attachments.length > 0) {
   const attRow = el(doc, 'div', 'msg-attachments');
   for (const att of m.attachments) {
    attRow.appendChild(el(doc, 'span', 'msg-attachment-chip', `📎 ${att.filename || 'Bilaga'}`));
   }
   msgCard.appendChild(attRow);
  }
  detailNodes.push(msgCard);
 }
 detailEl.replaceChildren(...detailNodes);
 restoreFocusKey(detailEl, detailFocus);
}
