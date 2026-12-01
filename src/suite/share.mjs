// Delad QR-, länk- och rumskods-hjälpare för hela Studio-sviten (Board, Pulse, Mindmap, Deck, Notes, Studio).

import {qrSvg} from '../qr/qr.mjs';
import {escHtml} from './tokens.mjs';

const TOOL_PATHS = {
 whiteboard: 'b',
 board: 'b',
 mindmap: 'm',
 pulse: 'p',
 deck: 'd',
 notes: 'n',
 ark: 'a',
 studio: 's'
};

/**
 * Löser fram publik delningslänk och kort rumskod för både C3 och fristående server.
 */
export function resolveShareInfo({roomId = '', tool = 'whiteboard', server = '', shareUrl = '', code = ''} = {}) {
 const cleanRoomId = String(roomId || '').trim();
 const explicitUrl = String(shareUrl || '').trim();
 const srv = String(server || '')
  .trim()
  .replace(/\/+$/, '');
 const origin = globalThis.location?.origin || '';

 let joinUrl = explicitUrl;
 if (!joinUrl && cleanRoomId) {
  if (srv.includes('/tools/live-studio') || (origin && globalThis.location?.pathname?.includes('/tools/live-studio'))) {
   const base = srv.startsWith('http') ? srv : `${origin}${srv || '/tools/live-studio'}`;
   joinUrl = `${base.replace(/\/+$/, '')}/rooms/${encodeURIComponent(cleanRoomId)}${tool === 'pulse' ? '?view=participant' : ''}`;
  } else {
   const seg = TOOL_PATHS[tool] || 'b';
   const base = srv.startsWith('http') ? srv : `${origin}${srv}`;
   joinUrl = `${base.replace(/\/+$/, '')}/${seg}/${encodeURIComponent(cleanRoomId)}`;
  }
 }
 if (!joinUrl) joinUrl = globalThis.location?.href || '';

 const resolvedCode = String(code || '').trim() || cleanRoomId;
 return {joinUrl, code: resolvedCode};
}

/**
 * Öppnar en skarp, alltid kvadratisk QR-modal med länk, rumskod och kopieringsknappar.
 */
export function openShareQrModal(container, {title = 'Bjud in med QR & länk', joinUrl = '', code = '', extraHtml = '', onCopied} = {}) {
 if (!container) return () => {};
 const safeUrl = String(joinUrl || globalThis.location?.href || '');
 const safeCode = String(code || '').trim();
 const svg = qrSvg(safeUrl, {size: 220, dark: '#0f172a', light: '#ffffff'});

 const existing = container.querySelector('.suite-qr-modal-backdrop');
 if (existing) existing.remove();

 const overlay = document.createElement('div');
 overlay.className = 'suite-qr-modal-backdrop';
 overlay.style.cssText =
  'position:fixed;inset:0;z-index:9998;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,23,.72);backdrop-filter:blur(6px)';

 const card = document.createElement('div');
 card.style.cssText =
  'width:min(420px,100%);background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,.28);border-radius:10px;padding:18px;box-shadow:0 24px 60px rgba(0,0,0,.55);display:grid;gap:12px;font-family:inherit';

 card.innerHTML = `
  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
   <strong style="font-size:15px">${escHtml(title)}</strong>
   <button type="button" data-sqr="close" aria-label="Stäng" style="border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.9);color:#f8fafc;border-radius:4px;padding:4px 9px;cursor:pointer;font-size:12px">✕</button>
  </div>
  <div style="display:flex;flex-direction:column;align-items:center;gap:10px">
   <div style="padding:12px;background:#ffffff;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.28);display:inline-flex;align-items:center;justify-content:center">${svg}</div>
   ${safeCode ? `<div style="display:flex;align-items:center;gap:8px;background:rgba(30,41,59,.9);border:1px solid rgba(148,163,184,.25);border-radius:6px;padding:6px 12px"><span style="font-size:11px;color:#94a3b8;text-transform:uppercase;letter-spacing:.06em">Kod</span><code style="font-size:15px;font-weight:800;letter-spacing:.06em;color:#38bdf8">${escHtml(safeCode)}</code><button type="button" data-sqr="copy-code" style="border:1px solid rgba(56,189,248,.4);background:rgba(56,189,248,.14);color:#e0f2fe;border-radius:4px;padding:3px 8px;cursor:pointer;font-size:11px;font-weight:600">Kopiera</button></div>` : ''}
  </div>
  <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center">
   <input type="text" readonly value="${escHtml(safeUrl)}" style="width:100%;min-width:0;padding:7px 9px;border-radius:6px;border:1px solid rgba(148,163,184,.3);background:#020617;color:#e2e8f0;font-size:12px" />
   <button type="button" data-sqr="copy-url" style="border:1px solid rgba(148,163,184,.3);background:#0284c7;color:#ffffff;border-radius:6px;padding:7px 12px;cursor:pointer;font-size:12px;font-weight:700">Kopiera länk</button>
  </div>
  ${extraHtml}
 `;

 overlay.append(card);
 container.append(overlay);

 const close = () => {
  overlay.remove();
  globalThis.removeEventListener?.('keydown', onKey);
 };
 const onKey = ev => {
  if (ev.key === 'Escape') {
   ev.stopPropagation();
   close();
  }
 };
 globalThis.addEventListener?.('keydown', onKey, true);

 overlay.addEventListener('click', ev => {
  if (ev.target === overlay) {
   close();
   return;
  }
  const btn = ev.target?.closest?.('[data-sqr]');
  if (!btn) return;
  const act = btn.dataset.sqr;
  if (act === 'close') close();
  else if (act === 'copy-url') {
   globalThis.navigator?.clipboard?.writeText?.(safeUrl);
   btn.textContent = 'Kopierad ✓';
   onCopied?.('url', safeUrl);
   setTimeout(() => {
    if (btn.isConnected) btn.textContent = 'Kopiera länk';
   }, 1600);
  } else if (act === 'copy-code' && safeCode) {
   globalThis.navigator?.clipboard?.writeText?.(safeCode);
   btn.textContent = 'Kopierad ✓';
   onCopied?.('code', safeCode);
   setTimeout(() => {
    if (btn.isConnected) btn.textContent = 'Kopiera';
   }, 1600);
  }
 });

 return close;
}
