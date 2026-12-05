// Lättviktig, Shadow-DOM-säker högerklicksmeny för hela Studio-sviten.

import {escHtml} from './tokens.mjs';

let activeMenuClose = null;

/**
 * Visar en anpassad kontextmeny vid (x, y) inuti root/document och klämmer den inom viewport.
 * @param {HTMLElement | ShadowRoot} root
 * @param {{
 *   x?: number,
 *   y?: number,
 *   title?: string,
 *   items?: Array<{
 *     id?: string,
 *     label?: string,
 *     hint?: string,
 *     divider?: boolean,
 *     header?: string,
 *     danger?: boolean,
 *     disabled?: boolean,
 *     onSelect?: () => void
 *   }>
 * }} [config]
 */
export function openContextMenu(root, {x = 12, y = 12, title = '', items = []} = {}) {
 if (activeMenuClose) activeMenuClose();
 const host = globalThis.document?.body || root;
 if (!host) return () => {};

 const menu = document.createElement('div');
 menu.className = 'suite-ctx-menu';
 menu.setAttribute('role', 'menu');
 menu.style.cssText =
  "position:fixed;left:0;top:0;z-index:9999;min-width:210px;max-width:290px;max-height:min(78vh,440px);overflow-y:auto;padding:5px;border-radius:8px;background:#0f172a;color:#f8fafc;border:1px solid rgba(148,163,184,.32);box-shadow:0 18px 44px rgba(0,0,0,.52);font-family:'Consid Sans','Plus Jakarta Sans',system-ui,-apple-system,sans-serif;font-size:12.5px;display:grid;gap:2px";

 if (title) {
  const cap = document.createElement('div');
  cap.style.cssText =
   'padding:5px 8px 4px;font-size:11px;font-weight:700;color:#94a3b8;border-bottom:1px solid rgba(148,163,184,.18);margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  cap.textContent = title;
  menu.append(cap);
 }

 const actionMap = new Map();
 items.forEach((it, idx) => {
  if (it.divider) {
   const hr = document.createElement('div');
   hr.style.cssText = 'height:1px;background:rgba(148,163,184,.2);margin:3px 4px';
   menu.append(hr);
   return;
  }
  if (it.header) {
   const h = document.createElement('div');
   h.style.cssText = 'padding:4px 8px 2px;font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#38bdf8';
   h.textContent = it.header;
   menu.append(h);
   return;
  }
  const key = String(idx);
  actionMap.set(key, it);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('role', 'menuitem');
  btn.dataset.ctxIdx = key;
  if (it.disabled) btn.disabled = true;
  btn.style.cssText = `width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 8px;border:0;border-radius:5px;background:transparent;color:${it.danger ? '#fda4af' : '#f1f5f9'};font:inherit;text-align:left;cursor:${it.disabled ? 'not-allowed' : 'pointer'};opacity:${it.disabled ? '.45' : '1'}`;
  btn.innerHTML = `<span>${escHtml(it.label || '')}</span>${it.hint ? `<span style="font-size:11px;color:#94a3b8">${escHtml(it.hint)}</span>` : ''}`;
  btn.addEventListener('mouseenter', () => {
   if (!it.disabled) btn.style.background = it.danger ? 'rgba(244,63,94,.18)' : 'rgba(56,189,248,.16)';
  });
  btn.addEventListener('mouseleave', () => {
   btn.style.background = 'transparent';
  });
  menu.append(btn);
 });

 host.append(menu);
 const vw = globalThis.innerWidth || 1280;
 const vh = globalThis.innerHeight || 800;
 const rect = menu.getBoundingClientRect();
 const left = Math.max(8, Math.min(vw - rect.width - 8, x));
 const top = Math.max(8, Math.min(vh - rect.height - 8, y));
 menu.style.left = `${Math.round(left)}px`;
 menu.style.top = `${Math.round(top)}px`;

 const close = () => {
  menu.remove();
  globalThis.document?.removeEventListener?.('pointerdown', onOutside, true);
  globalThis.document?.removeEventListener?.('keydown', onKey, true);
  if (activeMenuClose === close) activeMenuClose = null;
 };
 const onOutside = ev => {
  const path = typeof ev.composedPath === 'function' ? ev.composedPath() : [ev.target];
  if (!path.includes(menu)) close();
 };
 const onKey = ev => {
  if (ev.key === 'Escape') {
   ev.preventDefault();
   ev.stopPropagation();
   close();
  }
 };

 menu.addEventListener('click', ev => {
  const target = ev.target instanceof Element ? ev.target : null;
  const btn = /** @type {HTMLElement | null} */ (target?.closest?.('[data-ctx-idx]'));
  if (!btn) return;
  const entry = actionMap.get(btn.dataset.ctxIdx);
  close();
  if (entry && !entry.disabled) entry.onSelect?.();
 });

 setTimeout(() => {
  globalThis.document?.addEventListener?.('pointerdown', onOutside, true);
  globalThis.document?.addEventListener?.('keydown', onKey, true);
 }, 0);

 activeMenuClose = close;
 return close;
}
