// Pure-DOM rich comment renderer for itemMetaBar (0 .innerHTML =, < 200 lines).

import {classifyTokenToChip} from './conceptChipsClassify.mjs';
import {CHIP_ICON_BY_KIND} from './conceptChipsRender.mjs';
import {initialsOf} from './conceptChipsTokens.mjs';
import {createIconEl} from './icons.mjs';
import {computeDiceDisplay, rollDiceValues, scanConceptTokens} from './liveWidgets.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SV_MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const D6_PIP_COORDS = {
 1: [[7, 7]],
 2: [
  [4.2, 4.2],
  [9.8, 9.8]
 ],
 3: [
  [4.2, 4.2],
  [7, 7],
  [9.8, 9.8]
 ],
 4: [
  [4.2, 4.2],
  [9.8, 4.2],
  [4.2, 9.8],
  [9.8, 9.8]
 ],
 5: [
  [4.2, 4.2],
  [9.8, 4.2],
  [7, 7],
  [4.2, 9.8],
  [9.8, 9.8]
 ],
 6: [
  [4.4, 3.8],
  [4.4, 7],
  [4.4, 10.2],
  [9.6, 3.8],
  [9.6, 7],
  [9.6, 10.2]
 ]
};

const pad2 = n => String(n).padStart(2, '0');

function appendTextSlice(doc, container, text) {
 if (!text) return;
 if (typeof doc.createTextNode === 'function') {
  container.append(doc.createTextNode(text));
  return;
 }
 const span = doc.createElement('span');
 span.textContent = text;
 container.append(span);
}

/**
 * Formats a comment timestamp into concise local Swedish time (`HH:MM` today, else `d mmm HH:MM`) plus full ISO-like tooltip.
 * @param {number | string | null | undefined} at
 * @param {number} [now]
 * @returns {{ short: string, full: string }}
 */
export function formatCommentTimestamp(at, now = Date.now()) {
 const ts = Number(at);
 if (!Number.isFinite(ts) || ts <= 0) return {short: '', full: ''};
 const d = new Date(ts);
 const cur = new Date(now);
 const hhmm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
 const datePart = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
 const full = `${datePart} ${hhmm}:${pad2(d.getSeconds())}`;
 const sameDay = d.getFullYear() === cur.getFullYear() && d.getMonth() === cur.getMonth() && d.getDate() === cur.getDate();
 const short = sameDay ? hhmm : `${d.getDate()} ${SV_MONTHS[d.getMonth()] || ''} ${hhmm}`;
 return {short, full};
}

/**
 * Creates a pure-DOM `<svg>` dice face (with zero `.innerHTML =`). Returns null in non-SVG mock DOMs.
 * @param {Document} doc
 * @param {number | null | undefined} value
 * @param {number} [sides]
 * @returns {SVGSVGElement | null}
 */
export function createDiceFaceSvgEl(doc, value, sides = 6) {
 if (!doc || typeof doc.createElementNS !== 'function') return null;
 const val = Number(value);
 const hasVal = Number.isFinite(val) && val > 0;
 const s = Math.max(2, Math.floor(Number(sides) || 6));
 const svg = doc.createElementNS(SVG_NS, 'svg');
 svg.setAttribute('class', 'c-dice-svg');
 svg.setAttribute('viewBox', '0 0 14 14');
 svg.setAttribute('width', '14');
 svg.setAttribute('height', '14');
 svg.setAttribute('aria-hidden', 'true');
 const rect = doc.createElementNS(SVG_NS, 'rect');
 rect.setAttribute('x', '1');
 rect.setAttribute('y', '1');
 rect.setAttribute('width', '12');
 rect.setAttribute('height', '12');
 rect.setAttribute('rx', '2.6');
 rect.setAttribute('fill', 'none');
 rect.setAttribute('stroke', 'currentColor');
 rect.setAttribute('stroke-width', '1.35');
 svg.append(rect);
 if (s === 6 && hasVal && val >= 1 && val <= 6) {
  for (const [cx, cy] of D6_PIP_COORDS[val] || []) {
   const c = doc.createElementNS(SVG_NS, 'circle');
   c.setAttribute('cx', String(cx));
   c.setAttribute('cy', String(cy));
   c.setAttribute('r', '1.25');
   c.setAttribute('fill', 'currentColor');
   svg.append(c);
  }
  return svg;
 }
 const txt = doc.createElementNS(SVG_NS, 'text');
 const label = hasVal ? String(val) : '?';
 txt.setAttribute('x', '7');
 txt.setAttribute('y', '9.6');
 txt.setAttribute('text-anchor', 'middle');
 txt.setAttribute('font-size', label.length >= 3 ? '5.2' : label.length === 2 ? '6.4' : '7.4');
 txt.setAttribute('font-weight', '700');
 txt.setAttribute('fill', 'currentColor');
 txt.setAttribute('font-family', 'inherit');
 txt.textContent = label;
 svg.append(txt);
 return svg;
}

function buildDiceCommentChip(doc, chip, occ, opts) {
 const span = doc.createElement('span');
 span.className = `c-chip c-chip-dice${chip.rolled ? ' is-rolled' : ''}`;
 span.setAttribute('tabindex', '0');
 span.dataset.chipKind = 'dice';
 span.dataset.chipRaw = chip.raw;
 span.dataset.chipPlain = chip.plain || chip.display;
 span.dataset.chipOcc = String(occ);
 if (chip.id) span.dataset.widgetId = chip.id;
 if (chip.spec) span.dataset.diceSpec = chip.spec;

 const btn = doc.createElement('button');
 btn.type = 'button';
 btn.className = 'c-dice-btn';
 btn.dataset.diceRoll = '1';
 btn.dataset.diceFace = String(chip.faceKey || '');
 btn.setAttribute('aria-label', `Slå tärning (${chip.spec || 'd6'})`);
 btn.title = `Klicka för att slå ${chip.spec || 'd6'}`;
 const faceVal = chip.rolled && chip.rolls?.length === 1 ? chip.rolls[0] : chip.total;
 const svg = createDiceFaceSvgEl(doc, faceVal, chip.sides);
 if (svg) btn.append(svg);
 else btn.textContent = '🎲';

 const lbl = doc.createElement('span');
 lbl.className = 'c-chip-lbl';
 lbl.textContent = chip.display;

 btn.addEventListener('pointerdown', e => {
  e.preventDefault?.();
  e.stopPropagation?.();
 });
 btn.addEventListener('click', e => {
  e.preventDefault?.();
  e.stopPropagation?.();
  span.classList?.remove?.('is-rolling');
  span.classList?.add?.('is-rolling');
  setTimeout(() => span.classList?.remove?.('is-rolling'), 240)?.unref?.();
  const payload = {kind: 'dice', action: 'roll', id: chip.id, count: chip.count, sides: chip.sides, raw: chip.raw, chipEl: span};
  const hostResult = typeof opts?.onWidgetAction === 'function' ? opts.onWidgetAction(payload) : null;
  if (!opts?.onWidgetAction && opts?.localDiceMap) {
   const rolled = rollDiceValues({count: chip.count, sides: chip.sides});
   const prev = opts.localDiceMap.get(chip.id);
   const nextState = {rolls: rolled.rolls, total: rolled.total, rollCount: (Number(prev?.rollCount) || 0) + 1};
   opts.localDiceMap.set(chip.id, nextState);
   const nextDisp = computeDiceDisplay(chip, nextState);
   lbl.textContent = nextDisp.display;
   span.classList?.toggle?.('is-rolled', Boolean(nextDisp.rolled));
   btn.dataset.diceFace = String(nextDisp.faceKey || '');
   const nextFaceVal = nextDisp.rolled && nextDisp.rolls?.length === 1 ? nextDisp.rolls[0] : nextDisp.total;
   const nextSvg = createDiceFaceSvgEl(doc, nextFaceVal, nextDisp.sides);
   if (nextSvg) {
    btn.textContent = '';
    btn.append(nextSvg);
   }
  }
  const finish = () => opts?.onDiceRolled?.();
  if (hostResult && typeof hostResult === 'object' && 'then' in hostResult && typeof hostResult.then === 'function') {
   hostResult.then(finish).catch(() => {});
  } else {
   finish();
  }
 });

 span.append(btn, lbl);
 return span;
}

function buildGenericCommentChip(doc, chip, occ) {
 const span = doc.createElement('span');
 span.className = ['c-chip', `c-chip-${chip.kind}`, chip.compact ? 'c-chip-compact' : '', chip.done ? 'is-done' : '', chip.running ? 'is-running' : '']
  .filter(Boolean)
  .join(' ');
 span.setAttribute('tabindex', '0');
 span.dataset.chipKind = chip.kind;
 span.dataset.chipRaw = chip.raw;
 span.dataset.chipPlain = chip.plain || chip.display;
 span.dataset.chipOcc = String(occ);
 if (chip.kind === 'stream' && chip.status) span.dataset.streamStatus = chip.status;
 if (chip.kind === 'stream' && chip.streamId) span.dataset.streamId = chip.streamId;

 if (chip.kind === 'person') {
  const av = doc.createElement('span');
  av.className = 'c-chip-av';
  av.setAttribute('aria-hidden', 'true');
  av.textContent = initialsOf(chip.meta?.displayName || chip.plain || chip.display);
  span.append(av);
 } else if (chip.kind === 'stream') {
  const dot = doc.createElement('span');
  dot.className = 'c-chip-dot';
  dot.setAttribute('aria-hidden', 'true');
  span.append(dot);
 } else {
  const ico = doc.createElement('span');
  ico.className = 'c-chip-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = CHIP_ICON_BY_KIND[chip.kind] || '⚡';
  span.append(ico);
 }
 const lbl = doc.createElement('span');
 lbl.className = 'c-chip-lbl';
 lbl.textContent = chip.display;
 span.append(lbl);
 return span;
}

/**
 * @typedef {{
 *  catalog?: import('./conceptChipsTokens.mjs').ChipCatalog | null,
 *  getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *  getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *  widgetScope?: string,
 *  onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null,
 *  localDiceMap?: Map<string, Record<string, unknown>> | null,
 *  onDiceRolled?: (() => void) | null
 * }} RichCommentRenderOpts
 */

/**
 * Renders comment text into safe DOM nodes with rich Concept chips (`@mentions`, `{{dice}}`, `{{2d6}}`, etc.).
 * @param {Document} doc
 * @param {Element} container
 * @param {string} rawText
 * @param {RichCommentRenderOpts} [opts]
 */
export function appendRichCommentNodes(doc, container, rawText, opts = {}) {
 const str = String(rawText ?? '');
 if (!str) return;
 const mergedGetWidgetState = id => opts?.getWidgetState?.(id) ?? opts?.localDiceMap?.get?.(id) ?? null;
 let lastIdx = 0;
 const occMap = new Map();
 for (const tok of scanConceptTokens(str)) {
  if (tok.start > lastIdx) appendTextSlice(doc, container, str.slice(lastIdx, tok.start));
  const chip = classifyTokenToChip(tok.raw, {
   catalog: opts?.catalog || null,
   getWidgetState: mergedGetWidgetState,
   getRoomTimer: opts?.getRoomTimer || null,
   getRoomContext: opts?.getRoomContext || null,
   widgetScope: opts?.widgetScope || ''
  });
  if (chip) {
   const occ = occMap.get(tok.raw) || 0;
   occMap.set(tok.raw, occ + 1);
   container.append(chip.kind === 'dice' ? buildDiceCommentChip(doc, chip, occ, opts) : buildGenericCommentChip(doc, chip, occ));
  } else {
   appendTextSlice(doc, container, tok.raw);
  }
  lastIdx = tok.end;
 }
 if (lastIdx < str.length) appendTextSlice(doc, container, str.slice(lastIdx));
}

export function appendMetaIcon(doc, parent, iconName, fallbackText, size = 12) {
 const svg = createIconEl(iconName, {size, doc});
 if (svg) parent.append(svg);
 else if (fallbackText) {
  const s = doc.createElement('span');
  s.textContent = fallbackText;
  parent.append(s);
 }
}

export function formatMetaTargetTitle(targetId) {
 const tid = String(targetId || '');
 if (tid.startsWith('cell:')) return `Cell ${tid.slice(5)} · Reaktioner`;
 if (tid.startsWith('row:')) {
  const n = Number(tid.slice(4));
  return Number.isFinite(n) ? `Rad ${n + 1} · Reaktioner` : 'Rad · Reaktioner';
 }
 return 'Reaktioner & anteckning';
}

export function isFloatingPickerOrCard(node) {
 return Boolean(
  node?.classList?.contains?.('suite-ref-popover') ||
   node?.classList?.contains?.('c-hover-card') ||
   node?.classList?.contains?.('epc-card') ||
   node?.closest?.('.suite-ref-popover, .c-hover-card, .epc-card')
 );
}

/**
 * Builds the comments list + composer section for `openItemMetaPopover` without `.innerHTML =`.
 * @param {Document} doc
 * @param {{
 *  comments?: Array<import('../types/core.d.mts').ItemMetaComment>,
 *  targetId?: string,
 *  actorId?: string,
 *  actorRole?: string,
 *  readOnly?: boolean,
 *  draftText?: string,
 *  localDiceMap?: Map<string, Record<string, unknown>>,
 *  opts?: {
 *   getCatalog?: (() => import('./conceptChipsTokens.mjs').ChipCatalog) | null,
 *   getWidgetState?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *   getRoomTimer?: ((id: string, now?: number) => Record<string, unknown> | null) | null,
 *   getRoomContext?: (() => Record<string, unknown>) | Record<string, unknown> | null,
 *   onWidgetAction?: ((act: Record<string, unknown>) => unknown) | null
 *  },
 *  runOp: (op: Record<string, unknown>) => Promise<void>,
 *  onRerender: () => void
 * }} ctx
 */
export function buildMetaCommentsSection(doc, ctx) {
 const {comments = [], targetId = '', actorId = 'anon', actorRole = 'member', readOnly = false, draftText = '', localDiceMap, opts, runOp, onRerender} = ctx;
 const sec = doc.createElement('div');
 sec.className = 'c-meta-sec';
 const lbl = doc.createElement('div');
 lbl.className = 'c-meta-lbl';
 lbl.textContent = `Kommentarer (${comments.length})`;
 sec.append(lbl);

 if (comments.length > 0) {
  const listEl = doc.createElement('div');
  listEl.className = 'c-meta-cmt-list';
  for (const c of comments) {
   const row = doc.createElement('div');
   row.className = 'c-meta-cmt-row';
   row.dataset.widgetScope = `cmt:${targetId || 'item'}:${c.id}`;
   const metaLine = doc.createElement('div');
   metaLine.className = 'c-meta-cmt-meta';
   const author = doc.createElement('strong');
   author.textContent = c.byName || c.by || 'Deltagare';
   metaLine.append(author);
   const ts = formatCommentTimestamp(c.at);
   if (ts.short) {
    const timeEl = doc.createElement('time');
    timeEl.className = 'c-meta-cmt-time';
    timeEl.textContent = ts.short;
    timeEl.title = ts.full;
    if (c.at) timeEl.setAttribute('datetime', new Date(Number(c.at)).toISOString());
    metaLine.append(timeEl);
   }
   if (!readOnly && (c.by === actorId || (actorRole === 'admin' && c.visibility !== 'private'))) {
    const del = doc.createElement('button');
    del.type = 'button';
    del.className = 'c-meta-cmt-del';
    del.setAttribute('data-pop-del-comment', String(c.id));
    del.title = 'Ta bort kommentar';
    appendMetaIcon(doc, del, 'trash', '×', 11);
    del.addEventListener('click', () => void runOp({type: 'meta:deleteComment', commentId: c.id}));
    metaLine.append(del);
   }
   const textEl = doc.createElement('div');
   textEl.className = 'c-meta-cmt-text';
   appendRichCommentNodes(doc, textEl, c.text, {
    catalog: opts?.getCatalog?.() || null,
    getWidgetState: opts?.getWidgetState || null,
    getRoomTimer: opts?.getRoomTimer || null,
    getRoomContext: opts?.getRoomContext || null,
    widgetScope: row.dataset.widgetScope,
    onWidgetAction: opts?.onWidgetAction || null,
    localDiceMap,
    onDiceRolled: onRerender
   });
   row.append(metaLine, textEl);
   listEl.append(row);
  }
  sec.append(listEl);
 }

 if (!readOnly) {
  const form = doc.createElement('form');
  form.className = 'c-meta-cmt-form';
  const input = doc.createElement('input');
  input.className = 'c-meta-cmt-input';
  input.type = 'text';
  input.placeholder = 'Kommentera… (@person, {{2d6}})';
  input.maxLength = 1000;
  if (draftText) input.value = draftText;
  const sendBtn = doc.createElement('button');
  sendBtn.type = 'submit';
  sendBtn.className = 'c-meta-btn primary';
  sendBtn.textContent = 'Skicka';
  form.append(input, sendBtn);
  form.addEventListener('submit', e => {
   e.preventDefault();
   const text = input.value.trim();
   if (!text) return;
   input.value = '';
   void runOp({type: 'meta:addComment', text});
  });
  sec.append(form);
 }
 return sec;
}
