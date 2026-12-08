// Universell textformatering (Ctrl+B fetstil, Ctrl+I kursiv, Ctrl+U understruken, Alt+Shift+5 genomstruken)
// för både inline-redigering (contenteditable/input/textarea) och markerade objekt i Concept-sviten.

import {getDeepActiveElement} from './toolElementBase.mjs';

const FORMAT_MARKERS = Object.freeze({
 bold: '**',
 italic: '*',
 underline: '__',
 strike: '~~'
});

const EXEC_COMMANDS = Object.freeze({
 bold: 'bold',
 italic: 'italic',
 underline: 'underline',
 strike: 'strikeThrough'
});

const EXEC_TAGS = Object.freeze({
 bold: 'strong',
 italic: 'em',
 underline: 'u',
 strike: 's'
});

/** Matchar Ctrl/Cmd+B, Ctrl/Cmd+I, Ctrl/Cmd+U samt Alt+Shift+5 (överstrykning). */
export function matchTextFormatShortcut(e) {
 if (!e) return null;
 const mod = Boolean(e.ctrlKey || e.metaKey);
 const key = String(e.key || '').toLowerCase();
 if (mod && !e.altKey && !e.shiftKey) {
  if (key === 'b') return 'bold';
  if (key === 'i') return 'italic';
  if (key === 'u') return 'underline';
 }
 if (e.altKey && e.shiftKey && !mod && (e.code === 'Digit5' || key === '5' || key === '%')) {
  return 'strike';
 }
 return null;
}

function hasSingleMarkerBoundary(str, index, marker) {
 if (index < 0 || index + marker.length > str.length) return false;
 if (str.slice(index, index + marker.length) !== marker) return false;
 if (marker === '*') {
  const prev = index > 0 ? str[index - 1] : '';
  const next = index + 1 < str.length ? str[index + 1] : '';
  if (prev === '*' || next === '*') return false;
 }
 return true;
}

/**
 * Växlar markdown-markering (`**`, `*`, `__`, `~~`) runt markerad text eller aktuellt ord/label.
 */
export function toggleMarkdownWrap(rawText, selStart = 0, selEnd = selStart, kind = 'bold') {
 const marker = FORMAT_MARKERS[kind];
 const text = String(rawText ?? '');
 if (!marker) return {value: text, selectionStart: selStart, selectionEnd: selEnd};

 const mLen = marker.length;
 let start = Math.max(0, Math.min(text.length, Number(selStart) || 0));
 let end = Math.max(start, Math.min(text.length, Number(selEnd) || start));

 // Om inget är markerat: hitta ordet vid markören, eller hela etiketten om texten saknar ord vid markören
 if (start === end) {
  const isWordChar = ch => Boolean(ch && /[A-Za-zÅÄÖåäö0-9_~*-]/.test(ch));
  if (isWordChar(text[start]) || isWordChar(text[start - 1])) {
   let ws = start;
   let we = end;
   while (ws > 0 && !/\s/.test(text[ws - 1])) ws--;
   while (we < text.length && !/\s/.test(text[we])) we++;
   start = ws;
   end = we;
  } else if (text.trim()) {
   const lead = text.length - text.trimStart().length;
   const trail = text.trimEnd().length;
   start = lead;
   end = trail;
  } else {
   const nextVal = `${text.slice(0, start)}${marker}${marker}${text.slice(end)}`;
   return {value: nextVal, selectionStart: start + mLen, selectionEnd: start + mLen};
  }
 }

 const inner = text.slice(start, end);
 const wrappedOutside =
  start >= mLen && end + mLen <= text.length && hasSingleMarkerBoundary(text, start - mLen, marker) && hasSingleMarkerBoundary(text, end, marker);

 if (wrappedOutside) {
  const nextVal = `${text.slice(0, start - mLen)}${inner}${text.slice(end + mLen)}`;
  return {value: nextVal, selectionStart: start - mLen, selectionEnd: end - mLen};
 }

 const wrappedInside = inner.length > mLen * 2 && hasSingleMarkerBoundary(inner, 0, marker) && hasSingleMarkerBoundary(inner, inner.length - mLen, marker);

 if (wrappedInside) {
  const unwrapped = inner.slice(mLen, inner.length - mLen);
  const nextVal = `${text.slice(0, start)}${unwrapped}${text.slice(end)}`;
  return {value: nextVal, selectionStart: start, selectionEnd: start + unwrapped.length};
 }

 const wrapped = `${marker}${inner}${marker}`;
 const nextVal = `${text.slice(0, start)}${wrapped}${text.slice(end)}`;
 return {value: nextVal, selectionStart: start + mLen, selectionEnd: start + mLen + inner.length};
}

/** Växlar formatering på en hel textsträng (för t.ex. valda lappar, noder eller fria block). */
export function toggleMarkdownWholeText(rawText, kind = 'bold') {
 const marker = FORMAT_MARKERS[kind];
 const text = String(rawText ?? '');
 if (!marker || !text.trim()) return text;
 const res = toggleMarkdownWrap(text, 0, text.length, kind);
 return res.value;
}

/**
 * Omvandlar redan HTML-eskaperad text med inline-markdown (`**`, `*`, `__`, `~~`) till säker HTML
 * utan att förstöra http/https-URL:er.
 */
export function applyInlineMarkdownHtml(escapedText) {
 const src = String(escapedText ?? '');
 if (!src || (!src.includes('*') && !src.includes('_') && !src.includes('~'))) return src;

 // Bevara URL:er så understreck i länkar inte tolkas som underline
 const urls = [];
 const safe = src.replace(/https?:\/\/[^\s<>"']+/gi, url => {
  const token = `\u0000URL${urls.length}\u0000`;
  urls.push(url);
  return token;
 });

 let html = safe
  .replace(/\*\*([^\n*](?:[\s\S]*?[^\n*])?|\S)\*\*/g, '<strong>$1</strong>')
  .replace(/__([^\n_](?:[\s\S]*?[^\n_])?|\S)__/g, '<u>$1</u>')
  .replace(/~~([^\n~](?:[\s\S]*?[^\n~])?|\S)~~/g, '<s>$1</s>')
  .replace(/(^|[^*])\*([^\s*](?:[^\n*]*?[^\s*])?|[^\s*])\*(?!\*)/g, '$1<em>$2</em>');

 if (urls.length) {
  html = html.replace(/\u0000URL(\d+)\u0000/g, (_m, i) => urls[Number(i)] || '');
 }
 return html;
}

function isPlainTextInputEl(el) {
 if (!el || el.nodeType !== 1) return false;
 if (el.isContentEditable || el.closest?.('[contenteditable="true"]')) return true;
 if (el.tagName === 'TEXTAREA') return true;
 if (el.tagName === 'INPUT') {
  const t = String(el.type || 'text').toLowerCase();
  return t === 'text' || t === 'search' || t === 'url' || t === '';
 }
 return false;
}

/** Applicerar fetstil/kursiv/understrykning/genomstrykning på aktivt contenteditable-, input- eller textarea-element. */
export function applyFormatToEditableElement(el, kind) {
 if (!el || !FORMAT_MARKERS[kind]) return false;

 const ceHost = el.isContentEditable ? el : el.closest?.('[contenteditable="true"]');
 if (ceHost) {
  const cmd = EXEC_COMMANDS[kind];
  let applied = false;
  try {
   if (cmd && typeof globalThis.document?.execCommand === 'function') {
    applied = Boolean(globalThis.document.execCommand(cmd, false, null));
   }
  } catch {
   applied = false;
  }
  if (!applied) {
   const sel = globalThis.getSelection?.();
   if (sel && sel.rangeCount > 0) {
    const range = sel.getRangeAt(0);
    if (ceHost.contains(range.commonAncestorContainer)) {
     const tag = EXEC_TAGS[kind];
     const container = range.commonAncestorContainer;
     const ancestor = container instanceof Element ? container.closest(tag) : container.parentElement?.closest(tag);
     if (ancestor && ceHost.contains(ancestor)) {
      const parent = ancestor.parentNode;
      while (ancestor.firstChild) parent.insertBefore(ancestor.firstChild, ancestor);
      parent.removeChild(ancestor);
      applied = true;
     } else if (!range.collapsed) {
      const wrapper = globalThis.document.createElement(tag);
      try {
       range.surroundContents(wrapper);
      } catch {
       wrapper.appendChild(range.extractContents());
       range.insertNode(wrapper);
      }
      applied = true;
     }
    }
   }
  }
  if (applied) {
   ceHost.dispatchEvent(new Event('input', {bubbles: true}));
  }
  return applied;
 }

 if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
  if (el.readOnly || el.disabled) return false;
  // Lämna rena formler orörda i Ark om användaren skriver '=' först
  if (
   String(el.value || '')
    .trimStart()
    .startsWith('=') &&
   (el.classList?.contains('a-cell-editor') || el.classList?.contains('a-fx-input'))
  ) {
   return false;
  }
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const res = toggleMarkdownWrap(el.value, start, end, kind);
  el.value = res.value;
  try {
   el.setSelectionRange?.(res.selectionStart, res.selectionEnd);
  } catch {
   // Ignorera om inputtyp saknar selectionRange
  }
  el.dispatchEvent(new Event('input', {bubbles: true}));
  return true;
 }

 return false;
}

/**
 * Kopplar universella textformateringsgenvägar (Ctrl+B, Ctrl+I, Ctrl+U, Alt+Shift+5)
 * till en webbkomponents ShadowRoot eller root-element.
 */
export function attachUniversalTextFormatShortcuts(targetRoot, {onObjectFormat = null, shouldIgnore = null} = {}) {
 if (!targetRoot?.addEventListener) return () => {};

 const onKeyDown = e => {
  const kind = matchTextFormatShortcut(e);
  if (!kind) return;
  if (typeof shouldIgnore === 'function' && shouldIgnore(e)) return;

  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  if (
   path.some(n => n?.classList?.contains?.('mf-backdrop') || n?.classList?.contains?.('suite-info-backdrop') || n?.classList?.contains?.('suite-mv-backdrop'))
  ) {
   return;
  }

  const candidate = path[0] instanceof Element ? path[0] : getDeepActiveElement(targetRoot);
  if (candidate && isPlainTextInputEl(candidate)) {
   // Tillåt Ark att formatera hela cellen om vi bara navigerar rutnätet och inte aktivt textredigerar
   const ok = applyFormatToEditableElement(candidate, kind);
   if (ok) {
    e.preventDefault();
    e.stopPropagation();
    return;
   }
  }

  if (typeof onObjectFormat === 'function') {
   const handled = onObjectFormat(kind, e);
   if (handled) {
    e.preventDefault();
    e.stopPropagation();
   }
  }
 };

 targetRoot.addEventListener('keydown', onKeyDown, true);
 return () => targetRoot.removeEventListener('keydown', onKeyDown, true);
}
