// Delad Apple-stilren @-, {{…}}-, /link-, /data-, /sum- & /img-referensväljare för alla Concept-editorer.
// Visas enbart vid aktiv trigger — noll brus i viloläge. Infogar levande Concept-chips i contenteditable.

import {classifyTokenToChip, createChipElement, evaluateSyncChipExpression, resolveClockBuiltinToken} from './conceptChips.mjs';
import {fetchGraphCatalog, fetchMediaCatalog, queryLiveSpaceDocs} from './graphClient.mjs';
import {
 STATUS_STATES,
 WORKFLOW_CHIP_ICONS,
 WORKFLOW_SLASH_MODES,
 buildSlashWidgetCatalog,
 buildWorkflowSlashSuggestions,
 createCountdownToken,
 createQrToken,
 createTimerToken,
 createWidgetId,
 parseCountdownSpec,
 parseDiceToken,
 parseTimerSpec
} from './liveWidgets.mjs';
import {escHtml, resolveElementThemeMode} from './tokens.mjs';
import {handleTopSuiteOverlayEscape, hasOpenSuiteOverlay, isTopSuiteOverlay, pushSuiteOverlay, removeSuiteOverlay} from './toolElementBase.mjs';

const boundRoots = new WeakSet();

const CHROME_IGNORE_SELECTORS = ['.suite-doc-title-input', '.n-search', '.s-title', '[data-slash-search]', '[data-add-tag]', '[data-no-ref-picker]'];

const KIND_BADGES = {
 'entra-person': '👤',
 'entra-org': '🏢',
 const: '⚡',
 stream: '◉',
 msg: '✉',
 clock: '🕒',
 'ark-range': '⊞',
 'room-link': '↗',
 formula: '∑',
 'media-image': '🖼',
 'action-finder': '✦',
 'action-open-data': '📊',
 'action-open-media': '🗂',
 'action-open-messages': '✉️',
 'action-upload-image': '📤',
 'deck-token': '⚡',
 'slash-action': '⌘',
 'widget-timer': '⏱',
 'widget-status': '●',
 'widget-poll': '📊',
 'widget-countdown': '⏳',
 'widget-pick': '🎲',
 'widget-progress': '✅',
 'widget-online': '👥',
 'widget-qr': '▣',
 ...Object.fromEntries(Object.entries(WORKFLOW_CHIP_ICONS).map(([k, v]) => [`widget-${k}`, v])),
 'widget-signera': '✍',
 'widget-dice': '🎲'
};

const QUICK_CLOCK_SPECS = [
 {token: '@hh:mm', key: 'hhmm', desc: 'Klockslag (HH:MM)'},
 {token: '@hh:mm:ss', key: 'hhmmss', desc: 'Klockslag med sekunder (HH:MM:SS)'},
 {token: '@tid', key: 'tid', desc: 'Klockslag (HH:MM)'},
 {token: '@klocka', key: 'klocka', desc: 'Klockslag med sekunder (HH:MM:SS)'},
 {token: '@datum', key: 'datum', desc: 'Dagens datum (YYYY-MM-DD)'},
 {token: '@vecka', key: 'vecka', desc: 'Veckonummer'}
];

function buildQuickClockSuggestions(now = Date.now()) {
 return QUICK_CLOCK_SPECS.map(spec => {
  const resolved = resolveClockBuiltinToken(spec.token, now);
  const val = resolved?.value ? String(resolved.value) : '';
  return {
   kind: 'clock',
   id: `clock:${spec.key}`,
   key: spec.token.slice(1),
   value: val,
   label: spec.token,
   insertText: spec.token,
   formulaToken: spec.token,
   detail: val ? `${val} · ${spec.desc}` : spec.desc
  };
 });
}

function buildQuickWidgetAtSuggestions() {
 return [
  {
   kind: 'widget-timer',
   id: 'widget:timer',
   key: 'timer',
   label: '@timer',
   insertText: '@timer',
   formulaToken: '@timer',
   detail: 'Rummets delade timer'
  },
  {
   kind: 'widget-timer',
   id: 'widget:timer:solo',
   key: 'timer-solo',
   label: '⏱ Timer (5m · fristående)',
   insertText: createTimerToken('5m'),
   createInsertText: () => createTimerToken('5m'),
   detail: 'Egen oberoende timer'
  },
  {
   kind: 'widget-online',
   id: 'widget:online',
   key: 'online',
   label: '@online',
   insertText: '@online',
   formulaToken: '@online',
   detail: 'Antal aktiva i rummet'
  }
 ];
}

const MUSTACHE_DICE_PRESETS = [
 {spec: 'dice', token: 'dice', detail: 'Slå 1d6 tärning', key: 'dice tärning tarning d6'},
 {spec: '2d6', token: '2d6', detail: 'Slå 2×6-sidig tärning', key: '2d6 dice tärning'},
 {spec: 'd20', token: 'd20', detail: 'Slå 20-sidig tärning', key: 'd20 1d20 dice tärning'},
 {spec: 'd100', token: 'd100', detail: 'Slå 100-sidig tärning', key: 'd100 dice tärning procent'}
];

function buildMustacheQuickWidgetSuggestions() {
 return [
  {
   kind: 'widget-timer',
   id: 'w:timer:5m',
   key: 'timer 5m nedräkning',
   label: '{{timer}}',
   formulaToken: 'timer',
   insertText: '{{timer}}',
   detail: 'Nedräkningstimer (5 min)'
  },
  {
   kind: 'widget-timer',
   id: 'w:timer:10m',
   key: 'timer 10m paus',
   label: '{{timer:10m; Paus}}',
   formulaToken: 'timer:10m; Paus',
   insertText: '{{timer:10m; Paus}}',
   detail: '10 min paus-timer'
  },
  {
   kind: 'widget-stopwatch',
   id: 'w:stopwatch',
   key: 'tidtagning stopwatch',
   label: '{{tidtagning}}',
   formulaToken: 'tidtagning',
   insertText: '{{tidtagning}}',
   detail: 'Uppräknande tidtagning'
  },
  {
   kind: 'widget-pomodoro',
   id: 'w:pomodoro',
   key: 'pomodoro fokus',
   label: '{{pomodoro}}',
   formulaToken: 'pomodoro',
   insertText: '{{pomodoro}}',
   detail: 'Fokustimer (25/5 min)'
  }
 ];
}

function makeDiceSuggestionItem(spec, token, detail, key) {
 return {
  kind: 'widget-dice',
  id: `widget:dice:${spec}`,
  key: key || `${spec} dice tärning`,
  label: `{{${token}}}`,
  formulaToken: token,
  insertText: `{{${token}}}`,
  detail
 };
}

function buildMustacheDiceSuggestions(query) {
 const rawQ = String(query || '')
  .trim()
  .toLowerCase();
 const items = [];
 const seen = new Set();
 const addItem = (spec, token, detail, key) => {
  const k = token.toLowerCase();
  if (seen.has(k)) return;
  seen.add(k);
  items.push(makeDiceSuggestionItem(spec, token, detail, key));
 };
 if (rawQ) {
  const parsed = parseDiceToken(`{{${rawQ}}}`);
  if (parsed) {
   const countTxt = parsed.count > 1 ? `${parsed.count}×` : '';
   addItem(parsed.spec, parsed.spec, `Slå ${countTxt}${parsed.sides}-sidig tärning`, `${parsed.spec} ${rawQ} dice tärning`);
  }
  const partialMatch = rawQ.match(/^(\d{0,2})d$/i);
  if (partialMatch) {
   const prefix = partialMatch[1] ? `${Math.max(1, Math.min(12, Number(partialMatch[1])))}` : '';
   for (const sides of [6, 10, 20]) {
    const spec = `${prefix}d${sides}`;
    const countTxt = prefix && Number(prefix) > 1 ? `${prefix}×` : '';
    addItem(spec, spec, `Slå ${countTxt}${sides}-sidig tärning`, `${spec} ${rawQ} dice tärning`);
   }
  }
 }
 for (const p of MUSTACHE_DICE_PRESETS) {
  addItem(p.spec, p.token, p.detail, p.key);
 }
 return items;
}

function buildWidgetSlashSuggestions(mode, rawQuery) {
 const q = String(rawQuery || '').trim();
 const lowQ = q.toLowerCase();

 if (mode === '/timer') {
  /** @type {Array<Record<string, any>>} */
  const items = [];
  if (q) {
   const parsed = parseTimerSpec(q);
   if (parsed) {
    const token = createTimerToken(q);
    items.push({
     kind: 'widget-timer',
     label: `⏱ ${parsed.kind === 'clock' ? parsed.targetHhMm : parsed.specText}${parsed.label ? ` · ${parsed.label}` : ''}`,
     detail: parsed.kind === 'clock' ? 'Timer till klockslag' : 'Nedräkningstimer',
     insertText: token,
     createInsertText: () => createTimerToken(q)
    });
   }
  }
  const presets = [
   {spec: '5m', desc: '5 minuters timer'},
   {spec: '10m Paus', desc: '10 minuters paus'},
   {spec: '15m', desc: '15 minuters timer'},
   {spec: '1h30m', desc: '90 minuters pass'}
  ];
  for (const p of presets) {
   if (!lowQ || p.spec.toLowerCase().includes(lowQ) || p.desc.toLowerCase().includes(lowQ)) {
    items.push({
     kind: 'widget-timer',
     label: `⏱ ${p.spec}`,
     detail: p.desc,
     insertText: createTimerToken(p.spec),
     createInsertText: () => createTimerToken(p.spec)
    });
   }
  }
  if (!lowQ || 'timer'.includes(lowQ) || '@timer'.includes(lowQ)) {
   items.push({
    kind: 'widget-timer',
    label: '@timer · Rummets timer',
    detail: 'Synkad timer',
    insertText: '@timer'
   });
  }
  return items.slice(0, 10);
 }

 if (mode === '/status') {
  return STATUS_STATES.filter(st => !lowQ || st.toLowerCase().includes(lowQ)).map(st => ({
   kind: 'widget-status',
   label: `● ${st}`,
   detail: 'Statusbricka (klickbar)',
   insertText: `[[status:${createWidgetId('st')}|${st}]]`
  }));
 }

 if (mode === '/poll') {
  /** @type {Array<Record<string, any>>} */
  const items = [];
  if (q) {
   let opts = q
    .split('|')
    .map(s => s.trim())
    .filter(Boolean);
   if (opts.length < 2) {
    const multi = q.includes(',') ? q.split(',') : q.split(/\s+/);
    const cleaned = multi.map(s => s.trim()).filter(Boolean);
    if (cleaned.length >= 2) opts = cleaned;
   }
   if (opts.length >= 2) {
    const cleanOpts = opts.map(o => o.replace(/[|\]]/g, '')).filter(Boolean);
    items.push({
     kind: 'widget-poll',
     label: `📊 ${cleanOpts.join(' · ')}`,
     detail: 'Anpassad snabbomröstning',
     insertText: `[[poll:${createWidgetId('pl')}|${cleanOpts.join('|')}]]`
    });
   }
  }
  const presets = [
   {opts: ['👍', '🤔', '✋'], desc: 'Snabb pulsmätning'},
   {opts: ['Ja', 'Nej', 'Kanske'], desc: 'Beslut / ställningstagande'},
   {opts: ['1', '2', '3', '4', '5'], desc: 'Skala 1–5'}
  ];
  for (const p of presets) {
   const joined = p.opts.join(' · ');
   if (!lowQ || joined.toLowerCase().includes(lowQ) || p.desc.toLowerCase().includes(lowQ)) {
    items.push({
     kind: 'widget-poll',
     label: `📊 ${joined}`,
     detail: p.desc,
     insertText: `[[poll:${createWidgetId('pl')}|${p.opts.join('|')}]]`
    });
   }
  }
  return items.slice(0, 8);
 }

 if (mode === '/countdown') {
  /** @type {Array<Record<string, any>>} */
  const items = [];
  if (q) {
   const parsed = parseCountdownSpec(q);
   if (parsed) {
    const tok = createCountdownToken(q);
    if (tok) {
     items.push({
      kind: 'widget-countdown',
      label: `⏳ ${parsed.specText}${parsed.label ? ` · ${parsed.label}` : ''}`,
      detail: 'Live-nedräkning',
      insertText: tok
     });
    }
   }
  }
  const presets = [
   {spec: '17:00 Slut för dagen', desc: 'Nedräkning till kl 17:00'},
   {spec: '2026-12-31 Nyår', desc: 'Nedräkning till datum'}
  ];
  for (const p of presets) {
   if (!lowQ || p.spec.toLowerCase().includes(lowQ) || p.desc.toLowerCase().includes(lowQ)) {
    const tok = createCountdownToken(p.spec);
    if (tok) {
     items.push({
      kind: 'widget-countdown',
      label: `⏳ ${p.spec}`,
      detail: p.desc,
      insertText: tok
     });
    }
   }
  }
  return items.slice(0, 8);
 }

 if (mode === '/slumpa') {
  return [
   {
    kind: 'widget-pick',
    label: '🎲 Slumpa deltagare i rummet',
    detail: 'Välj en slumpmässig deltagare',
    insertText: `[[pick:${createWidgetId('pk')}|room]]`
   },
   {
    kind: 'widget-pick',
    label: '🎲 Slumpa bland aktiva (@online)',
    detail: 'Välj bland aktiva just nu',
    insertText: `[[pick:${createWidgetId('pk')}|online]]`
   }
  ].filter(it => !lowQ || it.label.toLowerCase().includes(lowQ) || it.detail.toLowerCase().includes(lowQ));
 }

 if (mode === '/progress') {
  return [
   {
    kind: 'widget-progress',
    label: '✅ Dokumentprogress (klara/totalt)',
    detail: 'Visar avklarade uppgifter',
    insertText: '[[progress:doc]]'
   }
  ];
 }

 if (mode === '/qr') {
  /** @type {Array<Record<string, any>>} */
  const items = [];
  if (q) {
   const parts = q.split(/\s+/);
   const target = parts[0];
   const lbl = parts.slice(1).join(' ').trim();
   const tok = createQrToken(target, lbl);
   if (tok) {
    items.push({
     kind: 'widget-qr',
     label: `▣ QR: ${lbl || target}`,
     detail: 'Skanningsbar QR-kod',
     insertText: tok
    });
   }
  }
  if (!q) {
   items.push({
    kind: 'widget-qr',
    label: '▣ QR-kod till rummet',
    detail: 'Infoga snyggt QR-kort för att gå med',
    insertText: '[[qr:room|Skanna för att gå med]]'
   });
  }
  return items;
 }

 return [];
}

function hasIgnoredClass(el) {
 const cls = String(el?.className || '');
 return /\b(?:suite-doc-title-input|n-search|s-title)\b/.test(cls);
}

/** Avgör om ett DOM-element ska få automatisk @/{{//link//data//sum//img-autocomplete. */
export function isEligibleRefTarget(el) {
 if (!el || typeof el.tagName !== 'string') return false;
 if (el.disabled || el.readOnly) return false;
 if (el.hasAttribute?.('readonly') || el.hasAttribute?.('disabled') || el.hasAttribute?.('data-no-ref-picker')) return false;
 if (el.dataset?.refPickerBound === '1') return false;
 if (hasIgnoredClass(el)) return false;
 if (typeof el.matches === 'function') {
  for (const sel of CHROME_IGNORE_SELECTORS) {
   if (el.matches(sel)) return false;
  }
 }
 if (el.dataset && ('slashSearch' in el.dataset || 'addTag' in el.dataset || 'noRefPicker' in el.dataset)) {
  return false;
 }
 const tag = el.tagName.toUpperCase();
 if (tag === 'TEXTAREA') return true;
 if (tag === 'INPUT') {
  const type = String(el.type || el.getAttribute?.('type') || '').toLowerCase();
  return type === '' || type === 'text';
 }
 const ceAttr = el.getAttribute?.('contenteditable');
 return Boolean(el.isContentEditable || (ceAttr !== null && ceAttr !== undefined && ceAttr !== 'false'));
}

function isFormTextControl(el) {
 const tag = el?.tagName?.toUpperCase?.() || '';
 return (tag === 'INPUT' || tag === 'TEXTAREA') && 'selectionStart' in el;
}

function getEditableTextContext(el, shadowRoot) {
 const sel = shadowRoot?.getSelection?.() || globalThis.getSelection?.();
 if (sel && sel.rangeCount > 0) {
  const range = sel.getRangeAt(0);
  const sc = range.startContainer;
  if (sc && sc.nodeType === 3 && typeof el.contains === 'function' && el.contains(sc)) {
   const nodeText = String(sc.textContent || '');
   const offset = Math.min(range.startOffset, nodeText.length);
   return {
    before: nodeText.slice(0, offset),
    after: nodeText.slice(offset),
    caret: offset,
    textNode: sc,
    nodeOffset: offset
   };
  }
  if (typeof el.contains === 'function' && el.contains(range.startContainer) && typeof document?.createRange === 'function') {
   try {
    const full = String(el.textContent || '');
    const pre = document.createRange();
    pre.selectNodeContents(el);
    pre.setEnd(range.startContainer, range.startOffset);
    const before = pre.toString();
    return {before, after: full.slice(before.length), caret: before.length, textNode: null, nodeOffset: before.length};
   } catch {
    // Fall tillbaka nedan
   }
  }
 }
 const full = String(el.textContent || '');
 return {before: full, after: '', caret: full.length, textNode: null, nodeOffset: full.length};
}

export function matchTriggerInText(before, after, pos, {enableSlash = false} = {}) {
 const openIdx = before.lastIndexOf('{{');
 const closeIdx = before.lastIndexOf('}}');
 if (openIdx >= 0 && openIdx > closeIdx) {
  const inside = before.slice(openIdx + 2);
  const atInside = inside.match(/(?:^|[\s(+&,-])(@)([^\s{}[\]]*)$/);
  if (atInside) {
   const query = atInside[2] || '';
   const start = pos - 1 - query.length;
   const hasOperatorBefore = /[+&(,]\s*$/.test(inside.slice(0, inside.length - 1 - query.length));
   return {
    mode: '{{@',
    start,
    end: pos,
    query,
    hasClosing: after.startsWith('}}') || hasOperatorBefore,
    placeCaretInsideMustache: !after.startsWith('}}') && !hasOperatorBefore
   };
  }
 }

 const refMatch = before.match(/(?:^|[\s(])(@|\{\{)([^\s{}[\]]*)$/);
 if (refMatch) {
  const marker = refMatch[1];
  const query = refMatch[2] || '';
  const start = pos - marker.length - query.length;
  return {mode: marker, start, end: pos, query};
 }

 const linkMatch = before.match(/(?:^|[\s(])(\/(?:link|länk|lank)(?:\s+([^\n]*))?)$/i);
 if (linkMatch) {
  const fullToken = linkMatch[1];
  const query = (linkMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/link', start, end: pos, query};
 }

 const dataMatch = before.match(/(?:^|[\s(])(\/data(?:\s+([^\n]*))?)$/i);
 if (dataMatch) {
  const fullToken = dataMatch[1];
  const query = (dataMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/data', start, end: pos, query};
 }

 const streamMatch = before.match(/(?:^|[\s(])(\/(?:stream|ström|strom)(?:\s+([^\n]*))?)$/i);
 if (streamMatch) {
  const fullToken = streamMatch[1];
  const query = (streamMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/stream', start, end: pos, query};
 }

 const sumMatch = before.match(/(?:^|[\s(])(\/(?:sum|summa|calc|avg|count|antal)(?:\s+([^\n]*))?)$/i);
 if (sumMatch) {
  const fullToken = sumMatch[1];
  const query = (sumMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/sum', start, end: pos, query};
 }

 const imgMatch = before.match(/(?:^|[\s(])(\/(?:img|bild)(?:\s+([^\n]*))?)$/i);
 if (imgMatch) {
  const fullToken = imgMatch[1];
  const query = (imgMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/img', start, end: pos, query};
 }

 const msgMatch = before.match(/(?:^|[\s(])(\/(?:msg|mejl|meddelande)(?:\s+([^\n]*))?)$/i);
 if (msgMatch) {
  const fullToken = msgMatch[1];
  const query = (msgMatch[2] || '').trim();
  const start = pos - fullToken.length;
  return {mode: '/msg', start, end: pos, query};
 }

 const widgetSlashPatterns = [
  {mode: '/timer', re: /(?:^|[\s(])(\/timer(?:\s+([^\n]*))?)$/i},
  {mode: '/status', re: /(?:^|[\s(])(\/status(?:\s+([^\n]*))?)$/i},
  {mode: '/poll', re: /(?:^|[\s(])(\/(?:poll|omröstning|omrostning)(?:\s+([^\n]*))?)$/i},
  {mode: '/countdown', re: /(?:^|[\s(])(\/(?:countdown|nedräkning|nedrakning)(?:\s+([^\n]*))?)$/i},
  {mode: '/slumpa', re: /(?:^|[\s(])(\/(?:slumpa|pick)(?:\s+([^\n]*))?)$/i},
  {mode: '/progress', re: /(?:^|[\s(])(\/(?:progress|framsteg)(?:\s+([^\n]*))?)$/i},
  {mode: '/qr', re: /(?:^|[\s(])(\/qr(?:\s+([^\n]*))?)$/i},
  {mode: '/todo', re: /(?:^|[\s(])(\/(?:todo|attgöra|attgora)(?:\s+([^\n]*))?)$/i},
  {mode: '/beslut', re: /(?:^|[\s(])(\/(?:beslut|decision)(?:\s+([^\n]*))?)$/i},
  {mode: '/checka-in', re: /(?:^|[\s(])(\/(?:checka-in|checkain|checkin)(?:\s+([^\n]*))?)$/i},
  {mode: '/mål', re: /(?:^|[\s(])(\/(?:mål|mal|goal)(?:\s+([^\n]*))?)$/i},
  {mode: '/vy', re: /(?:^|[\s(])(\/(?:vy|view)(?:\s+([^\n]*))?)$/i},
  {mode: '/räknare', re: /(?:^|[\s(])(\/(?:räknare|raknare|counter)(?:\s+([^\n]*))?)$/i},
  {mode: '/betyg', re: /(?:^|[\s(])(\/(?:betyg|rating)(?:\s+([^\n]*))?)$/i},
  {mode: '/slantsingling', re: /(?:^|[\s(])(\/(?:slantsingling|coin)(?:\s+([^\n]*))?)$/i},
  {mode: '/hjul', re: /(?:^|[\s(])(\/(?:hjul|wheel)(?:\s+([^\n]*))?)$/i},
  {mode: '/trafikljus', re: /(?:^|[\s(])(\/(?:trafikljus|rag)(?:\s+([^\n]*))?)$/i},
  {mode: '/tidtagning', re: /(?:^|[\s(])(\/(?:tidtagning|stopwatch)(?:\s+([^\n]*))?)$/i},
  {mode: '/pomodoro', re: /(?:^|[\s(])(\/(?:pomodoro|fokus)(?:\s+([^\n]*))?)$/i},
  {mode: '/signera', re: /(?:^|[\s(])(\/(?:signera|approve|godkänn|godkann)(?:\s+([^\n]*))?)$/i},
  {mode: '/tärning', re: /(?:^|[\s(])(\/(?:tärning|tarning|dice)(?:\s+([^\n]*))?)$/i}
 ];
 for (const {mode, re} of widgetSlashPatterns) {
  const m = before.match(re);
  if (m) {
   const fullToken = m[1];
   const query = (m[2] || '').trim();
   const start = pos - fullToken.length;
   return {mode, start, end: pos, query};
  }
 }

 if (enableSlash) {
  const slashMatch = before.match(/(?:^|[\s(])(\/([^\s/]*))$/);
  if (slashMatch) {
   const fullToken = slashMatch[1];
   const query = slashMatch[2] || '';
   const start = pos - fullToken.length;
   return {mode: '/', start, end: pos, query};
  }
 }

 return null;
}

function detectTrigger(el, shadowRoot, opts = {}) {
 if (isFormTextControl(el)) {
  const full = String(el.value || '');
  const pos = el.selectionStart ?? full.length;
  return matchTriggerInText(full.slice(0, pos), full.slice(el.selectionEnd ?? pos), pos, opts);
 }
 const info = getEditableTextContext(el, shadowRoot);
 const trig = matchTriggerInText(info.before, info.after, info.caret, opts);
 if (!trig) return null;
 return {...trig, textNode: info.textNode, nodeOffset: info.nodeOffset};
}

function formatHumanEntraMention(item) {
 const firstWord = String(item?.displayName || '')
  .trim()
  .split(/\s+/)[0];
 const clean = (firstWord || String(item?.handle || '')).replace(/^@+/, '').trim();
 return clean ? `@${clean}` : item?.insertText || '';
}

function resolveInsertionText(item, triggerInfo, {humanMentions = false} = {}) {
 if (
  item.kind === 'action-finder' ||
  item.kind === 'slash-action' ||
  item.kind === 'action-open-data' ||
  item.kind === 'action-open-media' ||
  item.kind === 'action-open-messages' ||
  item.kind === 'action-upload-image' ||
  item.kind === 'media-image'
 ) {
  return '';
 }
 if (item.kind === 'deck-token' || item.kind === 'formula') return item.insertText || '';
 if (humanMentions && triggerInfo.mode === '@' && item.kind === 'entra-person') {
  return formatHumanEntraMention(item);
 }
 if (triggerInfo.mode === '{{@') {
  const token = item.formulaToken || item.insertText || '';
  return triggerInfo.hasClosing ? token : `${token}}}`;
 }
 if (triggerInfo.mode === '{{' && item.kind === 'ark-range') return item.countSnippet || item.insertText;
 if (triggerInfo.mode === '{{') return `{{${item.formulaToken || item.insertText}}}`;
 return typeof item.createInsertText === 'function' ? item.createInsertText() : item.insertText || '';
}

function shouldInsertRichChip(item, triggerInfo, {humanMentions = false} = {}) {
 if (humanMentions) return false;
 if (!item || item.placeCaretInside) return false;
 if (triggerInfo?.mode === '{{@') return false;
 if (
  item.kind === 'entra-person' ||
  item.kind === 'room-link' ||
  item.kind === 'const' ||
  item.kind === 'stream' ||
  item.kind === 'msg' ||
  item.kind === 'ark-range' ||
  item.kind === 'formula' ||
  item.kind === 'clock' ||
  String(item.kind || '').startsWith('widget-')
 ) {
  return true;
 }
 if (triggerInfo?.mode === '{{' && item.kind === 'deck-token') {
  return true;
 }
 if (typeof item.insertText === 'string' && /^\{\{[\s\S]+\}\}$/.test(item.insertText.trim())) {
  return true;
 }
 return false;
}

function chipDisplayLabel(item, rawToken) {
 if (String(item.kind || '').startsWith('widget-')) return '';
 if (item.kind === 'entra-person') {
  const rawHandle = String(item.handle || item.displayName || '')
   .replace(/^@+/, '')
   .trim()
   .split(/\s+/)[0];
  const firstDisp = String(item.displayName || '')
   .trim()
   .split(/\s+/)[0];
  const fold = s =>
   String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const handle = firstDisp && rawHandle && fold(firstDisp) === fold(rawHandle) ? firstDisp : rawHandle;
  return `@${handle || 'kollega'}`;
 }
 if (item.kind === 'room-link') return String(item.title || item.label || 'Dokument');
 if (item.kind === 'const') {
  return item.value !== undefined && !String(item.value).startsWith('=') ? `${item.value}${item.unit ? ` ${item.unit}` : ''}` : `@konst.${item.key || 'data'}`;
 }
 if (item.kind === 'stream') {
  if (item.isTable) return item.title || item.label || '@stream';
  if (item.value !== undefined && item.value !== null && item.value !== '') {
   return `${item.value}${item.unit ? ` ${item.unit}` : ''}`;
  }
  return item.label || rawToken;
 }
 if (item.kind === 'msg') {
  return String(item.subject || item.label || rawToken);
 }
 if (item.kind === 'clock') {
  return String(item.value || resolveClockBuiltinToken(rawToken)?.value || rawToken);
 }
 if (item.kind === 'ark-range') return `${item.docTitle || 'Ark'}·${item.rangeName || 'data'}`;
 if (item.kind === 'formula') {
  if (item.previewDisplay) return item.previewDisplay;
  const inner = String(rawToken || '')
   .replace(/^\{\{|\}\}$/g, '')
   .trim();
  const syncRes = inner ? evaluateSyncChipExpression(inner, {}) : null;
  if (syncRes?.matched && syncRes?.ok && syncRes.display !== undefined) return String(syncRes.display);
  return inner;
 }
 if (item.kind === 'deck-token') {
  return (
   item.previewDisplay ||
   String(rawToken || '')
    .replace(/^\{\{|\}\}$/g, '')
    .trim()
  );
 }
 return rawToken;
}

function replaceTextNodeRangeWithChip({textNode, start, end, chipEl, shadowRoot}) {
 if (!textNode || textNode.nodeType !== 3 || !textNode.parentNode || typeof document?.createTextNode !== 'function') {
  return false;
 }
 const nodeText = String(textNode.textContent || '');
 const beforeNode = nodeText.slice(0, start);
 const afterNode = nodeText.slice(end);
 const sel = shadowRoot?.getSelection?.() || globalThis.getSelection?.();
 const parent = textNode.parentNode;
 const beforeTn = document.createTextNode(beforeNode);
 const trailingText = afterNode.startsWith(' ') ? afterNode : ` ${afterNode}`;
 const afterTn = document.createTextNode(trailingText);
 if (beforeNode) parent.insertBefore(beforeTn, textNode);
 parent.insertBefore(chipEl, textNode);
 parent.insertBefore(afterTn, textNode);
 parent.removeChild(textNode);
 if (sel && typeof document?.createRange === 'function') {
  try {
   const r = document.createRange();
   r.setStart(afterTn, afterNode.startsWith(' ') ? 0 : 1);
   r.collapse(true);
   sel.removeAllRanges?.();
   sel.addRange?.(r);
  } catch {
   // Ignorera mock-DOM
  }
 }
 return true;
}

function buildFormulaSuggestions(cat) {
 const constants = (cat?.constants || []).filter(c => c && !c.builtin);
 const numericConsts = constants.filter(c => Number.isFinite(Number(c.value)));
 /** @type {Array<Record<string, any>>} */
 const items = [
  {
   kind: 'formula',
   label: '{{sum( , )}} · Summera värden eller @konst.*',
   detail: 'Infogar tom summa-formel',
   insertText: '{{sum()}}',
   placeCaretInside: true
  },
  {
   kind: 'formula',
   label: '{{avg( , )}} · Medelvärde',
   detail: 'Infogar medel-formel',
   insertText: '{{avg()}}',
   placeCaretInside: true
  }
 ];

 if (numericConsts.length >= 2) {
  const a = numericConsts[0];
  const b = numericConsts[1];
  const sumVal = Number(a.value) + Number(b.value);
  const expr = `{{sum(${a.formulaToken}, ${b.formulaToken})}}`;
  items.push({
   kind: 'formula',
   label: `∑ Summa: ${a.key} + ${b.key}`,
   detail: `= ${sumVal}`,
   previewDisplay: String(sumVal),
   insertText: expr
  });
 }

 for (const r of (cat?.ranges || []).slice(0, 6)) {
  const exprSum = `{{sum(${r.insertText})}}`;
  const exprCount = `{{count(${r.insertText})}}`;
  items.push({
   kind: 'formula',
   label: `∑ Summa av ${r.label}`,
   detail: 'Live-summa från Ark',
   insertText: exprSum
  });
  items.push({
   kind: 'formula',
   label: `# Antal i ${r.label}`,
   detail: 'Live-antal från Ark',
   insertText: exprCount
  });
 }

 return items;
}

function createPickerSession({
 getServer,
 getHeaders,
 shadowRoot,
 popoverHostEl,
 queryDocs,
 onOpenFinder,
 onOpenView = null,
 onInsert = null,
 onInsertImage = null,
 onUploadImage = null,
 onSelectItem = null,
 getExtraItems = null,
 enableSlash = false,
 onAction = null,
 humanMentions = false,
 resolveToken = null,
 preserveContextTokens = false
}) {
 let pop = null;
 let items = [];
 let selectedIdx = 0;
 let triggerInfo = null;
 let activeEl = null;
 let suppressingEvent = null;
 let blurTimer = null;
 let requestSeq = 0;

 const close = () => {
  clearTimeout(blurTimer);
  blurTimer = null;
  if (pop) removeSuiteOverlay(pop);
  pop?.remove();
  pop = null;
  items = [];
  triggerInfo = null;
 };

 const triggerUploadFlow = () => {
  if (typeof onUploadImage !== 'function' || typeof document === 'undefined') return;
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.style.display = 'none';
  document.body?.appendChild(inp);
  inp.addEventListener('change', () => {
   const file = inp.files?.[0];
   inp.remove();
   if (file) void onUploadImage(file);
  });
  inp.click();
 };

 const removeTriggerFromElement = (el, trig, replacementText = '', richChipItem = null) => {
  const start = trig.start;
  const end = trig.end;

  if (isFormTextControl(el)) {
   const val = String(el.value || '');
   el.value = `${val.slice(0, start)}${replacementText}${val.slice(end)}`;
   const caretOffset =
    trig.placeCaretInsideMustache && replacementText.endsWith('}}')
     ? replacementText.length - 2
     : richChipItem?.placeCaretInside && replacementText.endsWith('()}}')
       ? replacementText.length - 3
       : replacementText.length;
   const caret = start + caretOffset;
   el.setSelectionRange?.(caret, caret);
   const ev = new Event('input', {bubbles: true});
   suppressingEvent = ev;
   try {
    el.dispatchEvent?.(ev);
   } finally {
    suppressingEvent = null;
   }
   return;
  }

  // Contenteditable: mutate only the active Text node cleanly so earlier .c-chip nodes survive
  if (trig.textNode && trig.textNode.nodeType === 3 && el.contains?.(trig.textNode)) {
   const nodeText = String(trig.textNode.textContent || '');
   const beforeNode = nodeText.slice(0, start);
   const afterNode = nodeText.slice(end);
   const sel = shadowRoot?.getSelection?.() || globalThis.getSelection?.();

   if (richChipItem && replacementText && typeof document?.createTextNode === 'function' && trig.textNode.parentNode) {
    const chipEl = createChipElement(richChipItem, chipDisplayLabel(richChipItem, replacementText), replacementText, {
     resolveToken,
     preserveContextTokens
    });
    replaceTextNodeRangeWithChip({textNode: trig.textNode, start, end, chipEl, shadowRoot});
   } else {
    trig.textNode.textContent = `${beforeNode}${replacementText}${afterNode}`;
    const caretOffset =
     trig.placeCaretInsideMustache && replacementText.endsWith('}}')
      ? replacementText.length - 2
      : richChipItem?.placeCaretInside && replacementText.endsWith('()}}')
        ? replacementText.length - 3
        : replacementText.length;
    const caret = start + caretOffset;
    if (sel && typeof document?.createRange === 'function') {
     try {
      const r = document.createRange();
      r.setStart(trig.textNode, Math.min(caret, trig.textNode.textContent.length));
      r.collapse(true);
      sel.removeAllRanges?.();
      sel.addRange?.(r);
     } catch {
      // Ignorera mock-DOM
     }
    }
   }
  } else if (richChipItem && replacementText && typeof document?.createTextNode === 'function') {
   const chipEl = createChipElement(richChipItem, chipDisplayLabel(richChipItem, replacementText), replacementText, {
    resolveToken,
    preserveContextTokens
   });
   const childNodes = Array.from(el.childNodes || []);
   const hasExistingMarkup = childNodes.some(n => n?.nodeType === 1);
   if (hasExistingMarkup) {
    let accLen = 0;
    let handled = false;
    for (const node of childNodes) {
     const len = String(node.textContent || '').length;
     if (node.nodeType === 3 && start >= accLen && end <= accLen + len) {
      handled = replaceTextNodeRangeWithChip({
       textNode: node,
       start: start - accLen,
       end: end - accLen,
       chipEl,
       shadowRoot
      });
      break;
     }
     accLen += len;
    }
    if (!handled) {
     el.appendChild?.(chipEl);
     el.appendChild?.(document.createTextNode(' '));
    }
   } else {
    const cur = String(el.textContent || '');
    const beforeTn = document.createTextNode(cur.slice(0, start));
    const afterText = cur.slice(end);
    const afterTn = document.createTextNode(afterText.startsWith(' ') ? afterText : ` ${afterText}`);
    el.textContent = '';
    if (beforeTn.textContent) el.appendChild(beforeTn);
    el.appendChild(chipEl);
    el.appendChild(afterTn);
    const sel = shadowRoot?.getSelection?.() || globalThis.getSelection?.();
    if (sel && typeof document?.createRange === 'function') {
     try {
      const r = document.createRange();
      const offset = afterText.startsWith(' ') ? 0 : 1;
      r.setStart(afterTn, Math.min(offset, afterTn.textContent.length));
      r.collapse(true);
      sel.removeAllRanges?.();
      sel.addRange?.(r);
     } catch {
      // Ignorera mock-DOM
     }
    }
   }
  } else {
   const cur = String(el.textContent || '');
   el.textContent = `${cur.slice(0, start)}${replacementText}${cur.slice(end)}`;
  }

  const ev = new Event('input', {bubbles: true});
  suppressingEvent = ev;
  try {
   el.dispatchEvent?.(ev);
  } finally {
   suppressingEvent = null;
  }
 };

 const applyInsertion = item => {
  const el = activeEl;
  if (!item || !triggerInfo || !el) return;
  const prevTrigger = triggerInfo;

  // Quick switch slash shortcuts (`/__mode`) in general `/` menu
  if (item.kind === 'slash-mode' && item.nextModeText) {
   removeTriggerFromElement(el, prevTrigger, item.nextModeText);
   close();
   setTimeout(() => void handleInput(el), 0);
   return;
  }

  if (item.kind === 'action-finder') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   onOpenFinder?.();
   return;
  }
  if (item.kind === 'action-open-data') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   onOpenView?.('data');
   return;
  }
  if (item.kind === 'action-open-media') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   onOpenView?.('media');
   return;
  }
  if (item.kind === 'action-open-messages') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   onOpenView?.('messages');
   return;
  }
  if (item.kind === 'action-upload-image') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   triggerUploadFlow();
   return;
  }
  if (item.kind === 'media-image') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   if (typeof onInsertImage === 'function') {
    onInsertImage(item, {el, triggerInfo: prevTrigger});
   } else {
    onInsert?.(item, `[[img:${item.url}|${item.title || 'Bild'}]]`);
   }
   return;
  }
  if (item.kind === 'slash-action') {
   removeTriggerFromElement(el, prevTrigger, '');
   close();
   onAction?.(item, {el, triggerInfo: prevTrigger});
   return;
  }

  if (typeof onSelectItem === 'function') {
   const handled = onSelectItem(item, {
    el,
    triggerInfo: prevTrigger,
    clearTrigger: () => removeTriggerFromElement(el, prevTrigger, '')
   });
   if (handled === true) {
    close();
    return;
   }
  }

  const text = resolveInsertionText(item, prevTrigger, {humanMentions});
  const useChip = !item.placeCaretInside && shouldInsertRichChip(item, prevTrigger, {humanMentions});
  removeTriggerFromElement(el, prevTrigger, text, useChip ? item : item.placeCaretInside ? item : null);
  close();
  if (item.kind === 'entra-person') {
   const dispatchHost = shadowRoot?.host || el;
   dispatchHost?.dispatchEvent?.(
    new CustomEvent('concept-mention-inserted', {
     bubbles: true,
     composed: true,
     detail: {
      targetUserId: item.id || null,
      targetHandle: item.handle || text,
      targetName: item.label || item.displayName || item.handle || '',
      snippet: String(el?.value ?? el?.textContent ?? '').slice(0, 140)
     }
    })
   );
  }
  if (item.kind === 'stream') {
   const dispatchHost = shadowRoot?.host || el;
   dispatchHost?.dispatchEvent?.(
    new CustomEvent('concept-stream-inserted', {
     bubbles: true,
     composed: true,
     detail: {
      streamId: item.streamId || item.id || null,
      slug: item.slug || '',
      field: item.field || '',
      scope: item.scope || 'personal',
      visibility: item.visibility || 'org',
      title: item.title || item.label || ''
     }
    })
   );
  }
  onInsert?.(item, text);
 };

 const renderPop = () => {
  if (!items.length || !activeEl) {
   if (pop) removeSuiteOverlay(pop);
   pop?.remove();
   pop = null;
   return;
  }
  const isLight = resolveElementThemeMode(popoverHostEl || shadowRoot || activeEl) === 'light';
  if (!pop) {
   pop = document.createElement('div');
   pop.className = 'suite-ref-popover';
   pop.setAttribute('role', 'listbox');
   pop.setAttribute('data-theme-mode', isLight ? 'light' : 'dark');
   pop.style.cssText = isLight
    ? 'position:fixed;z-index:10080;min-width:292px;max-width:420px;max-height:280px;overflow-y:auto;padding:6px;border-radius:10px;background:var(--surface,#ffffff);color:var(--ink,#0f172a);border:1px solid var(--line-strong,rgba(15,23,42,.18));box-shadow:0 16px 36px rgba(15,23,42,.18);font-family:var(--font,system-ui,sans-serif);font-size:12.5px'
    : 'position:fixed;z-index:10080;min-width:292px;max-width:420px;max-height:280px;overflow-y:auto;padding:6px;border-radius:10px;background:var(--surface,rgba(15,23,42,.98));color:var(--ink,#f8fafc);border:1px solid var(--line-strong,rgba(148,163,184,.34));box-shadow:0 18px 40px rgba(0,0,0,.52);font-family:var(--font,system-ui,sans-serif);font-size:12.5px';
   const host = popoverHostEl || shadowRoot || document.body;
   host.appendChild(pop);
   pushSuiteOverlay({el: pop, kind: 'ref-picker', close});
  }
  const rect = typeof activeEl.getBoundingClientRect === 'function' ? activeEl.getBoundingClientRect() : {left: 16, top: 48, bottom: 80};
  const vw = globalThis.innerWidth || 1000;
  const vh = globalThis.innerHeight || 700;
  pop.style.left = `${Math.round(Math.max(10, Math.min(vw - 430, rect.left)))}px`;
  const estH = Math.min(280, items.length * 34 + 16);
  const flipAbove = typeof rect.top === 'number' && rect.bottom + estH + 12 > vh && rect.top > estH + 12;
  const topPx = flipAbove ? Math.max(10, Math.round(rect.top - estH - 6)) : Math.round(Math.max(10, Math.min(vh - 290, rect.bottom + 6)));
  pop.style.top = `${topPx}px`;
  const selBg = isLight ? 'var(--accent-soft,rgba(29,78,216,.12))' : 'var(--accent-soft,rgba(56,189,248,.22))';
  pop.innerHTML = items
   .map((it, idx) => {
    const selected = idx === selectedIdx;
    const thumb =
     it.kind === 'media-image' && it.url
      ? `<img src="${escHtml(it.url)}" alt="" style="width:24px;height:24px;object-fit:cover;border-radius:2px;flex-shrink:0">`
      : `<span aria-hidden="true" style="opacity:.85;font-size:12px">${KIND_BADGES[it.kind] || '•'}</span>`;
    return `<button type="button" role="option" aria-selected="${selected ? 'true' : 'false'}" data-rp-idx="${idx}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;border:0;border-radius:2px;padding:6px 8px;background:${selected ? selBg : 'transparent'};color:inherit;cursor:pointer;text-align:left">
     <span style="display:flex;align-items:center;gap:7px;min-width:0">${thumb}<strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(it.label)}</strong></span>
     <span style="opacity:.72;font-size:11px;white-space:nowrap;flex-shrink:0">${escHtml(it.detail || '')}</span>
    </button>`;
   })
   .join('');
  pop.querySelectorAll('[data-rp-idx]').forEach(btn => {
   btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    applyInsertion(items[Number(btn.dataset.rpIdx)]);
   });
  });
 };

 const makeMustacheChipEl = rawToken => {
  const inner = String(rawToken || '')
   .slice(2, -2)
   .trim();
  if (!inner) return null;
  const syncRes = evaluateSyncChipExpression(inner, {});
  if (syncRes?.matched && syncRes?.ok) {
   const display = syncRes.display !== undefined && syncRes.display !== '' ? String(syncRes.display) : inner;
   return createChipElement({kind: 'formula', previewDisplay: display}, display, rawToken);
  }
  const widgetChip = classifyTokenToChip(rawToken, {resolveToken, preserveContextTokens});
  if (widgetChip) {
   const kindTag = widgetChip.kind === 'data' ? 'deck-token' : `widget-${widgetChip.kind}`;
   return createChipElement({kind: kindTag, ...widgetChip}, widgetChip.display || inner, rawToken, {
    resolveToken,
    preserveContextTokens
   });
  }
  return null;
 };

 const tryAutoChipClosedMustache = (el, {scanAll = false} = {}) => {
  if (!el || isFormTextControl(el)) return false;
  if (scanAll) {
   let converted = 0;
   let safety = 0;
   let changed = true;
   while (changed && safety < 24) {
    changed = false;
    safety += 1;
    const stack = [...(el.childNodes?.length ? el.childNodes : el.children || [])];
    while (stack.length) {
     const node = stack.shift();
     if (!node) continue;
     if (node.nodeType === 3) {
      const txt = String(node.textContent || '');
      const m = txt.match(/\{\{([^{}]+)\}\}/);
      if (!m || m.index === undefined) continue;
      const chipEl = makeMustacheChipEl(m[0]);
      if (!chipEl) continue;
      if (replaceTextNodeRangeWithChip({textNode: node, start: m.index, end: m.index + m[0].length, chipEl, shadowRoot})) {
       converted += 1;
       changed = true;
       break;
      }
     } else if (node.nodeType === 1 && !node.classList?.contains?.('c-chip') && node.getAttribute?.('contenteditable') !== 'false') {
      const kids = node.childNodes?.length ? node.childNodes : node.children;
      if (kids?.length) stack.unshift(...kids);
     }
    }
   }
   if (converted > 0) {
    close();
    const synthEv = new Event('input', {bubbles: true});
    suppressingEvent = synthEv;
    try {
     el.dispatchEvent?.(synthEv);
    } finally {
     suppressingEvent = null;
    }
    return true;
   }
   return false;
  }

  const info = getEditableTextContext(el, shadowRoot);
  if (!info.textNode || info.textNode.nodeType !== 3 || !el.contains?.(info.textNode)) return false;
  const m = info.before.match(/\{\{([^{}]+)\}\}$/);
  if (!m) return false;
  const chipEl = makeMustacheChipEl(m[0]);
  if (!chipEl) return false;

  const start = info.before.length - m[0].length;
  const end = info.before.length;
  if (!replaceTextNodeRangeWithChip({textNode: info.textNode, start, end, chipEl, shadowRoot})) {
   return false;
  }
  close();
  const synthEv = new Event('input', {bubbles: true});
  suppressingEvent = synthEv;
  try {
   el.dispatchEvent?.(synthEv);
  } finally {
   suppressingEvent = null;
  }
  return true;
 };

 const handleInput = async (el, ev = null) => {
  if (ev && ev === suppressingEvent) {
   return;
  }
  clearTimeout(blurTimer);
  activeEl = el;
  if (tryAutoChipClosedMustache(el)) {
   return;
  }
  const trig = detectTrigger(el, shadowRoot, {enableSlash});
  if (!trig) {
   close();
   return;
  }
  triggerInfo = trig;
  const q = trig.query.toLowerCase();
  const extra = typeof getExtraItems === 'function' ? getExtraItems(trig.mode, trig.query, el) || [] : [];

  if (trig.mode === '/') {
   const coreSlashModes = [
    {kind: 'slash-mode', nextModeText: '/link ', label: '/link · Länka dokument i Concept', detail: 'Öppna länk-väljaren'},
    {kind: 'slash-mode', nextModeText: '/data ', label: '/data · Live-datapunkt (@konst.*)', detail: 'Klistra in nyckeltal'},
    {kind: 'slash-mode', nextModeText: '/stream ', label: '/stream · Levande stream (@stream.*)', detail: 'Webhook, öppet API & MCP'},
    {kind: 'slash-mode', nextModeText: '/msg ', label: '/msg · Referera till mejl eller meddelande', detail: 'Länka från Concept | Messages'},
    {kind: 'slash-mode', nextModeText: '/sum ', label: '/sum · Beräkna summa / snitt', detail: 'Skapa formel'},
    {kind: 'slash-mode', nextModeText: '/img ', label: '/img · Bild från Bildbanken', detail: 'Välj eller ladda upp'},
    ...buildSlashWidgetCatalog().map(w => ({kind: 'slash-mode', nextModeText: `${w.trigger} `, label: w.label, detail: w.detail}))
   ];
   items = [...coreSlashModes, ...extra]
    .filter(
     it =>
      !q ||
      String(it.label || '')
       .toLowerCase()
       .includes(q) ||
      String(it.detail || '')
       .toLowerCase()
       .includes(q)
    )
    .slice(0, 26);
   selectedIdx = 0;
   renderPop();
   return;
  }

  if (
   trig.mode === '/timer' ||
   trig.mode === '/status' ||
   trig.mode === '/poll' ||
   trig.mode === '/countdown' ||
   trig.mode === '/slumpa' ||
   trig.mode === '/progress' ||
   trig.mode === '/qr'
  ) {
   items = [...buildWidgetSlashSuggestions(trig.mode, trig.query), ...extra].slice(0, 14);
   selectedIdx = 0;
   renderPop();
   return;
  }

  if (WORKFLOW_SLASH_MODES.has(trig.mode)) {
   items = [...buildWorkflowSlashSuggestions(trig.mode, trig.query), ...extra].slice(0, 14);
   selectedIdx = 0;
   renderPop();
   return;
  }

  const seq = ++requestSeq;
  const server = typeof getServer === 'function' ? getServer() : getServer || '';
  const liveDocs = typeof queryDocs === 'function' ? queryDocs() : queryLiveSpaceDocs(shadowRoot?.host);

  if (trig.mode === '/img') {
   const mediaRes = await fetchMediaCatalog({server, getHeaders});
   if (seq !== requestSeq || activeEl !== el) return;
   const mediaItems = (mediaRes?.items || []).map(m => ({
    ...m,
    kind: 'media-image',
    label: m.title || 'Bild',
    detail: m.category || 'Bildbank'
   }));
   const actions = [
    ...(typeof onUploadImage === 'function' ? [{kind: 'action-upload-image', label: 'Ladda upp ny bild till Bildbanken…', detail: 'Filväljare'}] : []),
    ...(typeof onOpenView === 'function' ? [{kind: 'action-open-media', label: 'Öppna hela Bildbanken…', detail: 'Hantera bilder'}] : [])
   ];
   items = [...mediaItems, ...actions]
    .filter(
     it =>
      !q ||
      String(it.label || '')
       .toLowerCase()
       .includes(q) ||
      String(it.detail || '')
       .toLowerCase()
       .includes(q)
    )
    .slice(0, 14);
   selectedIdx = 0;
   renderPop();
   return;
  }

  const cat = await fetchGraphCatalog({server, getHeaders, queryDocs: liveDocs});
  if (seq !== requestSeq || activeEl !== el) return;

  const cleanQ = q.replace(/^@+/, '');
  const quickClock = buildQuickClockSuggestions();
  let pool;
  if (trig.mode === '/link') {
   const finderItem =
    typeof onOpenFinder === 'function' ? [{kind: 'action-finder', label: 'Öppna Magic Finder…', detail: 'Bläddra & infoga från flikar/källor'}] : [];
   pool = [...(cat.links || []), ...finderItem, ...(cat.ranges || []), ...(cat.entra || [])];
  } else if (trig.mode === '/data') {
   const manageItem = typeof onOpenView === 'function' ? [{kind: 'action-open-data', label: 'Hantera kontorets Datapunkter…', detail: '/c/data'}] : [];
   pool = [...quickClock, ...(cat.constants || []), ...(cat.ranges || []), ...manageItem];
  } else if (trig.mode === '/stream') {
   const manageItem = typeof onOpenView === 'function' ? [{kind: 'action-open-data', label: 'Hantera Streams (@stream.*)...', detail: '/c/data'}] : [];
   pool = [...(cat.streams || []), ...manageItem];
  } else if (trig.mode === '/msg') {
   const openMsgItem = typeof onOpenView === 'function' ? [{kind: 'action-open-messages', label: 'Öppna Concept | Messages…', detail: '/c/messages'}] : [];
   pool = [...(cat.messages || []), ...openMsgItem];
  } else if (trig.mode === '/sum') {
   pool = [...buildFormulaSuggestions(cat), ...(cat.constants || []), ...(cat.streams || [])];
  } else if (trig.mode === '{{@') {
   pool = [...(cat.entra || []), ...quickClock, ...(cat.constants || []), ...(cat.streams || []), ...(cat.ranges || []), ...extra];
  } else if (trig.mode === '{{') {
   pool = [
    ...extra,
    ...buildMustacheQuickWidgetSuggestions(),
    ...(cat.ranges || []),
    ...(cat.constants || []),
    ...(cat.streams || []),
    ...(cat.entra || []),
    ...buildMustacheDiceSuggestions(trig.query)
   ];
  } else {
   pool = [
    ...extra,
    ...(cat.entra || []),
    ...quickClock,
    ...buildQuickWidgetAtSuggestions(),
    ...(cat.constants || []),
    ...(cat.streams || []),
    ...(cat.messages || []),
    ...(cat.ranges || [])
   ];
  }

  const filtered = pool.filter(
   it =>
    !cleanQ ||
    String(it.label || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.detail || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.key || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.rangeName || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.docTitle || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.searchAliases || '')
     .toLowerCase()
     .includes(cleanQ) ||
    String(it.formulaToken || '')
     .toLowerCase()
     .includes(cleanQ)
  );
  if (cleanQ) {
   const matchRank = it => {
    const lbl = String(it.label || '').toLowerCase();
    const key = String(it.key || '').toLowerCase();
    const tok = String(it.formulaToken || '').toLowerCase();
    const atQ = `@${cleanQ}`;
    if (lbl === cleanQ || lbl === atQ || key === cleanQ || tok === cleanQ || tok === atQ) return 0;
    if (lbl.startsWith(cleanQ) || lbl.startsWith(atQ) || key.startsWith(cleanQ) || tok.startsWith(cleanQ) || tok.startsWith(atQ)) return 1;
    return 2;
   };
   filtered.sort((a, b) => matchRank(a) - matchRank(b));
  }
  items = filtered.slice(0, 14);
  selectedIdx = 0;
  renderPop();
 };

 const handleKeyDown = (e, targetEl = null) => {
  const host = targetEl || activeEl;
  if ((!pop || !items.length) && e.key === 'Enter' && host && !isFormTextControl(host)) {
   tryAutoChipClosedMustache(host, {scanAll: true});
   return;
  }
  if (!pop || !items.length) return;
  if (e.key === 'ArrowDown') {
   e.preventDefault();
   selectedIdx = (selectedIdx + 1) % items.length;
   renderPop();
  } else if (e.key === 'ArrowUp') {
   e.preventDefault();
   selectedIdx = (selectedIdx - 1 + items.length) % items.length;
   renderPop();
  } else if (e.key === 'Enter' || e.key === 'Tab') {
   e.preventDefault();
   e.stopPropagation();
   applyInsertion(items[selectedIdx]);
  } else if (e.key === 'Escape') {
   if (hasOpenSuiteOverlay() && !isTopSuiteOverlay(pop)) return;
   handleTopSuiteOverlayEscape(e, pop, close);
  }
 };

 const handlePaste = el => {
  if (!el || isFormTextControl(el)) return;
  activeEl = el;
  setTimeout(() => {
   tryAutoChipClosedMustache(el, {scanAll: true});
  }, 0);
 };

 const scheduleClose = () => {
  clearTimeout(blurTimer);
  blurTimer = setTimeout(() => {
   close();
  }, 120);
  blurTimer.unref?.();
 };

 return {handleInput, handleKeyDown, handlePaste, scheduleClose, close};
}

/**
 * Kopplar delegerad @-, {{-, /link-, /data-, /sum- och /img-autocomplete automatiskt på hela ShadowRoot
 * för alla kompatibla textfält och contenteditable-block.
 */
export function attachRootRefPicker(
 shadowRoot,
 {
  server = '',
  getServer = null,
  getHeaders = null,
  popoverHostEl = null,
  queryDocs = null,
  onOpenFinder = null,
  onOpenView = null,
  onInsert = null,
  onInsertImage = null,
  onUploadImage = null,
  onSelectItem = null,
  getExtraItems = null,
  enableSlash = false,
  onAction = null,
  humanMentions = false,
  resolveToken = null,
  preserveContextTokens = false
 } = {}
) {
 if (!shadowRoot || typeof shadowRoot.addEventListener !== 'function' || boundRoots.has(shadowRoot)) {
  return () => {};
 }
 boundRoots.add(shadowRoot);

 const resolvedGetServer = typeof getServer === 'function' ? getServer : () => server;
 const session = createPickerSession({
  getServer: resolvedGetServer,
  getHeaders,
  shadowRoot,
  popoverHostEl,
  queryDocs,
  onOpenFinder,
  onOpenView,
  onInsert,
  onInsertImage,
  onUploadImage,
  onSelectItem,
  getExtraItems,
  enableSlash,
  onAction,
  humanMentions,
  resolveToken,
  preserveContextTokens
 });

 const resolveTarget = e => e?.composedPath?.()?.[0] || e?.target || null;

 const onInput = e => {
  const target = resolveTarget(e);
  if (!isEligibleRefTarget(target)) return;
  void session.handleInput(target, e);
 };

 const onKeyDown = e => {
  const target = resolveTarget(e);
  if (!isEligibleRefTarget(target)) return;
  session.handleKeyDown(e, target);
 };

 const onPaste = e => {
  const target = resolveTarget(e);
  if (!isEligibleRefTarget(target)) return;
  session.handlePaste(target);
 };

 const onFocusOut = () => {
  session.scheduleClose();
 };

 shadowRoot.addEventListener('input', onInput);
 shadowRoot.addEventListener('keydown', onKeyDown, true);
 shadowRoot.addEventListener('paste', onPaste);
 shadowRoot.addEventListener('focusout', onFocusOut);

 return () => {
  session.close();
  boundRoots.delete(shadowRoot);
  shadowRoot.removeEventListener('input', onInput);
  shadowRoot.removeEventListener('keydown', onKeyDown, true);
  shadowRoot.removeEventListener('paste', onPaste);
  shadowRoot.removeEventListener('focusout', onFocusOut);
 };
}

/**
 * Kopplar tyst @-, {{-, /link-, /data-, /sum- och /img-autocomplete på ett enskilt textfält (<input>, <textarea> eller [contenteditable]).
 */
export function attachRefPicker(
 el,
 {
  server = '',
  getHeaders = null,
  shadowRoot = null,
  onOpenFinder = null,
  onOpenView = null,
  onInsert = null,
  onInsertImage = null,
  onUploadImage = null,
  onSelectItem = null,
  getExtraItems = null,
  enableSlash = false,
  onAction = null,
  humanMentions = false,
  resolveToken = null,
  preserveContextTokens = false
 } = {}
) {
 if (!el || el.dataset?.refPickerBound) return () => {};
 if (!el.dataset) el.dataset = {};
 el.dataset.refPickerBound = '1';

 const session = createPickerSession({
  getServer: () => server,
  getHeaders,
  shadowRoot,
  popoverHostEl: shadowRoot || document.body,
  queryDocs: () => queryLiveSpaceDocs(shadowRoot?.host || el),
  onOpenFinder,
  onOpenView,
  onInsert,
  onInsertImage,
  onUploadImage,
  onSelectItem,
  getExtraItems,
  enableSlash,
  onAction,
  humanMentions,
  resolveToken,
  preserveContextTokens
 });

 const onInput = e => {
  void session.handleInput(el, e);
 };
 const onKeyDown = e => session.handleKeyDown(e, el);
 const onPaste = () => session.handlePaste(el);
 const onBlur = () => session.scheduleClose();

 el.addEventListener('input', onInput);
 el.addEventListener('keydown', onKeyDown, true);
 el.addEventListener('paste', onPaste);
 el.addEventListener('blur', onBlur);

 return () => {
  session.close();
  delete el.dataset.refPickerBound;
  el.removeEventListener('input', onInput);
  el.removeEventListener('keydown', onKeyDown, true);
  el.removeEventListener('paste', onPaste);
  el.removeEventListener('blur', onBlur);
 };
}
