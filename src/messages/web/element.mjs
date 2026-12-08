// Webbkomponent <emergens-messages> på ConceptToolElement (`T-1811`) med ren DOM-rendering,
// realtidssynk via connectRealtime (.on/.op), lokalt läge (.setDoc/.setActor) och Zero-Leak Audience View.

import {connectRealtime} from '../../realtime/client.mjs';
import {COMMAND_COLLECT_EVENT} from '../../suite/commands.mjs';
import {attachToolStyles} from '../../suite/styleLoader.mjs';
import {applyStudioTheme, normalizeStudioThemeId} from '../../suite/tokens.mjs';
import {ConceptToolElement, defineCustomElementOnce} from '../../suite/toolElementBase.mjs';
import {buildActionFromMessage, buildDecisionFromMessage, buildMessageEmbedPayload, extractDataProposalFromMessage} from '../extract.mjs';
import {applyMessagesOp, applyMessagesPatch, createMessagesState} from '../model.mjs';
import {queryMessages} from '../query.mjs';
import {MESSAGE_TABS, renderMessagesWorkspace} from './views.mjs';

export class EmergensMessagesElement extends ConceptToolElement {
 constructor() {
  super({shadowMode: 'open'});
  this._doc = createMessagesState({id: 'msg_local'});
  this._actor = {id: 'g:anon', role: 'guest', isGuest: true};
  this._activeTab = 'inbox';
  this._query = '';
  this._audienceView = false;
  this._composeMode = null;
  this._selectedThreadId = null;
  this._allowExternalImagesByMsg = new Set();
  this._rawHtmlProvider = null;
  this._client = null;
  this._closeClient = null;
  this._connectionStatus = 'local';
  this._errorMessage = '';
  this._stylesAttached = false;
  this._boundCollect = e => this._handleCommandCollect(e);
 }

 static get observedAttributes() {
  return ['room', 'server', 'ticket', 'audience-view', 'theme'];
 }

 activeThemeId() {
  return normalizeStudioThemeId(this._localTheme || this.getAttribute('theme') || 'space');
 }

 setThemeInstant(id) {
  const normalized = normalizeStudioThemeId(id);
  this._localTheme = normalized;
  this._applyTheme(normalized);
 }

 _applyTheme(themeId = this.activeThemeId()) {
  applyStudioTheme(this, themeId);
  const shellEl = this.root?.querySelector?.('.msg-shell');
  if (shellEl) applyStudioTheme(shellEl, themeId);
 }

 attributeChangedCallback(name, oldVal, newVal) {
  if (oldVal === newVal) return;
  if (name === 'theme') {
   this._localTheme = newVal === null ? null : normalizeStudioThemeId(newVal);
   this._applyTheme();
   return;
  }
  if (name === 'audience-view') {
   this._audienceView = newVal !== null && newVal !== 'false' && newVal !== '0';
   this.render();
   return;
  }
  if (this.isConnected && (name === 'room' || name === 'server' || name === 'ticket')) {
   const room = this.resolveRoomAttribute(['room']);
   if (room) {
    this._connect(room);
   } else {
    this._disconnectClient();
    this._doc = createMessagesState({id: 'msg_local'});
    this._connectionStatus = 'local';
    this._errorMessage = '';
    this.render();
   }
  }
 }

 connectedCallback() {
  const avAttr = this.getAttribute('audience-view');
  if (avAttr !== null) {
   this._audienceView = avAttr !== 'false' && avAttr !== '0';
  }
  this._ensureStyles();
  this._applyTheme();
  this.addEventListener(COMMAND_COLLECT_EVENT, this._boundCollect);
  const room = this.resolveRoomAttribute(['room']);
  if (room) {
   this._connect(room);
  } else {
   this.render();
  }
 }

 disconnectedCallback() {
  this.removeEventListener(COMMAND_COLLECT_EVENT, this._boundCollect);
  this._disconnectClient();
  this.runLifecycleCleanups();
 }

 /** Stänger aktiv WebSocket-klient säkert. */
 _disconnectClient() {
  this._closeClient?.();
  this._closeClient = null;
  this._client?.close?.();
  this._client = null;
 }

 /** Sätter eller uppdaterar dokumenttillstånd direkt (för värdappar/tester utan WS). */
 setDoc(doc) {
  if (doc && typeof doc === 'object') {
   this._allowExternalImagesByMsg.clear();
   this._doc = doc;
   this._errorMessage = '';
   this.render();
  }
 }

 /** Sätter aktuell aktörsidentitet för Zero-Leak-filtrering och `ReadStateMap`. */
 setActor(actor) {
  this._allowExternalImagesByMsg.clear();
  this._actor = actor || {id: 'g:anon', role: 'guest', isGuest: true};
  this.render();
 }

 /** Kopplar in valfri säker HTML-hämtare för "Visa externa bilder". */
 setRawHtmlProvider(providerFn) {
  this._rawHtmlProvider = typeof providerFn === 'function' ? providerFn : null;
  this.render();
 }

 /** Fokuserar sökrutan (anropas bl.a. via Ctrl+K). */
 openSearch() {
  const inp = /** @type {HTMLElement | null} */ (this.root?.querySelector?.('.msg-search'));
  inp?.focus?.();
 }

 /** Växlar Audience View ("Dela skärm tryggt") programmatiskt. */
 setAudienceView(enabled) {
  this._audienceView = Boolean(enabled);
  this.dispatchEvent(new CustomEvent('messages:audience-view-change', {detail: {audienceView: this._audienceView}, bubbles: true, composed: true}));
  this.render();
 }

 _handleCommandCollect(e) {
  const collector = e?.detail;
  if (!collector?.setCapability) return;
  collector.setCapability('openSearch', () => this.openSearch());
 }

 _ensureStyles() {
  if (this._stylesAttached || !this.root || typeof globalThis.document === 'undefined') return;
  this._stylesAttached = true;
  try {
   const href = new URL('./messages.css', import.meta.url).href;
   attachToolStyles(this.root, {hrefs: [href]});
  } catch {
   attachToolStyles(this.root, {});
  }
 }

 _connect(room) {
  this._disconnectClient();
  this._allowExternalImagesByMsg.clear();
  this._connectionStatus = 'connecting';
  this._errorMessage = '';
  const server = this.resolveHostApiBase(this.getAttribute('server') || globalThis.location?.origin || '');
  const wsUrl = `${server.replace(/^http/, 'ws')}/ws`;
  const ticket = this.getAttribute('ticket') || undefined;
  const adminKey = typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage.getItem(`emergens.board.admin.${room}`) || undefined : undefined;
  const client = connectRealtime({
   url: wsUrl,
   room,
   hello: {ticket, adminKey, name: this._actor?.name || 'Deltagare'},
   reducer: {
    apply: (doc, op, actor) => applyMessagesOp(doc, op, actor),
    patch: applyMessagesPatch
   }
  });
  client.on?.('welcome', payload => {
   const actor = payload?.you || client.me;
   if (actor) this._actor = actor;
   this._connectionStatus = 'connected';
   this._errorMessage = '';
  });
  client.on?.('doc', doc => {
   if (client.me) this._actor = client.me;
   this._doc = doc;
   this._connectionStatus = 'connected';
   this.render();
  });
  client.on?.('status', status => {
   this._connectionStatus = String(status || 'connected');
   this.render();
  });
  client.on?.('error', err => {
   this._errorMessage = typeof err === 'string' ? err : err?.error || err?.message || 'Kunde inte synka meddelanden.';
   this.render();
  });
  this._client = client;
  this._closeClient = () => {
   client.close?.();
   if (this._client === client) this._client = null;
  };
  this.render();
 }

 async _dispatchOp(op) {
  if (this._client?.op) {
   try {
    await this._client.op(op);
    if (this._errorMessage) {
     this._errorMessage = '';
     this.render();
    }
   } catch (err) {
    this._errorMessage = err?.message || 'Åtgärden nekades.';
    this.announceLive(this._errorMessage);
    this.render();
   }
   return;
  }
  const res = applyMessagesOp(this._doc, op, this._actor);
  if (res.ok) {
   this._doc = res.state;
   this._errorMessage = '';
   this.render();
  } else if (res.error) {
   this._errorMessage = res.error;
   this.announceLive(res.error);
   this.render();
  }
 }

 _handleAction(action, msg, thread = null) {
  if (action === 'mark-thread-read' && (thread?.threadId || msg?.threadId)) {
   void this._dispatchOp({type: 'msg:markThreadRead', threadId: thread?.threadId || msg.threadId, read: true});
   this.announceLive('Tråd markerad som läst.');
   return;
  }
  if (action === 'mark-read') {
   void this._dispatchOp({type: 'msg:markRead', id: msg.id, read: true});
   this.announceLive('Meddelande markerat som läst.');
   return;
  }
  if (action === 'bind-concept') {
   this.dispatchEvent(new CustomEvent('messages:bind-concept', {detail: {message: msg}, bubbles: true, composed: true}));
   return;
  }
  if (action === 'create-action') {
   const actionItem = buildActionFromMessage(msg);
   this.dispatchEvent(new CustomEvent('messages:create-action', {detail: {message: msg, actionItem}, bubbles: true, composed: true}));
   return;
  }
  if (action === 'create-decision') {
   const decision = buildDecisionFromMessage(msg);
   this.dispatchEvent(new CustomEvent('messages:create-decision', {detail: {message: msg, decision}, bubbles: true, composed: true}));
   return;
  }
  if (action === 'extract-data') {
   const proposal = extractDataProposalFromMessage(msg);
   this.dispatchEvent(new CustomEvent('messages:extract-data', {detail: {message: msg, proposal}, bubbles: true, composed: true}));
   return;
  }
  if (action === 'insert-ref') {
   const embed = buildMessageEmbedPayload(msg, {targetVisibility: 'org', actor: this._actor});
   if (!embed.ok) {
    this.announceLive('Kan inte skapa referens till skyddat meddelande.');
    return;
   }
   const refToken = embed.refToken;
   this.dispatchEvent(new CustomEvent('messages:insert-ref', {detail: {message: msg, refToken, embed}, bubbles: true, composed: true}));
  }
 }

 _submitCompose({mode, to = '', subject = '', body = ''} = {}) {
  const cleanBody = String(body || '').trim();
  const cleanTo = String(to || '').trim();
  const cleanSubject = String(subject || '').trim();
  if (!cleanBody || this._audienceView) return;
  const kind = mode === 'mail' ? 'mail' : 'chat';
  const ev = new CustomEvent(`messages:compose-${kind}`, {
   detail: {mode: kind, to: cleanTo, subject: cleanSubject, body: cleanBody},
   bubbles: true,
   composed: true,
   cancelable: true
  });
  this.dispatchEvent(ev);
  this._composeMode = null;
  if (ev.defaultPrevented) {
   this.render();
   return;
  }
  const now = Date.now();
  const id = `msg_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const msgSubject = kind === 'mail' ? cleanSubject || '(Inget ämne)' : cleanTo ? `Chatt med ${cleanTo}` : 'Kontorschatt';
  void this._dispatchOp({
   type: 'msg:upsert',
   message: {
    id,
    channel: kind,
    direction: 'outbound',
    visibilityPartition: kind === 'mail' ? 'private' : 'office',
    visibility: kind === 'mail' ? 'private' : 'org',
    subject: msgSubject,
    preview: cleanBody.slice(0, 140),
    bodyText: cleanBody,
    from: {name: this._actor?.name || 'Jag', email: this._actor?.email || '', principalId: this._actor?.id || ''},
    to: cleanTo ? [{name: cleanTo, email: cleanTo}] : [],
    occurredAt: now
   }
  });
  this.announceLive(kind === 'mail' ? 'Mejl skickat.' : 'Chattmeddelande skickat.');
 }

 render() {
  if (!this.root || typeof globalThis.document === 'undefined') return;
  const tab = MESSAGE_TABS.find(t => t.id === this._activeTab) || MESSAGE_TABS[0];
  const res = queryMessages(this._doc, this._query, {actor: this._actor, audienceView: this._audienceView, tabQuery: tab.query});
  const messagesById = {};
  for (const m of res.items) messagesById[m.id] = m;

  if (!this._selectedThreadId || !res.threads.some(t => t.threadId === this._selectedThreadId)) {
   this._selectedThreadId = res.threads[0]?.threadId || null;
  }

  renderMessagesWorkspace({
   doc: globalThis.document,
   host: this.root,
   state: {
    activeTab: this._activeTab,
    query: this._query,
    audienceView: this._audienceView,
    composeMode: this._audienceView ? null : this._composeMode,
    selectedThreadId: this._selectedThreadId,
    allowExternalImagesByMsg: this._allowExternalImagesByMsg,
    threads: res.threads,
    messagesById,
    chips: res.chips,
    unreadCount: res.unreadCount,
    connectionStatus: this._connectionStatus,
    errorMessage: this._errorMessage
   },
   handlers: {
    onSelectTab: tabId => {
     this._activeTab = tabId;
     this.render();
    },
    onQueryInput: val => {
     this._query = val;
     this.render();
    },
    onToggleAudienceView: () => this.setAudienceView(!this._audienceView),
    onOpenCompose: mode => {
     this._composeMode = this._composeMode === mode ? null : mode;
     this.render();
    },
    onSubmitCompose: payload => this._submitCompose(payload),
    onSelectThread: tid => {
     if (this._selectedThreadId !== tid) this._allowExternalImagesByMsg.clear();
     this._selectedThreadId = tid;
     this.render();
    },
    onAction: (action, msg, thread) => this._handleAction(action, msg, thread),
    onAllowImages: msgId => {
     this._allowExternalImagesByMsg.add(msgId);
     this.render();
    },
    getRawHtml: this._rawHtmlProvider
   }
  });
  this._applyTheme();
 }
}

defineCustomElementOnce('emergens-messages', EmergensMessagesElement);
