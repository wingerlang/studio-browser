// Gemensam ihopslagning (coalescing) av snarlika toasts och CSRF-hjälpare för hela sviten.

/**
 * Normaliserar ett toast-meddelande till en grupperingsnyckel och utläst antal objekt.
 * @param {string} rawText
 * @param {string} [explicitKey]
 * @returns {{ key: string, kind: 'paste' | 'copy' | 'custom' | 'plain', itemDelta: number, text: string }}
 */
export function classifyToastGroup(rawText, explicitKey = '') {
 const text = String(rawText ?? '').trim();
 const customKey = String(explicitKey ?? '').trim();
 if (customKey) {
  const numMatch = text.match(/\b(\d+)\b/);
  return {key: customKey, kind: 'custom', itemDelta: numMatch ? Math.max(1, Number(numMatch[1])) : 1, text};
 }

 const pasteMatch = text.match(/^Klistrade in(?:\s+(\d+))?\s+(objekt|fält|celler|saker|rader|kort|bilder?)\b/i);
 if (pasteMatch) {
  const n = pasteMatch[1] ? Math.max(1, Number(pasteMatch[1])) : 1;
  return {key: `paste:${pasteMatch[2].toLowerCase()}`, kind: 'paste', itemDelta: n, text};
 }

 const createClipMatch = text.match(/^Skapade\s+(\d+)\s+inklistrade\s+anteckningar/i);
 if (createClipMatch) {
  return {key: 'paste:anteckningar', kind: 'paste', itemDelta: Math.max(1, Number(createClipMatch[1])), text};
 }

 const copyMatch = text.match(/^Kopierade(?:\s+(\d+))?\s+(objekt|fält|celler|anteckningar|kort|bilder?)\b/i);
 if (copyMatch) {
  const n = copyMatch[1] ? Math.max(1, Number(copyMatch[1])) : 1;
  return {key: `copy:${copyMatch[2].toLowerCase()}`, kind: 'copy', itemDelta: n, text};
 }

 return {key: text.toLowerCase(), kind: 'plain', itemDelta: 1, text};
}

/**
 * Formaterar sammanslagen toast-text när samma åtgärd upprepas snabbt (t.ex. Ctrl+V flera gånger).
 * @param {string} baseText
 * @param {number} repeatCount
 * @param {number} totalItems
 * @param {'paste' | 'copy' | 'custom' | 'plain'} kind
 * @returns {{ text: string, badge: string }}
 */
export function formatCoalescedToast(baseText, repeatCount, totalItems, kind = 'plain') {
 const count = Math.max(1, Number(repeatCount) || 1);
 const items = Math.max(1, Number(totalItems) || 1);
 if (count <= 1) return {text: baseText, badge: ''};

 if (kind === 'paste') {
  const unitMatch = baseText.match(/^Klistrade in(?:\s+\d+)?\s+([^\s✓!.]+)/i);
  const unit = unitMatch ? unitMatch[1] : 'objekt';
  return {
   text: `Klistrade in ${items} ${unit} ✓`,
   badge: `×${count}`
  };
 }

 if (kind === 'copy') {
  const unitMatch = baseText.match(/^Kopierade(?:\s+\d+)?\s+([^\s✓!.]+)/i);
  const unit = unitMatch ? unitMatch[1] : 'objekt';
  return {
   text: `Kopierade ${items} ${unit} ✓`,
   badge: `×${count}`
  };
 }

 return {
  text: baseText,
  badge: `×${count}`
 };
}

/**
 * Uppdaterar en enkel `showToast`-värd med tidsfönster-ihopslagning så snabba upprepningar blir en snygg badge.
 * @param {Record<string, any>} host
 * @param {string} rawText
 * @param {number} [windowMs]
 * @returns {{ text: string, repeatCount: number, coalesced: boolean }}
 */
export function coalesceHostToast(host, rawText, windowMs = 2600) {
 const now = Date.now();
 const cls = classifyToastGroup(rawText);
 const prev = host._toastCoalesceState;
 if (prev && prev.key === cls.key && now - prev.at <= windowMs) {
  const repeatCount = prev.repeatCount + 1;
  const totalItems = prev.totalItems + cls.itemDelta;
  host._toastCoalesceState = {key: cls.key, kind: cls.kind, repeatCount, totalItems, at: now};
  const formatted = formatCoalescedToast(cls.text, repeatCount, totalItems, cls.kind);
  return {
   text: formatted.badge && !formatted.text.includes(formatted.badge) ? `${formatted.text} · ${formatted.badge}` : formatted.text,
   repeatCount,
   coalesced: true
  };
 }
 host._toastCoalesceState = {key: cls.key, kind: cls.kind, repeatCount: 1, totalItems: cls.itemDelta, at: now};
 return {text: cls.text, repeatCount: 1, coalesced: false};
}

/**
 * Läser Laravel/XSRF CSRF-headers från `meta[name="csrf-token"]` och `XSRF-TOKEN`-cookie.
 * @param {Document | null | undefined} [doc]
 * @returns {Record<string, string>}
 */
export function readCsrfHeaders(doc = globalThis.document) {
 const h = /** @type {Record<string, string>} */ ({});
 if (!doc) return h;
 const meta = doc.querySelector?.('meta[name="csrf-token"]')?.getAttribute?.('content');
 if (meta) h['X-CSRF-TOKEN'] = meta;
 const match = String(doc.cookie || '').match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
 if (match?.[1]) {
  try {
   h['X-XSRF-TOKEN'] = decodeURIComponent(match[1]);
  } catch {
   h['X-XSRF-TOKEN'] = match[1];
  }
 }
 return h;
}
