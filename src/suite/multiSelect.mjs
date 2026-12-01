// Delad fler-markering (Shift+klick, lasso-rektangel & bulk-toolbar) för hela Studio-sviten.

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

/**
 * Normalisera två hörnpunkter till en rektangel med vänster/topp/bredd/höjd.
 */
export function normalizeRect(x1, y1, x2, y2) {
 const a = Number(x1) || 0;
 const b = Number(y1) || 0;
 const c = Number(x2) || 0;
 const d = Number(y2) || 0;
 const left = Math.min(a, c);
 const top = Math.min(b, d);
 const right = Math.max(a, c);
 const bottom = Math.max(b, d);
 return {left, top, right, bottom, width: right - left, height: bottom - top};
}

/**
 * Avgör om två axelparallella rektanglar överlappar.
 */
export function rectsIntersect(a, b) {
 if (!a || !b) return false;
 const aLeft = a.left ?? a.x ?? 0;
 const aTop = a.top ?? a.y ?? 0;
 const aRight = a.right ?? aLeft + (a.width ?? a.w ?? 0);
 const aBottom = a.bottom ?? aTop + (a.height ?? a.h ?? 0);
 const bLeft = b.left ?? b.x ?? 0;
 const bTop = b.top ?? b.y ?? 0;
 const bRight = b.right ?? bLeft + (b.width ?? b.w ?? 0);
 const bBottom = b.bottom ?? bTop + (b.height ?? b.h ?? 0);
 return aLeft <= bRight && aRight >= bLeft && aTop <= bBottom && aBottom >= bTop;
}

/**
 * Returnerar id för alla objekt vars box korsar markeringsrutan.
 * @param {Array<{id: string, x: number, y: number, w?: number, h?: number}>} items
 */
export function findIdsInRect(items, rect) {
 if (!Array.isArray(items) || !rect) return [];
 const box = normalizeRect(
  rect.left ?? rect.x ?? 0,
  rect.top ?? rect.y ?? 0,
  rect.right ?? (rect.left ?? rect.x ?? 0) + (rect.width ?? rect.w ?? 0),
  rect.bottom ?? (rect.top ?? rect.y ?? 0) + (rect.height ?? rect.h ?? 0)
 );
 return items.filter(it => it?.id && rectsIntersect({left: it.x, top: it.y, width: it.w ?? 180, height: it.h ?? 80}, box)).map(it => it.id);
}

/**
 * Växlar eller ersätter markering i ett Set utan att mutera indatan.
 */
export function toggleSelection(set, id, {additive = false} = {}) {
 const next = additive && set instanceof Set ? new Set(set) : new Set();
 if (!id) return additive ? next : new Set();
 if (additive) {
  if (next.has(id)) next.delete(id);
  else next.add(id);
 } else {
  next.add(id);
 }
 return next;
}

/**
 * Renderar HTML för den delade bulk-toolbaren när 2+ objekt är markerade.
 */
export function renderBulkBarHtml({count, unitLabel = 'markerade', palette = [], actions = []}) {
 if (!count || count < 1) return '';
 const swatches = palette
  .slice(0, 10)
  .map(c => {
   const hex = typeof c === 'string' ? c : c.hex;
   const val = typeof c === 'string' ? c : c.value || c.hex;
   const label = typeof c === 'string' ? c : c.label || hex;
   return `<button type="button" class="suite-swatch" data-bulk-color="${esc(val)}" style="background:${esc(hex)}" aria-label="Färga markerade: ${esc(label)}" title="Färg: ${esc(label)}"></button>`;
  })
  .join('');
 const actionBtns = actions
  .map(
   a =>
    `<button type="button" class="suite-bulk-btn${a.danger ? ' danger' : ''}${a.primary ? ' primary' : ''}" data-bulk-act="${esc(a.id)}" title="${esc(a.title || a.label)}">${esc(a.label)}</button>`
  )
  .join('');
 return `<span class="suite-bulk-count"><strong>${count}</strong> ${esc(unitLabel)}</span>${
  swatches ? `<span class="suite-swatches" role="group" aria-label="Färga markerade">${swatches}</span>` : ''
 }${actionBtns}<button type="button" class="suite-bulk-btn" data-bulk-act="clear" title="Avmarkera alla (Esc)">Rensa</button>`;
}
