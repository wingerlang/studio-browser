// Säkra DOM-byggare, ikonhjälpare, modal/bekräftelsedialog, API-anrop och mallagring för Board-paneler.

import {encodeQr} from '../../qr/qr.mjs';
import {toast} from './fx.mjs';
import {icon} from './icons.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const CUSTOM_TPL_KEY = 'emergens.board.customTemplates';

const PROP_KEYS = new Set(['checked', 'disabled', 'hidden', 'selected', 'readOnly', 'required', 'value']);

function appendChildItem(parent, child) {
 if (child === null || child === undefined || child === false || child === true) return;
 if (Array.isArray(child)) {
  for (const item of child) appendChildItem(parent, item);
  return;
 }
 if (typeof child === 'object' && 'nodeType' in child) {
  parent.append(child);
  return;
 }
 parent.append(document.createTextNode(String(child)));
}

/** Skapar ett DOM-element med attribut, egenskaper, stilar, händelser och barnnoder. */
export function dom(tag, opts = null, ...children) {
 const node = document.createElement(tag);
 const isOpts = opts !== null && typeof opts === 'object' && !('nodeType' in opts) && !Array.isArray(opts);
 const rest = isOpts ? children : [opts, ...children];
 if (isOpts) {
  for (const [key, val] of Object.entries(opts)) {
   if (val === undefined || val === null) continue;
   if (key === 'className') {
    node.className = String(val);
   } else if (key === 'text') {
    node.textContent = String(val);
   } else if (key === 'style') {
    if (typeof val === 'string') {
     node.style.cssText = val;
    } else {
     for (const [sk, sv] of Object.entries(val)) {
      if (sv === undefined || sv === null) continue;
      if (sk.startsWith('--')) node.style.setProperty(sk, String(sv));
      else node.style[sk] = String(sv);
     }
    }
   } else if (key === 'on') {
    for (const [ev, fn] of Object.entries(val)) {
     if (typeof fn === 'function') node.addEventListener(ev, fn);
    }
   } else if (PROP_KEYS.has(key)) {
    node[key] = key === 'value' ? String(val) : Boolean(val);
    if (key === 'readOnly' && val) node.setAttribute('readonly', '');
    if (key === 'required' && val) node.setAttribute('required', '');
   } else if (val !== false) {
    node.setAttribute(key, val === true ? '' : String(val));
   }
  }
 }
 appendChildItem(node, rest);
 return node;
}

function createSvgNode(tag, attrs = {}) {
 const node = document.createElementNS ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
 for (const [k, v] of Object.entries(attrs)) {
  if (v !== undefined && v !== null) node.setAttribute(k, String(v));
 }
 return node;
}

function parseAttrs(rawAttrs) {
 const attrs = {};
 for (const m of rawAttrs.matchAll(/([a-zA-Z0-9:-]+)="([^"]*)"/g)) {
  attrs[m[1]] = m[2];
 }
 return attrs;
}

/** Skapar en säker SVG-ikon som DOM-nod utifrån ikonregistret. */
export function iconNode(name, size = 16) {
 const markup = icon(name, size);
 const openMatch = markup.match(/^<svg\s+([^>]*)>([\s\S]*)<\/svg>$/);
 if (!openMatch) return createSvgNode('svg', {class: 'ico', width: size, height: size, 'aria-hidden': 'true'});
 const svg = createSvgNode('svg', parseAttrs(openMatch[1]));
 for (const childMatch of openMatch[2].matchAll(/<([a-zA-Z0-9]+)\s+([^/>]*?)\s*\/>/g)) {
  svg.append(createSvgNode(childMatch[1], parseAttrs(childMatch[2])));
 }
 return svg;
}

/** Bygger ett enhetligt QR-kort som DOM-nod utan strängtolkning. */
export function qrCardNode({joinUrl = '', size = 196} = {}) {
 const safeUrl = String(joinUrl || globalThis.location?.href || '/').trim() || '/';
 const border = 2;
 const {size: modSize, modules} = encodeQr(safeUrl, {ecl: 'M'});
 const full = modSize + border * 2;
 const dim = Number.isFinite(Number(size)) && Number(size) > 0 ? Math.round(Number(size)) : full;
 let pathData = '';
 for (let y = 0; y < modSize; y++) {
  for (let x = 0; x < modSize; x++) {
   if (modules[y][x]) pathData += `M${x + border},${y + border}h1v1h-1z`;
  }
 }
 const svg = createSvgNode('svg', {
  xmlns: SVG_NS,
  viewBox: `0 0 ${full} ${full}`,
  width: dim,
  height: dim,
  preserveAspectRatio: 'xMidYMid meet',
  'shape-rendering': 'crispEdges',
  style: 'display:block;aspect-ratio:1/1'
 });
 svg.append(createSvgNode('rect', {width: '100%', height: '100%', fill: '#ffffff'}));
 svg.append(createSvgNode('path', {d: pathData, fill: '#0f172a'}));
 return dom('div', {className: 'suite-qr-card'}, dom('div', {className: 'suite-qr-frame'}, svg));
}

export function loadCustomTemplates() {
 try {
  const raw = globalThis.localStorage?.getItem(CUSTOM_TPL_KEY);
  const parsed = raw ? JSON.parse(raw) : {};
  return parsed && typeof parsed === 'object' ? parsed : {};
 } catch {
  return {};
 }
}

export function saveCustomTemplate(id, tpl) {
 try {
  const all = loadCustomTemplates();
  all[id] = tpl;
  globalThis.localStorage?.setItem(CUSTOM_TPL_KEY, JSON.stringify(all));
 } catch {
  // Ignore quota errors
 }
}

export function openModal(board, contentNodes, {size = '', label = 'Dialog'} = {}) {
 const layer = board.$('.layer');
 const closeBtn = dom('button', {type: 'button', className: 'mini close', 'aria-label': 'Stäng'}, iconNode('x', 18));
 const modalEl = dom(
  'div',
  {
   className: `modal${size ? ` ${size}` : ''}`,
   role: 'dialog',
   'aria-modal': 'true',
   'aria-label': label
  },
  closeBtn,
  contentNodes
 );
 const backdrop = dom('div', {className: 'modal-backdrop'}, modalEl);
 layer.replaceChildren(backdrop);

 const onClose = [];
 let closed = false;
 const onEsc = e => {
  if (e.key === 'Escape' && !closed) {
   e.stopPropagation();
   close();
  }
 };
 const close = () => {
  if (closed) return;
  closed = true;
  globalThis.removeEventListener('keydown', onEsc, true);
  for (const fn of onClose) fn();
  layer.replaceChildren();
 };
 backdrop.addEventListener('click', e => {
  if (e.target === backdrop || e.target.closest('.close')) close();
 });
 globalThis.addEventListener('keydown', onEsc, true);
 setTimeout(() => backdrop.querySelector('input, textarea, button:not(.close)')?.focus(), 20);
 return {el: modalEl, close, onClose: fn => onClose.push(fn)};
}

export function confirmDialog(board, {title, body, confirmLabel = 'Bekräfta', cancelLabel = 'Avbryt', danger = false}) {
 return new Promise(resolve => {
  const layer = board.$('.layer');
  const closeBtn = dom('button', {type: 'button', className: 'mini close', 'aria-label': 'Stäng'}, iconNode('x', 18));
  const cancelBtn = dom('button', {type: 'button', className: 'btn', 'data-dlg': 'cancel'}, cancelLabel);
  const okBtn = dom('button', {type: 'button', className: `btn ${danger ? 'danger' : 'primary'}`, 'data-dlg': 'ok'}, confirmLabel);
  const modalEl = dom(
   'div',
   {className: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'dlg-title'},
   closeBtn,
   dom('h2', {id: 'dlg-title'}, title),
   body ? dom('p', {className: 'muted'}, body) : null,
   dom('div', {className: 'row end'}, cancelBtn, okBtn)
  );
  const backdrop = dom('div', {className: 'modal-backdrop'}, modalEl);
  layer.replaceChildren(backdrop);

  let finished = false;
  const onEsc = e => {
   if (e.key === 'Escape') {
    e.preventDefault();
    finish(false);
   }
  };
  const finish = result => {
   if (finished) return;
   finished = true;
   globalThis.removeEventListener('keydown', onEsc, true);
   layer.replaceChildren();
   resolve(result);
  };
  backdrop.addEventListener('click', e => {
   if (e.target === backdrop || e.target.closest('.close') || e.target.closest('[data-dlg="cancel"]')) finish(false);
   else if (e.target.closest('[data-dlg="ok"]')) finish(true);
  });
  backdrop.addEventListener('keydown', onEsc);
  globalThis.addEventListener('keydown', onEsc, true);
  setTimeout(() => okBtn.focus(), 20);
 });
}

export async function copyBoardText(board, text, what) {
 try {
  await navigator.clipboard.writeText(text);
  toast(board.boardEl, `${what} kopierad.`);
 } catch {
  const area = dom('textarea', {value: text, style: 'position:fixed;left:-9999px;top:0'});
  document.body.append(area);
  area.select();
  const ok = document.execCommand?.('copy');
  area.remove();
  toast(board.boardEl, ok ? `${what} kopierad.` : 'Kunde inte kopiera automatiskt – markera och kopiera texten i fältet.', ok ? {} : {tone: 'warn'});
 }
}

export function adminKey(board) {
 try {
  return board.getAttribute('admin-key') || globalThis.localStorage?.getItem(`emergens.board.admin.${board.boardId}`) || null;
 } catch {
  return board.getAttribute('admin-key') || null;
 }
}

export async function boardApi(board, path, init = {}) {
 const headers = {'content-type': 'application/json', ...(init.headers ?? {})};
 const key = adminKey(board);
 if (key) headers['x-admin-key'] = key;
 else {
  try {
   const session = globalThis.sessionStorage?.getItem(`emergens.board.session.${board.boardId}`);
   if (session) headers.authorization = `Bearer ${session}`;
  } catch {
   // Ignorera lagringsfel i sandlåda
  }
 }
 const res = await fetch(`${board.server}/api/boards/${board.boardId}${path}`, {...init, headers});
 if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `Fel ${res.status}`);
 return res;
}
