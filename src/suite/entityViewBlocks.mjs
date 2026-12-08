// Blockrenderare, paginering, händelse-ursprung och klickbara länkar för Concept Entity View (`T-1882`, 0 .innerHTML =).

import {translateSwedishRoleLabel} from '../core/entityIdentity.mjs';
import {createConceptToolBadge} from './conceptAppIcons.mjs';
import {describeDocumentSharing, formatRelativeSwedishTime} from './conceptDocumentCatalog.mjs';
import {createPersonChipElement, filterVisibleOfficeHistory, formatSwedishTenure} from './entityPersonCard.mjs';
import {renderEntityEventsBlock} from './entityViewEvents.mjs';

const str = v => (v === null || v === undefined ? '' : String(v));

export function evEl(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else if (k === 'disabled') node.disabled = Boolean(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const c of Array.isArray(children) ? children : [children]) {
  if (c !== null && c !== undefined && c !== false) {
   node.append(typeof c === 'string' ? doc.createTextNode(c) : c);
  }
 }
 return node;
}

export const evBtn = (doc, text, attrs = {}) => evEl(doc, 'button', {type: 'button', class: 'ev-btn', text, ...attrs});

export function getBlockPageSize(kind, overrideSize) {
 if (kind === 'overview') return Infinity;
 if (kind === 'people' || kind === 'participants') return 12;
 if (kind === 'roles') return 8;
 const n = Number(overrideSize);
 return Number.isFinite(n) && n > 0 ? Math.floor(n) : 6;
}

export function isWideBlock(block, totalBlocksInSection = 1) {
 if (totalBlocksInSection === 1) return true;
 if (!Array.isArray(block.items) || block.items.length === 0) return false;
 return (
  block.kind === 'events' ||
  block.kind === 'upcoming_events' ||
  block.kind === 'documents' ||
  block.kind === 'materials' ||
  block.id === 'event_documents' ||
  block.id === 'recent_documents'
 );
}

function paginateItems(items, page, pageSize) {
 const total = items.length;
 if (!Number.isFinite(pageSize) || total <= pageSize) {
  return {slice: items, page: 1, totalPages: 1, startIdx: 0, endIdx: total, total};
 }
 const totalPages = Math.max(1, Math.ceil(total / pageSize));
 const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
 const startIdx = (safePage - 1) * pageSize;
 const endIdx = Math.min(total, startIdx + pageSize);
 return {slice: items.slice(startIdx, endIdx), page: safePage, totalPages, startIdx, endIdx, total};
}

function renderPager(doc, blockId, info) {
 if (info.totalPages <= 1) return null;
 return evEl(doc, 'div', {class: 'ev-pager', 'data-ev-pager': blockId}, [
  evEl(doc, 'span', {text: `Visar ${info.startIdx + 1}–${info.endIdx} av ${info.total}`}),
  evEl(doc, 'div', {class: 'ev-pager-btns'}, [
   evBtn(doc, '← Föregående', {
    class: 'ev-btn ev-pager-btn',
    disabled: info.page <= 1,
    'data-ev-page-block': blockId,
    'data-ev-page': String(info.page - 1)
   }),
   evEl(doc, 'span', {text: `${info.page} / ${info.totalPages}`}),
   evBtn(doc, 'Nästa →', {
    class: 'ev-btn ev-pager-btn',
    disabled: info.page >= info.totalPages,
    'data-ev-page-block': blockId,
    'data-ev-page': String(info.page + 1)
   })
  ])
 ]);
}

function resolveRoleTargetKey(r) {
 if (r.circleEntityKey) return str(r.circleEntityKey);
 if (r.circleUuid) return `circle:${str(r.circleUuid)}`;
 if (r.scopeEntityKey) return str(r.scopeEntityKey);
 const s = str(r.scopeId).replace(/^place:/, '');
 return s ? `place:${s}` : '';
}

function resolveBlockPerson(personLookup, tokenOrObj, fallbackName = '') {
 const base = typeof personLookup === 'function' && tokenOrObj ? personLookup(tokenOrObj) : null;
 if (!base) return typeof tokenOrObj === 'object' && tokenOrObj ? tokenOrObj : {displayName: fallbackName || str(tokenOrObj)};
 return typeof tokenOrObj === 'object' && tokenOrObj
  ? {
     ...base,
     ...tokenOrObj,
     avatarUrl: tokenOrObj.avatarUrl ?? base.avatarUrl ?? base.avatar ?? base.photoUrl,
     ringColor: tokenOrObj.ringColor ?? base.ringColor,
     tone: tokenOrObj.tone ?? base.tone ?? base.relation,
     officeHistory: base.officeHistory ?? tokenOrObj.officeHistory,
     hideOfficeHistory: base.hideOfficeHistory ?? tokenOrObj.hideOfficeHistory,
     officeHistoryRedacted: base.officeHistoryRedacted ?? tokenOrObj.officeHistoryRedacted
    }
  : base;
}

function renderRolesBlock(doc, items, handlers, entityKind = '', themeMode = 'dark', resolvePerson = null) {
 const active = items.filter(r => r.temporalState !== 'historical');
 const hist = items.filter(r => r.temporalState === 'historical');
 const box = evEl(doc, 'div', {class: 'ev-grid'});
 const makeRoleNode = r => {
  const scopePart = str(r.scopeLabel || r.scopeId);
  const roleTitle = str(r.roleLabel || r.roleId) || 'Aktiv roll';
  const targetKey = resolveRoleTargetKey(r);
  if (entityKind === 'circle' && r.personName && r.personEntityKey) {
   const personObj = resolveBlockPerson(resolvePerson, str(r.personEntityKey), str(r.personName));
   return evEl(doc, 'div', {class: 'ev-grid'}, [
    createPersonChipElement(personObj, {
     doc,
     size: 'sm',
     entityKey: str(r.personEntityKey),
     label: str(r.personName),
     triggerClass: 'ev-link ev-person-trigger',
     themeMode
    }),
    evEl(doc, 'span', {class: 'ev-field-chip', text: roleTitle})
   ]);
  }
  const lbl = [roleTitle, scopePart].filter(Boolean).join(' · ');
  if (handlers.onOpenRole && !targetKey) {
   const b = evBtn(doc, lbl, {class: 'ev-origin-link', 'data-ev-open-role': str(r.id || r.roleId || roleTitle)});
   b.addEventListener?.('click', () => handlers.onOpenRole?.(r));
   return b;
  }
  return targetKey
   ? evBtn(doc, `${lbl} →`, {class: 'ev-origin-link', 'data-ev-entity': targetKey, 'data-ev-role-id': str(r.id || r.roleId || '')})
   : evEl(doc, 'span', {class: 'ev-pill', text: lbl});
 };
 for (const r of active) box.append(makeRoleNode(r));
 const out = [box];
 if (hist.length) {
  out.push(
   evEl(doc, 'div', {class: 'ev-role-historical', 'data-ev-historical-roles': 'true'}, [
    evEl(doc, 'strong', {text: 'Tidigare roller'}),
    ...hist.map(r => {
     const span = [str(r.startsAt || r.validFrom).slice(0, 10), str(r.endsAt || r.validTo).slice(0, 10)].filter(Boolean).join('–');
     const lbl = [str(r.roleLabel || r.roleId), span ? `(${span})` : ''].filter(Boolean).join(' ');
     const targetKey = resolveRoleTargetKey(r);
     return targetKey ? evBtn(doc, lbl, {class: 'ev-link', 'data-ev-entity': targetKey}) : evEl(doc, 'div', {text: lbl});
    })
   ])
  );
 }
 return out;
}

function renderCircleRow(doc, c, handlers) {
 const entityKey = str(c.entityKey || (c.uuid || c.id ? `circle:${str(c.uuid || c.id)}` : ''));
 const name = str(c.name || c.title || c.id || 'Krets');
 const titleBtn = entityKey ? evBtn(doc, name, {class: 'ev-link', 'data-ev-entity': entityKey}) : evEl(doc, 'strong', {text: name});
 const openBtn = handlers.onOpenCircle ? evBtn(doc, 'Öppna krets ↗', {class: 'ev-origin-link', 'data-ev-open-circle': str(c.uuid || c.id || name)}) : null;
 if (openBtn) openBtn.addEventListener?.('click', () => handlers.onOpenCircle?.(c));
 const conf = c.confidentiality === 'circle_only' ? 'Sluten krets' : 'Öppen krets';
 const meta = [conf, Number(c.eventsCount) > 0 ? `${c.eventsCount} möten` : '', str(c.description)].filter(Boolean).join(' · ');
 return evEl(doc, 'div', {class: 'ev-item'}, [
  evEl(doc, 'div', {class: 'ev-item-row'}, [
   evEl(doc, 'div', {}, [titleBtn, meta ? evEl(doc, 'div', {class: 'ev-meta', text: meta}) : null]),
   evEl(doc, 'div', {class: 'ev-grid'}, [openBtn])
  ])
 ]);
}

/** @param {Document} doc @param {Record<string, unknown>} it @param {Record<string, Function | null | undefined>} handlers @param {'dark' | 'light'} [themeMode] @param {((ref: unknown) => Record<string, unknown> | null) | null} [resolvePerson] */
function renderDocumentRow(doc, it, handlers, themeMode = 'dark', resolvePerson = null) {
 const inh = /** @type {{title?: string, entityKey?: string} | null | undefined} */ (it.inheritedFrom);
 const sharing = it.visibility ? describeDocumentSharing(it) : null;
 const homeText = str(it.homeLabel || it.home_label);
 const originKey = str(
  it.circleEntityKey || (it.circleUuid ? `circle:${str(it.circleUuid)}` : '') || it.eventEntityKey || (it.eventUuid ? `event:${str(it.eventUuid)}` : '')
 );
 const author = str(it.updatedByName || it.updated_by_name);
 const timeIso = /** @type {string | number | null | undefined} */ (it.updatedAt || it.updated_at || null);
 const openBtn = evBtn(doc, str(it.title || it.id || 'Dokument'), {
  class: 'ev-link',
  'data-ev-open-doc': str(it.id || it.docId || it.roomId || it.title)
 });
 openBtn.addEventListener?.('click', () => handlers.onOpenDocument?.(it));
 const inhNode = inh?.title
  ? inh.entityKey
   ? evBtn(doc, `Ärvt från ${str(inh.title)}`, {class: 'ev-inherited-badge', 'data-ev-entity': str(inh.entityKey)})
   : evEl(doc, 'span', {class: 'ev-inherited-badge', text: `Ärvt från ${str(inh.title)}`})
  : null;
 const homeNode = homeText
  ? originKey
   ? evBtn(doc, homeText, {class: 'ev-origin-link', 'data-ev-entity': originKey})
   : evEl(doc, 'span', {class: 'ev-field-chip', text: homeText})
  : null;
 const authorNode = author
  ? createPersonChipElement(resolveBlockPerson(resolvePerson, str(it.updatedByEntityKey || author), author), {
     doc,
     size: 'sm',
     label: author,
     entityKey: str(it.updatedByEntityKey),
     includeEntityAttr: Boolean(it.updatedByEntityKey),
     triggerClass: 'ev-person-trigger ev-meta',
     themeMode
    })
  : null;
 const timeText = timeIso ? formatRelativeSwedishTime(timeIso) : '';

 return evEl(doc, 'div', {class: 'ev-item'}, [
  evEl(doc, 'div', {class: 'ev-item-row'}, [
   evEl(doc, 'div', {class: 'ev-grid'}, [it.tool ? createConceptToolBadge(doc, str(it.tool), {size: 20, iconSize: 12, themeMode}) : null, openBtn, inhNode]),
   evEl(doc, 'div', {class: 'ev-grid'}, [
    homeNode,
    sharing ? evEl(doc, 'span', {class: 'ev-field-chip', text: sharing.label}) : null,
    authorNode,
    timeText ? evEl(doc, 'span', {class: 'ev-meta', text: timeText}) : null
   ])
  ]),
  it.summary ? evEl(doc, 'p', {class: 'ev-sub', text: str(it.summary)}) : null
 ]);
}

function renderActionRow(doc, act, handlers, themeMode = 'dark', resolvePerson = null) {
 const actId = str(act.id || act.title);
 const targetEntity = str(act.eventEntityKey || act.circleEntityKey);
 const titleBtn = evBtn(doc, str(act.title || 'Uppgift'), {
  class: 'ev-link',
  'data-ev-open-action': actId,
  ...(!handlers.onOpenAction && !act.sourceRoomUuid && targetEntity ? {'data-ev-entity': targetEntity} : {})
 });
 if (handlers.onOpenAction) {
  titleBtn.addEventListener?.('click', () => handlers.onOpenAction?.(act));
 } else if (act.sourceRoomUuid && handlers.onOpenDocument) {
  titleBtn.addEventListener?.('click', () =>
   handlers.onOpenDocument?.({id: act.sourceRoomUuid, roomId: act.sourceRoomUuid, title: act.sourceRoomTitle || act.title})
  );
 }
 const originNode = act.circleEntityKey
  ? evBtn(doc, `Ursprung: ${str(act.circleName || 'Krets')} →`, {class: 'ev-origin-link', 'data-ev-entity': str(act.circleEntityKey)})
  : act.eventEntityKey
    ? evBtn(doc, `Händelse →`, {class: 'ev-origin-link', 'data-ev-entity': str(act.eventEntityKey)})
    : null;
 const assigneeNode = act.assigneeLabel
  ? createPersonChipElement(resolveBlockPerson(resolvePerson, str(act.assigneeEntityKey || act.assigneeLabel), str(act.assigneeLabel)), {
     doc,
     size: 'sm',
     label: str(act.assigneeLabel),
     entityKey: str(act.assigneeEntityKey),
     includeEntityAttr: Boolean(act.assigneeEntityKey),
     triggerClass: 'ev-person-trigger ev-meta',
     themeMode
    })
  : null;
 const meta = [str(act.kind), str(act.dueAt)].filter(Boolean).join(' · ');
 return evEl(doc, 'div', {class: 'ev-item'}, [
  evEl(doc, 'div', {class: 'ev-item-row'}, [
   evEl(doc, 'div', {}, [
    titleBtn,
    meta || assigneeNode ? evEl(doc, 'div', {class: 'ev-grid'}, [meta ? evEl(doc, 'span', {class: 'ev-meta', text: meta}) : null, assigneeNode]) : null
   ]),
   evEl(doc, 'div', {class: 'ev-grid'}, [originNode])
  ])
 ]);
}

function renderGenericRow(doc, it, handlers) {
 const fields = Array.isArray(it.rowFields) ? it.rowFields : [];
 const dl = /** @type {{tool?: string, cellKey?: string, roomId?: string} | null | undefined} */ (it.deepLink);
 const dlLabel = dl?.tool === 'ark' && dl?.cellKey ? `Öppna i Ark (${dl.cellKey}) ↗` : dl?.roomId ? 'Öppna källa ↗' : '';
 const dlBtn = dlLabel ? evBtn(doc, dlLabel, {class: 'ev-btn', 'data-ev-deeplink': str(it.id || dl?.cellKey || dl?.roomId)}) : null;
 if (dlBtn) dlBtn.addEventListener?.('click', () => handlers.onOpenDeepLink?.(dl, it));
 const originKey = str(it.circleEntityKey || it.eventEntityKey || it.subjectEntityKey);
 const titleText = str(it.title || it.label || it.name || it.id);
 const titleNode = dl
  ? (() => {
     const b = evBtn(doc, titleText, {class: 'ev-link'});
     b.addEventListener?.('click', () => handlers.onOpenDeepLink?.(dl, it));
     return b;
    })()
  : it.roomId || it.docId
    ? (() => {
       const b = evBtn(doc, titleText, {class: 'ev-link', 'data-ev-open-doc': str(it.roomId || it.docId)});
       b.addEventListener?.('click', () => handlers.onOpenDocument?.(it));
       return b;
      })()
    : originKey
      ? evBtn(doc, titleText, {class: 'ev-link', 'data-ev-entity': originKey})
      : evEl(doc, 'strong', {text: titleText});
 const originBtn =
  it.circleEntityKey && it.circleName ? evBtn(doc, str(it.circleName), {class: 'ev-origin-link', 'data-ev-entity': str(it.circleEntityKey)}) : null;
 return evEl(doc, 'div', {class: 'ev-item'}, [
  evEl(doc, 'div', {class: 'ev-item-row'}, [titleNode, evEl(doc, 'div', {class: 'ev-grid'}, [originBtn, dlBtn])]),
  it.summary ? evEl(doc, 'p', {class: 'ev-sub', text: str(it.summary)}) : null,
  fields.length
   ? evEl(
      doc,
      'div',
      {class: 'ev-row-fields'},
      fields.map(f => evEl(doc, 'span', {class: 'ev-field-chip', text: `${str(f.label)}: ${str(f.value)}`}))
     )
   : null
 ]);
}

/** Renderar ett entitetsblock med paginering, kalenderblad och klickbara länkar. */
export function renderEntityBlock(doc, block, opts = {}) {
 const rawItems = Array.isArray(block.items) ? block.items : [];
 const totalBlocks = Number(opts.totalBlocks) || 1;
 const pageSize = getBlockPageSize(block.kind, opts.pageSize);
 const pageInfo = paginateItems(rawItems, opts.page || 1, pageSize);
 const handlers = opts.handlers || {};
 /** @type {'dark' | 'light'} */
 const themeMode = opts.themeMode === 'light' ? 'light' : 'dark';
 const audienceView = Boolean(opts.audienceView);
 const resolvePerson = typeof opts.resolvePerson === 'function' ? opts.resolvePerson : null;
 const srcDoc = /** @type {{id?: string, roomId?: string, title?: string} | null | undefined} */ (block.sourceDocument);

 if (block.kind === 'events' || block.kind === 'upcoming_events') {
  return renderEntityEventsBlock(doc, block, {
   handlers,
   themeMode,
   mode: opts.eventsMode,
   calendarMonth: opts.calendarMonth,
   selectedDay: opts.selectedDay,
   expandedSet: opts.expandedEventIds,
   pageSlice: pageInfo.slice,
   pager: renderPager(doc, block.id, pageInfo)
  });
 }

 const wide = isWideBlock(block, totalBlocks);
 let bodyNodes;
 if (!rawItems.length) {
  bodyNodes = [
   evEl(doc, 'div', {class: 'ev-grid'}, [
    evEl(doc, 'p', {class: 'ev-empty', text: block.emptyText || 'Inget att visa.'}),
    srcDoc
     ? (() => {
        const b = evBtn(doc, `Öppna delat ark: ${str(srcDoc.title || 'Register')} ↗`, {
         class: 'ev-origin-link',
         'data-ev-open-doc': str(srcDoc.roomId || srcDoc.id)
        });
        b.addEventListener?.('click', () => handlers.onOpenDocument?.(srcDoc));
        return b;
       })()
     : null
   ])
  ];
 } else if (block.kind === 'roles') {
  bodyNodes = renderRolesBlock(doc, pageInfo.slice, handlers, str(opts.entityKind), themeMode, resolvePerson);
 } else if (block.kind === 'quick_facts') {
  bodyNodes = [
   evEl(
    doc,
    'div',
    {class: 'ev-facts-grid'},
    pageInfo.slice.map(it => {
     const value = str(it.value);
     const copyBtn = it.copyable !== false ? evBtn(doc, 'Kopiera', {class: 'ev-btn ev-copy-btn', 'data-ev-copy': value, 'data-ev-copy-id': str(it.id)}) : null;
     return evEl(doc, 'div', {class: 'ev-fact-card'}, [
      evEl(doc, 'div', {class: 'ev-item-row'}, [
       evEl(doc, 'span', {class: 'ev-meta', text: str(it.label)}),
       it.verifiedBy
        ? createPersonChipElement(resolveBlockPerson(resolvePerson, str(it.verifiedByEntityKey || it.verifiedBy), str(it.verifiedBy)), {
           doc,
           size: 'sm',
           label: str(it.verifiedBy),
           labelPrefix: 'Verifierad av',
           entityKey: str(it.verifiedByEntityKey),
           includeEntityAttr: Boolean(it.verifiedByEntityKey),
           triggerClass: 'ev-inherited-badge ev-person-trigger',
           themeMode
          })
        : null
      ]),
      evEl(doc, 'div', {class: 'ev-item-row'}, [evEl(doc, 'span', {class: 'ev-fact-val', text: value}), copyBtn])
     ]);
    })
   )
  ];
 } else if (block.kind === 'documents' || block.kind === 'materials') {
  bodyNodes = pageInfo.slice.map(it => renderDocumentRow(doc, it, handlers, themeMode, resolvePerson));
 } else if (block.kind === 'circles') {
  bodyNodes = pageInfo.slice.map(c => renderCircleRow(doc, c, handlers));
 } else if (block.kind === 'actions' || block.kind === 'actions_decisions') {
  bodyNodes = pageInfo.slice.map(a => renderActionRow(doc, a, handlers, themeMode, resolvePerson));
 } else if (block.kind === 'people' || block.kind === 'participants') {
  bodyNodes = [
   evEl(
    doc,
    'div',
    {class: 'ev-people-list'},
    pageInfo.slice.map(p => {
     const pKey = str(p.entityKey || (p.canonicalId ? `person:${str(p.canonicalId)}` : ''));
     const enriched = resolveBlockPerson(resolvePerson, p, str(p.displayName || p.title || p.canonicalId));
     const roleLabel = translateSwedishRoleLabel(p.jobTitle || enriched.jobTitle);
     const visibleHistory = filterVisibleOfficeHistory(p, enriched, audienceView);
     const hist = visibleHistory.length ? `Tidigare: ${visibleHistory.map(h => h.officeName).join(', ')}` : '';
     const hired = p.hiredAt ? `Anst. ${str(p.hiredAt).slice(0, 10)}` : '';
     return evEl(doc, 'div', {class: 'ev-person-row'}, [
      createPersonChipElement(enriched, {
       doc,
       size: 'md',
       entityKey: pKey,
       label: str(p.displayName || p.title || p.canonicalId),
       triggerClass: 'ev-link ev-person-trigger',
       themeMode
      }),
      roleLabel ? evEl(doc, 'span', {class: 'ev-meta', text: roleLabel}) : evEl(doc, 'span'),
      hist ? evEl(doc, 'span', {class: 'ev-field-chip', text: hist}) : evEl(doc, 'span'),
      hired ? evEl(doc, 'span', {class: 'ev-meta', text: hired}) : null
     ]);
    })
   )
  ];
 } else if (block.kind === 'overview') {
  const p = rawItems[0] || {};
  const enriched = resolveBlockPerson(resolvePerson, p, str(p.displayName || p.title || p.canonicalId));
  const roleLabel = translateSwedishRoleLabel(p.jobTitle || enriched.jobTitle);
  const tenure = formatSwedishTenure(p.hiredAt ?? enriched.hiredAt);
  const history = filterVisibleOfficeHistory(p, enriched, audienceView);
  bodyNodes = [
   evEl(doc, 'div', {class: 'ev-grid'}, [
    roleLabel ? evEl(doc, 'span', {class: 'ev-pill', text: roleLabel}) : null,
    p.officeName
     ? p.officeId
      ? evBtn(doc, `${str(p.officeName)} →`, {class: 'ev-origin-link', 'data-ev-entity': `place:office:${str(p.officeId)}`})
      : evEl(doc, 'span', {class: 'ev-pill', text: str(p.officeName)})
     : null,
    tenure ? evEl(doc, 'span', {class: 'ev-field-chip', text: tenure}) : null,
    p.email ? evBtn(doc, str(p.email), {class: 'ev-btn', 'data-ev-copy': str(p.email), 'data-ev-copy-id': 'email'}) : null
   ]),
   history.length
    ? evEl(doc, 'div', {class: 'ev-history-row', 'data-ev-office-history': '1'}, [
       evEl(doc, 'span', {text: 'Tidigare kontor:'}),
       ...history.map(h => {
        const span = [str(h.startsAt).slice(0, 7), str(h.endsAt).slice(0, 7) || 'nu'].filter(Boolean).join('–');
        const txt = [str(h.officeName), span ? `(${span})` : ''].filter(Boolean).join(' ');
        return h.officeId
         ? evBtn(doc, txt, {class: 'ev-origin-link', 'data-ev-entity': `place:office:${str(h.officeId)}`})
         : evEl(doc, 'span', {class: 'ev-field-chip', text: txt});
       })
      ])
    : null
  ];
 } else {
  bodyNodes = pageInfo.slice.map(it => renderGenericRow(doc, it, handlers));
 }

 const srcHeaderBtn =
  rawItems.length > 0 && srcDoc
   ? (() => {
      const b = evBtn(doc, 'Öppna delat ark ↗', {class: 'ev-origin-link', 'data-ev-open-doc': str(srcDoc.roomId || srcDoc.id)});
      b.addEventListener?.('click', () => handlers.onOpenDocument?.(srcDoc));
      return b;
     })()
   : null;

 const pager = renderPager(doc, block.id, pageInfo);
 return evEl(doc, 'article', {class: `ev-block${wide ? ' is-wide' : ''}${rawItems.length === 0 ? ' is-empty' : ''}`, 'data-ev-block': block.id}, [
  evEl(doc, 'header', {class: 'ev-blk-head'}, [
   evEl(doc, 'div', {class: 'ev-grid'}, [
    evEl(doc, 'h4', {class: 'ev-blk-title', text: block.title}),
    rawItems.length > 0 ? evEl(doc, 'span', {class: 'ev-blk-count', text: String(rawItems.length)}) : null
   ]),
   srcHeaderBtn
  ]),
  ...bodyNodes,
  pager
 ]);
}
