// Inställnings-, tema-, kontext-, timer-, vattenmärkes-, Q&A-, reaktions- och widgetoperationer för Studio | Deck.

import {applyLiveWidgetUpdate, canVoteInLiveWidgets} from '../suite/liveWidgets.mjs';
import {sanitizeDataSource, sanitizeDataSources, sanitizeSlideDataView} from './dataSources.mjs';
import {makeSlide} from './modelSlide.mjs';
import {DECK_FONTS, canEditSlides, clampText, fail, getDeckPermissions, isId} from './modelState.mjs';
import {getDeckContext, getDeckMaster, sanitizeMasterStamp, sanitizeSlideNumber, sanitizeZoneConfig, toIsoDateStockholm} from './modelTokens.mjs';

export const DECK_SETTINGS_OPS = {
 'deck.follow'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra följ-läge.');
  const followOnly = Boolean(op.followOnly);
  const permissions = {
   ...getDeckPermissions(state),
   navMode: followOnly ? 'follow' : 'free'
  };
  return {
   ok: true,
   state: {...state, followOnly, permissions},
   touched: {meta: true}
  };
 },

 'deck.permissions'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra behörigheter.');
  const cur = getDeckPermissions(state);
  const next = {
   editMode: ['admin', 'collab', 'add_only'].includes(op.editMode) ? op.editMode : cur.editMode,
   navMode: ['free', 'follow'].includes(op.navMode) ? op.navMode : cur.navMode,
   allowQa: op.allowQa === undefined ? cur.allowQa : Boolean(op.allowQa),
   allowReactions: op.allowReactions === undefined ? cur.allowReactions : Boolean(op.allowReactions)
  };
  return {
   ok: true,
   state: {
    ...state,
    followOnly: next.navMode === 'follow',
    permissions: next
   },
   touched: {meta: true}
  };
 },

 'deck.title'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att byta titel.');
  const title = clampText(op.title, 160);
  if (!title) return fail('Titeln kan inte vara tom.');
  return {ok: true, state: {...state, title}, touched: {meta: true}};
 },

 'deck.theme'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan byta tema.');
  const raw = String(op.theme ?? '')
   .trim()
   .toLowerCase();
  const alias =
   {
    ambience: 'space',
    aurora: 'space',
    sky: 'space',
    dark: 'space',
    water: 'ocean',
    light: 'simple'
   }[raw] ?? raw;
  const theme = alias || 'space';
  return {ok: true, state: {...state, theme}, touched: {meta: true}};
 },

 'deck.surface'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att byta rymd-yta.');
  const surface = ['nebula', 'aurora', 'void', 'solar', 'cyber', 'clean'].includes(op.surface) ? op.surface : 'nebula';
  return {ok: true, state: {...state, surface}, touched: {meta: true}};
 },

 'deck.master'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Du saknar behörighet att ändra tema-master.');
  const cur = getDeckMaster(state);
  const nextZones = {...cur.zones};
  const zoneDefaults = {
   header: {align: 'left', maxX: 900, maxY: 600},
   headerRight: {align: 'right', maxX: 900, maxY: 600},
   footer: {align: 'left', maxX: 900, maxY: 600},
   footerCenter: {align: 'center', maxX: 900, maxY: 600},
   footerRight: {align: 'right', maxX: 900, maxY: 600},
   leftZone: {align: 'center', maxX: 900, maxY: 600},
   rightZone: {align: 'center', maxX: 900, maxY: 600},
   content: {align: 'left', maxX: 200, maxY: 160}
  };
  if (op.zones && typeof op.zones === 'object') {
   for (const key of Object.keys(zoneDefaults)) {
    if (op.zones[key] && typeof op.zones[key] === 'object') {
     nextZones[key] = sanitizeZoneConfig({...cur.zones[key], ...op.zones[key]}, zoneDefaults[key]);
    }
   }
  }
  const next = {
   header: op.header !== undefined ? clampText(op.header, 140) : cur.header,
   headerRight: op.headerRight !== undefined ? clampText(op.headerRight, 140) : cur.headerRight,
   footer: op.footer !== undefined ? clampText(op.footer, 140) : cur.footer,
   footerCenter: op.footerCenter !== undefined ? clampText(op.footerCenter, 140) : cur.footerCenter,
   footerRight: op.footerRight !== undefined ? clampText(op.footerRight, 140) : cur.footerRight,
   leftZone: op.leftZone !== undefined ? clampText(op.leftZone, 80) : cur.leftZone,
   rightZone: op.rightZone !== undefined ? clampText(op.rightZone, 80) : cur.rightZone,
   showDeckTitleInFooter: op.showDeckTitleInFooter !== undefined ? Boolean(op.showDeckTitleInFooter) : cur.showDeckTitleInFooter,
   stamp: op.stamp && typeof op.stamp === 'object' ? sanitizeMasterStamp({...cur.stamp, ...op.stamp}) : op.stamp === null ? sanitizeMasterStamp({}) : cur.stamp,
   slideNumber: op.slideNumber && typeof op.slideNumber === 'object' ? sanitizeSlideNumber({...cur.slideNumber, ...op.slideNumber}) : cur.slideNumber,
   zones: nextZones,
   font: DECK_FONTS.includes(op.font) ? op.font : cur.font,
   stageSize:
    op.stageSize !== undefined
     ? op.stageSize && Number(op.stageSize.w) >= 480 && Number(op.stageSize.h) >= 300
      ? {
         w: Math.min(1600, Math.round(Number(op.stageSize.w))),
         h: Math.min(1000, Math.round(Number(op.stageSize.h)))
        }
      : {w: 960, h: 540}
     : cur.stageSize
  };
  return {
   ok: true,
   state: {...state, master: next},
   touched: {meta: true}
  };
 },

 'deck.restore'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Du saknar behörighet att ångra.');
  const snap = op.snapshot;
  if (!snap || !Array.isArray(snap.slides)) return fail('Ogiltig historikpunkt.');
  return {
   ok: true,
   state: {
    ...state,
    title: snap.title ?? state.title,
    theme: snap.theme ?? state.theme,
    master: snap.master ?? state.master,
    context: snap.context ?? state.context,
    slides: snap.slides,
    activeSlideId: snap.activeSlideId ?? state.activeSlideId,
    dataSources: Array.isArray(snap.dataSources) ? sanitizeDataSources(snap.dataSources) : sanitizeDataSources(state.dataSources),
    accessScope: typeof snap.accessScope === 'string' ? snap.accessScope : state.accessScope || '',
    liveWidgets:
     snap.liveWidgets && typeof snap.liveWidgets === 'object' && !Array.isArray(snap.liveWidgets)
      ? snap.liveWidgets
      : state.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets)
        ? state.liveWidgets
        : {}
   },
   touched: {slides: true, meta: true}
  };
 },

 'deck.context.set'(state, op, actor, at) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra möteskontext.');
  const cur = getDeckContext(state);
  if (op.action === 'unfreeze') {
   return {
    ok: true,
    state: {
     ...state,
     context: {...cur, frozenAt: null, frozenValues: null}
    },
    touched: {meta: true}
   };
  }
  const merged = getDeckContext({
   context: {
    ...cur,
    ...(op.organizationName !== undefined ? {organizationName: op.organizationName} : {}),
    ...(op.officeName !== undefined ? {officeName: op.officeName} : {}),
    ...(op.meetingDate !== undefined ? {meetingDate: op.meetingDate} : {}),
    ...(op.meetingTime !== undefined ? {meetingTime: op.meetingTime} : {}),
    ...(op.periodStart !== undefined ? {periodStart: op.periodStart} : {}),
    ...(op.periodEnd !== undefined ? {periodEnd: op.periodEnd} : {}),
    ...(op.seriesId !== undefined ? {seriesId: op.seriesId} : {}),
    ...(op.eventId !== undefined ? {eventId: op.eventId} : {})
   }
  });
  if (op.action === 'freeze') {
   const nowIso = toIsoDateStockholm(at);
   const frozenValues = {
    nowIso,
    organizationName: merged.organizationName,
    officeName: merged.officeName,
    meetingDate: merged.meetingDate || nowIso,
    meetingTime: merged.meetingTime,
    periodStart: merged.periodStart,
    periodEnd: merged.periodEnd || merged.meetingDate || nowIso
   };
   return {
    ok: true,
    state: {
     ...state,
     context: {
      ...merged,
      frozenAt: new Date(at).toISOString(),
      frozenValues
     }
    },
    touched: {meta: true}
   };
  }
  return {
   ok: true,
   state: {...state, context: merged},
   touched: {meta: true}
  };
 },

 'deck.timer'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan styra timern.');
  const timer =
   op.timer && Number(op.timer.endsAt) > 0
    ? {
       endsAt: Number(op.timer.endsAt),
       durationMs: Number(op.timer.durationMs) || 0
      }
    : null;
  return {ok: true, state: {...state, timer}, touched: {meta: true}};
 },

 'deck.watermark'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan ändra vattenmärke.');
  const wm = op.watermark
   ? {
      preset: ['none', 'consid', 'custom'].includes(op.watermark.preset) ? op.watermark.preset : 'none',
      text: clampText(op.watermark.text, 60),
      style: ['center', 'tile', 'corner'].includes(op.watermark.style) ? op.watermark.style : 'center',
      opacity: Math.max(0.02, Math.min(0.4, Number(op.watermark.opacity) || 0.08))
     }
   : null;
  return {
   ok: true,
   state: {...state, watermark: wm},
   touched: {meta: true}
  };
 },

 'qa.add'(state, op, actor, at) {
  if (!getDeckPermissions(state).allowQa && actor.role !== 'admin') return fail('Q&A är avstängt av facilitatorn.');
  const text = clampText(op.text, 280);
  if (!text) return fail('Skriv en fråga eller kommentar.');
  const slides = Array.isArray(state.slides) ? state.slides : [];
  const slideId = slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const qa = {
   id: `qa_${(state.seq ?? 0) + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   authorId: actor.id,
   authorName: clampText(actor.name || 'Deltagare', 60),
   text,
   resolved: false,
   at
  };
  return {
   ok: true,
   state: {...state, qa: [...prevQa, qa].slice(-200)},
   touched: {qa: true}
  };
 },

 'qa.resolve'(state, op, actor) {
  if (actor.role !== 'admin') return fail('Bara facilitatorn kan markera Q&A som besvarad.');
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const qa = prevQa.map(item => (item.id === op.qaId ? {...item, resolved: op.resolved ?? !item.resolved} : item));
  return {ok: true, state: {...state, qa}, touched: {qa: true}};
 },

 'qa.delete'(state, op, actor) {
  const prevQa = Array.isArray(state.qa) ? state.qa : [];
  const target = prevQa.find(item => item.id === op.qaId);
  if (!target) return fail('Frågan finns inte.');
  if (actor.role !== 'admin' && target.authorId !== actor.id) return fail('Du kan bara ta bort din egen fråga.');
  return {
   ok: true,
   state: {...state, qa: prevQa.filter(item => item.id !== op.qaId)},
   touched: {qa: true}
  };
 },

 'reaction.send'(state, op, actor, at) {
  if (!getDeckPermissions(state).allowReactions && actor.role !== 'admin') return fail('Reaktioner är avstängda.');
  const allowed = ['👏', '🔥', '💡', '❤️', '🚀'];
  const emoji = allowed.includes(op.emoji) ? op.emoji : '👏';
  const slides = Array.isArray(state.slides) ? state.slides : [];
  const slideId = slides.some(s => s.id === op.slideId) ? op.slideId : state.activeSlideId;
  const prevReactions = Array.isArray(state.reactions) ? state.reactions : [];
  const rx = {
   id: `rx_${(state.seq ?? 0) + 1}_${Math.floor(Math.random() * 1000)}`,
   slideId,
   emoji,
   by: actor.id,
   at
  };
  return {
   ok: true,
   state: {...state, reactions: [...prevReactions, rx].slice(-24)},
   touched: {reactions: true}
  };
 },

 'widget.update'(state, op, actor, at) {
  const isLockedOrFrozen = Boolean(state?.locked || state?.frozen || state?.closedAt || state?.context?.frozenAt);
  const isGuest = !actor || actor.role === 'guest' || actor.isGuest === true || actor.via === 'name' || String(actor.id ?? '').startsWith('g:');
  const isViewer = actor?.role === 'viewer';
  const canEdit = actor?.role === 'admin' || (!isLockedOrFrozen && !isGuest && !isViewer && canEditSlides(state, actor));
  const allowGuestPoll = canVoteInLiveWidgets(state, actor);
  const prevWidgets = state?.liveWidgets && typeof state.liveWidgets === 'object' && !Array.isArray(state.liveWidgets) ? state.liveWidgets : {};
  const res = applyLiveWidgetUpdate(prevWidgets, op, actor, at, {canEdit, allowGuestPoll, participants: []});
  if (!res.ok) return fail(res.error);
  return {ok: true, state: {...state, liveWidgets: res.state}, touched: {widgets: true}};
 },

 'deck.dataSource.upsert'(state, op, actor, at) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att spara datakälla.');
  const prevSources = sanitizeDataSources(state.dataSources);
  const existing = op.id ? prevSources.find(d => d.id === op.id) : null;
  const dsId = existing?.id || (isId(op.id) ? op.id : `ds_${(state.seq ?? 0) + 1}_${Math.random().toString(36).slice(2, 5)}`);
  const entry = sanitizeDataSource(
   {
    ...(existing || {}),
    ...(op.dataSource && typeof op.dataSource === 'object' ? op.dataSource : {}),
    ...(op.name !== undefined ? {name: op.name} : {}),
    ...(op.kind !== undefined ? {kind: op.kind} : {}),
    ...(op.raw !== undefined ? {raw: op.raw} : {}),
    id: dsId,
    updatedAt: at
   },
   prevSources.length
  );
  const idx = prevSources.findIndex(d => d.id === dsId);
  const nextSources = idx >= 0 ? prevSources.map((d, i) => (i === idx ? entry : d)) : [...prevSources, entry].slice(0, 30);
  let nextSlides = state.slides;
  if (op.bindSlideId) {
   nextSlides = state.slides.map(s =>
    s.id === op.bindSlideId
     ? makeSlide(
        {
         ...s,
         dataSourceId: entry.id,
         dataView: op.dataView
          ? sanitizeSlideDataView(op.dataView)
          : s.dataView ||
            sanitizeSlideDataView({
             mode: entry.kind === 'quotes' ? 'rotating-quote' : entry.kind === 'table' ? 'table' : entry.kind === 'metrics' ? 'chart' : 'bullets'
            })
        },
        s.id
       )
     : s
   );
  }
  return {
   ok: true,
   state: {...state, dataSources: nextSources, slides: nextSlides},
   touched: {meta: true, ...(op.bindSlideId ? {slides: true} : {})}
  };
 },

 'deck.dataSource.delete'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ta bort datakälla.');
  const targetId = String(op.id || '').trim();
  if (!targetId) return fail('Ange datakällans ID.');
  const nextSources = sanitizeDataSources(state.dataSources).filter(d => d.id !== targetId);
  const nextSlides = state.slides.map(s =>
   s.dataSourceId === targetId ? makeSlide({...s, dataSourceId: '', dataView: sanitizeSlideDataView({mode: 'none'})}, s.id) : s
  );
  return {
   ok: true,
   state: {...state, dataSources: nextSources, slides: nextSlides},
   touched: {meta: true, slides: true}
  };
 },

 'deck.accessScope'(state, op, actor) {
  if (!canEditSlides(state, actor)) return fail('Behörighet saknas för att ändra åtkomstvisning.');
  const allowed = ['', 'private', 'circle', 'office', 'org', 'public'];
  const scope = allowed.includes(op.scope) ? op.scope : '';
  return {
   ok: true,
   state: {...state, accessScope: scope},
   touched: {meta: true}
  };
 }
};
