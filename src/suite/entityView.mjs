// Concept Entity View (`T-1836`, `T-1882`): Monterbar Zero-Leak-vy för Person, Plats, Krets och Händelse (0 .innerHTML =).
// Projicerar kontextuella block, Sköld-morf ("Dela skärm tryggt"), per-block-paginering, ursprungsspårning & klickbara länkar.

import {canonicalPersonIdForRecord} from '../core/entityIdentity.mjs';
import {projectEntityView} from '../core/entityLens.mjs';
import {attachEntityPersonHoverCard, ensurePersonCardStyles} from './entityPersonCard.mjs';
import {evBtn, evEl, renderEntityBlock} from './entityViewBlocks.mjs';
import {ensureEntityEventsStyles} from './entityViewEvents.mjs';
import {ensureEntityViewStyles} from './entityViewStyles.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const KIND_LABELS = {person: 'Person', place: 'Plats', circle: 'Krets', event: 'Händelse'};
const str = v => (v === null || v === undefined ? '' : String(v));

function buildRawPersonLookup(peopleInput) {
 const list = Array.isArray(peopleInput)
  ? peopleInput
  : peopleInput instanceof Map
    ? [...peopleInput.values()]
    : peopleInput && typeof peopleInput === 'object'
      ? peopleInput.entra || peopleInput.people || peopleInput.users || []
      : [];
 const byKey = new Map();
 for (const raw of list) {
  if (!raw || typeof raw !== 'object') continue;
  const cid = canonicalPersonIdForRecord(raw);
  const keys = [cid, cid ? `person:${cid}` : '', raw.entityKey, raw.id, raw.principalId, raw.email, raw.displayName, raw.name];
  for (const k of keys) {
   const s = str(k).trim().toLowerCase();
   if (s && !byKey.has(s)) byKey.set(s, raw);
  }
 }
 return ref => {
  if (!ref) return null;
  if (typeof ref === 'object') {
   const cid = canonicalPersonIdForRecord(ref);
   return byKey.get(str(cid).toLowerCase()) || byKey.get(str(ref.entityKey).toLowerCase()) || byKey.get(str(ref.displayName || ref.name).toLowerCase()) || null;
  }
  return byKey.get(str(ref).trim().toLowerCase()) || null;
 };
}

function resolveHeaderBadgeTarget(vm, badgeLabel) {
 if (!vm) return '';
 if (vm.kind === 'person') {
  const roles = vm.sections.flatMap(s => s.blocks).find(b => b.kind === 'roles')?.items || [];
  const hit = roles.find(r => str(r.roleLabel || r.roleId) === str(badgeLabel));
  if (hit) {
   if (hit.circleEntityKey) return str(hit.circleEntityKey);
   if (hit.circleUuid) return `circle:${str(hit.circleUuid)}`;
   if (hit.scopeEntityKey) return str(hit.scopeEntityKey);
   const s = str(hit.scopeId).replace(/^place:/, '');
   if (s) return `place:${s}`;
  }
 }
 const crumbHit = (vm.ancestry || []).find(a => str(a.title) === str(badgeLabel));
 return crumbHit ? str(crumbHit.entityKey) : '';
}

/**
 * Monterar en responsiv, Zero-Leak Concept Entity View på valfritt DOM-element (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot} mountEl
 * @param {{
 *  entityKey?: string,
 *  context?: import('../core/entityLens.mjs').EntityLensContext,
 *  getContext?: (() => import('../core/entityLens.mjs').EntityLensContext) | null,
 *  audienceView?: boolean,
 *  previewAsConsultant?: boolean,
 *  themeMode?: 'dark' | 'light',
 *  pageSize?: number,
 *  onAudienceChange?: ((audienceView: boolean) => void) | null,
 *  onSelectEntity?: ((entityKey: string) => void) | null,
 *  onOpenDeepLink?: ((deepLink: unknown, item: Record<string, unknown>) => void) | null,
 *  onOpenDocument?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenEvent?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenCircle?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenAction?: ((item: Record<string, unknown>) => void) | null,
 *  onOpenRole?: ((item: Record<string, unknown>) => void) | null,
 *  onMessagePerson?: ((person: Record<string, unknown>) => void) | null,
 *  onMentionPerson?: ((person: Record<string, unknown>) => void) | null,
 *  onCopy?: ((item: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export function mountEntityView(mountEl, opts = {}) {
 const state = {
  entityKey: str(opts.entityKey),
  context: opts.context || {},
  getContext: typeof opts.getContext === 'function' ? opts.getContext : null,
  audienceView: Boolean(opts.audienceView),
  previewAsConsultant: Boolean(opts.previewAsConsultant),
  themeMode: /** @type {'dark' | 'light'} */ (opts.themeMode === 'light' ? 'light' : 'dark'),
  pageByBlock: new Map(),
  eventsModeByBlock: new Map(),
  calendarMonthByBlock: new Map(),
  selectedDayByBlock: new Map(),
  expandedEventIds: new Set()
 };
 let currentVm = null;
 let hoverCard = null;

 const readCtx = () => (state.getContext ? state.getContext() || {} : state.context || {});

 const render = () => {
  hoverCard?.hide();
  if (!mountEl) return null;
  const doc = mountEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!doc || typeof doc.createElement !== 'function') return null;
  ensureEntityViewStyles(mountEl);
  ensureEntityEventsStyles(mountEl);
  ensurePersonCardStyles(mountEl);

  const rawCtx = readCtx();
  const baseVm = state.entityKey ? projectEntityView(state.entityKey, {...rawCtx, audienceView: false}) : null;
  const hasElevated = Boolean(baseVm && (baseVm.elevatedIndicator.visibleElevatedCount > 0 || baseVm.elevatedIndicator.hiddenByAudienceCount > 0));
  const effAud = Boolean(state.audienceView || state.previewAsConsultant || rawCtx.audienceView);
  const vm = state.entityKey ? projectEntityView(state.entityKey, {...rawCtx, audienceView: effAud}) : null;
  currentVm = vm;

  if (!vm) {
   const empty = evEl(doc, 'section', {class: 'ev-root', 'data-ev-theme': state.themeMode}, [
    evEl(doc, 'p', {class: 'ev-empty', text: 'Entiteten kunde inte visas eller saknar åtkomst.'})
   ]);
   mountEl.replaceChildren(empty);
   return null;
  }

  const showShieldCtrls = hasElevated || effAud;
  const hiddenCount = vm.elevatedIndicator.hiddenByAudienceCount || 0;
  const crumbs = vm.ancestry?.length
   ? evEl(
      doc,
      'nav',
      {class: 'ev-crumbs', 'aria-label': 'Hierarki'},
      vm.ancestry.map(a => evBtn(doc, `↑ ${a.title}`, {class: 'ev-crumb-btn', 'data-ev-entity': a.entityKey}))
     )
   : null;

  const actions = showShieldCtrls
   ? evEl(doc, 'div', {class: 'ev-actions'}, [
      evBtn(doc, '🛡️ Dela skärm tryggt', {
       class: `ev-btn${state.audienceView ? ' is-active' : ''}`,
       'data-ev-action': 'toggle-audience',
       'aria-pressed': state.audienceView ? 'true' : 'false'
      }),
      evBtn(doc, '👁 Förhandsgranska som konsult', {
       class: `ev-btn${state.previewAsConsultant ? ' is-active' : ''}`,
       'data-ev-action': 'toggle-consultant-preview',
       'aria-pressed': state.previewAsConsultant ? 'true' : 'false'
      })
     ])
   : null;

  const head = evEl(doc, 'header', {class: 'ev-head'}, [
   evEl(doc, 'div', {}, [
    crumbs,
    evEl(doc, 'span', {class: 'ev-kicker', text: KIND_LABELS[vm.kind] || vm.kind}),
    evEl(doc, 'h2', {class: 'ev-title', text: vm.title}),
    vm.subtitle ? evEl(doc, 'p', {class: 'ev-sub', text: vm.subtitle}) : null,
    vm.badges?.length
     ? evEl(
        doc,
        'div',
        {class: 'ev-badges'},
        vm.badges.map(b => {
         const target = resolveHeaderBadgeTarget(vm, b);
         return target ? evBtn(doc, b, {class: 'ev-pill', 'data-ev-entity': target}) : evEl(doc, 'span', {class: 'ev-pill', text: b});
        })
       )
     : null
   ]),
   actions
  ]);

  const shieldBar =
   vm.audienceView && hiddenCount > 0
    ? evEl(doc, 'div', {class: 'ev-shield-bar', role: 'status', 'data-audience': 'on'}, [
       evEl(doc, 'span', {text: '🛡️ Publikvy aktiv — känsliga fält filtrerade'}),
       evEl(doc, 'span', {class: 'ev-pill', 'data-ev-hidden-pill': '1', text: `🛡️ ${hiddenCount} lager dolda i publikvy`})
      ])
    : null;

  const previewBanner = state.previewAsConsultant
   ? evEl(doc, 'div', {class: 'ev-preview-banner', role: 'status', 'data-ev-preview-banner': '1'}, [
      evEl(doc, 'span', {text: '👁 Förhandsgranskar som konsult — känsliga lager dolda'}),
      evBtn(doc, 'Avsluta förhandsvisning', {class: 'ev-btn', 'data-ev-action': 'exit-consultant-preview'})
     ])
   : null;

  const blockHandlers = {
   onOpenDeepLink: opts.onOpenDeepLink,
   onOpenDocument: opts.onOpenDocument,
   onOpenEvent: opts.onOpenEvent,
   onOpenCircle: opts.onOpenCircle,
   onOpenAction: opts.onOpenAction,
   onOpenRole: opts.onOpenRole
  };

  const resolvePerson = buildRawPersonLookup(rawCtx.people);
  const sections = vm.sections.map(sec =>
   evEl(
    doc,
    'section',
    {
     class: `ev-section${sec.elevated ? ' is-elevated' : ''}`,
     ...(sec.elevated ? {'data-ev-elevated-section': 'true'} : {})
    },
    [
     evEl(doc, 'h3', {class: 'ev-sec-title', text: sec.title}),
     evEl(
      doc,
      'div',
      {class: 'ev-blocks'},
      sec.blocks.map(blk =>
       renderEntityBlock(doc, blk, {
        page: state.pageByBlock.get(blk.id) || 1,
        pageSize: opts.pageSize,
        totalBlocks: sec.blocks.length,
        entityKind: vm.kind,
        themeMode: state.themeMode,
        audienceView: vm.audienceView,
        resolvePerson,
        eventsMode: state.eventsModeByBlock.get(blk.id) || 'list',
        calendarMonth: state.calendarMonthByBlock.get(blk.id) || '',
        selectedDay: state.selectedDayByBlock.get(blk.id) || '',
        expandedEventIds: state.expandedEventIds,
        handlers: blockHandlers
       })
      )
     )
    ]
   )
  );

  const root = evEl(
   doc,
   'section',
   {
    class: 'ev-root',
    'data-ev-entity-key': vm.entityKey,
    'data-ev-kind': vm.kind,
    'data-ev-theme': state.themeMode,
    'data-ev-audience': vm.audienceView ? 'true' : 'false'
   },
   [head, previewBanner, shieldBar, ...sections]
  );
  mountEl.replaceChildren(root);
  return vm;
 };

 const onClick = ev => {
  const target = /** @type {HTMLElement | null} */ (
   ev.target?.closest?.(
    '[data-ev-action], [data-ev-page-block], [data-ev-events-mode], [data-ev-expand-event], [data-ev-cal-month], [data-ev-cal-day], [data-ev-entity], [data-ev-copy]'
   ) || ev.target
  );
  if (!target || typeof target.getAttribute !== 'function') return;
  const act = target.getAttribute('data-ev-action');
  if (act === 'toggle-audience') {
   state.audienceView = !state.audienceView;
   opts.onAudienceChange?.(state.audienceView);
   render();
   return;
  }
  if (act === 'toggle-consultant-preview') {
   state.previewAsConsultant = !state.previewAsConsultant;
   render();
   return;
  }
  if (act === 'exit-consultant-preview') {
   state.previewAsConsultant = false;
   render();
   return;
  }
  const pageBlock = target.getAttribute('data-ev-page-block');
  if (pageBlock) {
   const nextPage = Math.max(1, Number(target.getAttribute('data-ev-page')) || 1);
   state.pageByBlock.set(pageBlock, nextPage);
   render();
   return;
  }
  const evMode = target.getAttribute('data-ev-events-mode');
  if (evMode) {
   const blkId = target.getAttribute('data-ev-events-block') || 'upcoming_events';
   state.eventsModeByBlock.set(blkId, evMode);
   render();
   return;
  }
  const calMonth = target.getAttribute('data-ev-cal-month');
  if (calMonth) {
   const blkId = target.getAttribute('data-ev-events-block') || 'upcoming_events';
   state.calendarMonthByBlock.set(blkId, calMonth);
   state.selectedDayByBlock.delete(blkId);
   render();
   return;
  }
  const calDay = target.getAttribute('data-ev-cal-day');
  if (calDay) {
   const blkId = target.getAttribute('data-ev-events-block') || 'upcoming_events';
   state.selectedDayByBlock.set(blkId, state.selectedDayByBlock.get(blkId) === calDay ? '' : calDay);
   render();
   return;
  }
  const expandEv = target.getAttribute('data-ev-expand-event');
  if (expandEv) {
   if (state.expandedEventIds.has(expandEv)) state.expandedEventIds.delete(expandEv);
   else state.expandedEventIds.add(expandEv);
   render();
   return;
  }
  const nextEntity = target.getAttribute('data-ev-entity');
  if (nextEntity) {
   state.entityKey = nextEntity;
   state.pageByBlock.clear();
   state.expandedEventIds.clear();
   state.selectedDayByBlock.clear();
   opts.onSelectEntity?.(nextEntity);
   render();
   return;
  }
  const copyVal = target.getAttribute('data-ev-copy');
  if (copyVal !== null) {
   const copyId = target.getAttribute('data-ev-copy-id');
   void globalThis.navigator?.clipboard?.writeText?.(copyVal);
   const matched = currentVm?.sections
    ?.flatMap(s => s.blocks)
    .flatMap(b => b.items)
    .find(i => str(i.id) === str(copyId)) || {value: copyVal};
   opts.onCopy?.(matched);
   target.textContent = 'Kopierad ✓';
   target.className = 'ev-btn ev-copy-btn is-copied';
   globalThis.setTimeout?.(() => {
    target.textContent = 'Kopiera';
    target.className = 'ev-btn ev-copy-btn';
   }, 1800);
  }
 };

 hoverCard = attachEntityPersonHoverCard(mountEl, {
  getContext: () => ({...readCtx(), audienceView: Boolean(state.audienceView || state.previewAsConsultant || readCtx().audienceView)}),
  themeMode: state.themeMode,
  onOpenProfile: p => {
   if (p?.entityKey) {
    state.entityKey = str(p.entityKey);
    state.pageByBlock.clear();
    state.expandedEventIds.clear();
    opts.onSelectEntity?.(state.entityKey);
    render();
   }
  },
  onMessagePerson: opts.onMessagePerson,
  onMentionPerson: opts.onMentionPerson,
  onSelectOffice: officeKey => {
   state.entityKey = officeKey;
   state.pageByBlock.clear();
   opts.onSelectEntity?.(officeKey);
   render();
  }
 });

 mountEl?.addEventListener?.('click', onClick);
 render();

 return {
  getViewModel: () => currentVm,
  setEntityKey(nextKey) {
   state.entityKey = str(nextKey);
   state.pageByBlock.clear();
   state.expandedEventIds.clear();
   return render();
  },
  setAudienceView(next) {
   state.audienceView = Boolean(next);
   return render();
  },
  setConsultantPreview(next) {
   state.previewAsConsultant = Boolean(next);
   return render();
  },
  setThemeMode(mode) {
   state.themeMode = mode === 'light' ? 'light' : 'dark';
   hoverCard.setThemeMode(state.themeMode);
   return render();
  },
  setContext(nextCtx) {
   state.context = nextCtx || {};
   return render();
  },
  render,
  destroy() {
   hoverCard.destroy();
   mountEl?.removeEventListener?.('click', onClick);
  }
 };
}

/**
 * Öppnar Concept Entity View i en tillgänglig modal (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot | null} hostEl
 * @param {Record<string, unknown>} [opts]
 */
export function openEntityViewModal(hostEl, opts = {}) {
 const root = hostEl || globalThis.document?.body;
 const doc = root?.ownerDocument || globalThis.document;
 if (!root || !doc) return null;
 root.querySelectorAll?.('.ev-modal-backdrop')?.forEach?.(n => {
  removeSuiteOverlay(n);
  n.remove();
 });
 ensureEntityViewStyles(root);
 const themeMode = opts.themeMode === 'light' ? 'light' : 'dark';
 const backdrop = evEl(doc, 'div', {
  class: 'suite-info-backdrop ev-modal-backdrop',
  role: 'dialog',
  'aria-modal': 'true',
  'aria-label': 'Entitetsvy',
  'data-ev-theme': themeMode
 });
 const dialog = evEl(doc, 'div', {class: 'ev-modal-dialog', 'data-ev-theme': themeMode});
 const closeBtn = evBtn(doc, '×', {class: 'ev-btn ev-modal-close', 'aria-label': 'Stäng (Esc)'});
 const bodyMount = evEl(doc, 'div');
 dialog.append(closeBtn, bodyMount);
 backdrop.append(dialog);
 const view = mountEntityView(bodyMount, opts);
 let closed = false;
 const close = () => {
  if (closed) return;
  closed = true;
  view.destroy();
  removeSuiteOverlay(backdrop);
  globalThis.removeEventListener?.('keydown', onKey, true);
  backdrop.remove();
  /** @type {Function | undefined} */ (opts.onClose)?.();
 };
 const onKey = e => {
  if (backdrop.isConnected === false) return close();
  if (e.key === 'Escape') {
   handleTopSuiteOverlayEscape(e, backdrop, close);
  }
 };
 closeBtn.addEventListener('click', close);
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop) close();
 });
 globalThis.addEventListener?.('keydown', onKey, true);
 pushSuiteOverlay({el: backdrop, kind: 'entity-view', close});
 root.append(backdrop);
 return {close, view};
}
