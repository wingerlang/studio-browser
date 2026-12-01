// Delad Apple-stilren @- & {{…}}-referensväljare för alla Concept-editorer.
// Visas enbart när användaren skriver `@` eller `{{` — noll brus i viloläge.

import {escHtml} from './tokens.mjs';

let catalogCache = {at: 0, server: '', data: null};

async function fetchCatalog(server, getHeaders) {
 const now = Date.now();
 if (catalogCache.data && catalogCache.server === server && now - catalogCache.at < 15_000) {
  return catalogCache.data;
 }
 try {
  const headers = typeof getHeaders === 'function' ? getHeaders() : {};
  const res = await fetch(`${server}/api/graph/catalog`, {headers});
  if (!res.ok) return catalogCache.data || {constants: [], ranges: []};
  const data = await res.json();
  catalogCache = {at: now, server, data};
  return data;
 } catch {
  return {constants: [], ranges: []};
 }
}

/**
 * Kopplar tyst @- och {{-autocomplete på ett textfält (<input>, <textarea> eller [contenteditable]).
 * Infogar självläkande stabila ID-referenser (`[[ref:...]]` / `@konst.*`).
 */
export function attachRefPicker(el, {server = '', getHeaders = null, shadowRoot = null, onInsert = null} = {}) {
 if (!el || el.dataset?.refPickerBound) return () => {};
 el.dataset.refPickerBound = '1';

 let pop = null;
 let items = [];
 let selectedIdx = 0;
 let triggerInfo = null; // {mode: '@' | '{{', start: number, query: string}

 const close = () => {
  pop?.remove();
  pop = null;
  items = [];
  triggerInfo = null;
 };

 const detectTrigger = () => {
  if ('selectionStart' in el) {
   const pos = el.selectionStart ?? 0;
   const val = String(el.value || '');
   const before = val.slice(0, pos);
   const m = before.match(/(?:^|[\s(])(@|\{\{)([^\s{}[\]]*)$/);
   if (!m) return null;
   const marker = m[1];
   const query = m[2] || '';
   const start = pos - marker.length - query.length;
   return {mode: marker, start, end: pos, query};
  }
  const sel = shadowRoot?.getSelection?.() || globalThis.getSelection?.();
  if (!sel || !sel.rangeCount) return null;
  const text = String(el.textContent || '');
  const m = text.match(/(?:^|[\s(])(@|\{\{)([^\s{}[\]]*)$/);
  if (!m) return null;
  return {mode: m[1], start: text.length - m[1].length - (m[2] || '').length, end: text.length, query: m[2] || ''};
 };

 const applyInsertion = item => {
  if (!item || !triggerInfo) return;
  const text =
   triggerInfo.mode === '{{' && item.kind === 'ark-range'
    ? item.countSnippet
    : triggerInfo.mode === '{{'
      ? `{{${item.formulaToken || item.insertText}}}`
      : item.insertText;
  if ('selectionStart' in el) {
   const val = String(el.value || '');
   const nextVal = `${val.slice(0, triggerInfo.start)}${text}${val.slice(triggerInfo.end)}`;
   el.value = nextVal;
   const caret = triggerInfo.start + text.length;
   el.setSelectionRange?.(caret, caret);
   el.dispatchEvent(new Event('input', {bubbles: true}));
  } else {
   const cur = String(el.textContent || '');
   el.textContent = `${cur.slice(0, triggerInfo.start)}${text}${cur.slice(triggerInfo.end)}`;
  }
  onInsert?.(item, text);
  close();
 };

 const renderPop = () => {
  if (!items.length) {
   pop?.remove();
   pop = null;
   return;
  }
  if (!pop) {
   pop = document.createElement('div');
   pop.setAttribute('role', 'listbox');
   pop.style.cssText =
    'position:fixed;z-index:9999;min-width:260px;max-width:380px;max-height:240px;overflow-y:auto;padding:6px;border-radius:12px;background:rgba(15,23,42,.96);color:#f8fafc;border:1px solid rgba(148,163,184,.28);box-shadow:0 18px 40px rgba(0,0,0,.45);backdrop-filter:blur(16px);font-family:system-ui,sans-serif;font-size:12.5px';
   (shadowRoot || document.body).appendChild(pop);
  }
  const rect = el.getBoundingClientRect();
  pop.style.left = `${Math.round(Math.max(10, Math.min((globalThis.innerWidth || 1000) - 390, rect.left)))}px`;
  pop.style.top = `${Math.round(Math.min((globalThis.innerHeight || 700) - 250, rect.bottom + 6))}px`;
  pop.innerHTML = items
   .map(
    (
     it,
     idx
    ) => `<button type="button" data-rp-idx="${idx}" style="display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;border:0;border-radius:8px;padding:7px 9px;background:${idx === selectedIdx ? 'rgba(56,189,248,.22)' : 'transparent'};color:inherit;cursor:pointer;text-align:left">
     <span><strong>${escHtml(it.label)}</strong></span>
     <span style="opacity:.72;font-size:11px">${escHtml(it.detail || '')}</span>
    </button>`
   )
   .join('');
  pop.querySelectorAll('[data-rp-idx]').forEach(btn => {
   btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    applyInsertion(items[Number(btn.dataset.rpIdx)]);
   });
  });
 };

 const onInput = async () => {
  const trig = detectTrigger();
  if (!trig) {
   close();
   return;
  }
  triggerInfo = trig;
  const cat = await fetchCatalog(server, getHeaders);
  const q = trig.query.toLowerCase();
  const pool = [...(cat.constants || []), ...(cat.ranges || []), ...(cat.entra || [])];
  items = pool
   .filter(
    it =>
     !q ||
     it.label.toLowerCase().includes(q) ||
     String(it.detail || '')
      .toLowerCase()
      .includes(q)
   )
   .slice(0, 10);
  selectedIdx = 0;
  renderPop();
 };

 const onKeyDown = e => {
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
   close();
  }
 };

 el.addEventListener('input', onInput);
 el.addEventListener('keydown', onKeyDown, true);
 el.addEventListener('blur', () => setTimeout(close, 120));

 return () => {
  close();
  el.removeEventListener('input', onInput);
  el.removeEventListener('keydown', onKeyDown, true);
 };
}
