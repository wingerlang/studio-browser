// Delade konstanter, färgpalett, teman, vattenmärke och timer-hjälpare för hela Studio-sviten.

export const SUITE_PALETTE = [
 {hex: '#fff3a8', label: 'Solgul'},
 {hex: '#ffd8be', label: 'Persika'},
 {hex: '#ffc9de', label: 'Rosa'},
 {hex: '#d8f5a2', label: 'Lime'},
 {hex: '#b2f2bb', label: 'Mint'},
 {hex: '#a5d8ff', label: 'Himmel'},
 {hex: '#d0bfff', label: 'Lavendel'},
 {hex: '#38bdf8', label: 'Cyan'},
 {hex: '#a855f7', label: 'Violett'},
 {hex: '#f43f5e', label: 'Hallon'}
];

export const SUITE_THEMES = [
 {id: 'aurora', label: 'Midnatt & Aurora'},
 {id: 'consid', label: 'Consid Vinröd'},
 {id: 'dark', label: 'Mörk Studio'},
 {id: 'light', label: 'Nordisk Ljus'},
 {id: 'christmas', label: 'Julstämning'}
];

export const SUITE_SURFACES = [
 {id: 'nebula', label: 'Kosmisk Nebulosa'},
 {id: 'aurora', label: 'Norrsken & Stjärnor'},
 {id: 'void', label: 'Djup Rymd & Stoft'},
 {id: 'solar', label: 'Solstorm & Koppar'},
 {id: 'cyber', label: 'Kvantnät & Indigo'},
 {id: 'clean', label: 'Stilla Studio'}
];

export function renderSurfaceBackdrop(surfaceId = 'nebula') {
 const id = SUITE_SURFACES.some(s => s.id === surfaceId) ? surfaceId : 'nebula';
 if (id === 'clean') {
  return '<div class="suite-surface" data-surface="clean" aria-hidden="true"></div>';
 }
 return `<div class="suite-surface" data-surface="${id}" aria-hidden="true"><div class="suite-nebula-a"></div><div class="suite-nebula-b"></div><div class="suite-stars-1"></div><div class="suite-stars-2"></div><div class="suite-vignette"></div></div>`;
}

export function loadViewState(roomId, fallback = {}) {
 if (!roomId || typeof localStorage === 'undefined') return fallback;
 try {
  const raw = localStorage.getItem(`emergens.studio.view.${roomId}`);
  if (!raw) return fallback;
  return {...fallback, ...JSON.parse(raw)};
 } catch {
  return fallback;
 }
}

export function saveViewState(roomId, patch) {
 if (!roomId || typeof localStorage === 'undefined') return;
 try {
  const cur = loadViewState(roomId, {});
  localStorage.setItem(`emergens.studio.view.${roomId}`, JSON.stringify({...cur, ...patch, updatedAt: Date.now()}));
 } catch {
  // Ignorera vid fullt localStorage eller privat läge
 }
}

export const escHtml = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

export function formatTimerMs(ms) {
 const total = Math.max(0, Math.ceil(ms / 1000));
 const m = Math.floor(total / 60);
 const s = total % 60;
 return `${m}:${String(s).padStart(2, '0')}`;
}

export function renderWatermarkMarkup(wm) {
 if (!wm || (wm.preset === 'none' && !wm.text && !wm.imageUrl)) return '';
 if (wm.preset === 'consid') {
  return `<div class="wm-svg" aria-hidden="true"><svg viewBox="0 0 280 64" width="320" height="74" fill="currentColor"><text x="50%" y="46" text-anchor="middle" font-family="'Consid Sans', sans-serif" font-weight="800" font-size="44" letter-spacing="6">CONSID</text></svg>${wm.text ? `<span style="display:block;font-size:14px;letter-spacing:2px;margin-top:4px">${escHtml(wm.text)}</span>` : ''}</div>`;
 }
 if (wm.preset === 'image' && wm.imageUrl) {
  return `<img class="wm-img" src="${escHtml(wm.imageUrl)}" alt="">${wm.text ? `<span>${escHtml(wm.text)}</span>` : ''}`;
 }
 return `<span>${escHtml(wm.text)}</span>`;
}
