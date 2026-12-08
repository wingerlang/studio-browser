// Interaktiv, 100 % kodgenererad Live-Guide (<emergens-guide> / modal) med körbara exempel och ren DOM-konstruktion.
// Visar Lager 0 Klartext-svenska, smarta brickor, Ark-formler, kommandon & demos i både mörkt och ljust tema.

import {toolShortName} from './brand.mjs';
import {
 GUIDE_DEFAULT_NOW,
 LIVE_GUIDE_CSS,
 buildLiveGuideData,
 evaluateGuideFormulaExample,
 evaluateGuideSearchExample,
 evaluateGuideWidgetExample
} from './liveGuideCatalog.mjs';
import {
 captureInputSelection,
 getDeepActiveElement,
 handleTopSuiteOverlayEscape,
 pushSuiteOverlay,
 removeSuiteOverlay,
 restoreInputFocusAndSelection
} from './toolElementBase.mjs';
import {renderPermissionSandboxTab} from './liveGuidePermissionSandbox.mjs';
import {resolveElementThemeMode, syncOverlayThemeMode} from './themes.mjs';

const GUIDE_TABS = Object.freeze([
 {id: 'learn', label: 'Kom igång (Live)'},
 {id: 'plain', label: 'Klartext & Sök'},
 {id: 'widgets', label: 'Brickor ({{...}})'},
 {id: 'formulas', label: 'Formler (=)'},
 {id: 'permissions', label: '🛡️ Behörigheter (Live)'},
 {id: 'commands', label: 'Kommandon & Genvägar'},
 {id: 'demos', label: 'Demos'}
]);

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'value') node.value = String(v);
  else if (k === 'checked') node.checked = Boolean(v);
  else if (k === 'style') node.style.cssText = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const child of Array.isArray(children) ? children : [children]) {
  if (child === null || child === undefined || child === false) continue;
  node.append(typeof child === 'string' ? doc.createTextNode(child) : child);
 }
 return node;
}

function ensureGuideStyle(root) {
 const doc = root?.ownerDocument || globalThis.document;
 if (!doc || !root) return;
 const isShadow = typeof ShadowRoot !== 'undefined' && root instanceof ShadowRoot;
 const target = isShadow ? root : doc.head || doc.body;
 if (!target?.querySelector || target.querySelector('[data-sg-style="1"]')) return;
 const style = doc.createElement('style');
 style.setAttribute('data-sg-style', '1');
 style.textContent = LIVE_GUIDE_CSS;
 target.append(style);
}

function renderLearnTab(doc, data, state, handlers) {
 const searchRes = evaluateGuideSearchExample(state.searchQuery, {now: data.now, audienceView: state.audienceView});
 const widgetRes = evaluateGuideWidgetExample(state.widgetInput);
 const formulaRes = evaluateGuideFormulaExample(state.formulaInput);

 const mkBtn = (text, extra = {}) => el(doc, 'button', {type: 'button', text, ...extra});
 const wrap = el(doc, 'div', {class: 'sg-wrap-inner', style: 'display:flex;flex-direction:column;gap:12px'});
 wrap.append(
  el(
   doc,
   'div',
   {class: 'sg-grid'},
   data.workflows.map(w =>
    el(doc, 'article', {class: 'sg-card'}, [
     el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: `Steg ${w.step}`}), el(doc, 'strong', {text: w.title})]),
     el(doc, 'p', {class: 'sg-sub', text: w.desc})
    ])
   )
  )
 );

 const searchCard = el(doc, 'section', {class: 'sg-card', 'data-guide-live-search': '1'}, [
  el(doc, 'div', {class: 'sg-head'}, [
   el(doc, 'div', {}, [
    el(doc, 'strong', {text: 'Testa att söka på vanlig svenska (Live)'}),
    el(doc, 'p', {class: 'sg-sub', text: 'Klicka ett exempel eller skriv fritt — du ser direkt hur appen tolkar din mening.'})
   ]),
   el(doc, 'div', {class: 'sg-row'}, [
    mkBtn(state.showDsl ? 'Dölj <>-kod' : 'Visa <>-kod', {class: `sg-btn${state.showDsl ? ' is-primary' : ''}`, 'data-guide-action': 'toggle-dsl'}),
    mkBtn(state.audienceView ? '🛡 Trygg delning: PÅ' : '🛡 Trygg delning', {
     class: `sg-btn${state.audienceView ? ' is-primary' : ''}`,
     'data-guide-action': 'toggle-audience'
    })
   ])
  ]),
  el(doc, 'input', {
   type: 'search',
   class: 'sg-input',
   'data-guide-search-input': '1',
   value: state.searchQuery,
   placeholder: 'T.ex. "mina öppna beslut om friskvård i år"',
   'aria-label': 'Testa klartext-sökning live'
  }),
  el(
   doc,
   'div',
   {class: 'sg-row'},
   data.searchExamples
    .slice(0, 5)
    .map(ex => mkBtn(ex.query, {class: `sg-chip${state.searchQuery === ex.query ? ' is-active' : ''}`, 'data-guide-search-ex': ex.query}))
  ),
  el(doc, 'div', {class: 'sg-row', 'data-guide-understood': '1'}, [
   el(doc, 'span', {class: 'sg-sub', text: 'Så förstod jag dig:'}),
   ...(searchRes.translated.chips.length
    ? searchRes.translated.chips.map(ch => el(doc, 'span', {class: 'sg-pill is-accent', text: ch.label || ch.raw}))
    : [el(doc, 'span', {class: 'sg-pill', text: searchRes.translated.explanation})])
  ]),
  state.showDsl
   ? el(doc, 'div', {class: 'sg-row'}, [
      el(doc, 'span', {class: 'sg-sub', text: 'Under huven (<>):'}),
      el(doc, 'code', {class: 'sg-code', text: searchRes.translated.dsl || '(allt)'})
     ])
   : null,
  el(doc, 'div', {class: 'sg-row', style: 'justify-content:space-between'}, [
   el(doc, 'span', {class: 'sg-sub', 'data-guide-hit-count': '1', text: `${searchRes.count} träff(ar) på ${searchRes.elapsedMs} ms i exempelarbetsytan`}),
   typeof handlers.onApplyQuery === 'function' ? mkBtn('Använd i min arbetsyta', {class: 'sg-btn is-primary', 'data-guide-action': 'apply-query'}) : null
  ]),
  el(
   doc,
   'div',
   {class: 'sg-hits'},
   searchRes.items
    .slice(0, 4)
    .map(it =>
     el(doc, 'div', {class: 'sg-hit'}, [
      el(doc, 'div', {}, [el(doc, 'strong', {text: it.title}), el(doc, 'div', {class: 'sg-sub', text: it.summary || ''})]),
      el(doc, 'span', {class: 'sg-pill', text: `${it.itemType || 'post'} · ${it.status || ''}`})
     ])
    )
  )
 ]);
 wrap.append(searchCard);

 wrap.append(
  el(doc, 'div', {class: 'sg-grid'}, [
   el(doc, 'section', {class: 'sg-card', 'data-guide-live-widget': '1'}, [
    el(doc, 'strong', {text: 'Testa @namn och brickor ({{...}})'}),
    el(doc, 'input', {type: 'text', class: 'sg-input', 'data-guide-widget-input': '1', value: state.widgetInput, 'aria-label': 'Testa bricka eller @namn'}),
    el(
     doc,
     'div',
     {class: 'sg-row'},
     data.widgetExamples.map(ex => mkBtn(ex.token, {class: `sg-chip${state.widgetInput === ex.token ? ' is-active' : ''}`, 'data-guide-widget-ex': ex.token}))
    ),
    el(doc, 'div', {class: 'sg-row', 'data-guide-widget-out': '1'}, [
     el(doc, 'span', {class: 'sg-sub', text: 'Tolkad direkt av kod:'}),
     ...(widgetRes.tokens.length
      ? widgetRes.tokens.map(t => el(doc, 'span', {class: 'sg-pill is-accent', text: t.summary}))
      : [el(doc, 'span', {class: 'sg-pill', text: 'Ingen aktiv bricka i texten'})])
    ])
   ]),
   el(doc, 'section', {class: 'sg-card', 'data-guide-live-formula': '1'}, [
    el(doc, 'strong', {text: 'Testa Ark-formel (A1=120, A2=180, A3=150)'}),
    el(doc, 'input', {type: 'text', class: 'sg-input', 'data-guide-formula-input': '1', value: state.formulaInput, 'aria-label': 'Testa Ark-formel live'}),
    el(
     doc,
     'div',
     {class: 'sg-row'},
     data.formulaExamples.map(ex =>
      mkBtn(ex.formula, {class: `sg-chip${state.formulaInput === ex.formula ? ' is-active' : ''}`, 'data-guide-formula-ex': ex.formula})
     )
    ),
    el(doc, 'div', {class: 'sg-row', 'data-guide-formula-out': '1'}, [
     el(doc, 'span', {class: 'sg-sub', text: 'Resultat från Ark-motorn:'}),
     el(doc, 'span', {class: `sg-pill${formulaRes.ok ? ' is-accent' : ''}`, text: formulaRes.ok ? formulaRes.display : formulaRes.error || formulaRes.display})
    ])
   ])
  ])
 );
 return wrap;
}

function renderReferenceTab(doc, data, state) {
 if (state.activeTab === 'plain') {
  return el(doc, 'div', {class: 'sg-grid'}, [
   ...data.reference.plainSwedish.map(r =>
    el(doc, 'div', {class: 'sg-card'}, [
     el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: r.category}), el(doc, 'strong', {text: r.label})]),
     el(doc, 'div', {class: 'sg-sub', text: `Skriv t.ex.: ${r.phrases.slice(0, 4).join(', ')}`}),
     el(doc, 'code', {class: 'sg-code', text: r.dslToken})
    ])
   ),
   ...data.reference.dslSyntax.pipes.map(p =>
    el(doc, 'div', {class: 'sg-card'}, [
     el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill', text: 'Pipe (|)'}), el(doc, 'code', {class: 'sg-code', text: p.syntax})]),
     el(doc, 'div', {class: 'sg-sub', text: p.desc}),
     el(doc, 'button', {type: 'button', class: 'sg-chip', 'data-guide-try-search': p.example, text: `Testa: ${p.example}`})
    ])
   )
  ]);
 }
 if (state.activeTab === 'widgets') {
  return el(
   doc,
   'div',
   {class: 'sg-grid'},
   data.reference.widgets.map(w =>
    el(doc, 'article', {class: 'sg-card'}, [
     el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: w.category}), el(doc, 'strong', {text: `${w.icon} ${w.label}`})]),
     el(doc, 'div', {class: 'sg-sub', text: w.detail}),
     el(doc, 'div', {class: 'sg-row'}, [
      el(doc, 'code', {class: 'sg-code', text: w.example}),
      el(doc, 'button', {type: 'button', class: 'sg-chip', 'data-guide-try-widget': w.example, text: 'Testa live'})
     ])
    ])
   )
  );
 }
 if (state.activeTab === 'formulas') {
  const q = state.refFilter.trim().toLowerCase();
  const list = data.reference.formulas.filter(
   f => !q || f.name.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q) || f.category.toLowerCase().includes(q)
  );
  return el(doc, 'div', {style: 'display:flex;flex-direction:column;gap:10px'}, [
   el(doc, 'input', {
    type: 'search',
    class: 'sg-input',
    'data-guide-ref-filter': '1',
    value: state.refFilter,
    placeholder: `Filtrera bland ${data.reference.formulas.length} funktioner…`,
    'aria-label': 'Filtrera formler'
   }),
   el(
    doc,
    'div',
    {class: 'sg-grid'},
    list.map(f =>
     el(doc, 'article', {class: 'sg-card'}, [
      el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: f.category}), el(doc, 'strong', {text: f.name})]),
      el(doc, 'code', {class: 'sg-code', text: `=${f.syntax}`}),
      el(doc, 'div', {class: 'sg-sub', text: f.desc}),
      f.aliases.length ? el(doc, 'div', {class: 'sg-sub', text: `Alias: ${f.aliases.join(', ')}`}) : null
     ])
    )
   )
  ]);
 }
 if (state.activeTab === 'commands') {
  return el(doc, 'div', {style: 'display:flex;flex-direction:column;gap:10px'}, [
   el(
    doc,
    'div',
    {class: 'sg-grid'},
    data.reference.slashCommands.map(c =>
     el(doc, 'div', {class: 'sg-card'}, [
      el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: c.category}), el(doc, 'strong', {text: `${c.icon} ${c.trigger}`})]),
      el(doc, 'div', {class: 'sg-sub', text: `${c.label} — ${c.desc}`})
     ])
    )
   ),
   el(
    doc,
    'div',
    {class: 'sg-grid'},
    data.reference.shortcuts.map(sec =>
     el(doc, 'div', {class: 'sg-card'}, [
      el(doc, 'strong', {text: sec.title}),
      ...sec.items.map(it =>
       el(doc, 'div', {class: 'sg-row'}, [el(doc, 'code', {class: 'sg-code', text: it.keys}), el(doc, 'span', {class: 'sg-sub', text: it.label})])
      )
     ])
    )
   )
  ]);
 }
 return el(
  doc,
  'div',
  {class: 'sg-grid'},
  data.reference.demos.map(d =>
   el(doc, 'article', {class: 'sg-card'}, [
    el(doc, 'div', {class: 'sg-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: d.category}), el(doc, 'strong', {text: `${d.icon} ${d.title}`})]),
    el(doc, 'div', {class: 'sg-sub', text: d.description}),
    el(doc, 'div', {class: 'sg-row', style: 'justify-content:space-between'}, [
     el(
      doc,
      'div',
      {class: 'sg-row'},
      d.tools.map(t => el(doc, 'span', {class: 'sg-pill', text: toolShortName(t) || t}))
     ),
     el(doc, 'button', {type: 'button', class: 'sg-btn is-primary', 'data-guide-run-demo': d.id, text: 'Kör i sandlåda'})
    ])
   ])
  )
 );
}

/**
 * Monterar levande, kodgenererad guide i angivet DOM-element (0 innerHTML).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{ initialTab?: string, tool?: string, themeMode?: 'dark' | 'light', now?: string, onOpenDemo?: ((demoId: string) => void) | null, onApplyQuery?: ((query: string) => void) | null, onClose?: (() => void) | null }} [opts]
 */
export function mountLiveGuideView(mountEl, opts = {}) {
 const doc = mountEl?.ownerDocument || globalThis.document;
 if (!mountEl || !doc) return {destroy() {}};
 ensureGuideStyle(mountEl);

 const data = buildLiveGuideData({now: opts.now || GUIDE_DEFAULT_NOW, tool: opts.tool || 'studio'});
 const state = {
  activeTab: GUIDE_TABS.some(t => t.id === opts.initialTab) ? String(opts.initialTab) : 'learn',
  searchQuery: data.searchExamples[0]?.query || 'mina öppna beslut om friskvård i år',
  widgetInput: data.widgetExamples[0]?.token || '@andre',
  formulaInput: data.formulaExamples[0]?.formula || '=SUMMA(A1:A3)',
  refFilter: '',
  showDsl: false,
  audienceView: false,
  sandboxPersona: 'tobias',
  sandboxEntity: 'person:u:tobias'
 };

 function render() {
  const active = getDeepActiveElement(mountEl || doc);
  const focusSel = active?.getAttribute?.('data-guide-search-input')
   ? '[data-guide-search-input]'
   : active?.getAttribute?.('data-guide-widget-input')
     ? '[data-guide-widget-input]'
     : active?.getAttribute?.('data-guide-formula-input')
       ? '[data-guide-formula-input]'
       : active?.getAttribute?.('data-guide-ref-filter')
         ? '[data-guide-ref-filter]'
         : null;
  const savedSel = focusSel ? captureInputSelection(active) : null;

  const isLight = opts.themeMode === 'light' || (!opts.themeMode && resolveElementThemeMode(mountEl) === 'light');
  const root = el(doc, 'section', {class: `sg-wrap${isLight ? ' is-light' : ''}`, 'data-live-guide': '1'});
  root.append(
   el(doc, 'header', {class: 'sg-head'}, [
    el(doc, 'div', {}, [
     el(doc, 'h2', {class: 'sg-title', text: 'Levande Guide · Genererad direkt ur koden'}),
     el(doc, 'p', {
      class: 'sg-sub',
      text: `${data.stats.plainRules} klartextregler · ${data.stats.widgets} brickor · ${data.stats.formulas} formler · ${data.stats.demos} interaktiva demos`
     })
    ]),
    el(doc, 'div', {class: 'sg-badge-row'}, [el(doc, 'span', {class: 'sg-pill is-accent', text: '100 % synkad med koden'})])
   ]),
   el(
    doc,
    'nav',
    {class: 'sg-tabs', role: 'tablist', 'aria-label': 'Välj guideläge'},
    GUIDE_TABS.map(t =>
     el(doc, 'button', {
      type: 'button',
      role: 'tab',
      class: `sg-tab${state.activeTab === t.id ? ' is-active' : ''}`,
      'aria-selected': state.activeTab === t.id ? 'true' : 'false',
      'data-guide-tab': t.id,
      text: t.label
     })
    )
   ),
   state.activeTab === 'learn'
    ? renderLearnTab(doc, data, state, opts)
    : state.activeTab === 'permissions'
      ? renderPermissionSandboxTab(doc, state)
      : renderReferenceTab(doc, data, state)
  );
  mountEl.replaceChildren(root);
  if (focusSel) {
   const focEl = mountEl.querySelector?.(focusSel);
   restoreInputFocusAndSelection(focEl, savedSel);
  }
 }

 const onInput = ev => {
  const t = ev.target;
  if (t?.getAttribute?.('data-guide-search-input') === '1') state.searchQuery = t.value;
  else if (t?.getAttribute?.('data-guide-widget-input') === '1') state.widgetInput = t.value;
  else if (t?.getAttribute?.('data-guide-formula-input') === '1') state.formulaInput = t.value;
  else if (t?.getAttribute?.('data-guide-ref-filter') === '1') state.refFilter = t.value;
  else return;
  render();
 };

 const onClick = ev => {
  const b = ev.target?.closest?.('button');
  if (!b) return;
  const tab = b.getAttribute('data-guide-tab');
  if (tab) return (state.activeTab = tab), void render();
  const pId = b.getAttribute('data-sandbox-persona');
  if (pId) return (state.sandboxPersona = pId), void render();
  const entKey = b.getAttribute('data-sandbox-entity');
  if (entKey) return (state.sandboxEntity = entKey), void render();
  const sEx = b.getAttribute('data-guide-search-ex');
  if (sEx !== null) return (state.searchQuery = sEx), void render();
  const tryS = b.getAttribute('data-guide-try-search');
  if (tryS !== null) return (state.searchQuery = tryS), (state.activeTab = 'learn'), void render();
  const wEx = b.getAttribute('data-guide-widget-ex');
  if (wEx !== null) return (state.widgetInput = wEx), void render();
  const tryW = b.getAttribute('data-guide-try-widget');
  if (tryW !== null) return (state.widgetInput = tryW), (state.activeTab = 'learn'), void render();
  const fEx = b.getAttribute('data-guide-formula-ex');
  if (fEx !== null) return (state.formulaInput = fEx), void render();
  const demoId = b.getAttribute('data-guide-run-demo');
  if (demoId) {
   opts.onClose?.();
   opts.onOpenDemo?.(demoId);
   return;
  }
  const act = b.getAttribute('data-guide-action');
  if (act === 'toggle-dsl') return (state.showDsl = !state.showDsl), void render();
  if (act === 'toggle-audience') return (state.audienceView = !state.audienceView), void render();
  if (act === 'apply-query') return opts.onApplyQuery?.(state.searchQuery), void opts.onClose?.();
 };
 mountEl.addEventListener?.('input', onInput);
 mountEl.addEventListener?.('click', onClick);
 render();
 return {
  render,
  getState: () => ({...state}),
  destroy() {
   mountEl.removeEventListener?.('input', onInput);
   mountEl.removeEventListener?.('click', onClick);
  }
 };
}

/** @param {HTMLElement | ShadowRoot | null} mountEl @param {{ initialTab?: string, tool?: string, themeMode?: 'dark' | 'light', themeSourceEl?: Node | Element | ShadowRoot | null, onOpenDemo?: ((demoId: string) => void) | null, onApplyQuery?: ((query: string) => void) | null, onClose?: (() => void) | null }} [opts] */
export function openLiveGuideModal(mountEl, opts = {}) {
 const root = mountEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;
 root.querySelectorAll?.('.suite-guide-backdrop')?.forEach?.(n => (removeSuiteOverlay(n), n.remove()));
 const themeSource = opts.themeSourceEl || mountEl;
 const mode = opts.themeMode === 'light' || opts.themeMode === 'dark' ? opts.themeMode : resolveElementThemeMode(themeSource);
 const backdrop = el(doc, 'div', {
  class: 'suite-info-backdrop suite-guide-backdrop',
  role: 'dialog',
  'aria-modal': 'true',
  'aria-label': 'Concept Live-Guide',
  'data-live-guide-modal': '1',
  style: 'position:fixed;inset:0;z-index:1265;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(18px) saturate(135%)'
 });
 const dialog = el(doc, 'div', {
  class: 'suite-info-dialog',
  style: 'width:min(95vw,920px);max-height:min(90vh,780px);overflow:auto;padding:20px;border-radius:8px;position:relative'
 });
 syncOverlayThemeMode(backdrop, themeSource, mode);
 syncOverlayThemeMode(dialog, themeSource, mode);
 const closeBtn = el(doc, 'button', {
  type: 'button',
  class: 'suite-mv-btn suite-mv-close',
  'aria-label': 'Stäng guide (Esc)',
  'data-guide-close': '1',
  style: 'position:sticky;top:0;float:right;z-index:2',
  text: '×'
 });
 const bodyMount = el(doc, 'div');
 dialog.append(closeBtn, bodyMount);
 backdrop.append(dialog);
 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  view.destroy();
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKeyDown, true);
  backdrop.remove();
  opts.onClose?.();
 };
 const view = mountLiveGuideView(bodyMount, {...opts, themeMode: mode, onClose: close});
 const onKeyDown = e => {
  if (backdrop.isConnected === false) return close();
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  }
 };
 closeBtn.addEventListener('click', close);
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop) close();
 });
 globalThis.addEventListener?.('keydown', onKeyDown, true);
 pushSuiteOverlay({el: backdrop, kind: 'live-guide', close});
 root.append(backdrop);
 globalThis.requestAnimationFrame?.(() => closeBtn.focus?.());
 return {backdrop, close, view};
}
