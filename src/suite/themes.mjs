// Centralt, utbyggbart temaregister för hela Studio-sviten.
// Ändrar typsnitt, färger, bakgrund/atmosfär och färgpalett direkt (0 ms) i alla verktyg.

import {escHtml} from '../core/sanitize.mjs';

const esc = escHtml;

export const LEGACY_THEME_ALIASES = Object.freeze({
 ambience: 'space',
 aurora: 'space',
 sky: 'space',
 dark: 'space',
 water: 'ocean',
 light: 'simple'
});

export const THEME_PALETTE_SIZE = 10;

const LEGACY_HEX_TO_TONE = Object.freeze({
 '#fbcfe8': 4,
 '#f5d0fe': 7,
 '#ffe066': 5,
 '#ffa8c5': 4,
 '#a5d8ff': 0,
 '#b2f2bb': 3,
 '#ffc078': 8,
 '#d0bfff': 4,
 '#96f2d7': 2,
 '#ffd8a8': 8,
 '#e9ecef': 9,
 '#f1f3f5': 9,
 '#ebfbee': 3,
 '#fff4e6': 8,
 '#e7f5ff': 0,
 '#f3f0ff': 4,
 '#f8f9fa': 9,
 '#fff9db': 5,
 '#fff5f5': 6,
 '#ffffff': 9
});

function parseHexRgb(hex) {
 const m = String(hex ?? '')
  .trim()
  .match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
 if (!m) return null;
 const raw = m[1].length === 3 ? m[1].replace(/(.)/g, '$1$1') : m[1];
 return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16)];
}

function relativeLuminance(rgb) {
 const chan = c => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
 };
 return 0.2126 * chan(rgb[0]) + 0.7152 * chan(rgb[1]) + 0.0722 * chan(rgb[2]);
}

export function contrastRatio(hexA, hexB) {
 const a = parseHexRgb(hexA);
 const b = parseHexRgb(hexB);
 if (!a || !b) return 0;
 const l1 = relativeLuminance(a);
 const l2 = relativeLuminance(b);
 const hi = Math.max(l1, l2);
 const lo = Math.min(l1, l2);
 return (hi + 0.05) / (lo + 0.05);
}

export function pickReadableInk(bgHex, darkInk = '#0f172a', lightInk = '#ffffff') {
 const cDark = contrastRatio(bgHex, darkInk);
 const cLight = contrastRatio(bgHex, lightInk);
 return cLight > cDark ? lightInk : darkInk;
}

export function parseThemeTone(value) {
 if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < THEME_PALETTE_SIZE) return value;
 const raw = String(value ?? '')
  .trim()
  .toLowerCase();
 const m = raw.match(/^(?:tone|slot):([0-9])$/);
 if (m) return Number(m[1]);
 if (/^[0-9]$/.test(raw)) return Number(raw);
 return null;
}

const DEFAULT_THEME_DEFS = [
 {
  id: 'space',
  label: 'Space',
  shortLabel: 'Space',
  description: 'Kosmisk rymd med stjärnor & svävande gasmoln',
  ico: 'sparkles',
  mode: 'dark',
  surface: 'nebula',
  swatch: 'linear-gradient(135deg, #070b1e 0%, #312e81 48%, #38bdf8 100%)',
  font: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  headingFont: "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif",
  palette: [
   {hex: '#bae6fd', label: 'Stjärnljus'},
   {hex: '#c7d2fe', label: 'Nebulosa'},
   {hex: '#a5f3fc', label: 'Pulsar'},
   {hex: '#a7f3d0', label: 'Norrsken'},
   {hex: '#ddd6fe', label: 'Ametist'},
   {hex: '#fde68a', label: 'Supernova'},
   {hex: '#cbd5e1', label: 'Saturnus'},
   {hex: '#bfdbfe', label: 'Kvasar'},
   {hex: '#fed7aa', label: 'Komet'},
   {hex: '#e2e8f0', label: 'Vintergata'}
  ],
  vars: {
   bg: '#060919',
   bgImage:
    'radial-gradient(ellipse 92% 62% at 24% -6%, rgba(56, 189, 248, 0.28), transparent 66%), radial-gradient(ellipse 75% 58% at 86% 92%, rgba(168, 85, 247, 0.26), transparent 64%), linear-gradient(165deg, #050816 0%, #0d1638 52%, #13123a 100%)',
   atmo:
    'radial-gradient(ellipse 92% 62% at 24% -6%, rgba(56, 189, 248, 0.26), transparent 66%), radial-gradient(ellipse 75% 58% at 86% 92%, rgba(168, 85, 247, 0.24), transparent 64%)',
   bar: 'rgba(9, 14, 34, 0.88)',
   surface: '#10193b',
   surface2: '#172352',
   surfaceTicket: '#121d42',
   stageSurface: 'rgba(15, 24, 56, 0.8)',
   surfaceStrong: 'rgba(24, 38, 84, 0.9)',
   glass: 'rgba(10, 17, 42, 0.78)',
   secBase: 'rgba(17, 27, 62, 0.56)',
   specular: 'rgba(186, 230, 253, 0.14)',
   hoverGhost: 'rgba(186, 230, 253, 0.12)',
   line: 'rgba(148, 197, 255, 0.16)',
   lineStrong: 'rgba(125, 211, 252, 0.34)',
   dot: 'rgba(186, 230, 253, 0)',
   ink: '#f0f7ff',
   muted: '#a2bae0',
   noteInk: '#0f172a',
   accent: '#38bdf8',
   accent2: '#a855f7',
   accentSoft: 'rgba(56, 189, 248, 0.2)',
   cta: '#0369a1',
   ctaHover: '#0284c7',
   ctaInk: '#ffffff',
   vote: '#fbbf24',
   voteBg: 'rgba(251, 191, 36, 0.16)',
   voteInk: '#fde68a',
   danger: '#fb7185',
   dangerSoft: 'rgba(251, 113, 133, 0.16)'
  }
 },
 {
  id: 'ocean',
  label: 'Ocean',
  shortLabel: 'Ocean',
  description: 'Levande havsdjup med mjuka vågor & turkost ljus',
  ico: 'droplets',
  mode: 'dark',
  surface: 'ocean',
  swatch: 'linear-gradient(135deg, #031c24 0%, #0284c7 48%, #2dd4bf 100%)',
  font: "'Outfit', 'Nunito Sans', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  headingFont: "'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif",
  palette: [
   {hex: '#99f6e4', label: 'Turkos'},
   {hex: '#a5f3fc', label: 'Aqua'},
   {hex: '#bae6fd', label: 'Lagun'},
   {hex: '#bbf7d0', label: 'Sjögräs'},
   {hex: '#d9f99d', label: 'Algljus'},
   {hex: '#fef08a', label: 'Solglitter'},
   {hex: '#fed7aa', label: 'Korall'},
   {hex: '#c4b5fd', label: 'Djuphav'},
   {hex: '#cbd5e1', label: 'Pärlemor'},
   {hex: '#e0f2fe', label: 'Skum'}
  ],
  vars: {
   bg: '#031820',
   bgImage:
    'radial-gradient(ellipse 88% 58% at 18% -4%, rgba(45, 212, 191, 0.28), transparent 64%), radial-gradient(ellipse 76% 56% at 84% 94%, rgba(14, 165, 233, 0.26), transparent 64%), linear-gradient(175deg, #03161e 0%, #06313e 54%, #083d4a 100%)',
   atmo:
    'radial-gradient(ellipse 88% 58% at 18% -4%, rgba(45, 212, 191, 0.26), transparent 64%), radial-gradient(ellipse 76% 56% at 84% 94%, rgba(14, 165, 233, 0.24), transparent 64%)',
   bar: 'rgba(4, 29, 38, 0.88)',
   surface: '#072a36',
   surface2: '#0b3847',
   surfaceTicket: '#09303d',
   stageSurface: 'rgba(7, 42, 54, 0.8)',
   surfaceStrong: 'rgba(11, 56, 71, 0.9)',
   glass: 'rgba(5, 31, 40, 0.78)',
   secBase: 'rgba(8, 43, 55, 0.56)',
   specular: 'rgba(153, 246, 228, 0.14)',
   hoverGhost: 'rgba(103, 232, 249, 0.12)',
   line: 'rgba(103, 232, 249, 0.18)',
   lineStrong: 'rgba(45, 212, 191, 0.36)',
   dot: 'rgba(165, 243, 252, 0)',
   ink: '#ecfeff',
   muted: '#8fd7e1',
   noteInk: '#06202a',
   accent: '#22d3ee',
   accent2: '#2dd4bf',
   accentSoft: 'rgba(34, 211, 238, 0.22)',
   cta: '#0e7490',
   ctaHover: '#0891b2',
   ctaInk: '#ffffff',
   vote: '#fbbf24',
   voteBg: 'rgba(251, 191, 36, 0.16)',
   voteInk: '#fde68a',
   danger: '#fb7185',
   dangerSoft: 'rgba(251, 113, 133, 0.16)'
  }
 },
 {
  id: 'simple',
  label: 'Simple',
  shortLabel: 'Simple',
  description: 'Avskalat ljust papper med skarpt fokus',
  ico: 'sun',
  mode: 'light',
  surface: 'clean',
  swatch: 'linear-gradient(135deg, #ffffff 0%, #e2e8f0 60%, #2563eb 100%)',
  font: "'Inter', 'Helvetica Neue', system-ui, -apple-system, 'Segoe UI', sans-serif",
  headingFont: "'Inter', 'Helvetica Neue', system-ui, sans-serif",
  palette: [
   {hex: '#fef08a', label: 'Klassisk gul'},
   {hex: '#bfdbfe', label: 'Klarblå'},
   {hex: '#bbf7d0', label: 'Salvia'},
   {hex: '#fed7aa', label: 'Aprikos'},
   {hex: '#e9d5ff', label: 'Lila'},
   {hex: '#fecdd3', label: 'Blush'},
   {hex: '#a5f3fc', label: 'Isblå'},
   {hex: '#fde68a', label: 'Varm sand'},
   {hex: '#e2e8f0', label: 'Skiffer'},
   {hex: '#ffffff', label: 'Papper'}
  ],
  vars: {
   bg: '#f6f7f9',
   bgImage: 'linear-gradient(180deg, #fafbfc 0%, #f1f4f8 100%)',
   atmo: 'radial-gradient(ellipse 80% 45% at 50% 0%, rgba(255, 255, 255, 0.9), transparent 72%)',
   bar: 'rgba(255, 255, 255, 0.96)',
   surface: '#ffffff',
   surface2: '#f1f5f9',
   surfaceTicket: '#ffffff',
   stageSurface: 'rgba(255, 255, 255, 0.96)',
   surfaceStrong: '#ffffff',
   glass: 'rgba(255, 255, 255, 0.94)',
   secBase: 'rgba(255, 255, 255, 0.78)',
   specular: 'rgba(255, 255, 255, 0.95)',
   hoverGhost: 'rgba(15, 23, 42, 0.06)',
   line: 'rgba(15, 23, 42, 0.13)',
   lineStrong: 'rgba(15, 23, 42, 0.24)',
   dot: 'rgba(15, 23, 42, 0.14)',
   ink: '#0f172a',
   muted: '#475569',
   noteInk: '#0f172a',
   accent: '#1d4ed8',
   accent2: '#0f766e',
   accentSoft: 'rgba(29, 78, 216, 0.11)',
   cta: '#18181b',
   ctaHover: '#27272a',
   ctaInk: '#ffffff',
   vote: '#b45309',
   voteBg: '#fef3c7',
   voteInk: '#92400e',
   ok: '#047857',
   okSoft: 'rgba(4, 120, 87, 0.11)',
   warn: '#b45309',
   warnSoft: 'rgba(180, 83, 9, 0.11)',
   info: '#0369a1',
   infoSoft: 'rgba(3, 105, 161, 0.11)',
   danger: '#be123c',
   dangerSoft: 'rgba(190, 18, 60, 0.1)',
   modalSurface: 'rgba(255, 255, 255, 0.98)',
   backdrop: 'rgba(15, 23, 42, 0.42)'
  }
 },
 {
  id: 'consid',
  label: 'Consid',
  shortLabel: 'Consid',
  description: 'Burgundy, hallonröd accent & varmt guld',
  ico: 'sparkles',
  mode: 'dark',
  surface: 'consid',
  swatch: 'linear-gradient(135deg, #270b16 0%, #b5123d 62%, #e5b982 100%)',
  font: "'Consid Sans', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
  headingFont: "'Consid Sans', Georgia, serif",
  palette: [
   {hex: '#ffd6df', label: 'Hallonros'},
   {hex: '#ffe5cc', label: 'Persika'},
   {hex: '#fde8b2', label: 'Champagne'},
   {hex: '#d8ece4', label: 'Salvia'},
   {hex: '#e8d5e7', label: 'Plommon'},
   {hex: '#f5e6d8', label: 'Sand'},
   {hex: '#f9c6d3', label: 'Cerise'},
   {hex: '#dbeafe', label: 'Midnattston'},
   {hex: '#e7e5e4', label: 'Marmor'},
   {hex: '#f3e8eb', label: 'Silke'}
  ],
  vars: {
   bg: '#19070f',
   bgImage:
    'radial-gradient(ellipse 88% 55% at 48% -6%, rgba(225, 29, 72, 0.28), transparent 65%), radial-gradient(ellipse 68% 52% at 86% 92%, rgba(229, 185, 130, 0.2), transparent 66%), linear-gradient(168deg, #16060d 0%, #2d0d1c 56%, #391224 100%)',
   atmo:
    'radial-gradient(ellipse 88% 55% at 48% -6%, rgba(225, 29, 72, 0.26), transparent 65%), radial-gradient(ellipse 68% 52% at 86% 92%, rgba(229, 185, 130, 0.18), transparent 66%)',
   bar: 'rgba(32, 10, 19, 0.88)',
   surface: '#260c17',
   surface2: '#351221',
   surfaceTicket: '#2e0f1c',
   stageSurface: 'rgba(39, 13, 24, 0.82)',
   surfaceStrong: 'rgba(54, 19, 34, 0.9)',
   glass: 'rgba(32, 10, 20, 0.8)',
   secBase: 'rgba(38, 13, 24, 0.6)',
   specular: 'rgba(244, 210, 198, 0.14)',
   hoverGhost: 'rgba(244, 210, 198, 0.11)',
   line: 'rgba(244, 210, 198, 0.16)',
   lineStrong: 'rgba(225, 29, 72, 0.38)',
   dot: 'rgba(244, 210, 198, 0)',
   ink: '#faf3f5',
   muted: '#caa8b3',
   noteInk: '#260b16',
   accent: '#fb7185',
   accent2: '#e5b982',
   accentSoft: 'rgba(225, 29, 72, 0.24)',
   cta: '#be123c',
   ctaHover: '#e11d48',
   ctaInk: '#ffffff',
   vote: '#e5b982',
   voteBg: 'rgba(229, 185, 130, 0.18)',
   voteInk: '#fde8b2',
   danger: '#fda4af',
   dangerSoft: 'rgba(251, 113, 133, 0.18)'
  }
 },
 {
  id: 'christmas',
  label: 'Christmas',
  shortLabel: 'Christmas',
  description: 'Nordisk granskog, fallande snö & varm julglöd',
  ico: 'treePine',
  mode: 'dark',
  surface: 'christmas',
  swatch: 'linear-gradient(135deg, #071913 0%, #166534 52%, #b91c1c 100%)',
  font: "'Consid Sans', Georgia, 'Times New Roman', serif",
  headingFont: "Georgia, 'Consid Sans', serif",
  palette: [
   {hex: '#fef08a', label: 'Ljusguld'},
   {hex: '#bbf7d0', label: 'Granbarr'},
   {hex: '#fecaca', label: 'Tomteröd'},
   {hex: '#fed7aa', label: 'Pepparkaka'},
   {hex: '#e0f2fe', label: 'Rimfrost'},
   {hex: '#fde68a', label: 'Stjärnglans'},
   {hex: '#d1fae5', label: 'Mistel'},
   {hex: '#fde2e4', label: 'Polkagris'},
   {hex: '#e2e8f0', label: 'Vinterskiffer'},
   {hex: '#f8fafc', label: 'Snöfall'}
  ],
  vars: {
   bg: '#071a12',
   bgImage:
    'radial-gradient(ellipse 84% 52% at 50% -6%, rgba(250, 204, 21, 0.22), transparent 64%), radial-gradient(ellipse 65% 48% at 85% 95%, rgba(185, 28, 28, 0.24), transparent 65%), linear-gradient(170deg, #061710 0%, #0d2b1f 54%, #113425 100%)',
   atmo:
    'radial-gradient(ellipse 84% 52% at 50% -6%, rgba(250, 204, 21, 0.22), transparent 64%), radial-gradient(ellipse 65% 48% at 85% 95%, rgba(185, 28, 28, 0.2), transparent 65%)',
   bar: 'rgba(9, 29, 21, 0.88)',
   surface: '#0f271e',
   surface2: '#153629',
   surfaceTicket: '#122c22',
   stageSurface: 'rgba(15, 41, 30, 0.82)',
   surfaceStrong: 'rgba(21, 56, 42, 0.9)',
   glass: 'rgba(12, 33, 24, 0.8)',
   secBase: 'rgba(15, 39, 29, 0.58)',
   specular: 'rgba(253, 230, 138, 0.16)',
   hoverGhost: 'rgba(253, 230, 138, 0.12)',
   line: 'rgba(250, 204, 21, 0.2)',
   lineStrong: 'rgba(250, 204, 21, 0.4)',
   dot: 'rgba(235, 245, 240, 0)',
   ink: '#f6faf7',
   muted: '#a7c6b6',
   noteInk: '#0c1f17',
   accent: '#facc15',
   accent2: '#f43f5e',
   accentSoft: 'rgba(250, 204, 21, 0.2)',
   cta: '#b91c1c',
   ctaHover: '#dc2626',
   ctaInk: '#fff8ed',
   vote: '#fbbf24',
   voteBg: 'rgba(251, 191, 36, 0.18)',
   voteInk: '#fde68a',
   danger: '#fca5a5',
   dangerSoft: 'rgba(248, 113, 113, 0.18)'
  }
 }
];

const THEME_REGISTRY = [...DEFAULT_THEME_DEFS];
const THEME_MAP = new Map(THEME_REGISTRY.map(t => [t.id, t]));

export const SUITE_THEMES = THEME_REGISTRY;

export function resolveColorTone(color) {
 const direct = parseThemeTone(color);
 if (direct !== null) return direct;
 const raw = String(color ?? '')
  .trim()
  .toLowerCase();
 if (!raw) return null;
 if (LEGACY_HEX_TO_TONE[raw] !== undefined) return LEGACY_HEX_TO_TONE[raw];
 for (const t of THEME_REGISTRY) {
  const idx = t.palette.findIndex(p => p.hex.toLowerCase() === raw);
  if (idx >= 0) return idx % THEME_PALETTE_SIZE;
 }
 return null;
}

export function normalizeStudioThemeId(rawId) {
 const raw = String(rawId ?? '')
  .trim()
  .toLowerCase();
 if (!raw || raw === 'system') {
  const prefersDark = globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? true;
  return prefersDark ? 'space' : 'simple';
 }
 const mapped = LEGACY_THEME_ALIASES[raw] ?? raw;
 return THEME_MAP.has(mapped) ? mapped : 'space';
}

export function listStudioThemes() {
 return [...THEME_REGISTRY];
}

export function getStudioTheme(themeId) {
 const id = normalizeStudioThemeId(themeId);
 return THEME_MAP.get(id) ?? THEME_REGISTRY[0];
}

export function getThemePalette(themeId) {
 return getStudioTheme(themeId).palette;
}

export function getThemePaletteHexes(themeId) {
 return getThemePalette(themeId).map(p => p.hex);
}

/**
 * Registrera ett nytt eller uppdaterat tema i körning (för framtida teman & konfiguration).
 */
export function registerStudioTheme(def) {
 if (!def || typeof def.id !== 'string' || !def.id.trim()) {
  throw new Error('Ett Studio-tema kräver ett giltigt id.');
 }
 const id = def.id.trim().toLowerCase();
 const base = THEME_MAP.get(normalizeStudioThemeId(def.extends || 'space')) ?? THEME_REGISTRY[0];
 const merged = {
  ...base,
  ...def,
  id,
  label: def.label || id,
  shortLabel: def.shortLabel || def.label || id,
  mode: def.mode === 'light' ? 'light' : 'dark',
  palette: Array.isArray(def.palette) && def.palette.length ? def.palette : base.palette,
  vars: {...base.vars, ...(def.vars || {})}
 };
 const idx = THEME_REGISTRY.findIndex(t => t.id === id);
 if (idx >= 0) THEME_REGISTRY[idx] = merged;
 else THEME_REGISTRY.push(merged);
 THEME_MAP.set(id, merged);
 return merged;
}

export function unregisterStudioTheme(themeId) {
 const id = String(themeId ?? '')
  .trim()
  .toLowerCase();
 if (DEFAULT_THEME_DEFS.some(t => t.id === id)) return false;
 const idx = THEME_REGISTRY.findIndex(t => t.id === id);
 if (idx < 0) return false;
 THEME_REGISTRY.splice(idx, 1);
 THEME_MAP.delete(id);
 return true;
}

/**
 * Applicera ett Studio-tema på ett DOM-/Shadow-element utan omladdning (0 ms).
 * Sätter data-theme, data-theme-mode samt alla CSS-variabler för typsnitt, färg, bakgrund och palett.
 */
export function applyStudioTheme(targetEl, themeId) {
 if (Array.isArray(targetEl)) {
  const theme = getStudioTheme(themeId);
  for (const el of targetEl) {
   if (el) applyStudioTheme(el, theme.id);
  }
  return theme;
 }
 const theme = getStudioTheme(themeId);
 if (!targetEl) return theme;
 const v = theme.vars;
 const isLight = theme.mode === 'light';
 targetEl.setAttribute?.('data-theme', theme.id);
 targetEl.setAttribute?.('data-theme-mode', theme.mode);
 const s = targetEl.style;
 if (!s || typeof s.setProperty !== 'function') return theme;
 s.setProperty('--suite-font', theme.font);
 s.setProperty('--suite-heading-font', theme.headingFont || theme.font);
 s.setProperty('--font', theme.font);
 s.setProperty('--font-heading', theme.headingFont || theme.font);
 s.setProperty('--bg', v.bg);
 s.setProperty('--c-bg', v.bg);
 s.setProperty('--suite-bg', v.bg);
 s.setProperty('--bg-image', v.bgImage);
 s.setProperty('--stage-bg', v.bg);
 s.setProperty('--atmo', v.atmo);
 s.setProperty('--bar', v.bar);
 s.setProperty('--c-bar', v.bar);
 s.setProperty('--surface', v.surface);
 s.setProperty('--c-surface', v.surface);
 s.setProperty('--suite-surface', v.surface);
 s.setProperty('--surface-2', v.surface2);
 s.setProperty('--c-surface-2', v.surface2);
 s.setProperty('--suite-surface-2', v.surface2);
 s.setProperty('--surface-ticket', v.surfaceTicket);
 s.setProperty('--stage-surface', v.stageSurface);
 s.setProperty('--surface-strong', v.surfaceStrong);
 s.setProperty('--glass', v.glass);
 s.setProperty('--sec-base', v.secBase);
 s.setProperty('--specular', v.specular);
 s.setProperty('--hover-ghost', v.hoverGhost);
 s.setProperty('--line', v.line);
 s.setProperty('--c-line', v.line);
 s.setProperty('--suite-line', v.line);
 s.setProperty('--line-strong', v.lineStrong);
 s.setProperty('--border', v.line);
 s.setProperty('--c-border', v.line);
 s.setProperty('--c-border-strong', v.lineStrong);
 s.setProperty('--stage-line', v.line);
 s.setProperty('--dot', v.dot);
 s.setProperty('--ink', v.ink);
 s.setProperty('--c-ink', v.ink);
 s.setProperty('--suite-ink', v.ink);
 s.setProperty('--text', v.ink);
 s.setProperty('--stage-ink', v.ink);
 s.setProperty('--muted', v.muted);
 s.setProperty('--c-muted', v.muted);
 s.setProperty('--suite-muted', v.muted);
 s.setProperty('--stage-muted', v.muted);
 s.setProperty('--note-ink', v.noteInk);
 s.setProperty('--accent', v.accent);
 s.setProperty('--c-accent', v.accent);
 s.setProperty('--suite-accent', v.accent);
 s.setProperty('--accent-2', v.accent2);
 s.setProperty('--accent-soft', v.accentSoft);
 s.setProperty('--c-accent-soft', v.accentSoft);
 s.setProperty('--stage-accent', v.accent);
 s.setProperty('--stage-accent-2', v.accent2);
 s.setProperty('--cta', v.cta);
 s.setProperty('--cta-hover', v.ctaHover);
 s.setProperty('--cta-ink', v.ctaInk);
 s.setProperty('--vote', v.vote);
 s.setProperty('--vote-bg', v.voteBg);
 s.setProperty('--vote-ink', v.voteInk);
 s.setProperty('--ok', v.ok || (isLight ? '#047857' : '#34d399'));
 s.setProperty('--c-ok', v.ok || (isLight ? '#047857' : '#34d399'));
 s.setProperty('--ok-soft', v.okSoft || (isLight ? 'rgba(4, 120, 87, 0.11)' : 'rgba(16, 185, 129, 0.16)'));
 s.setProperty('--warn', v.warn || (isLight ? '#b45309' : '#fbbf24'));
 s.setProperty('--c-warn', v.warn || (isLight ? '#b45309' : '#fbbf24'));
 s.setProperty('--warn-soft', v.warnSoft || (isLight ? 'rgba(180, 83, 9, 0.11)' : 'rgba(245, 158, 11, 0.16)'));
 s.setProperty('--info', v.info || (isLight ? '#0369a1' : '#38bdf8'));
 s.setProperty('--c-info', v.info || (isLight ? '#0369a1' : '#38bdf8'));
 s.setProperty('--info-soft', v.infoSoft || (isLight ? 'rgba(3, 105, 161, 0.11)' : 'rgba(56, 189, 248, 0.16)'));
 s.setProperty('--danger', v.danger);
 s.setProperty('--c-danger', v.danger);
 s.setProperty('--danger-soft', v.dangerSoft);
 s.setProperty('--c-danger-soft', v.dangerSoft);
 s.setProperty('--c-modal-surface', v.modalSurface || (isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(11, 14, 22, 0.95)'));
 s.setProperty('--c-backdrop', v.backdrop || (isLight ? 'rgba(15, 23, 42, 0.42)' : 'rgba(4, 6, 11, 0.74)'));
 for (let idx = 0; idx < THEME_PALETTE_SIZE; idx++) {
  const p = theme.palette[idx % theme.palette.length];
  if (!p) continue;
  s.setProperty(`--palette-${idx}`, p.hex);
  s.setProperty(`--tone-${idx}`, p.hex);
  s.setProperty(`--tone-ink-${idx}`, p.ink || pickReadableInk(p.hex, v.noteInk, '#ffffff'));
 }
 s.fontFamily = theme.font;
 return theme;
}

/**
 * @param {unknown} node
 * @returns {{ mode: 'light' | 'dark', themeId: string | null } | null}
 */
function readNodeThemeInfo(node) {
 if (!node || typeof node !== 'object') return null;
 const elLike = /** @type {{getAttribute?: (k: string) => string | null, dataset?: Record<string, string>}} */ (node);
 const getAttr = typeof elLike.getAttribute === 'function' ? k => elLike.getAttribute(k) : () => null;
 const ds = elLike.dataset && typeof elLike.dataset === 'object' ? elLike.dataset : null;
 const direct = getAttr('data-theme-mode') || getAttr('data-concept-theme-mode') || ds?.themeMode || ds?.conceptThemeMode;
 const rawTheme = getAttr('data-theme') || getAttr('data-concept-theme') || ds?.theme || ds?.conceptTheme;
 const themeId = rawTheme ? getStudioTheme(rawTheme).id : null;
 if (direct === 'light' || direct === 'dark') {
  return {mode: direct, themeId};
 }
 if (themeId) {
  return {mode: getStudioTheme(themeId).mode === 'light' ? 'light' : 'dark', themeId};
 }
 return null;
}

/**
 * Löser upp aktivt tema-id och `'light' | 'dark'` från närmaste element, ShadowRoot-host eller dokumentrot.
 * @param {Node | Element | ShadowRoot | null | undefined} sourceEl
 * @returns {{ mode: 'light' | 'dark', themeId: string | null }}
 */
export function resolveElementThemeInfo(sourceEl) {
 let cur = /** @type {Node | Element | ShadowRoot | null | undefined} */ (sourceEl);
 const seen = new Set();
 const themeSel = '[data-theme-mode],[data-theme],[data-concept-theme-mode],[data-concept-theme]';
 while (cur && !seen.has(cur)) {
  seen.add(cur);
  const direct = readNodeThemeInfo(cur);
  if (direct) return /** @type {{ mode: 'light' | 'dark', themeId: string | null }} */ (direct);
  const elLike =
   /** @type {{ closest?: (s: string) => Element | null, host?: Element, getRootNode?: () => Node, querySelector?: (s: string) => Element | null }} */ (cur);
  const ancestor = elLike.closest?.(themeSel);
  const fromAnc = readNodeThemeInfo(ancestor);
  if (fromAnc) return /** @type {{ mode: 'light' | 'dark', themeId: string | null }} */ (fromAnc);
  if (elLike.host) {
   cur = elLike.host;
   continue;
  }
  const root = typeof elLike.getRootNode === 'function' ? elLike.getRootNode() : null;
  if (root && root !== cur && !seen.has(root)) {
   cur = root;
   continue;
  }
  const inner = elLike.querySelector?.(themeSel);
  const fromInner = readNodeThemeInfo(inner);
  if (fromInner) return /** @type {{ mode: 'light' | 'dark', themeId: string | null }} */ (fromInner);
  break;
 }
 const bodyInfo = readNodeThemeInfo(globalThis.document?.body);
 if (bodyInfo) return /** @type {{ mode: 'light' | 'dark', themeId: string | null }} */ (bodyInfo);
 const docInfo = readNodeThemeInfo(globalThis.document?.documentElement);
 if (docInfo) return /** @type {{ mode: 'light' | 'dark', themeId: string | null }} */ (docInfo);
 return {mode: 'dark', themeId: null};
}

/**
 * Löser upp `'light' | 'dark'` från närmaste element, ShadowRoot-host eller dokumentrot.
 * @param {Node | Element | ShadowRoot | null | undefined} sourceEl
 * @returns {'light' | 'dark'}
 */
export function resolveElementThemeMode(sourceEl) {
 return resolveElementThemeInfo(sourceEl).mode;
}

/**
 * Synkar `data-theme-mode` och temavariabler till en fristående modal/meny.
 * @param {HTMLElement | null | undefined} overlayEl
 * @param {Node | Element | ShadowRoot | null | undefined} [sourceEl]
 * @param {'light' | 'dark' | null} [explicitMode]
 */
export function syncOverlayThemeMode(overlayEl, sourceEl = null, explicitMode = null) {
 if (!overlayEl || typeof overlayEl.setAttribute !== 'function') return 'dark';
 const info = resolveElementThemeInfo(sourceEl);
 const mode = explicitMode === 'light' || explicitMode === 'dark' ? explicitMode : info.mode;
 const resolvedThemeId = mode === 'light' ? 'simple' : info.mode === 'dark' && info.themeId ? info.themeId : 'space';
 applyStudioTheme(overlayEl, resolvedThemeId);
 overlayEl.setAttribute('data-theme-mode', mode);
 return mode;
}

export function renderThemePickerOptions(activeThemeId, {attrName = 'data-theme-opt', buttonClass = 'suite-theme-opt'} = {}) {
 const active = normalizeStudioThemeId(activeThemeId);
 return listStudioThemes()
  .map(t => {
   const isOn = t.id === active;
   const dots = t.palette
    .slice(0, 4)
    .map(p => `<i style="background:${esc(p.hex)}"></i>`)
    .join('');
   return `<button type="button" role="menuitemradio" aria-checked="${isOn ? 'true' : 'false'}" ${attrName}="${esc(t.id)}" class="${esc(buttonClass)}${isOn ? ' on' : ''}">
    <span class="suite-theme-chip" style="background:${esc(t.swatch)}" aria-hidden="true"></span>
    <span class="suite-theme-copy">
     <strong>${esc(t.label)}</strong>
     <small>${esc(t.description)}</small>
    </span>
    <span class="suite-theme-dots" aria-hidden="true">${dots}</span>
    <span class="suite-theme-check" aria-hidden="true">${isOn ? '✓' : ''}</span>
   </button>`;
  })
  .join('');
}
