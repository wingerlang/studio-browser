// Strikt, deterministisk HTML-sanerare för extern mejl-HTML i Concept | Messages (`T-1809`).
// Ren ESM utan Node-beroenden eller bräcklig rekursiv regex (ReDoS-säker teckenskanner).

import {escHtml, sanitizeImageUrl, sanitizeUrl} from '../core/sanitize.mjs';

export const MAIL_IFRAME_SANDBOX_ATTR = '';

const VOID_TAGS = new Set(['br', 'hr', 'img']);
const VOID_DROP_TAGS = new Set(['embed', 'input', 'meta', 'link', 'base']);
const DROP_WITH_CONTENT_TAGS = new Set([
 'script',
 'style',
 'iframe',
 'object',
 'embed',
 'form',
 'input',
 'button',
 'textarea',
 'select',
 'meta',
 'link',
 'base',
 'svg',
 'math',
 'template',
 'noscript',
 'title'
]);
const ALLOWED_TAGS = new Set([
 'p',
 'br',
 'div',
 'span',
 'a',
 'b',
 'strong',
 'i',
 'em',
 'u',
 's',
 'ul',
 'ol',
 'li',
 'blockquote',
 'pre',
 'code',
 'h1',
 'h2',
 'h3',
 'h4',
 'hr',
 'table',
 'thead',
 'tbody',
 'tr',
 'th',
 'td',
 'img'
]);

const NAMED_ENTITIES = Object.freeze({
 amp: '&',
 lt: '<',
 gt: '>',
 quot: '"',
 apos: "'",
 nbsp: ' ',
 colon: ':',
 copy: '©',
 mdash: '—',
 ndash: '–',
 hellip: '…',
 euro: '€',
 auml: 'ä',
 ouml: 'ö',
 aring: 'å',
 Auml: 'Ä',
 Ouml: 'Ö',
 Aring: 'Å',
 laquo: '«',
 raquo: '»'
});

/** Dekodar HTML-entiteter (kräver `;` för namngivna entiteter) före protokollkontroll så kodade `javascript:` aldrig slinker förbi. */
export function decodeHtmlEntities(input) {
 return String(input ?? '').replace(/&(#x[0-9a-f]+;?|#[0-9]+;?|([a-z]+);)/gi, (full, body) => {
  const clean = body.endsWith(';') ? body.slice(0, -1) : body;
  const low = clean.toLowerCase();
  if (low.startsWith('#x')) {
   const cp = Number.parseInt(low.slice(2), 16);
   return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
  }
  if (low.startsWith('#')) {
   const cp = Number.parseInt(low.slice(1), 10);
   return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
  }
  return NAMED_ENTITIES[clean] ?? NAMED_ENTITIES[low] ?? full;
 });
}

function stripControlAndWs(str) {
 return String(str ?? '').replace(/[\u0000-\u0020\u007F]+/g, '');
}

function parseAttributes(rawAttrStr) {
 const attrs = [];
 const src = String(rawAttrStr || '');
 let i = 0;
 while (i < src.length) {
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (i >= src.length || src[i] === '/') {
   i += 1;
   continue;
  }
  let nameStart = i;
  while (i < src.length && !/[\s=/>]/.test(src[i])) i += 1;
  const name = src.slice(nameStart, i).toLowerCase();
  while (i < src.length && /\s/.test(src[i])) i += 1;
  let value = '';
  if (src[i] === '=') {
   i += 1;
   while (i < src.length && /\s/.test(src[i])) i += 1;
   const quote = src[i];
   if (quote === '"' || quote === "'") {
    i += 1;
    const valStart = i;
    while (i < src.length && src[i] !== quote) i += 1;
    value = src.slice(valStart, i);
    if (src[i] === quote) i += 1;
   } else {
    const valStart = i;
    while (i < src.length && !/[\s>]/.test(src[i])) i += 1;
    value = src.slice(valStart, i);
   }
  }
  if (name) attrs.push([name, value]);
 }
 return attrs;
}

function findTagEnd(html, startIdx) {
 let quote = '';
 for (let i = startIdx; i < html.length; i += 1) {
  const ch = html[i];
  if (quote) {
   if (ch === quote) quote = '';
   continue;
  }
  if (ch === '"' || ch === "'") {
   quote = ch;
   continue;
  }
  if (ch === '>') return i;
 }
 return -1;
}

function sanitizeAttributes(tag, rawAttrStr, {allowExternalImages, cidBlobMap, state}) {
 const attrs = parseAttributes(rawAttrStr);
 const kept = [];
 const seen = new Set();
 for (const [name, rawVal] of attrs) {
  if (!name || name.startsWith('on') || name === 'style' || name === 'srcdoc' || name === 'formaction' || name === 'xlink:href') {
   state.strippedDangerousCount += 1;
   continue;
  }
  if (seen.has(name)) continue;
  seen.add(name);
  const decoded = decodeHtmlEntities(rawVal).trim();
  const compact = stripControlAndWs(decoded);
  if (/^(?:javascript|vbscript|data:text\/html|data:image\/svg)/i.test(compact)) {
   state.strippedDangerousCount += 1;
   continue;
  }
  if (tag === 'a' && name === 'href') {
   const safeHref = sanitizeUrl(decoded, {allowRelative: false, allowMailto: true});
   if (!safeHref) {
    state.strippedDangerousCount += 1;
    continue;
   }
   kept.push(`href="${escHtml(safeHref)}"`, 'target="_blank"', 'rel="noopener noreferrer"');
   continue;
  }
  if (tag === 'img' && name === 'src') {
   if (/^cid:/i.test(compact)) {
    const cidKey = decoded.slice(4).replace(/^<|>$/g, '').trim();
    const mapped = cidBlobMap?.[cidKey];
    const safeCid = mapped ? sanitizeImageUrl(mapped) : '';
    if (safeCid && (allowExternalImages || !/^https?:\/\//i.test(safeCid))) kept.push(`src="${escHtml(safeCid)}"`);
    else if (safeCid) {
     state.blockedExternalImages += 1;
     kept.push('data-blocked-external-img="1"');
    } else kept.push('data-missing-cid="1"');
    continue;
   }
   if (/^https?:\/\//i.test(compact) || (!allowExternalImages && compact.startsWith('/'))) {
    if (allowExternalImages) {
     const safeImg = sanitizeImageUrl(decoded);
     if (safeImg) kept.push(`src="${escHtml(safeImg)}"`, 'referrerpolicy="no-referrer"');
    } else {
     state.blockedExternalImages += 1;
     kept.push('data-blocked-external-img="1"');
    }
    continue;
   }
   const safeData = sanitizeImageUrl(decoded);
   if (safeData) kept.push(`src="${escHtml(safeData)}"`);
   else state.strippedDangerousCount += 1;
   continue;
  }
  if (tag === 'img' && name === 'alt') {
   kept.push(`alt="${escHtml(decoded.slice(0, 180))}"`);
   continue;
  }
  if ((tag === 'td' || tag === 'th') && (name === 'colspan' || name === 'rowspan')) {
   const span = Math.max(1, Math.min(20, Number.parseInt(decoded, 10) || 1));
   kept.push(`${name}="${span}"`);
   continue;
  }
  if (name === 'title' && decoded) {
   kept.push(`title="${escHtml(decoded.slice(0, 160))}"`);
  }
 }
 return kept.length ? ` ${kept.join(' ')}` : '';
}

/**
 * Saniterar extern mejl-HTML mot XSS och dolda spårningspixlar.
 * @param {unknown} rawHtml
 * @param {{ allowExternalImages?: boolean, cidBlobMap?: Record<string, string>, maxLength?: number }} [opts]
 */
export function sanitizeMailHtml(rawHtml, {allowExternalImages = false, cidBlobMap = {}, maxLength = 200_000} = {}) {
 const html = String(rawHtml ?? '').slice(0, maxLength);
 const out = [];
 const textParts = [];
 const state = {blockedExternalImages: 0, strippedDangerousCount: 0};
 const openStack = [];
 let dropTagDepth = 0;
 let dropTagName = '';
 let i = 0;

 while (i < html.length) {
  const lt = html.indexOf('<', i);
  if (lt === -1) {
   const tail = html.slice(i);
   if (dropTagDepth === 0) {
    out.push(escHtml(decodeHtmlEntities(tail)));
    textParts.push(decodeHtmlEntities(tail));
   }
   break;
  }
  if (lt > i && dropTagDepth === 0) {
   const textChunk = html.slice(i, lt);
   const decodedText = decodeHtmlEntities(textChunk);
   out.push(escHtml(decodedText));
   textParts.push(decodedText);
  }
  if (html.startsWith('<!--', lt)) {
   const commentEnd = html.indexOf('-->', lt + 4);
   i = commentEnd === -1 ? html.length : commentEnd + 3;
   continue;
  }
  const gt = findTagEnd(html, lt + 1);
  if (gt === -1) {
   if (dropTagDepth === 0) {
    const rest = decodeHtmlEntities(html.slice(lt));
    out.push(escHtml(rest));
    textParts.push(rest);
   }
   break;
  }
  const inside = html.slice(lt + 1, gt).trim();
  i = gt + 1;
  if (!inside || inside.startsWith('!')) continue;

  const isClose = inside.startsWith('/');
  const tagBody = isClose ? inside.slice(1).trim() : inside;
  const spaceIdx = tagBody.search(/[\s/]/);
  const tag = (spaceIdx === -1 ? tagBody : tagBody.slice(0, spaceIdx)).toLowerCase();
  const attrStr = spaceIdx === -1 ? '' : tagBody.slice(spaceIdx);
  if (!tag || !/^[a-z0-9:-]+$/.test(tag)) continue;

  if (DROP_WITH_CONTENT_TAGS.has(tag)) {
   state.strippedDangerousCount += 1;
   if (VOID_DROP_TAGS.has(tag)) continue;
   if (isClose) {
    if (dropTagDepth > 0 && dropTagName === tag) {
     dropTagDepth -= 1;
     if (dropTagDepth === 0) dropTagName = '';
    }
   } else if (!attrStr.trim().endsWith('/')) {
    if (dropTagDepth === 0) {
     dropTagName = tag;
     dropTagDepth = 1;
    } else if (dropTagName === tag) {
     dropTagDepth += 1;
    }
   }
   continue;
  }

  if (dropTagDepth > 0) continue;

  if (!ALLOWED_TAGS.has(tag)) {
   if (tag === 'section' || tag === 'article' || tag === 'header' || tag === 'footer') textParts.push('\n');
   continue;
  }

  if (isClose) {
   if (VOID_TAGS.has(tag)) continue;
   const idx = openStack.lastIndexOf(tag);
   if (idx !== -1) {
    while (openStack.length > idx) {
     const popped = openStack.pop();
     out.push(`</${popped}>`);
    }
   }
   if (tag === 'p' || tag === 'div' || tag === 'li' || tag === 'tr' || tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
    textParts.push('\n');
   }
   continue;
  }

  const attrsOut = sanitizeAttributes(tag, attrStr, {allowExternalImages, cidBlobMap, state});
  if (VOID_TAGS.has(tag)) {
   out.push(`<${tag}${attrsOut} />`);
   if (tag === 'br') textParts.push('\n');
  } else {
   openStack.push(tag);
   out.push(`<${tag}${attrsOut}>`);
  }
 }

 while (openStack.length > 0) {
  out.push(`</${openStack.pop()}>`);
 }

 const textFallback = textParts
  .join('')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

 return {
  html: out.join(''),
  textFallback,
  blockedExternalImages: state.blockedExternalImages,
  strippedDangerousCount: state.strippedDangerousCount
 };
}

/**
 * Bygger ett komplett HTML-dokument för `iframe[srcdoc]` med strikt CSP och `sandbox=""`.
 * @param {string} sanitizedHtml
 * @param {{ allowExternalImages?: boolean, theme?: 'dark' | 'light' }} [opts]
 */
export function buildSandboxedMailSrcdoc(sanitizedHtml, {allowExternalImages = false, theme = 'dark'} = {}) {
 const imgPolicy = allowExternalImages ? 'data: blob: https:' : 'data: blob:';
 const csp = `default-src 'none'; img-src ${imgPolicy}; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none';`;
 const isLight = theme === 'light';
 const bg = isLight ? '#ffffff' : '#0f172a';
 const fg = isLight ? '#0f172a' : '#e2e8f0';
 const link = isLight ? '#0369a1' : '#38bdf8';
 const border = isLight ? '#cbd5e1' : '#334155';
 return [
  '<!doctype html>',
  '<html lang="sv">',
  '<head>',
  '<meta charset="utf-8" />',
  `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
  '<meta name="referrer" content="no-referrer" />',
  `<style>html,body{margin:0;padding:12px 14px;background:${bg};color:${fg};font:14px/1.55 system-ui,-apple-system,sans-serif;overflow-wrap:anywhere;}a{color:${link};}blockquote{margin:8px 0;padding:4px 12px;border-left:3px solid ${border};opacity:.9;}img{max-width:100%;height:auto;}img[data-blocked-external-img]{display:inline-block;padding:2px 6px;border:1px dashed ${border};border-radius:4px;font-size:11px;opacity:.75;}img[data-blocked-external-img]::after{content:"[Blockerad bild]";}</style>`,
  '</head>',
  `<body>${String(sanitizedHtml || '')}</body>`,
  '</html>'
 ].join('');
}
