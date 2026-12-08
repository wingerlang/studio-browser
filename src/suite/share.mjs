// Delad QR-, länk- och rumskods-hjälpare för hela Studio-sviten (Board, Pulse, Mindmap, Deck, Notes, Studio).

import {escHtml} from '../core/sanitize.mjs';
import {qrSvg} from '../qr/qr.mjs';
import {pushCanvasSelection, writeClipboardEntryToNative} from './clipboardHistory.mjs';
import {getHostAdapter} from './hostAdapter.mjs';
import {syncOverlayThemeMode} from './themes.mjs';
import {handleTopSuiteOverlayEscape, pushSuiteOverlay, removeSuiteOverlay, trackOpenSuiteModal} from './toolElementBase.mjs';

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
  const adapter = getHostAdapter();
  if (typeof adapter.shareUrlBuilder === 'function') {
   joinUrl = String(adapter.shareUrlBuilder({roomId: cleanRoomId, tool, server: srv}) || '');
  }
  if (!joinUrl) {
   const seg = TOOL_PATHS[tool] || 'b';
   const base = srv.startsWith('http') ? srv : `${origin}${srv}`;
   joinUrl = `${base.replace(/\/+$/, '')}/${seg}/${encodeURIComponent(cleanRoomId)}`;
  }
 }
 if (!joinUrl) joinUrl = globalThis.location?.href || '';

 const resolvedCode = String(code || '').trim() || cleanRoomId;
 return {joinUrl, code: resolvedCode};
}

function registerQrModalOpen(el, open) {
 trackOpenSuiteModal(el, open);
}

/**
 * Formaterar en kort värdadress för QR-visning (t.ex. `app.exempel.se`).
 */
export function formatQrHostHint(joinUrl = '') {
 const url = String(joinUrl || '').trim();
 if (!url || url === '/') return '';
 return url.replace(/^https?:\/\//i, '').replace(/\/(b|d|m|n|p|a|s|c\/r|tools)\/.*$/, '');
}

/**
 * Renderar ett enhetligt, skarpt och tillgängligt QR-kort (används i Deck, Board, Mindmap, Notes, Ark & modaler).
 */
export function renderUnifiedQrCardHtml({joinUrl = '', code = '', label = '', hostHint = '', size = 172, compact = false, showMeta = true} = {}) {
 const safeUrl = String(joinUrl || globalThis.location?.href || '/').trim() || '/';
 const safeCode = String(code || '').trim();
 const safeLabel = String(label || '').trim();
 const resolvedHost = hostHint || formatQrHostHint(safeUrl);
 const svg = qrSvg(safeUrl, {size: Number(size) || (compact ? 136 : 172), border: 2, dark: '#0f172a', light: '#ffffff'});
 return `<div class="suite-qr-card${compact ? ' is-compact' : ''}">
  <div class="suite-qr-frame">${svg}</div>
  ${
   showMeta
    ? `<div class="suite-qr-meta">
     ${safeLabel ? `<div class="suite-qr-label">${escHtml(safeLabel)}</div>` : ''}
     ${resolvedHost ? `<small class="suite-qr-host">Gå med på <b>${escHtml(resolvedHost)}</b></small>` : ''}
     ${safeCode ? `<span class="suite-qr-code-badge" aria-label="Rumskod ${escHtml(safeCode)}">${escHtml(safeCode)}</span>` : ''}
    </div>`
    : ''
  }
 </div>`;
}

/**
 * Öppnar en enhetlig, alltid kvadratisk och temaanpassad QR-modal med länk, rumskod och helskärmsvisning.
 * @param {HTMLElement | ShadowRoot | null} container
 * @param {{ title?: string, joinUrl?: string, code?: string, extraHtml?: string, extraText?: string, themeSourceEl?: Node | Element | ShadowRoot | null, onPresent?: (info: { joinUrl: string, code: string, title: string }) => void, onCopied?: (kind: 'url' | 'code', value: string) => void }} [opts]
 */
export function openShareQrModal(
 container,
 {title = 'Bjud in med QR & länk', joinUrl = '', code = '', extraHtml = '', themeSourceEl = null, onPresent = undefined, onCopied = undefined} = {}
) {
 if (!container) return () => {};
 const doc = container.ownerDocument || globalThis.document;
 if (!doc) return () => {};
 const safeUrl = String(joinUrl || globalThis.location?.href || '');
 const safeCode = String(code || '').trim();
 const hostHint = formatQrHostHint(safeUrl);

 const existing = container.querySelector('.suite-qr-modal-backdrop');
 if (existing) {
  registerQrModalOpen(existing, false);
  existing.remove();
 }
 container.querySelectorAll?.('.suite-qr-fullscreen')?.forEach?.(oldFs => {
  registerQrModalOpen(oldFs, false);
  oldFs.remove();
 });

 const overlay = doc.createElement('div');
 overlay.className = 'suite-qr-modal-backdrop';
 syncOverlayThemeMode(overlay, themeSourceEl || container);
 overlay.setAttribute('role', 'dialog');
 overlay.setAttribute('aria-modal', 'true');
 overlay.setAttribute('aria-label', title);

 const card = doc.createElement('div');
 card.className = 'suite-qr-dialog';

 const qrCardHtml = renderUnifiedQrCardHtml({
  joinUrl: safeUrl,
  code: safeCode,
  hostHint,
  size: 220,
  compact: false,
  showMeta: Boolean(safeCode || hostHint)
 });

 card.innerHTML = `
  <div class="suite-qr-dialog-head">
   <strong>${escHtml(title)}</strong>
   <button type="button" class="suite-qr-close-btn" data-sqr="close" aria-label="Stäng">✕</button>
  </div>
  <div class="suite-qr-dialog-center">
   ${qrCardHtml}
   ${
    safeCode
     ? `<div class="suite-qr-copy-code-row">
      <span>Kod</span>
      <code>${escHtml(safeCode)}</code>
      <button type="button" class="suite-qr-btn subtle" data-sqr="copy-code">Kopiera kod</button>
     </div>`
     : ''
   }
  </div>
  <div class="suite-qr-url-row">
   <input type="text" readonly value="${escHtml(safeUrl)}" aria-label="Delningslänk" />
   <button type="button" class="suite-qr-btn primary" data-sqr="copy-url">Kopiera länk</button>
  </div>
  <div class="suite-qr-dialog-actions">
   <button type="button" class="suite-qr-btn" data-sqr="present">⤢ Visa i helskärm</button>
   <button type="button" class="suite-qr-btn" data-sqr="copy-qr-object" title="Kopiera som live QR-objekt för Board, Notes eller Deck">⧉ Kopiera QR-objekt</button>
  </div>
  ${extraHtml}
 `;

 overlay.append(card);
 container.append(overlay);

 let cleanupActiveFs = null;

 const openFullscreenQr = () => {
  if (typeof onPresent === 'function') {
   close();
   onPresent({joinUrl: safeUrl, code: safeCode, title});
   return;
  }
  cleanupActiveFs?.();
  const fs = doc.createElement('div');
  fs.className = 'suite-qr-fullscreen';
  syncOverlayThemeMode(fs, themeSourceEl || container);
  fs.setAttribute('role', 'dialog');
  fs.setAttribute('aria-modal', 'true');
  fs.setAttribute('aria-label', `${title} i helskärm`);
  fs.innerHTML = `
   <button type="button" class="suite-qr-fs-close" data-fs-close aria-label="Stäng helskärm">✕ Stäng</button>
   <div class="suite-qr-fs-inner">
    <h2>${escHtml(title)}</h2>
    ${renderUnifiedQrCardHtml({joinUrl: safeUrl, code: safeCode, hostHint, size: 340, showMeta: true})}
    <p class="suite-qr-fs-url">${escHtml(safeUrl)}</p>
   </div>
  `;
  const closeFs = () => {
   removeSuiteOverlay(fs);
   fs.remove();
   globalThis.removeEventListener?.('keydown', onFsKey, true);
   cleanupActiveFs = null;
  };
  const onFsKey = ev => {
   if (fs.isConnected === false) {
    closeFs();
    return;
   }
   if (ev.key === 'Escape') {
    handleTopSuiteOverlayEscape(ev, fs, closeFs);
   }
  };
  fs.addEventListener('click', ev => {
   const tgt = ev.target instanceof Element ? ev.target : null;
   if (ev.target === fs || tgt?.closest?.('[data-fs-close]')) closeFs();
  });
  pushSuiteOverlay({el: fs, kind: 'share-qr-fullscreen', close: closeFs});
  cleanupActiveFs = closeFs;
  globalThis.addEventListener?.('keydown', onFsKey, true);
  container.append(fs);
 };

 const close = () => {
  cleanupActiveFs?.();
  removeSuiteOverlay(overlay);
  overlay.remove();
  globalThis.removeEventListener?.('keydown', onKey, true);
 };
 const onKey = ev => {
  if (overlay.isConnected === false) {
   close();
   return;
  }
  if (ev.key === 'Escape') {
   if (cleanupActiveFs) return;
   handleTopSuiteOverlayEscape(ev, overlay, close);
  }
 };
 globalThis.addEventListener?.('keydown', onKey, true);
 pushSuiteOverlay({el: overlay, kind: 'share-qr', close});

 overlay.addEventListener('click', ev => {
  if (ev.target === overlay) {
   close();
   return;
  }
  const tgt = ev.target instanceof Element ? ev.target : null;
  const btn = /** @type {HTMLElement | null} */ (tgt?.closest?.('[data-sqr]'));
  if (!btn) return;
  const act = btn.dataset.sqr;
  if (act === 'close') close();
  else if (act === 'present') openFullscreenQr();
  else if (act === 'copy-url') {
   globalThis.navigator?.clipboard?.writeText?.(safeUrl);
   btn.textContent = 'Kopierad ✓';
   onCopied?.('url', safeUrl);
   setTimeout(() => {
    if (btn.isConnected) btn.textContent = 'Kopiera länk';
   }, 1600);
  } else if (act === 'copy-qr-object') {
   const entry = pushCanvasSelection([{kind: 'qr', title, text: '', qrUrl: safeUrl || 'room', qrCode: safeCode, x: 0, y: 0, w: 220, h: 250}], {
    sourceTool: 'suite',
    sourceTitle: title
   });
   if (entry) writeClipboardEntryToNative(entry, null);
   btn.textContent = 'QR-objekt kopierat ✓';
   onCopied?.('qr', safeUrl);
   setTimeout(() => {
    if (btn.isConnected) btn.textContent = '⧉ Kopiera QR-objekt';
   }, 1800);
  } else if (act === 'copy-code' && safeCode) {
   globalThis.navigator?.clipboard?.writeText?.(safeCode);
   btn.textContent = 'Kopierad ✓';
   onCopied?.('code', safeCode);
   setTimeout(() => {
    if (btn.isConnected) btn.textContent = 'Kopiera kod';
   }, 1600);
  }
 });

 return close;
}
