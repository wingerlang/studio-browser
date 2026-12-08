// Renderare för kompakta person-badges, cirkulära avatarer med rollring, initialer & rikt hovringskort (T-1887, 0 .innerHTML =).

import {escHtml, sanitizeCssColor, sanitizeUrl} from '../core/sanitize.mjs';
import {translateSwedishRoleLabel} from '../core/entityIdentity.mjs';

const RING_PALETTE = ['#0284c7', '#0d9488', '#059669', '#d97706', '#9333ea', '#e11d48', '#4f46e5', '#6992aa'];

const ROLE_RING_COLORS = Object.freeze({
 self: '#059669',
 jag: '#059669',
 'jag själv': '#059669',
 partner: '#c04b82',
 child: '#9470b0',
 barn: '#9470b0',
 family: '#b5935b',
 familj: '#b5935b',
 friend: '#6992aa',
 vän: '#6992aa',
 office_manager: '#d97706',
 kontorschef: '#d97706',
 region_manager: '#d97706',
 regionschef: '#d97706',
 consultant_manager: '#d97706',
 konsultchef: '#d97706',
 manager: '#d97706',
 chef: '#d97706',
 amo: '#059669',
 'arbetsmiljöombud (amo)': '#059669',
 hr: '#9333ea',
 hr_partner: '#9333ea',
 'hr-partner': '#9333ea',
 hr_recruiting: '#9333ea',
 'hr/rekrytering': '#9333ea',
 seller: '#0284c7',
 sales: '#0284c7',
 säljare: '#0284c7',
 admin: '#e11d48',
 superadmin: '#e11d48',
 administratör: '#e11d48',
 consultant: '#0d9488',
 konsult: '#0d9488',
 utvecklare: '#0d9488',
 colleague: '#0d9488',
 kollega: '#0d9488',
 member: '#0d9488',
 medarbetare: '#0d9488',
 guest: '#64748b',
 external: '#64748b'
});

export const PERSON_CARD_CSS = `
.epc-avatar {
 --epc-avatar-bg: #172033; --epc-avatar-ink: #f1f5f9; --epc-ring: #38bdf8;
 position: relative; display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
 border-radius: 999px; overflow: hidden; box-sizing: border-box;
 background: var(--epc-avatar-bg); color: var(--epc-avatar-ink); border: 1.5px solid var(--epc-ring);
 font-weight: 700; letter-spacing: 0.02em; line-height: 1; user-select: none;
}
.epc-avatar--sm { width: 20px; height: 20px; font-size: 8px; border-width: 1.5px; }
.epc-avatar--md { width: 24px; height: 24px; font-size: 9.5px; border-width: 2px; }
.epc-avatar--lg { width: 44px; height: 44px; font-size: 14px; border-width: 2px; }
.epc-avatar-initials { display: inline-flex; align-items: center; justify-content: center; width: 100%; height: 100%; text-transform: uppercase; }
.epc-avatar-img {
 position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 999px;
 display: block; background: var(--epc-avatar-bg);
}
.epc-avatar[data-avatar-fallback="1"] .epc-avatar-img { display: none; }
.epc-person-badge { display: inline-flex; align-items: center; gap: 6px; vertical-align: middle; }
.epc-person-chip, .epc-person-chip.ev-person-trigger {
 display: inline-flex; align-items: center; gap: 6px; padding: 1px 6px 1px 2px;
 border: 1px solid transparent; border-radius: 999px; background: transparent; color: inherit; font: inherit;
 cursor: pointer; text-decoration: none; vertical-align: middle; text-align: left; max-width: 100%;
 transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;
}
.epc-person-chip:hover, .epc-person-chip:focus-visible {
 border-color: rgba(148, 163, 184, 0.32); background: rgba(56, 189, 248, 0.12); color: #38bdf8; outline: none;
}
.epc-person-chip:focus-visible { box-shadow: 0 0 0 2px #38bdf8; }
.epc-chip-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.epc-card {
 --epc-bg: #0f1623; --epc-surface: #161f30; --epc-border: rgba(148, 163, 184, 0.28); --epc-border-soft: rgba(148, 163, 184, 0.16);
 --epc-text: #f1f5f9; --epc-muted: #94a3b8; --epc-accent: #38bdf8; --epc-accent-soft: rgba(56, 189, 248, 0.14);
 --epc-chip-bg: rgba(148, 163, 184, 0.11); --epc-avatar-bg: #172033; --epc-avatar-ink: #f1f5f9;
 position: fixed; z-index: 1400; width: 336px; max-width: calc(100vw - 24px);
 border: 1px solid var(--epc-border); border-radius: 0; background: var(--epc-bg); color: var(--epc-text);
 padding: 14px 16px; box-shadow: 0 22px 54px rgba(0, 0, 0, 0.72); display: grid; gap: 10px;
 font-family: system-ui, -apple-system, sans-serif; font-size: 12px; box-sizing: border-box;
}
.epc-card[data-epc-theme="light"], [data-theme-mode="light"] .epc-card, [data-ev-theme="light"] .epc-card,
[data-epc-theme="light"] .epc-avatar, [data-theme-mode="light"] .epc-avatar, [data-ev-theme="light"] .epc-avatar,
.epc-avatar[data-epc-theme="light"] {
 --epc-avatar-bg: #f1f5f9; --epc-avatar-ink: #0f172a;
}
.epc-card[data-epc-theme="light"], [data-theme-mode="light"] .epc-card, [data-ev-theme="light"] .epc-card {
 --epc-bg: #ffffff; --epc-surface: #f8fafc; --epc-border: rgba(15, 23, 42, 0.24); --epc-border-soft: rgba(15, 23, 42, 0.12);
 --epc-text: #0f172a; --epc-muted: #475569; --epc-accent: #0369a1; --epc-accent-soft: rgba(3, 105, 161, 0.09);
 --epc-chip-bg: rgba(15, 23, 42, 0.05);
 box-shadow: 0 18px 42px rgba(15, 23, 42, 0.18);
}
[data-epc-theme="light"] .epc-person-chip:hover, [data-epc-theme="light"] .epc-person-chip:focus-visible,
.epc-person-chip[data-epc-theme="light"]:hover, .epc-person-chip[data-epc-theme="light"]:focus-visible,
[data-theme-mode="light"] .epc-person-chip:hover, [data-theme-mode="light"] .epc-person-chip:focus-visible,
[data-ev-theme="light"] .epc-person-chip:hover, [data-ev-theme="light"] .epc-person-chip:focus-visible {
 border-color: rgba(15, 23, 42, 0.22); background: rgba(3, 105, 161, 0.09); color: #0369a1;
}
[data-epc-theme="light"] .epc-person-chip:focus-visible, .epc-person-chip[data-epc-theme="light"]:focus-visible,
[data-theme-mode="light"] .epc-person-chip:focus-visible, [data-ev-theme="light"] .epc-person-chip:focus-visible {
 box-shadow: 0 0 0 2px #0369a1;
}
@media (prefers-reduced-motion: reduce) {
 .epc-person-chip, .epc-person-chip.ev-person-trigger, .epc-card { transition: none; animation: none; }
}
.epc-head { display: flex; align-items: center; gap: 12px; padding-bottom: 10px; border-bottom: 1px solid var(--epc-border-soft); }
.epc-head-text { display: grid; gap: 2px; min-width: 0; flex: 1; }
.epc-name-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; min-width: 0; }
.epc-name { font-size: 14px; font-weight: 700; line-height: 1.25; overflow-wrap: anywhere; }
.epc-email-link {
 font-size: 11px; color: var(--epc-muted); text-decoration: none; font-weight: 500;
 overflow-wrap: anywhere; max-width: 100%;
}
.epc-email-link:hover, .epc-email-link:focus-visible { color: var(--epc-accent); text-decoration: underline; outline: none; }
.epc-role { font-size: 12px; color: var(--epc-accent); font-weight: 600; }
.epc-dept { font-size: 11px; color: var(--epc-muted); }
.epc-meta { display: grid; gap: 5px; color: var(--epc-muted); font-size: 11.5px; font-variant-numeric: tabular-nums; }
.epc-meta-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.epc-meta-val { color: var(--epc-text); text-align: right; overflow-wrap: anywhere; }
.epc-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.epc-chip { border: 1px solid var(--epc-border-soft); background: var(--epc-chip-bg); padding: 2px 7px; font-size: 11px; color: var(--epc-text); }
.epc-actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 6px; padding-top: 8px; border-top: 1px solid var(--epc-border-soft); }
.epc-message-chooser {
 display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 6px;
 padding-top: 6px; border-top: 1px dashed var(--epc-border-soft);
}
.epc-message-chooser[hidden] { display: none; }
.epc-btn {
 border: 1px solid var(--epc-border-soft); background: transparent; color: var(--epc-text); border-radius: 0;
 padding: 5px 7px; font: inherit; font-size: 11.5px; font-weight: 600; cursor: pointer; text-align: center;
 display: inline-flex; align-items: center; justify-content: center; text-decoration: none;
}
.epc-btn:hover, .epc-btn:focus-visible { border-color: var(--epc-accent); background: var(--epc-accent-soft); color: var(--epc-accent); outline: none; }
.epc-link { background: transparent; border: 0; padding: 0; color: var(--epc-accent); font: inherit; font-weight: 600; cursor: pointer; text-align: left; }
.epc-link:hover, .epc-link:focus-visible { text-decoration: underline; outline: none; }
`;

const str = v => (v === null || v === undefined ? '' : String(v));

function isSafeEmail(val) {
 const s = str(val).trim();
 if (!s || /[\s<>"'`\\]/.test(s)) return false;
 return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

function epcEl(doc, tag, attrs = {}, children = []) {
 const n = doc.createElement(tag);
 for (const [k, v] of Object.entries(attrs || {})) {
  if (v === undefined || v === null || v === false) continue;
  if (k === 'class') n.className = String(v);
  else if (k === 'text') n.textContent = String(v);
  else if (k === 'hidden') {
   n.hidden = Boolean(v);
   if (v) n.setAttribute('hidden', '');
  } else n.setAttribute(k, v === true ? '' : String(v));
 }
 for (const c of Array.isArray(children) ? children : [children]) {
  if (c !== null && c !== undefined && c !== false) n.append(typeof c === 'string' ? doc.createTextNode(c) : c);
 }
 return n;
}

/** Injicerar `PERSON_CARD_CSS` idempotent i Document eller ShadowRoot utan `.innerHTML =`. */
export function ensurePersonCardStyles(rootOrDoc) {
 if (!rootOrDoc || typeof rootOrDoc !== 'object') return false;
 const doc = 'createElement' in rootOrDoc ? rootOrDoc : rootOrDoc.ownerDocument;
 if (!doc || typeof doc.createElement !== 'function') return false;
 const rootNode = typeof rootOrDoc.getRootNode === 'function' ? rootOrDoc.getRootNode() : rootOrDoc;
 const isShadow = (typeof ShadowRoot !== 'undefined' && rootNode instanceof ShadowRoot) || (rootNode?.nodeType === 11 && 'host' in rootNode);
 const target = /** @type {Document | HTMLElement | ShadowRoot} */ (isShadow ? rootNode : doc.head || doc.body || rootOrDoc);
 if (typeof target.querySelector === 'function' && target.querySelector('[data-epc-styles="1"]')) return true;
 const styleEl = doc.createElement('style');
 styleEl.setAttribute?.('data-epc-styles', '1');
 styleEl.textContent = PERSON_CARD_CSS;
 if (typeof target.append === 'function') target.append(styleEl);
 else target.appendChild?.(styleEl);
 return true;
}

/**
 * Extraherar upp till `maxLen` versala initialer ur flerordiga eller bindestrecksbundna skandinaviska namn (`ÅÄÖÆØÜ`).
 * Matchar Emergens `personInitials` (t.ex. `"Jonas Winger Lang"` -> `"JWL"`, `"Anna-Karin Lindqvist"` -> `"AKL"`).
 * @param {unknown} name
 * @param {number} [maxLen]
 */
export function personInitials(name, maxLen = 4) {
 const cap = Number.isFinite(Number(maxLen)) ? Math.max(0, Math.floor(Number(maxLen))) : 4;
 if (cap <= 0) return '';
 let clean = str(name).trim().replace(/^@+/, '');
 if (!clean) return '';
 if (!/\s/.test(clean) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
  clean = clean.slice(0, clean.indexOf('@'));
 }
 const splitRe = /\s/.test(clean) ? /[\s\-‐‑–]+/u : /[\s\-‐‑–._]+/u;
 return clean
  .split(splitRe)
  .filter(Boolean)
  .map(part => Array.from(part)[0] || '')
  .slice(0, cap)
  .join('')
  .toLocaleUpperCase('sv');
}

/** Validerar säker avatar-URL (`https://`, `http://` eller relativ `/...`). Blockerar `javascript:`, `data:`, `//` m.fl. */
export function sanitizeAvatarUrl(rawUrl) {
 return sanitizeUrl(rawUrl, {allowRelative: true, allowMailto: false});
}

function hashSeedColor(seed) {
 if (!seed) return RING_PALETTE[0];
 let h = 2166136261;
 for (let i = 0; i < seed.length; i++) {
  h ^= seed.charCodeAt(i);
  h = Math.imul(h, 16777619);
 }
 return RING_PALETTE[(h >>> 0) % RING_PALETTE.length];
}

/** Bestämmer ringfärg utifrån explicit färg, roll/relation/ton eller deterministisk hashpalett. */
export function resolvePersonRingColor(person, opts = {}) {
 const p = person && typeof person === 'object' ? /** @type {Record<string, unknown>} */ (person) : {};
 const explicit = sanitizeCssColor(opts.ringColor ?? p.ringColor ?? '');
 if (explicit) return explicit;
 const candidates = [opts.tone, p.tone, p.relation, p.relationship, p.roleKey, p.role, p.roleLabel, p.roleTitle, p.jobTitle];
 for (const cand of candidates) {
  const key = str(cand).trim().toLowerCase();
  if (key && ROLE_RING_COLORS[key]) return ROLE_RING_COLORS[key];
 }
 const seed = str(p.canonicalId || p.entityKey || p.id || p.email || p.displayName || p.name || (typeof person === 'string' ? person : ''));
 return hashSeedColor(seed);
}

function normalizeBadgeInput(person, opts = {}) {
 const isObj = person && typeof person === 'object';
 const p = isObj ? /** @type {Record<string, unknown>} */ (person) : {};
 const displayName = str(p.displayName || p.name || p.title || p.personName || p.label || (typeof person === 'string' ? person : '') || 'Okänd');
 const rawId = str(p.canonicalId || p.id);
 const entityKey = str(opts.entityKey || p.entityKey || p.personEntityKey || (rawId ? (rawId.startsWith('person:') ? rawId : `person:${rawId}`) : ''));
 const personToken = entityKey || str(p.email || p.handle || displayName);
 const maxInitials = opts.maxInitials ?? 4;
 const initials = personInitials(displayName, maxInitials) || '?';
 const avatarUrl = sanitizeAvatarUrl(opts.avatarUrl ?? p.avatarUrl ?? p.avatar ?? p.photoUrl);
 const ringColor = resolvePersonRingColor(p, opts);
 const size = opts.size === 'lg' ? 'lg' : opts.size === 'md' ? 'md' : 'sm';
 const baseLabel = str(opts.label ?? displayName);
 const labelText = opts.labelPrefix ? `${str(opts.labelPrefix)} ${baseLabel}` : baseLabel;
 const ariaLabel = str(opts.ariaLabel || labelText || displayName);
 const themeMode = opts.themeMode === 'light' ? 'light' : undefined;
 return {displayName, entityKey, personToken, initials, avatarUrl, ringColor, size, labelText, ariaLabel, themeMode};
}

/** Renderar en säker HTML-sträng för cirkulär person-badge med ring + avatar/initialer. */
export function renderPersonBadgeHtml(person, opts = {}) {
 const info = normalizeBadgeInput(person, opts);
 const showLabel = Boolean(opts.showLabel);
 const interactive = Boolean(opts.interactive);
 const tag = interactive ? 'button' : 'span';
 const cls = [
  interactive ? 'epc-person-chip' : 'epc-person-badge',
  opts.triggerClass || (interactive ? 'ev-person-trigger' : ''),
  opts.compact ? 'is-compact' : '',
  opts.className || ''
 ]
  .filter(Boolean)
  .join(' ');
 const attrs = [
  interactive ? 'type="button"' : '',
  `class="${escHtml(cls)}"`,
  opts.trigger !== false ? 'data-person-chip="1"' : 'data-person-badge="1"',
  `data-epc-size="${info.size}"`,
  info.personToken && opts.trigger !== false ? `data-ev-person="${escHtml(info.personToken)}"` : '',
  info.entityKey && opts.includeEntityAttr !== false && interactive ? `data-ev-entity="${escHtml(info.entityKey)}"` : '',
  `aria-label="${escHtml(info.ariaLabel)}"`,
  info.themeMode ? `data-epc-theme="${info.themeMode}"` : ''
 ]
  .filter(Boolean)
  .join(' ');
 const imgHtml = info.avatarUrl ? `<img class="epc-avatar-img" src="${escHtml(info.avatarUrl)}" alt="" loading="lazy">` : '';
 const avHtml = `<span class="epc-avatar epc-avatar--${info.size}${info.avatarUrl ? ' has-img' : ''}" data-epc-avatar="1" aria-hidden="true" style="--epc-ring:${escHtml(info.ringColor)}"><span class="epc-avatar-initials">${escHtml(info.initials)}</span>${imgHtml}</span>`;
 const lblHtml = showLabel ? `<span class="epc-chip-label">${escHtml(info.labelText)}</span>` : '';
 return `<${tag} ${attrs}>${avHtml}${lblHtml}</${tag}>`;
}

/** Renderar en säker HTML-sträng för interaktiv person-chip (cirkulär avatar/ring + initialer + namn). */
export function renderPersonChipHtml(person, opts = {}) {
 return renderPersonBadgeHtml(person, {showLabel: true, interactive: true, ...opts});
}

/** Skapar ett cirkulärt avatar-element (ring + initialer + säker bild med `error`-fallback) utan `.innerHTML =`. */
export function createPersonAvatarElement(doc, person, opts = {}) {
 const info = normalizeBadgeInput(person, opts);
 const av = epcEl(doc, 'span', {
  class: `epc-avatar epc-avatar--${info.size}${info.avatarUrl ? ' has-img' : ''}`,
  'data-epc-avatar': '1',
  'aria-hidden': 'true',
  style: `--epc-ring:${info.ringColor}`,
  ...(info.themeMode ? {'data-epc-theme': info.themeMode} : {})
 });
 av.append(epcEl(doc, 'span', {class: 'epc-avatar-initials', text: info.initials}));
 if (info.avatarUrl) {
  const img = epcEl(doc, 'img', {class: 'epc-avatar-img', src: info.avatarUrl, alt: '', loading: 'lazy'});
  img.addEventListener?.('error', () => {
   av.setAttribute('data-avatar-fallback', '1');
   if (img.style) img.style.display = 'none';
  });
  av.append(img);
 }
 return av;
}

/** Skapar ett DOM-element för person-chip/badge utan `.innerHTML =`, med `loading="lazy"` och `error`-fallback till initialer. */
export function createPersonChipElement(person, opts = {}) {
 const doc = opts.doc || globalThis.document;
 if (!doc || typeof doc.createElement !== 'function') return null;
 const info = normalizeBadgeInput(person, opts);
 const showLabel = opts.showLabel !== false;
 const interactive = opts.interactive !== false;
 const tag = interactive ? 'button' : 'span';
 const cls = [
  interactive ? 'epc-person-chip' : 'epc-person-badge',
  opts.triggerClass || (interactive ? 'ev-person-trigger' : ''),
  opts.compact ? 'is-compact' : '',
  opts.className || ''
 ]
  .filter(Boolean)
  .join(' ');

 const av = createPersonAvatarElement(doc, person, opts);
 const node = epcEl(
  doc,
  tag,
  {
   ...(interactive ? {type: 'button'} : {}),
   class: cls,
   ...(opts.trigger !== false ? {'data-person-chip': '1'} : {'data-person-badge': '1'}),
   'data-epc-size': info.size,
   ...(info.personToken && opts.trigger !== false ? {'data-ev-person': info.personToken} : {}),
   ...(info.entityKey && opts.includeEntityAttr !== false && interactive ? {'data-ev-entity': info.entityKey} : {}),
   'aria-label': info.ariaLabel,
   ...(info.themeMode ? {'data-epc-theme': info.themeMode} : {})
  },
  [av, showLabel ? epcEl(doc, 'span', {class: 'epc-chip-label', text: info.labelText}) : null]
 );
 return node;
}

/** Formaterar anställningsstart och ungefärlig tid på bolaget på svenska. @param {unknown} hiredAt @param {number | string | undefined} [now] */
export function formatSwedishTenure(hiredAt, now = Date.now()) {
 const clean = str(hiredAt).slice(0, 10);
 if (!clean) return '';
 const startMs = Date.parse(`${clean}T12:00:00Z`);
 const nowMs = typeof now === 'number' ? now : Date.parse(String(now)) || Date.now();
 if (!Number.isFinite(startMs)) return `Anställd ${clean}`;
 const years = Math.max(0, Math.floor((nowMs - startMs) / (365.25 * 86_400_000)));
 return years >= 1 ? `Anställd ${clean} (${years} år)` : `Anställd ${clean} (< 1 år)`;
}

/** Formaterar ålder/födelsedag på svenska när tillåtet — returnerar alltid `''` i `audienceView === true` (Zero-Leak). @param {unknown} person @param {{ audienceView?: boolean, now?: unknown }} [opts] */
export function formatSwedishAgeOrBirthday(person, {audienceView = false, now = Date.now()} = {}) {
 if (audienceView) return '';
 const p = person && typeof person === 'object' ? /** @type {Record<string, unknown>} */ (person) : {};
 if (p.allowAge === false || p.hideAge === true || p.birthVisibility === 'hidden') return '';
 const customLabel = str(p.birthDateLabel).trim();
 const rawBirth = str(p.birthday || p.birthDate).slice(0, 10);
 const nowDate = new Date(typeof now === 'number' ? now : Date.parse(String(now)) || Date.now());
 let age = typeof p.age === 'number' && Number.isFinite(p.age) && p.age >= 0 ? Math.floor(p.age) : null;
 let dateText = '';
 if (/^\d{4}-\d{2}-\d{2}$/.test(rawBirth)) {
  const [by, bm, bd] = rawBirth.split('-').map(Number);
  if (age === null && Number.isFinite(by)) {
   const ny = nowDate.getUTCFullYear();
   const nm = nowDate.getUTCMonth() + 1;
   const nd = nowDate.getUTCDate();
   const computed = ny - by - (nm < bm || (nm === bm && nd < bd) ? 1 : 0);
   if (computed >= 0 && computed < 130) age = computed;
  }
  try {
   dateText = new Intl.DateTimeFormat('sv-SE', {day: 'numeric', month: 'long', timeZone: 'UTC'}).format(new Date(`${rawBirth}T12:00:00Z`));
  } catch {
   dateText = rawBirth;
  }
 }
 if (customLabel) return age !== null && !customLabel.includes(`${age}`) ? `${age} år · ${customLabel}` : customLabel;
 if (age !== null && dateText) return `${age} år · ${dateText}`;
 if (age !== null) return `${age} år`;
 if (dateText) return dateText;
 if (typeof p.birthYear === 'number' && Number.isFinite(p.birthYear)) return `Född ${p.birthYear}`;
 return '';
}

/** Beräknar viewport-säker position för hovringskort så det inte klipper mot skärmkanter. */
export function computeClampedCardPosition(triggerRect, cardRect = null, viewport = null, margin = 12) {
 const winW = Number(viewport?.width) || globalThis.innerWidth || 1280;
 const winH = Number(viewport?.height) || globalThis.innerHeight || 800;
 const cardW = Math.min(cardRect && cardRect.width > 0 ? cardRect.width : 336, Math.max(200, winW - margin * 2));
 const cardH = cardRect && cardRect.height > 0 ? cardRect.height : 260;
 const left = Math.min(Math.max(margin, triggerRect.left), Math.max(margin, winW - cardW - margin));
 const belowTop = triggerRect.bottom + 6;
 const aboveTop = triggerRect.top - cardH - 6;
 let top = belowTop;
 if (belowTop + cardH > winH - margin) {
  top = aboveTop >= margin ? aboveTop : Math.max(margin, winH - cardH - margin);
 }
 return {left: Math.round(left), top: Math.round(Math.max(margin, top))};
}

/** Bygger komplett DOM-träd för det rika Zero-Leak Person-hovringskortet (0 `.innerHTML =`). */
export function buildPersonHoverCardElement(doc, data, opts = {}) {
 const {person, roleTitle, department, officeName, officeId, tenureText, ageText, history, circles, roles, themeMode} = data;
 const avatarEl = createPersonAvatarElement(doc, data.badgePerson, {size: 'lg', themeMode});
 const hasOfficeHandler = typeof opts.onSelectOffice === 'function' || typeof opts.onOpenOffice === 'function';
 const officeNode = officeName
  ? hasOfficeHandler && (officeId || typeof opts.onOpenOffice === 'function')
   ? epcEl(doc, 'button', {type: 'button', class: 'epc-link', text: `Kontor: ${officeName} →`, 'data-epc-action': 'office'})
   : epcEl(doc, 'span', {text: `Kontor: ${officeName}`})
  : null;

 const safeEmail = !data.audienceView && isSafeEmail(person.email) ? str(person.email).trim() : '';
 const canMessage = typeof opts.onMessagePerson === 'function';
 const hasMessageChooser = canMessage && Boolean(safeEmail);

 const actionButtons = [
  typeof opts.onOpenProfile === 'function' ? epcEl(doc, 'button', {type: 'button', class: 'epc-btn', text: 'Profil →', 'data-epc-action': 'profile'}) : null,
  canMessage
   ? epcEl(doc, 'button', {
      type: 'button',
      class: 'epc-btn',
      text: 'Messa',
      'data-epc-action': 'message',
      'aria-expanded': hasMessageChooser ? 'false' : undefined
     })
   : null,
  typeof opts.onMentionPerson === 'function' ? epcEl(doc, 'button', {type: 'button', class: 'epc-btn', text: 'Nämn', 'data-epc-action': 'mention'}) : null
 ].filter(Boolean);

 const histText = history.length
  ? `Tidigare: ${history
     .map(h => [h.officeName, h.startsAt ? `${str(h.startsAt).slice(0, 4)}–${str(h.endsAt).slice(0, 4) || 'nu'}` : ''].filter(Boolean).join(' '))
     .join(', ')}`
  : '';

 const chips = [...roles.map(r => ({label: str(r.roleLabel || r.roleId), kind: 'role'})), ...circles.map(c => ({label: c.name, kind: 'circle'}))];

 return epcEl(doc, 'aside', {class: 'epc-card', role: 'dialog', 'aria-label': person.displayName, 'data-epc-theme': themeMode}, [
  epcEl(doc, 'div', {class: 'epc-head'}, [
   avatarEl,
   epcEl(doc, 'div', {class: 'epc-head-text'}, [
    epcEl(doc, 'div', {class: 'epc-name-row'}, [
     epcEl(doc, 'div', {class: 'epc-name', text: person.displayName}),
     safeEmail ? epcEl(doc, 'a', {class: 'epc-email-link', href: `mailto:${safeEmail}`, 'data-epc-field': 'email', text: safeEmail}) : null
    ]),
    epcEl(doc, 'div', {class: 'epc-role', text: translateSwedishRoleLabel(roleTitle) || roleTitle}),
    department && department !== officeName ? epcEl(doc, 'div', {class: 'epc-dept', text: department}) : null
   ])
  ]),
  epcEl(doc, 'div', {class: 'epc-meta'}, [
   officeNode,
   tenureText ? epcEl(doc, 'span', {'data-epc-field': 'tenure', text: tenureText}) : null,
   ageText ? epcEl(doc, 'span', {'data-epc-field': 'age', text: `Ålder: ${ageText}`}) : null,
   histText ? epcEl(doc, 'span', {'data-epc-field': 'office-history', text: histText}) : null
  ]),
  chips.length
   ? epcEl(
      doc,
      'div',
      {class: 'epc-chips', 'data-epc-circles': circles.length ? '1' : undefined},
      chips.map(ch => epcEl(doc, 'span', {class: 'epc-chip', 'data-epc-chip-kind': ch.kind, text: ch.label}))
     )
   : null,
  actionButtons.length ? epcEl(doc, 'div', {class: 'epc-actions'}, actionButtons) : null,
  hasMessageChooser
   ? epcEl(doc, 'div', {class: 'epc-message-chooser', 'data-epc-message-chooser': '1', hidden: true}, [
      epcEl(doc, 'a', {class: 'epc-btn', href: `mailto:${safeEmail}`, 'data-epc-action': 'message-mail', text: 'Mejl'}),
      epcEl(doc, 'button', {type: 'button', class: 'epc-btn', 'data-epc-action': 'message-chat', text: 'Chatt'})
     ])
   : null
 ]);
}
