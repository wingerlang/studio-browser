// Daily-Driver entitetsportaler, explicit bindningsklassning och Zero-Leak direktsvarsmotor (`T-1837`).
// Ren webbläsar-ESM utan node:*, any eller .innerHTML = (< 360 rader).

import {buildEntityPortals, canViewerSeeDepthTier, projectEntityView} from '../core/entityLens.mjs';

const fold = v =>
 String(v ?? '')
  .toLowerCase()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '');

function el(doc, tag, attrs = {}, children = []) {
 const node = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') node.className = String(v);
  else if (k === 'text') node.textContent = String(v);
  else node.setAttribute(k, v === true ? '' : String(v));
 }
 for (const c of Array.isArray(children) ? children : [children]) {
  if (c !== null && c !== undefined && c !== false) node.append(typeof c === 'string' ? doc.createTextNode(c) : c);
 }
 return node;
}

/**
 * Klassificerar dokument via explicit entitetsbindning (utan skör nyckelords-regex).
 * @param {Record<string, unknown> | null | undefined} doc
 * @returns {{ bound: boolean, semanticKind: 'operations' | 'intranet' | 'circle' | 'standalone', entityKey: string | null, slot: string | null }}
 */
export function classifyDocumentByExplicitBinding(doc) {
 if (!doc || typeof doc !== 'object') return {bound: false, semanticKind: 'standalone', entityKey: null, slot: null};
 const binding = /** @type {{slot?: unknown, entityKey?: unknown} | null | undefined} */ (doc.entityBinding);
 const rawSlot = String(doc.entitySlot || doc.slot || binding?.slot || '')
  .trim()
  .toLowerCase();
 const rawEntityKey = String(doc.entityKey || binding?.entityKey || doc.placeId || '').trim();
 const docKind = String(doc.kind || '')
  .trim()
  .toLowerCase();
 if (!rawSlot && !rawEntityKey && docKind !== 'company' && docKind !== 'place') {
  return {bound: false, semanticKind: 'standalone', entityKey: null, slot: null};
 }
 const entityKey = rawEntityKey || (docKind === 'company' ? 'place:company' : null);
 const slot = rawSlot || (docKind === 'company' ? 'policy' : null);
 let semanticKind = /** @type {'operations' | 'intranet' | 'circle' | 'standalone'} */ ('standalone');
 if (slot === 'equipment' || slot === 'operations' || slot === 'it' || slot === 'equipment_register') semanticKind = 'operations';
 else if (slot === 'handbook' || slot === 'intranet' || slot === 'policy' || slot === 'policies' || slot === 'onboarding' || entityKey?.startsWith('place:')) {
  semanticKind = 'intranet';
 } else if (slot === 'circle' || entityKey?.startsWith('circle:')) semanticKind = 'circle';
 return {bound: true, semanticKind, entityKey, slot};
}

function collectVisibleBacklinks(ctx, audienceView) {
 const raw = Array.isArray(ctx.backlinks) ? ctx.backlinks : [];
 const fromIdx = ctx.backlinkIndex && typeof ctx.backlinkIndex.forEntity === 'function' ? ctx.backlinkIndex : null;
 const seen = new Set();
 const out = [];
 const pushItem = item => {
  if (!item || typeof item !== 'object') return;
  const key = String(item.id || `${item.entityKey}:${item.title}`);
  if (seen.has(key)) return;
  seen.add(key);
  const tier = String(item.depthTier || 'standard');
  if (audienceView && tier !== 'standard') return;
  if (!canViewerSeeDepthTier(tier, {...ctx, audienceView, subjectPersonId: item.entityKey})) return;
  out.push(item);
 };
 for (const b of raw) pushItem(b);
 if (fromIdx) {
  for (const p of Array.isArray(ctx.people) ? ctx.people : []) {
   const ek = p?.id ? `person:${p.id}` : '';
   if (ek) for (const item of fromIdx.forEntity(ek)?.items || []) pushItem(item);
  }
 }
 return out;
}

const ELEVATED_QUERY_RE = /\b(lon|lön|loneintervall|belaggning|beläggning|karriar|karriär|tillbud)\b/i;

/**
 * Löser vanliga svenska direktfrågor deterministiskt med Zero-Leak-garanti (< 1 ms).
 * @param {string} rawQuery
 * @param {import('../core/entityLens.mjs').EntityLensContext} [ctx]
 * @returns {Record<string, unknown> | null}
 */
export function resolveEntityDirectAnswer(rawQuery, ctx = {}) {
 const q = String(rawQuery || '').trim();
 if (!q) return null;
 const qf = fold(q);
 const audienceView = Boolean(ctx.audienceView);
 const places = Array.isArray(ctx.places) ? ctx.places : Object.values(ctx.places || {});

 // 1. Snabbfakta på synliga platser (portkod, wifi, larm, adress, passerkort)
 const isFactQ = /\b(portkod|wifi|larm|passerkort|adress|nyckel)\b/.test(qf);
 if (isFactQ) {
  const candidates = [];
  for (const pl of places) {
   if (!pl || typeof pl !== 'object') continue;
   const pTitle = String(pl.title || pl.name || pl.id || '');
   const facts = Array.isArray(pl.quickFacts) ? pl.quickFacts : [];
   for (const f of facts) {
    if (!canViewerSeeDepthTier(String(f?.depthTier || 'standard'), {...ctx, audienceView, placeId: pl.id})) continue;
    const fLbl = fold(f?.label);
    const matchesFact = qf.split(/\s+/).some(w => w.length >= 3 && fLbl.includes(w));
    if (!matchesFact) continue;
    const placeBonus = pTitle && qf.includes(fold(pTitle)) ? 10 : 0;
    candidates.push({
     score: placeBonus + 1,
     answer: {
      kind: 'quick_fact',
      id: String(f.id || f.label),
      label: String(f.label),
      value: String(f.value),
      copyable: f.copyable !== false,
      placeTitle: pTitle,
      entityKey: String(pl.entityKey || `place:${pl.id}`),
      verifiedBy: f.verifiedBy ? String(f.verifiedBy) : null
     }
    });
   }
  }
  if (candidates.length) {
   candidates.sort((a, b) => b.score - a.score);
   return candidates[0].answer;
  }
 }

 // 2. Utrustning eller ledningsbacklinks (Zero-Leak: filtrerad efter viewer + audienceView)
 const backlinks = collectVisibleBacklinks(ctx, audienceView);
 const tokens = qf
  .replace(/[^\w\s@:-]/g, ' ')
  .split(/\s+/)
  .filter(w => w.length >= 3 && !/^(vem|har|vad|for|för|min|mina|mitt|som|var|den|det|och)$/.test(w));

 if (/\b(utrustning|dator|macbook|thinkpad|skarm|skärm|vem har)\b/.test(qf) || ELEVATED_QUERY_RE.test(q)) {
  const isElevatedQ = ELEVATED_QUERY_RE.test(q);
  for (const b of backlinks) {
   if (isElevatedQ && (!b.depthTier || b.depthTier === 'standard')) continue;
   const rowText = (Array.isArray(b.rowFields) ? b.rowFields : []).map(rf => `${rf.label} ${rf.value}`).join(' ');
   const hay = fold(`${b.title || ''} ${b.summary || ''} ${rowText} ${b.category || ''}`);
   if (tokens.some(t => hay.includes(t))) {
    return {
     kind: isElevatedQ ? 'assignment' : 'equipment',
     title: String(b.title || 'Träff'),
     summary: String(b.summary || ''),
     entityKey: String(b.entityKey || ''),
     rowFields: Array.isArray(b.rowFields) ? b.rowFields : [],
     deepLink: b.deepLink || null
    };
   }
  }
  if (isElevatedQ) return null;
 }

 // 3. Roller ('mina roller', 'rollhistorik')
 if (/\b(mina roller|rollhistorik)\b/.test(qf) && ctx.viewerPrincipalId) {
  const vm = projectEntityView('person:me', ctx);
  const roleBlock = vm?.sections?.flatMap(s => s.blocks).find(b => b.kind === 'roles');
  if (roleBlock?.items?.length) {
   return {kind: 'roles', title: 'Dina roller', entityKey: 'person:me', items: roleBlock.items};
  }
 }

 // 4. Direkt portalhopp ('jag', 'bolaget', kontorsnamn eller cirkel)
 const portals = buildDailyDriverPortalStripModel(ctx);
 const directPortal = portals.find(p => {
  if (qf === 'jag' && p.entityKey === 'person:me') return true;
  if (qf === 'bolaget' && p.entityKey === 'place:company') return true;
  return fold(p.title) === qf;
 });
 if (directPortal) {
  return {kind: 'entity_portal', ...directPortal};
 }
 return null;
}

const PORTAL_ICON = {person: '👤', place: '🏢', circle: '◎', event: '📅'};

/**
 * Bygger 1-klicks entitetsportaler med ikoner och ton för Daily-Driver-startvyn.
 * @param {import('../core/entityLens.mjs').EntityLensContext} [ctx]
 */
export function buildDailyDriverPortalStripModel(ctx = {}) {
 return buildEntityPortals(ctx).map(p => ({
  ...p,
  icon: p.entityKey === 'place:company' ? '🌐' : PORTAL_ICON[p.kind] || '◈',
  tone: p.entityKey === 'person:me' ? 'self' : p.entityKey === 'place:company' ? 'company' : p.kind
 }));
}

/**
 * Monterar 1-klicks entitetsportaler + eventuellt direktsvar som ren DOM (0 .innerHTML =).
 * @param {HTMLElement | ShadowRoot} mountEl
 * @param {{
 *  context?: import('../core/entityLens.mjs').EntityLensContext,
 *  query?: string,
 *  onSelectEntity?: ((entityKey: string) => void) | null,
 *  onOpenDeepLink?: ((deepLink: unknown, answer: Record<string, unknown>) => void) | null,
 *  onCopy?: ((answer: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export function mountEntityPortalStrip(mountEl, opts = {}) {
 if (!mountEl) return {render: () => null, destroy: () => {}};
 const doc = mountEl.ownerDocument || (typeof document !== 'undefined' ? document : null);
 if (!doc || typeof doc.createElement !== 'function') return {render: () => null, destroy: () => {}};

 let state = {context: opts.context || {}, query: String(opts.query || '')};

 const render = () => {
  const portals = buildDailyDriverPortalStripModel(state.context);
  const answer = state.query.trim() ? resolveEntityDirectAnswer(state.query, state.context) : null;
  const wrap = el(doc, 'section', {class: 'ev-daily-driver', 'data-ev-portal-strip': '1'});

  const portalRow = el(
   doc,
   'div',
   {class: 'ev-portal-row', role: 'navigation', 'aria-label': 'Snabbportaler'},
   portals.map(p =>
    el(doc, 'button', {
     type: 'button',
     class: `ev-btn ev-portal-btn is-${p.tone}`,
     'data-ev-portal': p.entityKey,
     text: `${p.icon} ${p.title}`
    })
   )
  );
  wrap.append(portalRow);

  if (answer) {
   const da = el(doc, 'article', {class: 'ev-block ev-direct-answer', 'data-ev-direct-answer': answer.kind});
   if (answer.kind === 'quick_fact') {
    const copyBtn = el(doc, 'button', {type: 'button', class: 'ev-btn', 'data-ev-da-copy': String(answer.value), text: 'Kopiera'});
    copyBtn.addEventListener?.('click', () => {
     void globalThis.navigator?.clipboard?.writeText?.(String(answer.value));
     copyBtn.textContent = 'Kopierad ✓';
     opts.onCopy?.(answer);
    });
    da.append(
     el(doc, 'div', {class: 'ev-item-row'}, [
      el(doc, 'strong', {text: `${String(answer.placeTitle)} · ${String(answer.label)}`}),
      el(doc, 'span', {class: 'ev-fact-val', text: String(answer.value)}),
      copyBtn
     ])
    );
   } else {
    const acts = [];
    if (answer.deepLink) {
     const dl = /** @type {{tool?: string, cellKey?: string}} */ (answer.deepLink);
     const btnLabel = dl.tool === 'ark' && dl.cellKey ? `Öppna i Ark (${dl.cellKey}) ↗` : 'Öppna källa ↗';
     const dlBtn = el(doc, 'button', {type: 'button', class: 'ev-btn', 'data-ev-da-deeplink': '1', text: btnLabel});
     dlBtn.addEventListener?.('click', () => opts.onOpenDeepLink?.(dl, answer));
     acts.push(dlBtn);
    }
    if (answer.entityKey) {
     const entBtn = el(doc, 'button', {type: 'button', class: 'ev-btn', 'data-ev-portal': String(answer.entityKey), text: 'Öppna vy →'});
     acts.push(entBtn);
    }
    da.append(
     el(doc, 'strong', {text: String(answer.title || '')}),
     el(doc, 'p', {class: 'ev-sub', text: String(answer.summary || answer.subtitle || '')}),
     ...acts
    );
   }
   wrap.append(da);
  }

  mountEl.replaceChildren(wrap);
  return {portals, answer};
 };

 const onClick = ev => {
  const btn = ev.target?.closest?.('[data-ev-portal]') || (ev.target?.getAttribute?.('data-ev-portal') ? ev.target : null);
  const key = btn?.getAttribute?.('data-ev-portal');
  if (key) opts.onSelectEntity?.(key);
 };

 mountEl.addEventListener?.('click', onClick);
 render();
 return {
  render,
  update(next = {}) {
   if (next.context !== undefined) state = {...state, context: next.context};
   if (next.query !== undefined) state = {...state, query: String(next.query || '')};
   return render();
  },
  destroy() {
   mountEl.removeEventListener?.('click', onClick);
  }
 };
}
