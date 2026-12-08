// Rendering av Concept-chips till säker HTML / DOM-element samt serialisering och konvertering till vanlig text.

import {applyInlineMarkdownHtml} from './textFormat.mjs';
import {escHtml} from './tokens.mjs';
import {initialsOf} from './conceptChipsTokens.mjs';
import {classifyTokenToChip} from './conceptChipsClassify.mjs';
import {WORKFLOW_CHIP_ICONS, scanConceptTokens} from './liveWidgets.mjs';

/** @typedef {import('./conceptChipsTokens.mjs').ConceptChip} ConceptChip */

export const CHIP_ICON_BY_KIND = {
 ...WORKFLOW_CHIP_ICONS,
 link: '↗',
 clock: '🕒',
 stream: '◉',
 msg: '✉',
 timer: '⏱',
 status: '●',
 poll: '📊',
 countdown: '⏳',
 pick: '🎲',
 online: '👥',
 progress: '✅',
 qr: '▣',
 dice: '🎲',
 slider: '🎚',
 chart: '📊'
};

export function renderChipSpanHtml(chip, occ = 0) {
 if (!chip) return '';
 const iconHtml =
  chip.kind === 'person'
   ? chip.hideAvatar && !chip.compact
    ? ''
    : `<span class="c-chip-av" aria-hidden="true">${escHtml(initialsOf(chip.meta?.displayName || chip.plain || chip.display))}</span>`
   : chip.kind === 'img' && chip.url
     ? `<img class="c-chip-thumb" src="${escHtml(chip.url)}" alt="">`
     : chip.kind === 'stream'
       ? '<span class="c-chip-dot" aria-hidden="true"></span>'
       : chip.kind === 'dice' && chip.faceSvg
         ? `<button type="button" class="c-dice-btn" data-dice-roll="1" data-dice-face="${escHtml(chip.faceKey || '')}" aria-label="Slå tärning (${escHtml(chip.spec || 'd6')})" title="Klicka för att slå ${escHtml(chip.spec || 'd6')}">${chip.faceSvg}</button>`
         : `<span class="c-chip-ico" aria-hidden="true">${CHIP_ICON_BY_KIND[chip.kind] || '⚡'}</span>`;

 const cls = [
  'c-chip',
  `c-chip-${escHtml(chip.kind)}`,
  chip.compact ? 'c-chip-compact' : '',
  chip.kind === 'person' && chip.hideAvatar && !chip.compact ? 'c-chip-no-av' : '',
  chip.done ? 'is-done' : '',
  chip.running ? 'is-running' : '',
  chip.dirty ? 'is-sandbox-dirty' : '',
  chip.kind === 'dice' && chip.rolled ? 'is-rolled' : ''
 ]
  .filter(Boolean)
  .join(' ');
 const extraAttrs = [
  chip.compact && chip.plain ? `title="${escHtml(chip.plain)}" aria-label="${escHtml(chip.plain)}"` : '',
  chip.kind === 'stream' && chip.status ? `data-stream-status="${escHtml(chip.status)}"` : '',
  chip.kind === 'stream' && chip.streamId ? `data-stream-id="${escHtml(chip.streamId)}"` : '',
  chip.liveClock ? `data-live-clock="${escHtml(chip.liveClock)}"` : '',
  chip.liveKey ? `data-live-key="${escHtml(chip.liveKey)}"` : '',
  chip.liveTimer ? `data-live-timer="${escHtml(chip.liveTimer)}"` : '',
  chip.kind === 'timer' && chip.spec ? `data-timer-spec="${escHtml(chip.spec)}"` : '',
  chip.liveCountdown ? `data-live-countdown="${escHtml(chip.liveCountdown)}"` : '',
  chip.kind === 'countdown' && chip.spec ? `data-countdown-spec="${escHtml(chip.spec)}"` : '',
  chip.kind === 'status' && chip.statusKey ? `data-status="${escHtml(chip.statusKey)}"` : '',
  (chip.kind === 'stopwatch' || chip.kind === 'pomodoro') && chip.id
   ? `data-live-workflow-clock="${escHtml(chip.kind)}" data-widget-id="${escHtml(chip.id)}"`
   : '',
  chip.kind === 'dice' && chip.id ? `data-widget-id="${escHtml(chip.id)}"` : '',
  chip.kind === 'dice' && chip.spec ? `data-dice-spec="${escHtml(chip.spec)}"` : '',
  chip.isArkNumeric ? 'data-lp-ark-num="1"' : '',
  chip.kind === 'slider' && chip.target
   ? `data-lp-target="${escHtml(chip.target)}" data-lp-min="${chip.min ?? 0}" data-lp-max="${chip.max ?? 100}" data-lp-step="${chip.step ?? 1}" data-lp-val="${chip.value ?? 0}"`
   : '',
  chip.kind === 'chart' && chip.target ? `data-lp-chart="${escHtml(chip.target)}" data-lp-chart-type="${escHtml(chip.chartType || 'bar')}"` : ''
 ]
  .filter(Boolean)
  .join(' ');

 const lblHtml =
  chip.kind === 'poll' && Array.isArray(chip.options)
   ? `<span class="c-chip-lbl">${chip.options
      .map(
       (opt, idx) =>
        `<button type="button" class="c-poll-opt${chip.myVote === idx ? ' is-voted' : ''}" data-poll-opt="${idx}" aria-pressed="${chip.myVote === idx ? 'true' : 'false'}">${escHtml(opt)} <span class="c-poll-cnt">${chip.counts?.[idx] ?? 0}</span></button>`
      )
      .join('')}</span>`
   : chip.kind === 'slider'
     ? `<span class="c-chip-lbl">${escHtml(chip.display)}</span><input class="n-lp-range" type="range" min="${chip.min ?? 0}" max="${chip.max ?? 100}" step="${chip.step ?? 1}" value="${chip.value ?? 0}" aria-label="${escHtml(chip.label || 'Justera värde')}" data-lp-slider="1">`
     : chip.kind === 'chart'
       ? `<span class="c-chip-lbl">${escHtml(chip.display)}</span><span class="n-lp-chart-canvas" data-lp-chart-canvas="1"></span>`
       : `<span class="c-chip-lbl">${escHtml(chip.display)}</span>`;

 return `<span class="${cls}" contenteditable="false" tabindex="0" data-chip-kind="${escHtml(chip.kind)}" data-chip-raw="${escHtml(chip.raw)}" data-chip-plain="${escHtml(chip.plain)}" data-chip-occ="${Number(occ) || 0}"${extraAttrs ? ` ${extraAttrs}` : ''}>${iconHtml}${lblHtml}</span>`;
}

/**
 * Renders raw Concept text (with [[ref:...]], [[link:...]], {{...}}, @konst.*, [[img:...]], @hh:mm och live-widgets) as safe rich HTML
 * with sleek non-editable Concept chips inside text/edit surfaces.
 */
export function renderRichConceptHtml(
 rawText,
 {
  resolveToken = null,
  graphResolved = null,
  catalog = null,
  allowUnmatchedMention = false,
  getWidgetState = null,
  getRoomTimer = null,
  getRoomContext = null,
  widgetScope = '',
  now = Date.now(),
  preserveContextTokens = false
 } = {}
) {
 const str = String(rawText ?? '');
 if (!str) return '';

 let out = '';
 let lastIdx = 0;
 const occMap = new Map();
 for (const tok of scanConceptTokens(str)) {
  const full = tok.raw;
  const idx = tok.start;
  if (idx > lastIdx) {
   out += applyInlineMarkdownHtml(escHtml(str.slice(lastIdx, idx)));
  }
  const chip = classifyTokenToChip(full, {
   resolveToken,
   graphResolved,
   catalog,
   allowUnmatchedMention,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   widgetScope,
   now,
   preserveContextTokens
  });
  if (chip) {
   const occ = occMap.get(chip.raw) || 0;
   occMap.set(chip.raw, occ + 1);
   out += renderChipSpanHtml(chip, occ);
  } else {
   const fallback = full.startsWith('{{') && full.endsWith('}}') && typeof resolveToken === 'function' ? resolveToken(full) || full : full;
   out += applyInlineMarkdownHtml(escHtml(fallback));
  }
  lastIdx = tok.end;
 }
 if (lastIdx < str.length) {
  out += applyInlineMarkdownHtml(escHtml(str.slice(lastIdx)));
 }
 return out.replace(/\r?\n/g, '<br>');
}

/** Skapar ett levande DOM-chip (`<span class="c-chip ...">`) för omedelbar infogning i contenteditable. */
export function createChipElement(item, displayText, rawToken, opts = {}) {
 /** @type {ConceptChip} */
 const chip = classifyTokenToChip(rawToken, opts) || {
  kind:
   item?.kind === 'room-link'
    ? 'link'
    : item?.kind === 'clock'
      ? 'clock'
      : item?.kind === 'stream'
        ? 'stream'
        : item?.kind === 'const' || item?.kind === 'ark-range' || item?.kind === 'formula' || item?.kind === 'deck-token'
          ? 'data'
          : 'person',
  raw: rawToken,
  streamId: item?.streamId || item?.id || '',
  status: item?.status || 'fresh',
  display: displayText || item?.label || rawToken,
  plain: String(displayText || item?.displayName || item?.title || rawToken).replace(/^@+/, ''),
  meta: item || null
 };
 if (displayText) chip.display = displayText;

 const span = document.createElement('span');
 span.className = [
  'c-chip',
  `c-chip-${chip.kind}`,
  chip.compact ? 'c-chip-compact' : '',
  chip.kind === 'person' && chip.hideAvatar && !chip.compact ? 'c-chip-no-av' : '',
  chip.done ? 'is-done' : '',
  chip.running ? 'is-running' : ''
 ]
  .filter(Boolean)
  .join(' ');
 span.setAttribute('contenteditable', 'false');
 span.setAttribute('tabindex', '0');
 span.dataset.chipKind = chip.kind;
 span.dataset.chipRaw = rawToken;
 span.dataset.chipPlain = chip.plain || chip.display;
 if (chip.kind === 'stream' && chip.status) span.dataset.streamStatus = chip.status;
 if (chip.kind === 'stream' && chip.streamId) span.dataset.streamId = chip.streamId;
 if (chip.liveClock) span.dataset.liveClock = chip.liveClock;
 if (chip.liveKey) span.dataset.liveKey = chip.liveKey;
 if (chip.liveTimer) span.dataset.liveTimer = chip.liveTimer;
 if (chip.kind === 'timer' && chip.spec) span.dataset.timerSpec = chip.spec;
 if (chip.liveCountdown) span.dataset.liveCountdown = chip.liveCountdown;
 if (chip.kind === 'countdown' && chip.spec) span.dataset.countdownSpec = chip.spec;
 if (chip.kind === 'status' && chip.statusKey) span.dataset.status = chip.statusKey;
 if (chip.compact && chip.plain) {
  span.setAttribute('title', chip.plain);
  span.setAttribute('aria-label', chip.plain);
 }

 if (chip.kind === 'person') {
  if (!chip.hideAvatar || chip.compact) {
   const av = document.createElement('span');
   av.className = 'c-chip-av';
   av.setAttribute('aria-hidden', 'true');
   av.textContent = initialsOf(item?.displayName || chip.plain || chip.display);
   span.appendChild(av);
  }
 } else if (chip.kind === 'stream') {
  const dot = document.createElement('span');
  dot.className = 'c-chip-dot';
  dot.setAttribute('aria-hidden', 'true');
  span.appendChild(dot);
 } else {
  const ico = document.createElement('span');
  ico.className = 'c-chip-ico';
  ico.setAttribute('aria-hidden', 'true');
  ico.textContent = CHIP_ICON_BY_KIND[chip.kind] || '⚡';
  span.appendChild(ico);
 }

 const lbl = document.createElement('span');
 lbl.className = 'c-chip-lbl';
 if (chip.kind === 'poll' && Array.isArray(chip.options) && typeof document?.createElement === 'function') {
  chip.options.forEach((opt, idx) => {
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = `c-poll-opt${chip.myVote === idx ? ' is-voted' : ''}`;
   btn.dataset.pollOpt = String(idx);
   btn.setAttribute('aria-pressed', chip.myVote === idx ? 'true' : 'false');
   btn.textContent = `${opt} `;
   const cnt = document.createElement('span');
   cnt.className = 'c-poll-cnt';
   cnt.textContent = String(chip.counts?.[idx] ?? 0);
   btn.appendChild(cnt);
   lbl.appendChild(btn);
  });
 } else {
  lbl.textContent = chip.display;
 }
 span.appendChild(lbl);
 return span;
}

/**
 * Walks a rich contenteditable DOM subtree and serializes `.c-chip` pills back into canonical raw tokens.
 */
export function serializeRichEditable(rootEl) {
 if (!rootEl) return '';
 const walk = node => {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent || '';
  if (node.nodeType !== 1) return '';
  const el = node;
  if (el.classList?.contains('c-chip') || el.dataset?.chipRaw) {
   return el.dataset.chipRaw || el.textContent || '';
  }
  const tag = String(el.tagName || '').toUpperCase();
  if (tag === 'BR') return '\n';
  let inner = '';
  for (const child of el.childNodes || []) {
   inner += walk(child);
  }
  if ((tag === 'B' || tag === 'STRONG') && inner) return `**${inner}**`;
  if ((tag === 'I' || tag === 'EM') && inner) return `*${inner}*`;
  if (tag === 'U' && inner) return `__${inner}__`;
  if ((tag === 'S' || tag === 'DEL' || tag === 'STRIKE') && inner) return `~~${inner}~~`;
  if ((tag === 'DIV' || tag === 'P') && el.previousSibling) {
   return inner.startsWith('\n') ? inner : `\n${inner}`;
  }
  return inner;
 };
 return walk(rootEl).replace(/\u00a0/g, ' ');
}

export function convertTokenToPlainText(rawText, rawToken, plainText, occurrence = 0) {
 const src = String(rawText ?? '');
 const tok = String(rawToken ?? '');
 if (!tok) return src;
 const targetOcc = Math.max(0, Math.floor(Number(occurrence) || 0));
 const firstIdx = src.indexOf(tok);
 if (firstIdx < 0) return src;
 let matchIdx = firstIdx;
 if (targetOcc > 0) {
  let cursor = firstIdx;
  let found = true;
  for (let i = 1; i <= targetOcc; i++) {
   const nextIdx = src.indexOf(tok, cursor + tok.length);
   if (nextIdx < 0) {
    found = false;
    break;
   }
   cursor = nextIdx;
  }
  if (found) matchIdx = cursor;
 }
 const replacement = String(plainText ?? tok);
 return `${src.slice(0, matchIdx)}${replacement}${src.slice(matchIdx + tok.length)}`;
}

/** Konverterar alla [[ref:...]], [[link:...]], [[img:...]], [[timer/status/poll/countdown/pick/progress/qr:...]] och [@namn]-koder i en text till läsbar vanlig text. */
export function convertBracketTokensToReadable(
 rawText,
 {catalog = null, resolveToken = null, graphResolved = null, getWidgetState = null, getRoomTimer = null, getRoomContext = null, now = Date.now()} = {}
) {
 const str = String(rawText ?? '');
 if (!str) return '';
 const bracketRe =
  /\[\[ref:(?:entra|konst|const|ark|stream|msg):[^\]]+\]\](?:\.[A-Za-zÅÄÖåäö0-9_.-]+)?|\[\[link:[^:\]]+:[^\]]+\]\]|\[\[img:[^\]]+\]\]|\[\[(?:timer|status|poll|countdown|pick|progress|qr):[^\]]+\]\]|\[@[A-Za-zÅÄÖåäö_][A-Za-z0-9ÅÄÖåäö_.-]*\]/gi;
 return str.replace(bracketRe, full => {
  const chip = classifyTokenToChip(full, {
   catalog,
   resolveToken,
   graphResolved,
   getWidgetState,
   getRoomTimer,
   getRoomContext,
   now,
   allowUnmatchedMention: true
  });
  return chip?.plain || chip?.display || full;
 });
}
