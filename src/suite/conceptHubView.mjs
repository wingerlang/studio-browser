// Concept Hub View (T-1800): Ren, responsiv DOM-renderare med noll innerHTML (< 500 rader).
// Stöder desktop, projektor & smal skärm (<= 640px), mörkt + ljust tema, Dag 1-enkelhet & "Dela skärm tryggt".

import {AUDIENCE_VIEW_COPY, SIGNAL_SCOPE_OPTIONS, SIGNAL_STATUS_OPTIONS, createConceptHubController} from './conceptHub.mjs';
import {openHubDocumentPicker} from './conceptOpenDialog.mjs';
import {openLiveGuideModal} from './liveGuideModal.mjs';
import {resolveElementThemeMode, syncOverlayThemeMode} from './themes.mjs';
import {
 captureInputSelection,
 getDeepActiveElement,
 handleTopSuiteOverlayEscape,
 pushSuiteOverlay,
 removeSuiteOverlay,
 restoreInputFocusAndSelection
} from './toolElementBase.mjs';

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'disabled') node.disabled = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child === null || child === undefined || child === false) continue;
  node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
 }
 return node;
}

const btn = (doc, action, text, extra = {}) => el(doc, 'button', {type: 'button', class: 'ch-btn', 'data-hub-action': action, text, ...extra});

function renderCardNode(doc, card, vm, handlers) {
 const row = el(doc, 'article', {class: `ch-card ch-card-${card.cardKind || 'item'}`, 'data-hub-card': card.id});
 row.append(
  el(doc, 'div', {class: 'ch-card-top'}, [
   el(doc, 'div', {class: 'ch-card-titles'}, [
    el(doc, 'h3', {class: 'ch-card-title', text: card.title}),
    card.subtitle ? el(doc, 'p', {class: 'ch-card-sub', text: card.subtitle}) : null
   ]),
   el(doc, 'div', {class: 'ch-card-badges'}, [
    card.timeLabel ? el(doc, 'span', {class: 'ch-pill', text: card.timeLabel}) : null,
    card.badgeText ? el(doc, 'span', {class: `ch-pill is-${card.tone || 'neutral'}`, text: card.badgeText}) : null,
    card.lifecycleLabel ? el(doc, 'span', {class: `ch-pill is-${card.tone || 'neutral'}`, text: card.lifecycleLabel}) : null,
    card.compactBadge ? el(doc, 'span', {class: 'ch-pill is-accent', text: card.compactBadge}) : null,
    card.partitionLabel ? el(doc, 'span', {class: 'ch-pill', text: card.partitionLabel}) : null,
    card.curationStatusLabel ? el(doc, 'span', {class: 'ch-pill is-neutral', text: card.curationStatusLabel}) : null,
    card.badgeLabel ? el(doc, 'span', {class: `ch-pill ${card.isUnbound ? 'is-warn' : 'is-accent'}`, text: card.badgeLabel}) : null
   ])
  ])
 );

 if (card.cardKind === 'goal') {
  const pct = Math.min(100, Math.max(0, Number(card.pct) || 0));
  row.append(
   el(doc, 'div', {class: 'ch-progress', role: 'progressbar', 'aria-valuenow': String(Math.round(pct)), 'aria-valuemin': '0', 'aria-valuemax': '100'}, [
    el(doc, 'div', {class: 'ch-progress-fill', style: `width:${pct}%`})
   ]),
   el(doc, 'div', {class: 'ch-goal-meta'}, [
    el(doc, 'span', {text: `${card.statusLabel || ''} · ${card.summaryText || ''}`}),
    el(doc, 'div', {class: 'ch-card-actions'}, [
     btn(doc, 'open-ark', 'Öppna i Ark', {'data-goal-id': card.id}),
     btn(doc, 'export-proof', 'Bevisrapport', {class: 'ch-btn is-primary', 'data-goal-id': card.id})
    ])
   ])
  );
 } else if (card.cardKind === 'concept') {
  row.append(
   el(doc, 'div', {class: 'ch-card-actions'}, [
    card.canPromote ? btn(doc, 'promote-concept', 'Gör Gällande', {'data-node-id': card.conceptId || card.id}) : null,
    btn(doc, 'open-concept', 'Öppna', {'data-concept-id': card.conceptId || card.id})
   ])
  );
 } else if (card.cardKind === 'signal') {
  const sugNodes = (card.suggestions || []).map(s =>
   el(doc, 'div', {class: 'ch-suggestion', 'data-rule-id': s.ruleId}, [
    el(doc, 'span', {class: 'ch-sug-text', text: `Förslag: ${s.label} (${s.ruleName})`}),
    el(doc, 'div', {class: 'ch-card-actions'}, [
     s.canAccept
      ? btn(doc, 'accept-rule', 'Acceptera', {class: 'ch-btn is-primary', 'data-object-id': card.sourceObjectId || card.id, 'data-rule-id': s.ruleId})
      : null,
     btn(doc, 'revert-rule', 'Ångra', {'data-object-id': card.sourceObjectId || card.id, 'data-rule-id': s.ruleId})
    ])
   ])
  );
  if (sugNodes.length) row.append(el(doc, 'div', {class: 'ch-sug-list'}, sugNodes));
 } else if (card.canBindToConcept) {
  row.append(el(doc, 'div', {class: 'ch-card-actions'}, [btn(doc, 'bind-concept', 'Fäst på Koncept…', {class: 'ch-btn is-primary', 'data-item-id': card.id})]));
  if (handlers.bindingItemId === card.id) {
   row.append(
    el(doc, 'div', {class: 'ch-bind-picker', 'data-bind-picker': card.id}, [
     el(doc, 'span', {class: 'ch-bind-label', text: 'Välj Koncept att fästa på:'}),
     el(
      doc,
      'div',
      {class: 'ch-chip-row'},
      (vm.concepts || [])
       .slice(0, 6)
       .map(c => btn(doc, 'confirm-bind', c.title, {class: 'ch-chip', 'data-item-id': card.id, 'data-concept-id': c.conceptId || c.id}))
     )
    ])
   );
  }
 } else if (card.conceptId) {
  row.append(el(doc, 'div', {class: 'ch-card-actions'}, [btn(doc, 'open-concept', 'Öppna Koncept', {'data-concept-id': card.conceptId})]));
 }

 return row;
}

/**
 * Renderar hela Concept Hub som ren DOM (noll innerHTML).
 * @param {Document} doc
 * @param {ReturnType<typeof import('./conceptHub.mjs').buildConceptHubModel>} vm
 * @param {{ bindingItemId?: string | null, themeMode?: 'dark' | 'light' }} [uiState]
 */
export function renderConceptHubDom(doc, vm, uiState = {}) {
 const themeMode = uiState.themeMode === 'light' ? 'light' : 'dark';
 const root = el(doc, 'section', {
  class: `concept-hub ${vm.audienceView ? 'is-audience-view' : ''} is-${themeMode}`,
  'data-audience-view': vm.audienceView ? 'true' : 'false',
  'data-theme-mode': themeMode,
  'data-active-tab': vm.activeTab
 });

 const header = el(doc, 'header', {class: 'ch-head'}, [
  el(doc, 'div', {class: 'ch-title-wrap'}, [
   el(doc, 'h2', {class: 'ch-title', text: 'Översikt'}),
   el(doc, 'p', {class: 'ch-sub', text: 'Lugn arbetsyta för möten, mål, mejl och lösa utkast'})
  ]),
  el(doc, 'div', {class: 'ch-head-actions'}, [
   btn(doc, 'open-document-picker', '📂 Öppna…', {title: 'Öppna tidigare dokument (Ctrl+O)'}),
   btn(doc, 'open-guide', '📖 Guide', {title: 'Öppna levande guide med exempel (?)'}),
   btn(doc, 'toggle-dsl', '<>', {
    class: `ch-btn ch-dsl-toggle${vm.advancedDslMode ? ' is-active' : ''}`,
    'aria-pressed': vm.advancedDslMode ? 'true' : 'false',
    title: 'Växla avancerat filterläge'
   }),
   el(doc, 'button', {
    type: 'button',
    class: `ch-shield-btn${vm.audienceView ? ' is-active' : ''}`,
    'data-hub-action': 'toggle-audience',
    'aria-pressed': vm.audienceView ? 'true' : 'false',
    title: AUDIENCE_VIEW_COPY.inactiveHint,
    text: `🛡 ${AUDIENCE_VIEW_COPY.buttonLabel}`
   })
  ])
 ]);
 root.append(header);

 if (vm.audienceView) {
  root.append(
   el(doc, 'div', {class: 'ch-shield-banner', role: 'status', 'data-hub-shield-banner': '1'}, [
    el(doc, 'strong', {text: '🛡 '}),
    el(doc, 'span', {text: vm.audienceCopy.activeLabel})
   ])
  );
 }

 const tabBar = el(
  doc,
  'nav',
  {class: 'ch-tabs', role: 'tablist', 'aria-label': 'Välj översiktsflik'},
  vm.tabs.map(tab =>
   el(
    doc,
    'button',
    {
     type: 'button',
     role: 'tab',
     class: `ch-tab${tab.active ? ' is-active' : ''}`,
     'aria-selected': tab.active ? 'true' : 'false',
     'data-hub-tab': tab.id
    },
    [el(doc, 'span', {text: tab.label}), el(doc, 'span', {class: 'ch-tab-count', text: String(tab.count)})]
   )
  )
 );
 root.append(tabBar);

 const filterBar = el(doc, 'div', {class: 'ch-filterbar'}, [
  el(doc, 'input', {
   type: 'search',
   class: 'ch-dsl-input ch-plain-input',
   'data-hub-plain-input': '1',
   value: vm.rawQuery ?? vm.dsl,
   placeholder: 'Skriv på vanlig svenska, t.ex. "mina öppna beslut i år" eller "möten denna vecka"…',
   'aria-label': 'Sök på vanlig svenska'
  }),
  vm.plainTranslation?.usedPlainSwedish && vm.plainTranslation.chips?.length
   ? el(doc, 'div', {class: 'ch-plain-bar', 'data-hub-plain-bar': '1'}, [
      el(doc, 'span', {class: 'ch-sec-label', text: 'Så förstod jag dig:'}),
      el(
       doc,
       'div',
       {class: 'ch-chip-row'},
       vm.plainTranslation.chips.map(ch =>
        el(doc, 'button', {
         type: 'button',
         class: 'ch-chip is-active',
         'data-hub-remove-chip': ch.raw || ch.id,
         title: `Ta bort (${ch.raw})`,
         text: `${ch.label} ×`
        })
       )
      )
     ])
   : null,
  el(
   doc,
   'div',
   {class: 'ch-chip-row', role: 'group', 'aria-label': 'Snabbfilter'},
   vm.chips.map(ch =>
    el(doc, 'button', {
     type: 'button',
     class: `ch-chip${ch.active ? ' is-active' : ''}`,
     'aria-pressed': ch.active ? 'true' : 'false',
     'data-hub-chip': ch.dslToken,
     text: ch.label
    })
   )
  )
 ]);

 if (vm.advancedDslMode) {
  filterBar.append(
   el(doc, 'div', {class: 'ch-dsl-bar', 'data-hub-dsl-bar': '1'}, [
    el(doc, 'input', {
     type: 'search',
     class: 'ch-dsl-input',
     'data-hub-dsl-input': '1',
     value: vm.dsl,
     placeholder: 'Skriv filter, t.ex. #friskvård @kontoret status:gällande',
     'aria-label': 'Avancerat filter'
    }),
    vm.completions.length
     ? el(
        doc,
        'div',
        {class: 'ch-chip-row'},
        vm.completions.slice(0, 6).map(c => el(doc, 'button', {type: 'button', class: 'ch-chip is-suggestion', 'data-hub-completion': c.token, text: c.label}))
       )
     : null
   ])
  );
 }
 root.append(filterBar);

 if (vm.activeTab === 'concepts' && vm.smartViews.length > 0) {
  const lensBtns = vm.smartViews.map(sv =>
   el(doc, 'button', {
    type: 'button',
    class: `ch-chip${vm.dsl === sv.dsl ? ' is-active' : ''}`,
    'data-hub-lens': sv.id,
    title: sv.description || sv.name,
    text: sv.name
   })
  );
  root.append(
   el(doc, 'div', {class: 'ch-smart-views', 'aria-label': 'Smarta vyer'}, [
    el(doc, 'span', {class: 'ch-sec-label', text: 'Smarta vyer'}),
    el(doc, 'div', {class: 'ch-chip-row'}, lensBtns)
   ])
  );
 }

 if (vm.activeTab === 'signals') {
  const scopeRow = el(doc, 'div', {class: 'ch-signal-controls'}, [
   el(
    doc,
    'div',
    {class: 'ch-seg', role: 'group', 'aria-label': 'Omfång för mejl och historik'},
    SIGNAL_SCOPE_OPTIONS.map(opt => {
     const locked = Boolean(vm.audienceView && opt.id === 'private');
     const countVal = opt.id === 'office' ? vm.signals.counts.office : opt.id === 'private' ? vm.signals.counts.private : vm.signals.counts.all;
     return el(doc, 'button', {
      type: 'button',
      class: `ch-seg-btn${vm.signals.effectiveScope === opt.id ? ' is-active' : ''}`,
      'data-hub-signal-scope': opt.id,
      disabled: locked,
      text: `${opt.label} (${countVal})`
     });
    })
   ),
   el(
    doc,
    'div',
    {class: 'ch-seg', role: 'group', 'aria-label': 'Kureringsstatus'},
    SIGNAL_STATUS_OPTIONS.map(st =>
     el(doc, 'button', {
      type: 'button',
      class: `ch-seg-btn${vm.signals.statusFilter === st.id ? ' is-active' : ''}`,
      'data-hub-signal-status': st.id,
      text: st.label
     })
    )
   ),
   btn(doc, 'open-messages', '✉️ Öppna Concept | Messages', {class: 'ch-btn ch-btn-primary'})
  ]);
  root.append(scopeRow);
 }

 const body = el(doc, 'div', {class: 'ch-body'});
 if (vm.visibleCards.length === 0) {
  body.append(el(doc, 'p', {class: 'ch-empty', text: 'Inget att visa här just nu — prova att rensa ett filter.'}));
 } else {
  const grid = el(
   doc,
   'div',
   {class: 'ch-grid'},
   vm.visibleCards.map(c => renderCardNode(doc, c, vm, uiState))
  );
  body.append(grid);
 }

 if (vm.lastProofExport && typeof vm.lastProofExport === 'object' && 'ok' in vm.lastProofExport && vm.lastProofExport.ok) {
  const p = /** @type {{ mode?: string, structure?: { summary?: { summaryText?: string } } }} */ (vm.lastProofExport);
  body.append(
   el(doc, 'div', {class: 'ch-banner-result', 'data-hub-proof-preview': '1'}, [
    el(doc, 'strong', {text: `Bevisrapport klar (${p.mode === 'anonymized_aggregate' ? 'Anonymiserad' : 'Intern'})`}),
    el(doc, 'span', {text: p.structure?.summary?.summaryText || ''})
   ])
  );
 }

 if (vm.lastArkExport && typeof vm.lastArkExport === 'object' && 'ok' in vm.lastArkExport && vm.lastArkExport.ok) {
  const arkRes = /** @type {{ summaryText?: string }} */ (vm.lastArkExport);
  body.append(
   el(doc, 'div', {class: 'ch-banner-result', 'data-hub-ark-preview': '1'}, [
    el(doc, 'strong', {text: 'Öppnad i Ark'}),
    el(doc, 'span', {text: arkRes.summaryText || ''})
   ])
  );
 }
 root.append(body);

 if (vm.hiddenCardCount > 0 || (vm.showAllCards && vm.allCardsCount > vm.day1Limit)) {
  root.append(
   el(doc, 'footer', {class: 'ch-foot'}, [
    vm.hiddenCardCount > 0
     ? el(doc, 'button', {type: 'button', class: 'ch-btn', 'data-hub-action': 'show-all', text: `Visa alla (${vm.allCardsCount})`})
     : el(doc, 'button', {type: 'button', class: 'ch-btn', 'data-hub-action': 'show-less', text: 'Visa färre'})
   ])
  );
 }

 return root;
}

/**
 * Monterar Concept Hub i ett DOM-element med full eventhantering och noll innerHTML.
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {Record<string, unknown>} [controllerOrOpts]
 */
export function mountConceptHubView(mountEl, controllerOrOpts = {}) {
 const ctrl =
  typeof controllerOrOpts?.getViewModel === 'function'
   ? /** @type {ReturnType<typeof createConceptHubController>} */ (controllerOrOpts)
   : createConceptHubController(controllerOrOpts);
 const doc = mountEl?.ownerDocument || globalThis.document;
 let bindingItemId = null;
 /** @type {'dark' | 'light'} */
 let themeMode = controllerOrOpts?.themeMode === 'light' ? 'light' : 'dark';

 function render() {
  if (!mountEl || !doc) return;
  const active = getDeepActiveElement(mountEl || doc);
  const keepDslFocus = active?.getAttribute?.('data-hub-dsl-input') === '1';
  const keepPlainFocus = active?.getAttribute?.('data-hub-plain-input') === '1';
  const savedSel = keepDslFocus || keepPlainFocus ? captureInputSelection(active) : null;
  const vm = ctrl.getViewModel();
  const node = renderConceptHubDom(doc, vm, {bindingItemId, themeMode});
  mountEl.replaceChildren(node);
  if (keepDslFocus || keepPlainFocus) {
   const sel = keepDslFocus ? '[data-hub-dsl-input]' : '[data-hub-plain-input]';
   const inp = mountEl.querySelector?.(sel);
   restoreInputFocusAndSelection(inp, savedSel);
  }
 }

 const onInput = ev => {
  const target = ev.target;
  if (target?.getAttribute?.('data-hub-dsl-input') === '1' || target?.getAttribute?.('data-hub-plain-input') === '1') {
   ctrl.setQuery(target.value);
  }
 };

 const onClick = ev => {
  const btn = ev.target?.closest?.('button');
  if (!btn) return;
  const rmPlain = btn.getAttribute('data-hub-remove-chip');
  if (rmPlain) return void ctrl.removePlainChip(rmPlain);
  const tab = btn.getAttribute('data-hub-tab');
  if (tab) return void ctrl.setTab(tab);
  const chip = btn.getAttribute('data-hub-chip');
  if (chip) return void ctrl.toggleChip(chip);
  const comp = btn.getAttribute('data-hub-completion');
  if (comp) return void ctrl.toggleChip(comp);
  const lens = btn.getAttribute('data-hub-lens');
  if (lens) return void ctrl.selectSmartView(lens);
  const sigScope = btn.getAttribute('data-hub-signal-scope');
  if (sigScope) return void ctrl.setSignalScope(sigScope);
  const sigStatus = btn.getAttribute('data-hub-signal-status');
  if (sigStatus) return void ctrl.setSignalStatus(sigStatus);

  const act = btn.getAttribute('data-hub-action');
  if (act === 'toggle-dsl') ctrl.toggleDslMode();
  else if (act === 'open-document-picker') openHubDocumentPicker(mountEl, ctrl, controllerOrOpts, themeMode);
  else if (act === 'open-guide') {
   if (typeof controllerOrOpts?.onOpenGuide === 'function') controllerOrOpts.onOpenGuide();
   else openLiveGuideModal(mountEl?.ownerDocument?.body || mountEl, {onApplyQuery: q => ctrl.setQuery(q)});
  } else if (act === 'toggle-audience') ctrl.toggleAudienceView();
  else if (act === 'show-all') ctrl.setShowAllCards(true);
  else if (act === 'show-less') ctrl.setShowAllCards(false);
  else if (act === 'open-ark') ctrl.openGoalInArk(btn.getAttribute('data-goal-id'));
  else if (act === 'export-proof') ctrl.exportGoalProofReport(btn.getAttribute('data-goal-id'));
  else if (act === 'accept-rule') ctrl.acceptRuleSuggestion(btn.getAttribute('data-object-id'), btn.getAttribute('data-rule-id'));
  else if (act === 'revert-rule') ctrl.revertRuleApplication(btn.getAttribute('data-object-id'), btn.getAttribute('data-rule-id'));
  else if (act === 'promote-concept') ctrl.promoteConcept(btn.getAttribute('data-node-id'));
  else if (act === 'bind-concept') {
   const itemId = btn.getAttribute('data-item-id');
   bindingItemId = bindingItemId === itemId ? null : itemId;
   render();
  } else if (act === 'confirm-bind') {
   const itemId = btn.getAttribute('data-item-id');
   const conceptId = btn.getAttribute('data-concept-id');
   bindingItemId = null;
   ctrl.bindLooseToConcept(itemId, conceptId);
  } else if (act === 'open-concept') {
   /** @type {Function | undefined} */ (controllerOrOpts?.onOpenConcept)?.(btn.getAttribute('data-concept-id'));
  } else if (act === 'open-messages') {
   /** @type {Function | undefined} */ (controllerOrOpts?.onOpenMessages)?.({
    scope: ctrl.getViewModel().signals.effectiveScope,
    audienceView: ctrl.getViewModel().audienceView
   });
  }
 };

 mountEl?.addEventListener?.('input', onInput);
 mountEl?.addEventListener?.('click', onClick);
 const unsub = ctrl.subscribe(() => render());
 render();

 return {
  controller: ctrl,
  setThemeMode(mode) {
   themeMode = mode === 'light' ? 'light' : 'dark';
   render();
  },
  render,
  destroy() {
   unsub();
   mountEl?.removeEventListener?.('input', onInput);
   mountEl?.removeEventListener?.('click', onClick);
  }
 };
}

/** Öppnar Concept Hub i en tillgänglig modal från Studio / Startvy. */
export function openConceptHubModal(hostEl, opts = {}) {
 const root = hostEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;
 root.querySelectorAll?.('.ch-modal-backdrop')?.forEach?.(n => (removeSuiteOverlay(n), n.remove()));
 const themeSource = opts.themeSourceEl || hostEl;
 const themeMode = opts.themeMode === 'light' || opts.themeMode === 'dark' ? opts.themeMode : resolveElementThemeMode(themeSource);
 const backdrop = el(doc, 'div', {class: 'suite-info-backdrop ch-modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Översikt'});
 const dialog = el(doc, 'div', {class: 'suite-info-dialog ch-modal-dialog'});
 syncOverlayThemeMode(backdrop, themeSource, themeMode);
 syncOverlayThemeMode(dialog, themeSource, themeMode);
 const closeBtn = el(doc, 'button', {type: 'button', class: 'suite-mv-btn suite-mv-close ch-modal-close', 'aria-label': 'Stäng (Esc)', text: '×'});
 const bodyMount = el(doc, 'div', {class: 'ch-modal-body'});
 dialog.append(closeBtn, bodyMount);
 backdrop.append(dialog);
 const view = mountConceptHubView(bodyMount, {...opts, themeMode});
 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  view.destroy();
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
  /** @type {Function | undefined} */ (opts.onClose)?.();
 };
 const onKeyDown = e => (backdrop.isConnected === false ? close() : e.key === 'Escape' ? handleTopSuiteOverlayEscape(e, backdrop, close) : undefined);
 closeBtn.addEventListener('click', close);
 backdrop.addEventListener('click', e => e.target === backdrop && close());
 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'concept-hub', close});
 root.append(backdrop);
 return {close, view};
}
