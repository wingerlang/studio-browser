// Datamodell för Studio | Deck: interaktiv presentation i realtid med instant-redigering, stegvis avslöjande, live-förflyttningar och granulär behörighetsstyrning.

import {BLOCK_OPS} from './modelBlockOps.mjs';
import {DECK_SETTINGS_OPS} from './modelDeckOps.mjs';
import {SLIDE_OPS} from './modelSlideOps.mjs';
import {fail} from './modelState.mjs';

export {
 DECK_DATA_KINDS,
 DECK_DATA_KIND_LABELS,
 DECK_DATA_PRESETS,
 DECK_DATA_VIEW_LABELS,
 DECK_DATA_VIEW_MODES,
 parseDataSourceContent,
 resolveDataSourceToken,
 sanitizeDataSource,
 sanitizeDataSources,
 sanitizeSlideDataView
} from './dataSources.mjs';
export {makeSlide} from './modelSlide.mjs';
export {
 DECK_FONTS,
 DECK_FREE_BLOCK_KINDS,
 DECK_LAYOUTS,
 DECK_REVEAL_MODES,
 DECK_SLIDE_NUMBER_MODES,
 DECK_SLIDE_NUMBER_POSITIONS,
 DECK_TRANSITIONS,
 DECK_ZONE_ALIGNS,
 DECK_ZONE_ORIENTATIONS,
 applyDeckPatch,
 canAddSlides,
 canEditSlides,
 getDeckPermissions,
 parseEmbedRoomInput,
 projectDeck
} from './modelState.mjs';
export {DECK_TEMPLATES, createDeckState} from './modelTemplates.mjs';
export {
 computeAutoToc,
 getDeckContext,
 getDeckMaster,
 getSlideAutoStatus,
 resolveDeckTokens,
 sanitizeMasterStamp,
 toIsoDateStockholm
} from './modelTokens.mjs';

export const DECK_OPS = {
 ...SLIDE_OPS,
 ...BLOCK_OPS,
 ...DECK_SETTINGS_OPS
};

export function applyDeckOp(state, op, actor, at = Date.now()) {
 const fn = DECK_OPS[op?.type];
 if (!fn) return fail(`Okänd deck-operation: ${op?.type}`);
 const res = fn(state, op, actor ?? {id: 'anon', name: 'Deltagare', role: 'guest'}, at);
 if (!res.ok) return res;
 return {
  ok: true,
  state: {...res.state, seq: (state.seq ?? 0) + 1},
  touched: res.touched
 };
}
