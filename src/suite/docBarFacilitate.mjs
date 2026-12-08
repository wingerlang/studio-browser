// Säker brygga och delad verktygskoppling mellan suite/docBar.mjs och suite/facilitateBar.mjs (0 rå HTML-sättning, < 300 rader).

import {getFacilitateVisibility, normalizeFacilitateState} from '../core/facilitate.mjs';
import {createFacilitateBarController} from './facilitateBar.mjs';

/** @typedef {import('../types/core.d.mts').FacilitateAction} FacilitateAction */
/** @typedef {import('../types/core.d.mts').FacilitateState} FacilitateState */
/** @typedef {import('../types/core.d.mts').FacilitateVisibility} FacilitateVisibility */

/**
 * Skapar en säker facilitateBar-brygga för docBar som överlever upprepade DOM-omrenderingar utan dubblettlyssnare.
 * @param {{
 *  tool?: string,
 *  getFacilitateState?: (() => FacilitateState | null | undefined) | null,
 *  onFacilitateChange?: ((next: FacilitateState | null, meta?: { source?: string }) => void) | null,
 *  onFacilitateAction?: ((action: FacilitateAction, result?: Record<string, unknown>) => void) | null,
 *  onFacilitateActions?: ((actions: FacilitateAction[], result: Record<string, unknown>) => void) | null,
 *  getFacilitateContext?: (() => Record<string, unknown>) | null,
 *  facilitateCapabilities?: Parameters<typeof createFacilitateBarController>[0]['capabilities'],
 *  showFacilitate?: (() => boolean) | boolean | null,
 *  onBeforeOpen?: (() => void) | null
 * }} [options]
 */
export function createDocBarFacilitateBridge(options = {}) {
 const tool = options.tool || 'whiteboard';
 const enabled =
  typeof options.showFacilitate === 'function'
   ? Boolean(options.showFacilitate())
   : options.showFacilitate !== null && options.showFacilitate !== undefined
     ? Boolean(options.showFacilitate)
     : tool !== 'studio';

 if (!enabled) {
  return {
   enabled: false,
   controller: null,
   mount() {},
   syncMounted() {},
   close() {},
   destroy() {}
  };
 }

 let localFallback = /** @type {FacilitateState | null} */ (null);
 let currentSlot = /** @type {HTMLElement | null} */ (null);
 let ticking = false;

 const hasExternalState = typeof options.getFacilitateState === 'function';
 const hasExternalChange = typeof options.onFacilitateChange === 'function';

 const controller = createFacilitateBarController({
  tool,
  capabilities: options.facilitateCapabilities,
  getState: hasExternalState
   ? () => {
      const ext = options.getFacilitateState?.();
      return ext !== undefined ? ext : localFallback;
     }
   : undefined,
  getContext: options.getFacilitateContext || null,
  onOpen: options.onBeforeOpen || null,
  onChange: (next, meta) => {
   localFallback = next;
   if (hasExternalChange) options.onFacilitateChange?.(next, meta);
  },
  onActions: (actions, result) => {
   for (const act of actions) {
    options.onFacilitateAction?.(act, result);
   }
   options.onFacilitateActions?.(actions, result);
  }
 });

 function tickMetricRulesIfNeeded() {
  if (ticking) return;
  const st = controller.getState();
  if (!st || st.enabled === false) return;
  const hasMetricRules = (st.rules || []).some(r => {
   if (!r || r.enabled === false) return false;
   if (typeof r.when === 'string') return !/^(?:timer|tid|klocka)\b/i.test(r.when.trim());
   return r.when?.kind !== 'timer_zero';
  });
  if (!hasMetricRules) return;
  ticking = true;
  try {
   controller.tick();
  } finally {
   ticking = false;
  }
 }

 return {
  enabled: true,
  controller,
  /** Monterar eller återmonterar pillret i ett nytt `[data-doc-fac-slot]` efter docBar-omrendering. */
  mount(slotEl, popoverHostEl) {
   currentSlot = slotEl || null;
   if (!currentSlot) return;
   controller.mount(currentSlot, popoverHostEl);
   tickMetricRulesIfNeeded();
  },
  /** Synkar befintligt monterat piller och kör eventuella regelvillkor vid `docBar.sync()`. */
  syncMounted() {
   if (!currentSlot || currentSlot.isConnected === false) return;
   tickMetricRulesIfNeeded();
   controller.sync();
  },
  close() {
   controller.close();
  },
  destroy() {
   currentSlot = null;
   controller.destroy();
  }
 };
}

/**
 * Bygger standardiserade `docBar`-hooks för live facilitering i verktygen (`ark`, `whiteboard`, `notes`, `mindmap`, `deck`, `pulse`).
 * @param {{
 *  getDoc: () => Record<string, unknown> | null | undefined,
 *  setDocFacilitate: (next: FacilitateState | null) => void,
 *  canControl?: () => boolean,
 *  getContext?: () => Record<string, unknown>,
 *  onLockEditing?: ((locked: boolean) => void) | null,
 *  onRevealHidden?: ((show: boolean, vis?: Required<FacilitateVisibility>) => void) | null,
 *  onAnonymousVotes?: ((anonymous: boolean) => void) | null,
 *  onSyncTimer?: ((timer: FacilitateState['timer']) => void) | null,
 *  onAdvancePhase?: ((action: FacilitateAction) => void) | null,
 *  onSetCell?: ((action: FacilitateAction) => void) | null,
 *  onRollDice?: ((action: FacilitateAction) => void) | null,
 *  onPingMention?: ((action: FacilitateAction) => void) | null,
 *  onToast?: ((msg: string) => void) | null,
 *  onAfterChange?: ((next: FacilitateState | null, meta?: { source?: string }) => void) | null
 * }} cfg
 */
export function createToolFacilitateHooks(cfg) {
 let localState = /** @type {FacilitateState | null} */ (null);
 const lastSynced = {
  locked: false,
  showHidden: true,
  showVotes: true,
  anonymous: false
 };

 const canAct = () => (typeof cfg.canControl === 'function' ? Boolean(cfg.canControl()) : true);

 const syncVisibility = nextFac => {
  const vis = getFacilitateVisibility(nextFac);
  if (vis.locked !== lastSynced.locked) {
   lastSynced.locked = vis.locked;
   cfg.onLockEditing?.(vis.locked);
  }
  const showChanged = vis.showHidden !== lastSynced.showHidden || vis.showVotes !== lastSynced.showVotes;
  if (showChanged) {
   lastSynced.showHidden = vis.showHidden;
   lastSynced.showVotes = vis.showVotes;
   cfg.onRevealHidden?.(Boolean(vis.showHidden || vis.showVotes), vis);
  }
  if (vis.anonymous !== lastSynced.anonymous) {
   lastSynced.anonymous = vis.anonymous;
   cfg.onAnonymousVotes?.(vis.anonymous);
  }
 };

 return {
  getFacilitateState: () => {
   const doc = cfg.getDoc();
   if (!doc) return localState;
   return normalizeFacilitateState(/** @type {FacilitateState | null | undefined} */ (doc.facilitate ?? null));
  },
  getFacilitateContext: () => cfg.getContext?.() || {},
  onFacilitateChange: (nextFac, meta) => {
   localState = nextFac;
   cfg.setDocFacilitate(nextFac);
   const src = meta?.source || '';
   if (canAct()) {
    if (src === 'visibility' || src === 'recipe' || src === 'phase' || src === 'trigger') {
     syncVisibility(nextFac);
    }
    if (src === 'timer-start' || src === 'timer-toggle' || src === 'timer-reset' || src === 'recipe' || src === 'phase') {
     cfg.onSyncTimer?.(nextFac?.timer || null);
    }
   }
   cfg.onAfterChange?.(nextFac, meta);
  },
  onFacilitateAction: action => {
   if (!action || typeof action.kind !== 'string') return;
   switch (action.kind) {
    case 'lockEditing': {
     const locked = action.value !== undefined ? Boolean(action.value) : !lastSynced.locked;
     if (canAct() && locked !== lastSynced.locked) {
      lastSynced.locked = locked;
      cfg.onLockEditing?.(locked);
     }
     break;
    }
    case 'revealHidden': {
     const show = action.value !== undefined ? Boolean(action.value) : true;
     if (canAct() && (show !== lastSynced.showHidden || show !== lastSynced.showVotes)) {
      lastSynced.showHidden = show;
      lastSynced.showVotes = show;
      cfg.onRevealHidden?.(show);
     }
     break;
    }
    case 'toggleAnonymousVotes': {
     const anon = action.value !== undefined ? Boolean(action.value) : !lastSynced.anonymous;
     if (canAct() && anon !== lastSynced.anonymous) {
      lastSynced.anonymous = anon;
      cfg.onAnonymousVotes?.(anon);
     }
     break;
    }
    case 'advanceStagePhase':
     if (canAct()) cfg.onAdvancePhase?.(action);
     break;
    case 'setCell':
     if (canAct()) cfg.onSetCell?.(action);
     break;
    case 'rollDice':
     if (cfg.onRollDice) cfg.onRollDice(action);
     else cfg.onToast?.(`🎲 Tärning slagen: ${Math.floor(Math.random() * 6) + 1}`);
     break;
    case 'pingMention':
     if (cfg.onPingMention) cfg.onPingMention(action);
     else cfg.onToast?.(`📣 ${action.targetId || '@alla'}${action.message ? `: ${action.message}` : ''}`);
     break;
    case 'toast':
     if (action.message) cfg.onToast?.(action.message);
     break;
    default:
     break;
   }
  }
 };
}
